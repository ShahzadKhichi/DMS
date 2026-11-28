import { inject, injectable } from 'tsyringe';
import type {
  AuditEntryInput,
  AuditFilters,
  AuditRecord,
  IAuditRepository,
} from '../../domain/repositories';
import type { Paginated } from '../../domain/types';
import { SocketService } from '../../infrastructure/websocket/SocketService';
import {
  auditPayloadFromRecord,
  computeAuditHash,
  GENESIS_HASH,
} from '../../shared/hash';

const SENSITIVE_KEY_PATTERN = /(password|passwd|secret|token|private.?key|content|ciphertext|buffer|dek)/i;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return '[TRUNCATED]';
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      result[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? '[REDACTED]'
        : sanitizeValue(nested, depth + 1);
    }
    return result;
  }
  return value;
}

function sanitizeMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  return sanitizeValue(metadata) as Record<string, unknown>;
}

export interface AuditChainVerification {
  valid: boolean;
  checked: number;
  total: number;
  brokenAtId: string | null;
}

@injectable()
export class AuditService {
  constructor(
    @inject('IAuditRepository') private readonly repository: IAuditRepository,
    @inject(SocketService) private readonly socket: SocketService,
  ) {}

  async record(
    eventType: string,
    input: Omit<AuditEntryInput, 'eventType'> = {},
  ): Promise<AuditRecord> {
    const record = await this.repository.append({
      ...input,
      eventType,
      metadata: sanitizeMetadata(input.metadata ?? {}),
    });

    try {
      this.socket.notifyAdmins('audit.event', {
        id: record.id,
        eventType: record.eventType,
        actorEmail: record.actorEmail,
        targetType: record.targetType,
        targetId: record.targetId,
        createdAt: record.createdAt,
        metadata: record.metadata,
      });
    } catch {
      // Audit persistence must never fail because a realtime notification failed.
    }

    return record;
  }

  list(filters: AuditFilters): Promise<Paginated<AuditRecord>> {
    return this.repository.list(filters);
  }

  listForDocument(documentId: string, limit = 100): Promise<AuditRecord[]> {
    return this.repository.listForTarget('document', documentId, limit);
  }

  /**
   * Recomputes the hash chain from genesis. Any modified, inserted or removed
   * record breaks the chain at the point of tampering.
   */
  async verifyChain(): Promise<AuditChainVerification> {
    const records = await this.repository.listAll();
    let previousHash = GENESIS_HASH;

    for (let index = 0; index < records.length; index += 1) {
      const record = records[index];
      const expected = computeAuditHash(previousHash, auditPayloadFromRecord(record));
      if (record.prevHash !== previousHash || record.recordHash !== expected) {
        return {
          valid: false,
          checked: index + 1,
          total: records.length,
          brokenAtId: record.id,
        };
      }
      previousHash = record.recordHash;
    }

    return { valid: true, checked: records.length, total: records.length, brokenAtId: null };
  }
}
