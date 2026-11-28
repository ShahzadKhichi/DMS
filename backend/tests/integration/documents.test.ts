import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
import { LocalStorageService } from '../../src/infrastructure/storage/LocalStorageService';
import {
  bearer,
  registerUser,
  resetState,
  setupTestContext,
  uploadDocument,
  type TestContext,
} from '../helpers/testApp';

const content = '%PDF-1.4\nIntegration test document body\n%%EOF\n';

let ctx: TestContext;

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

describe('Document entity - lifecycle and idempotent uploads', () => {
  it('uploads, downloads, lists and verifies a document', async () => {
    const owner = await registerUser(ctx.app);

    const upload = await uploadDocument(ctx.app, owner.accessToken, {
      title: 'Board minutes',
      content,
      idempotencyKey: 'upload-key-0001',
    });
    expect(upload.status).toBe(201);
    const documentId = upload.body.document.id as string;
    expect(upload.body.document).toMatchObject({
      title: 'Board minutes',
      originalFilename: 'test.pdf',
      effectivePermission: 'owner',
      canShare: true,
    });
    expect(upload.body.document.sha256).toHaveLength(64);

    const replay = await uploadDocument(ctx.app, owner.accessToken, {
      title: 'Board minutes',
      content,
      idempotencyKey: 'upload-key-0001',
    });
    expect(replay.status).toBe(201);
    expect(replay.headers['idempotent-replayed']).toBe('true');
    expect(replay.body.document.id).toBe(documentId);

    const conflictingReplay = await uploadDocument(ctx.app, owner.accessToken, {
      title: 'Different title',
      content,
      idempotencyKey: 'upload-key-0001',
    });
    expect(conflictingReplay.status).toBe(409);

    const list = await request(ctx.app).get('/api/documents').set(bearer(owner.accessToken));
    expect(list.status).toBe(200);
    expect(list.body.documents).toHaveLength(1);

    const download = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(owner.accessToken));
    expect(download.status).toBe(200);
    expect(download.headers['x-integrity-status']).toBe('verified');
    expect(Buffer.from(download.body).toString()).toBe(content);

    const details = await request(ctx.app)
      .get(`/api/documents/${documentId}`)
      .set(bearer(owner.accessToken));
    expect(details.body.document.integrityStatus).toBe('verified');

    const audit = await request(ctx.app)
      .get(`/api/documents/${documentId}/audit`)
      .set(bearer(owner.accessToken));
    expect(audit.status).toBe(200);
    const eventTypes = audit.body.items.map((item: { eventType: string }) => item.eventType);
    expect(eventTypes).toEqual(expect.arrayContaining(['document.uploaded', 'document.downloaded']));
  });

  it('rejects uploads without an idempotency key or with unsupported files', async () => {
    const owner = await registerUser(ctx.app);

    const noKey = await request(ctx.app)
      .post('/api/documents')
      .set(bearer(owner.accessToken))
      .field('title', 'No key')
      .attach('file', Buffer.from(content), { filename: 'test.pdf', contentType: 'application/pdf' });
    expect(noKey.status).toBe(400);

    const unsupported = await uploadDocument(ctx.app, owner.accessToken, {
      filename: 'malware.exe',
      contentType: 'application/octet-stream',
      content: 'MZ',
    });
    expect(unsupported.status).toBe(400);

    const missingFile = await request(ctx.app)
      .post('/api/documents')
      .set(bearer(owner.accessToken))
      .set('Idempotency-Key', 'missing-file-key')
      .field('title', 'No file');
    expect(missingFile.status).toBe(400);
  });

  it('deletes documents and their ciphertext', async () => {
    const owner = await registerUser(ctx.app);
    const upload = await uploadDocument(ctx.app, owner.accessToken);
    const documentId = upload.body.document.id as string;

    const row = await ctx.pool.query<{ storage_path: string }>(
      'SELECT storage_path FROM documents WHERE id = $1',
      [documentId],
    );
    const storage = container.resolve(LocalStorageService);
    await expect(storage.exists(row.rows[0].storage_path)).resolves.toBe(true);

    const deletion = await request(ctx.app)
      .delete(`/api/documents/${documentId}`)
      .set(bearer(owner.accessToken));
    expect(deletion.status).toBe(204);

    await expect(storage.exists(row.rows[0].storage_path)).resolves.toBe(false);

    const afterDelete = await request(ctx.app)
      .get(`/api/documents/${documentId}`)
      .set(bearer(owner.accessToken));
    expect(afterDelete.status).toBe(404);
  });
});
