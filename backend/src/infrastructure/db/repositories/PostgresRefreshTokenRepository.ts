import type { Pool } from 'pg';
import { inject, injectable } from 'tsyringe';
import type { IRefreshTokenRepository, RefreshTokenRecord } from '../../../domain/repositories';

interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
  replaced_by: string | null;
  user_agent: string | null;
  ip: string | null;
  created_at: Date;
}

function mapRecord(row: RefreshTokenRow): RefreshTokenRecord {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    replacedBy: row.replaced_by,
    userAgent: row.user_agent,
    ip: row.ip,
    createdAt: row.created_at,
  };
}

@injectable()
export class PostgresRefreshTokenRepository implements IRefreshTokenRepository {
  constructor(@inject('Pool') private readonly pool: Pool) {}

  async create(record: RefreshTokenRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO refresh_tokens
        (id, user_id, token_hash, expires_at, revoked_at, replaced_by, user_agent, ip, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        record.id,
        record.userId,
        record.tokenHash,
        record.expiresAt,
        record.revokedAt,
        record.replacedBy,
        record.userAgent,
        record.ip,
        record.createdAt,
      ],
    );
  }

  async findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const result = await this.pool.query<RefreshTokenRow>(
      'SELECT * FROM refresh_tokens WHERE token_hash = $1 LIMIT 1',
      [tokenHash],
    );
    return result.rows[0] ? mapRecord(result.rows[0]) : null;
  }

  async revoke(id: string, replacedBy: string | null = null): Promise<void> {
    await this.pool.query(
      'UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1 AND revoked_at IS NULL',
      [id, replacedBy],
    );
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.pool.query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
      [userId],
    );
  }
}
