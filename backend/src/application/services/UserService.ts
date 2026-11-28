import { inject, injectable } from 'tsyringe';
import type { IUserRepository } from '../../domain/repositories';
import { NotFoundError } from '../../shared/errors';

export interface PublicUserLookup {
  id: string;
  email: string;
  username: string;
}

@injectable()
export class UserService {
  constructor(@inject('IUserRepository') private readonly users: IUserRepository) {}

  /**
   * Exact-match lookup used by the sharing dialog. No fuzzy search is exposed
   * to limit user enumeration.
   */
  async lookupByEmail(email: string): Promise<PublicUserLookup> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user || !user.isActive) {
      throw new NotFoundError('No active user with that email');
    }
    return { id: user.id, email: user.email, username: user.username };
  }
}
