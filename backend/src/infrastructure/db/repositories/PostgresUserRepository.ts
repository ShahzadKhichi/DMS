import { ILike, type DataSource } from 'typeorm';
import { inject, injectable } from 'tsyringe';
import { User } from '../../../entities/User';
import type { IUserRepository } from '../../../domain/repositories';

@injectable()
export class PostgresUserRepository implements IUserRepository {
  constructor(@inject('DataSource') private readonly dataSource: DataSource) {}

  async create(user: User): Promise<void> {
    await this.dataSource.getRepository(User).insert(user);
  }

  async findById(id: string): Promise<User | null> {
    return this.dataSource.getRepository(User).findOneBy({ id });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.dataSource.getRepository(User).findOneBy({ email: ILike(email) });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.dataSource.getRepository(User).findOneBy({ username: ILike(username) });
  }

  async updateLoginState(
    id: string,
    failedLoginAttempts: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    await this.dataSource.getRepository(User).update(id, { failedLoginAttempts, lockedUntil });
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.dataSource.getRepository(User).update(id, { passwordHash });
  }

  async setActive(id: string, isActive: boolean): Promise<void> {
    await this.dataSource.getRepository(User).update(id, { isActive });
  }

  async list(page: number, pageSize: number): Promise<User[]> {
    return this.dataSource.getRepository(User).find({
      order: { createdAt: 'DESC' },
      take: pageSize,
      skip: (page - 1) * pageSize,
    });
  }

  async count(): Promise<number> {
    return this.dataSource.getRepository(User).count();
  }
}
