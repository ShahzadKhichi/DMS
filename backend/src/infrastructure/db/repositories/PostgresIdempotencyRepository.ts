import type { Pool } from 'pg';
import { inject, injectable } from 'tsyringe';
import type { IdempotencyRecord, IIdempotencyRepository } from '../../../domain/repositories';

interface IdempotencyRow {
  user_id: string;
  key: string;
  request_hash: string;
  status_code: number | null;
  response_body: unknown;
  expires_at: Date;
}

function mapRecord(row: IdempotencyRow): IdempotencyRecord {
  return {
    userId: row.user_id,
    key: row.key,
    requestHash: row.request_hash,
    statusCode: row.status_code,
    responseBody: row.response_body,
    expiresAt: row.expires_at,
  };
}

@injectable()
export class PostgresIdempotencyRepository implements IIdempotencyRepository {
  constructor(@inject('Pool') private readonly pool: Pool) {}

  async find(userId: string, key: string): Promise<IdempotencyRecord | null> {
    const result = await this.pool.query<IdempotencyRow>(
      `SELECT * FROM idempotency_keys
       WHERE user_id = $1 AND key = $2 AND expires_at > now()
       LIMIT 1`,
      [userId, key],
    );
    return result.rows[0] ? mapRecord(result.rows[0]) : null;
  }

  async tryInsert(
    userId: string,
    key: string,
    requestHash: string,
    expiresAt: Date,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `INSERT INTO idempotency_keys (user_id, key, request_hash, expires_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, key) DO NOTHING
       RETURNING key`,
      [userId, key, requestHash, expiresAt],
    );
    return (result.rowCount ?? 0) === 1;
  }

  async complete(
    userId: string,
    key: string,
    statusCode: number,
    responseBody: unknown,
  ): Promise<void> {
    await this.pool.query(
      `UPDATE idempotency_keys
       SET status_code = $3, response_body = $4::jsonb
       WHERE user_id = $1 AND key = $2`,
      [userId, key, statusCode, JSON.stringify(responseBody)],
    );
  }

  async remove(userId: string, key: string): Promise<void> {
    await this.pool.query(
      'DELETE FROM idempotency_keys WHERE user_id = $1 AND key = $2',
      [userId, key],
    );
  }

  async deleteExpired(): Promise<void> {
    await this.pool.query('DELETE FROM idempotency_keys WHERE expires_at <= now()');
  }
}
