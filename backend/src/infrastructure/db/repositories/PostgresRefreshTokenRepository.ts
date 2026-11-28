import type { DataSource } from 'typeorm';
import { inject, injectable } from 'tsyringe';
import type { IRefreshTokenRepository, RefreshTokenRecord } from '../../../domain/repositories';
import { RefreshTokenEntity } from '../entities';

@injectable()
export class PostgresRefreshTokenRepository implements IRefreshTokenRepository {
  constructor(@inject('DataSource') private readonly dataSource: DataSource) {}

  async create(record: RefreshTokenRecord): Promise<void> {
    await this.dataSource.getRepository(RefreshTokenEntity).insert(record);
  }

  async findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.dataSource.getRepository(RefreshTokenEntity).findOneBy({ tokenHash });
  }

  async revoke(id: string, replacedBy: string | null = null): Promise<void> {
    await this.dataSource.getRepository(RefreshTokenEntity).createQueryBuilder()
      .update()
      .set({ revokedAt: new Date(), replacedBy })
      .where('id = :id AND revoked_at IS NULL', { id })
      .execute();
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.dataSource.getRepository(RefreshTokenEntity).createQueryBuilder()
      .update()
      .set({ revokedAt: new Date() })
      .where('user_id = :userId AND revoked_at IS NULL', { userId })
      .execute();
  }
}
