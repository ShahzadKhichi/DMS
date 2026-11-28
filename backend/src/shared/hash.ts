import { createHash } from 'crypto';

export const GENESIS_HASH = '0'.repeat(64);

export function sha256Hex(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * Deterministic JSON serialisation used to hash audit records. Object keys are
 * sorted recursively so that the same logical payload always yields the same
 * bytes, independent of property insertion order.
 */
export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`).join(',')}}`;
}

export interface AuditHashPayload {
  eventType: string;
  actorId: string | null;
  actorEmail: string | null;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export function computeAuditHash(prevHash: string, payload: AuditHashPayload): string {
  return sha256Hex(prevHash + canonicalize(payload));
}

export function auditPayloadFromRecord(record: {
  eventType: string;
  actorId: string | null;
  actorEmail: string | null;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
  createdAt: Date;
}): AuditHashPayload {
  return {
    eventType: record.eventType,
    actorId: record.actorId,
    actorEmail: record.actorEmail,
    targetType: record.targetType,
    targetId: record.targetId,
    metadata: record.metadata,
    ip: record.ip,
    userAgent: record.userAgent,
    createdAt: record.createdAt.toISOString(),
  };
}
