import bcrypt from 'bcrypt';
import { injectable } from 'tsyringe';
import { env } from '../../config/env';

@injectable()
export class PasswordService {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, env.BCRYPT_ROUNDS);
  }

  verify(passwordHash: string, password: string): Promise<boolean> {
    return bcrypt.compare(password, passwordHash);
  }
}
