import type { Pool } from 'pg';
import { inject, injectable } from 'tsyringe';
import { User } from '../../../domain/entities/User';
import type { IUserRepository } from '../../../domain/repositories';
import type { UserRole } from '../../../domain/types';

interface UserRow {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  role: UserRole;
  public_key: string;
  encrypted_private_key: string;
  private_key_iv: string;
  private_key_tag: string;
  is_active: boolean;
  failed_login_attempts: number;
  locked_until: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapUser(row: UserRow): User {
  return new User(
    row.id,
    row.email,
    row.username,
    row.password_hash,
    row.role,
    row.public_key,
    row.encrypted_private_key,
    row.private_key_iv,
    row.private_key_tag,
    row.is_active,
    row.failed_login_attempts,
    row.locked_until,
    row.created_at,
    row.updated_at,
  );
}

@injectable()
export class PostgresUserRepository implements IUserRepository {
  constructor(@inject('Pool') private readonly pool: Pool) {}

  async create(user: User): Promise<void> {
    await this.pool.query(
      `INSERT INTO users (
        id, email, username, password_hash, role, public_key,
        encrypted_private_key, private_key_iv, private_key_tag,
        is_active, failed_login_attempts, locked_until, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        user.id,
        user.email,
        user.username,
        user.passwordHash,
        user.role,
        user.publicKey,
        user.encryptedPrivateKey,
        user.privateKeyIv,
        user.privateKeyTag,
        user.isActive,
        user.failedLoginAttempts,
        user.lockedUntil,
        user.createdAt,
        user.updatedAt,
      ],
    );
  }

  async findById(id: string): Promise<User | null> {
    const result = await this.pool.query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const result = await this.pool.query<UserRow>(
      'SELECT * FROM users WHERE lower(email) = lower($1) LIMIT 1',
      [email],
    );
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const result = await this.pool.query<UserRow>(
      'SELECT * FROM users WHERE lower(username) = lower($1) LIMIT 1',
      [username],
    );
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async updateLoginState(
    id: string,
    failedLoginAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    await this.pool.query(
      `UPDATE users
       SET failed_login_attempts = $2, locked_until = $3, updated_at = now()
       WHERE id = $1`,
      [id, failedLoginAttempts, lockedUntil],
    );
  }

  async setActive(id: string, isActive: boolean): Promise<void> {
    await this.pool.query(
      'UPDATE users SET is_active = $2, updated_at = now() WHERE id = $1',
      [id, isActive],
    );
  }

  async list(page: number, pageSize: number): Promise<User[]> {
    const result = await this.pool.query<UserRow>(
      'SELECT * FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [pageSize, (page - 1) * pageSize],
    );
    return result.rows.map(mapUser);
  }

  async count(): Promise<number> {
    const result = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM users');
    return Number(result.rows[0]?.count ?? 0);
  }
}
