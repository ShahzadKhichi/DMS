import type { Pool } from 'pg';
import { inject, injectable } from 'tsyringe';
import type {
  AuditEntryInput,
  AuditFilters,
  AuditRecord,
  IAuditRepository,
} from '../../../domain/repositories';
import type { Paginated } from '../../../domain/types';
import {
  auditPayloadFromRecord,
  computeAuditHash,
  GENESIS_HASH,
  type AuditHashPayload,
} from '../../../shared/hash';

const AUDIT_CHAIN_LOCK = 774411;

interface AuditRow {
  id: string;
  event_type: string;
  actor_id: string | null;
  actor_email: string | null;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  user_agent: string | null;
  prev_hash: string;
  record_hash: string;
  created_at: Date;
}

function mapAudit(row: AuditRow): AuditRecord {
  return {
    id: String(row.id),
    eventType: row.event_type,
    actorId: row.actor_id,
    actorEmail: row.actor_email,
    targetType: row.target_type,
    targetId: row.target_id,
    metadata: row.metadata ?? {},
    ip: row.ip,
    userAgent: row.user_agent,
    prevHash: row.prev_hash,
    recordHash: row.record_hash,
    createdAt: row.created_at,
  };
}

@injectable()
export class PostgresAuditRepository implements IAuditRepository {
  constructor(@inject('Pool') private readonly pool: Pool) {}

  async append(entry: AuditEntryInput): Promise<AuditRecord> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Serialise chain appends so concurrent writers cannot fork the chain.
      await client.query('SELECT pg_advisory_xact_lock($1)', [AUDIT_CHAIN_LOCK]);

      const previous = await client.query<{ record_hash: string }>(
        'SELECT record_hash FROM audit_logs ORDER BY id DESC LIMIT 1',
      );
      const prevHash = previous.rows[0]?.record_hash ?? GENESIS_HASH;
      const createdAt = new Date();
      const metadata = entry.metadata ?? {};

      const payload: AuditHashPayload = {
        eventType: entry.eventType,
        actorId: entry.actorId ?? null,
        actorEmail: entry.actorEmail ?? null,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        metadata,
        ip: entry.ip ?? null,
        userAgent: entry.userAgent ?? null,
        createdAt: createdAt.toISOString(),
      };
      const recordHash = computeAuditHash(prevHash, payload);

      const inserted = await client.query<AuditRow>(
        `INSERT INTO audit_logs
          (event_type, actor_id, actor_email, target_type, target_id, metadata,
           ip, user_agent, prev_hash, record_hash, created_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          entry.eventType,
          entry.actorId ?? null,
          entry.actorEmail ?? null,
          entry.targetType ?? null,
          entry.targetId ?? null,
          JSON.stringify(metadata),
          entry.ip ?? null,
          entry.userAgent ?? null,
          prevHash,
          recordHash,
          createdAt,
        ],
      );

      await client.query('COMMIT');
      return mapAudit(inserted.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async list(filters: AuditFilters): Promise<Paginated<AuditRecord>> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.eventType) {
      params.push(filters.eventType);
      conditions.push(`event_type = $${params.length}`);
    }
    if (filters.actorId) {
      params.push(filters.actorId);
      conditions.push(`actor_id = $${params.length}`);
    }
    if (filters.targetId) {
      params.push(filters.targetId);
      conditions.push(`target_id = $${params.length}`);
    }
    if (filters.from) {
      params.push(filters.from);
      conditions.push(`created_at >= $${params.length}`);
    }
    if (filters.to) {
      params.push(filters.to);
      conditions.push(`created_at <= $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM audit_logs ${where}`,
      params,
    );

    params.push(filters.pageSize);
    const limitParam = params.length;
    params.push((filters.page - 1) * filters.pageSize);
    const offsetParam = params.length;

    const result = await this.pool.query<AuditRow>(
      `SELECT * FROM audit_logs ${where}
       ORDER BY id DESC
       LIMIT $${limitParam} OFFSET $${offsetParam}`,
      params,
    );

    return {
      items: result.rows.map(mapAudit),
      total: Number(countResult.rows[0]?.count ?? 0),
      page: filters.page,
      pageSize: filters.pageSize,
    };
  }

  async listForTarget(
    targetType: string,
    targetId: string,
    limit: number,
  ): Promise<AuditRecord[]> {
    const result = await this.pool.query<AuditRow>(
      `SELECT * FROM audit_logs
       WHERE target_type = $1 AND target_id = $2
       ORDER BY id DESC
       LIMIT $3`,
      [targetType, targetId, limit],
    );
    return result.rows.map(mapAudit);
  }

  async listAll(): Promise<AuditRecord[]> {
    const result = await this.pool.query<AuditRow>('SELECT * FROM audit_logs ORDER BY id ASC');
    return result.rows.map(mapAudit);
  }

  async count(): Promise<number> {
    const result = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM audit_logs');
    return Number(result.rows[0]?.count ?? 0);
  }
}
