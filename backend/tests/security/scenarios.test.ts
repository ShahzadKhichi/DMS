import { promises as fs } from 'fs';
import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
import { env } from '../../src/config/env';
import { CryptoService } from '../../src/infrastructure/crypto/CryptoService';
import { LocalStorageService } from '../../src/infrastructure/storage/LocalStorageService';
import {
  bearer,
  registerUser,
  resetState,
  setupTestContext,
  shareDocument,
  uploadDocument,
  type TestContext,
} from '../helpers/testApp';

const SECRET_MARKER = 'TOP-SECRET-DOCUMENT-CONTENT-42';
const CONTENT = `%PDF-1.4\n${SECRET_MARKER}\n%%EOF\n`;

let ctx: TestContext;

async function loginAdmin(): Promise<string> {
  const response = await request(ctx.app)
    .post('/api/auth/login')
    .send({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
  expect(response.status).toBe(200);
  return response.body.accessToken as string;
}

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

describe('Part 3 - Adversarial security scenarios', () => {
  it('Scenario 1: denies unauthorized document access and audits the attempt', async () => {
    const { documentId } = await ownerWithDocument();
    const attacker = await registerUser(ctx.app);

    const response = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(attacker.accessToken));

    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).not.toContain(SECRET_MARKER);

    const audit = await ctx.pool.query(
      `SELECT metadata FROM audit_logs
       WHERE event_type = 'document.access_denied' AND actor_id = $1`,
      [attacker.id],
    );
    expect(audit.rowCount).toBeGreaterThan(0);
  });

  it('Scenario 2: resists identifier manipulation (IDOR) on document and share IDs', async () => {
    const { documentId } = await ownerWithDocument();
    const attacker = await registerUser(ctx.app);
    const ownUpload = await uploadDocument(ctx.app, attacker.accessToken, {
      title: 'Attacker document',
    });
    const ownDocumentId = ownUpload.body.document.id as string;

    const foreignId = await request(ctx.app)
      .get(`/api/documents/${documentId}`)
      .set(bearer(attacker.accessToken));
    expect(foreignId.status).toBe(403);

    const randomId = await request(ctx.app)
      .get('/api/documents/00000000-0000-4000-8000-000000000000')
      .set(bearer(attacker.accessToken));
    expect(randomId.status).toBe(404);

    const ownerShares = await request(ctx.app)
      .get(`/api/documents/${documentId}/shares`)
      .set(bearer(attacker.accessToken));
    expect(ownerShares.status).toBe(403);

    const manipulatedShare = await request(ctx.app)
      .post(`/api/documents/${ownDocumentId}/shares`)
      .set(bearer(attacker.accessToken))
      .set('Idempotency-Key', 'idor-share-key-01')
      .send({ granteeEmail: 'admin@dms.local', permission: 'editor' });
    // The attacker may share their own document, but cannot elevate themselves
    // on a document they do not own (verified above).
    expect([201, 403]).toContain(manipulatedShare.status);
  });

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

  it('Scenario 5: prevents privilege misuse by viewers, editors and administrators', async () => {
    const { owner, documentId } = await ownerWithDocument();
    const viewer = await registerUser(ctx.app);
    const editor = await registerUser(ctx.app);
    const adminToken = await loginAdmin();

    await shareDocument(ctx.app, owner.accessToken, documentId, viewer.email, 'viewer');
    await shareDocument(ctx.app, owner.accessToken, documentId, editor.email, 'editor');

    const viewerShares = await request(ctx.app)
      .post(`/api/documents/${documentId}/shares`)
      .set(bearer(viewer.accessToken))
      .set('Idempotency-Key', 'privilege-share-key')
      .send({ granteeEmail: viewer.email, permission: 'editor' });
    expect(viewerShares.status).toBe(403);

    const viewerUpdate = await request(ctx.app)
      .patch(`/api/documents/${documentId}`)
      .set(bearer(viewer.accessToken))
      .send({ title: 'Viewer edit' });
    expect(viewerUpdate.status).toBe(403);

    const editorDelete = await request(ctx.app)
      .delete(`/api/documents/${documentId}`)
      .set(bearer(editor.accessToken));
    expect(editorDelete.status).toBe(403);

    // Least privilege: administrators do not automatically gain access to
    // confidential document contents.
    const adminContent = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(adminToken));
    expect(adminContent.status).toBe(403);
  });

  it('Scenario 6: enforces revocation immediately, even with a warm permission cache', async () => {
    const { owner, documentId } = await ownerWithDocument();
    const viewer = await registerUser(ctx.app);
    const share = await shareDocument(ctx.app, owner.accessToken, documentId, viewer.email, 'viewer');

    const before = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(viewer.accessToken));
    expect(before.status).toBe(200);

    const revoke = await request(ctx.app)
      .delete(`/api/documents/${documentId}/shares/${share.body.share.id}`)
      .set(bearer(owner.accessToken));
    expect(revoke.status).toBe(204);

    const after = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(viewer.accessToken));
    expect(after.status).toBe(403);

    const shared = await request(ctx.app)
      .get('/api/documents/shared-with-me')
      .set(bearer(viewer.accessToken));
    expect(shared.body.documents).toHaveLength(0);

    const audit = await ctx.pool.query(
      `SELECT metadata FROM audit_logs WHERE event_type = 'document.share_revoked' AND target_id = $1`,
      [documentId],
    );
    expect(audit.rowCount).toBe(1);
  });

  it('Scenario 7: blocks direct audit tampering and detects privileged tampering via the hash chain', async () => {
    const owner = await registerUser(ctx.app);
    await uploadDocument(ctx.app, owner.accessToken, { title: 'Audit target' });
    const adminToken = await loginAdmin();

    const auditRow = await ctx.pool.query<{ id: string }>(
      'SELECT id FROM audit_logs ORDER BY id ASC LIMIT 1',
    );
    const auditId = auditRow.rows[0].id;

    await expect(
      ctx.pool.query('UPDATE audit_logs SET metadata = $2::jsonb WHERE id = $1', [
        auditId,
        JSON.stringify({ tampered: true }),
      ]),
    ).rejects.toThrow(/append-only/i);

    // Simulate an attacker with database-owner privileges who disables the
    // append-only trigger. The cryptographic hash chain still detects it.
    await ctx.pool.query('ALTER TABLE audit_logs DISABLE TRIGGER USER');
    await ctx.pool.query(
      `UPDATE audit_logs SET metadata = jsonb_set(metadata, '{tampered}', 'true') WHERE id = $1`,
      [auditId],
    );
    await ctx.pool.query('ALTER TABLE audit_logs ENABLE TRIGGER USER');

    const verification = await request(ctx.app)
      .post('/api/admin/audit/verify')
      .set(bearer(adminToken));

    expect(verification.status).toBe(200);
    expect(verification.body.verification.valid).toBe(false);
    expect(verification.body.verification.brokenAtId).toBe(String(auditId));
  });
});
