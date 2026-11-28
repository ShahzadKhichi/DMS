import { promises as fs } from 'fs';
import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
import { CryptoService } from '../../src/infrastructure/crypto/CryptoService';
import { LocalStorageService } from '../../src/infrastructure/storage/LocalStorageService';
import {
  bearer,
  registerUser,
  resetState,
  setupTestContext,
  uploadDocument,
  type TestContext,
} from '../helpers/testApp';

const SECRET_MARKER = 'TOP-SECRET-DOCUMENT-CONTENT-42';
const CONTENT = `%PDF-1.4\n${SECRET_MARKER}\n%%EOF\n`;

let ctx: TestContext;

async function ownerWithDocument(title = 'Confidential report') {
  const owner = await registerUser(ctx.app);
  const upload = await uploadDocument(ctx.app, owner.accessToken, {
    title,
    content: CONTENT,
  });
  expect(upload.status).toBe(201);
  return { owner, documentId: upload.body.document.id as string };
}

async function storagePathOf(documentId: string): Promise<string> {
  const result = await ctx.pool.query<{ storage_path: string }>(
    'SELECT storage_path FROM documents WHERE id = $1',
    [documentId],
  );
  return result.rows[0].storage_path;
}

beforeAll(async () => {
  ctx = await setupTestContext();
});

beforeEach(async () => {
  await resetState();
  await container.resolve(AuthService).ensureAdmin();
});

afterAll(async () => {
  await ctx.pool.end();
});

describe('Storage and integrity - adversarial scenarios', () => {
  it('Scenario 3: storage exposure reveals no plaintext or usable keys', async () => {
    const { documentId } = await ownerWithDocument();
    const storagePath = await storagePathOf(documentId);
    const storage = container.resolve(LocalStorageService);
    const encrypted = await fs.readFile(storage.absolutePath(storagePath));

    expect(encrypted.includes(Buffer.from(SECRET_MARKER))).toBe(false);
    expect(encrypted.length).toBeGreaterThan(Buffer.from(CONTENT).length);

    const columns = await ctx.pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'documents'`,
    );
    const names = columns.rows.map((row) => row.column_name);
    expect(names).not.toContain('content');
    expect(names).not.toContain('plaintext');

    const metadata = await ctx.pool.query<{ wrapped_dek: string }>(
      'SELECT wrapped_dek FROM documents WHERE id = $1',
      [documentId],
    );
    expect(metadata.rows[0].wrapped_dek).toBeTruthy();

    const crypto = container.resolve(CryptoService);
    expect(() => crypto.decryptFile(encrypted, crypto.generateDataKey())).toThrow();
  });

  it('Scenario 4: detects out-of-band modification of stored ciphertext', async () => {
    const { owner, documentId } = await ownerWithDocument();
    const storagePath = await storagePathOf(documentId);
    const storage = container.resolve(LocalStorageService);
    const absolutePath = storage.absolutePath(storagePath);

    const bytes = await fs.readFile(absolutePath);
    bytes[40] ^= 0xff;
    await fs.writeFile(absolutePath, bytes);

    const download = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(owner.accessToken));

    expect(download.status).toBe(409);
    expect(download.body.error.code).toBe('INTEGRITY_VIOLATION');

    const details = await request(ctx.app)
      .get(`/api/documents/${documentId}`)
      .set(bearer(owner.accessToken));
    expect(details.body.document.integrityStatus).toBe('tampered');

    const audit = await ctx.pool.query(
      `SELECT metadata FROM audit_logs
       WHERE event_type = 'document.integrity_violation' AND target_id = $1`,
      [documentId],
    );
    expect(audit.rowCount).toBeGreaterThan(0);
  });
});
