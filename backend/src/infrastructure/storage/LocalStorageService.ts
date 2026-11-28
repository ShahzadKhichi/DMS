import { promises as fs } from 'fs';
import path from 'path';
import { injectable } from 'tsyringe';
import { env } from '../../config/env';

const STORAGE_FILE_PATTERN = /^[a-zA-Z0-9-]+\.enc$/;

/**
 * Ciphertext is stored on the local filesystem, physically separated from the
 * PostgreSQL metadata database. Only the storage filename lives in the DB.
 */
@injectable()
export class LocalStorageService {
  private readonly baseDir: string;

  constructor() {
    this.baseDir = path.resolve(process.cwd(), env.STORAGE_DIR);
  }

  async init(): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true, mode: 0o700 });
  }

  private resolvePath(storagePath: string): string {
    if (!STORAGE_FILE_PATTERN.test(storagePath)) {
      throw new Error('Invalid storage path');
    }
    const resolved = path.join(this.baseDir, storagePath);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new Error('Storage path traversal detected');
    }
    return resolved;
  }

  async save(documentId: string, encrypted: Buffer): Promise<string> {
    await this.init();
    const filename = `${documentId}.enc`;
    await fs.writeFile(this.resolvePath(filename), encrypted, { mode: 0o600 });
    return filename;
  }

  async read(storagePath: string): Promise<Buffer> {
    return fs.readFile(this.resolvePath(storagePath));
  }

  async remove(storagePath: string): Promise<void> {
    await fs.rm(this.resolvePath(storagePath), { force: true });
  }

  async exists(storagePath: string): Promise<boolean> {
    try {
      await fs.access(this.resolvePath(storagePath));
      return true;
    } catch {
      return false;
    }
  }

  absolutePath(storagePath: string): string {
    return this.resolvePath(storagePath);
  }
}
