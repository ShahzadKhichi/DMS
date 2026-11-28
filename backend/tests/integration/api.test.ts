import request from 'supertest';
import { container } from 'tsyringe';
import type { Pool } from 'pg';
import { AuthService } from '../../src/application/services/AuthService';
import { env } from '../../src/config/env';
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

let ctx: TestContext;

async function loginAdmin(): Promise<string> {
  const response = await request(ctx.app)
    .post('/api/auth/login')
    .send({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
  expect(response.status).toBe(200);
  return response.body.accessToken as string;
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

describe('Authentication', () => {
  it('registers, authenticates, refreshes and logs out a user', async () => {
    const agent = request.agent(ctx.app);
    const registration = await agent.post('/api/auth/register').send({
      email: 'Alice@Test.Local',
      username: 'alice',
      password: 'Password12345',
    });

    expect(registration.status).toBe(201);
    expect(registration.body.user).toMatchObject({
      email: 'alice@test.local',
      username: 'alice',
      role: 'user',
    });
    expect(registration.body.user.passwordHash).toBeUndefined();
    expect(registration.headers['set-cookie']?.[0]).toContain('dms_refresh=');
    expect(registration.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const me = await request(ctx.app)
      .get('/api/auth/me')
      .set(bearer(registration.body.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('alice@test.local');

    const login = await agent
      .post('/api/auth/login')
      .send({ email: 'alice@test.local', password: 'Password12345' });
    expect(login.status).toBe(200);

    const refreshed = await agent.post('/api/auth/refresh');
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toBeTruthy();

    const logout = await agent
      .post('/api/auth/logout')
      .set(bearer(refreshed.body.accessToken));
    expect(logout.status).toBe(204);

    const afterLogout = await agent.post('/api/auth/refresh');
    expect(afterLogout.status).toBe(401);

    const denylisted = await request(ctx.app)
      .get('/api/auth/me')
      .set(bearer(refreshed.body.accessToken));
    expect(denylisted.status).toBe(401);
  });

  it('rejects duplicate identities and invalid credentials', async () => {
    await registerUser(ctx.app, { email: 'dup@test.local', username: 'duplicate' });

    const duplicateEmail = await request(ctx.app).post('/api/auth/register').send({
      email: 'DUP@test.local',
      username: 'another',
      password: 'Password12345',
    });
    expect(duplicateEmail.status).toBe(409);

    const duplicateUsername = await request(ctx.app).post('/api/auth/register').send({
      email: 'other@test.local',
      username: 'Duplicate',
      password: 'Password12345',
    });
    expect(duplicateUsername.status).toBe(409);

    const wrongPassword = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'dup@test.local', password: 'WrongPassword123' });
    expect(wrongPassword.status).toBe(401);

    const noToken = await request(ctx.app).get('/api/auth/me');
    expect(noToken.status).toBe(401);
  });

  it('locks an account after repeated failed logins', async () => {
    await registerUser(ctx.app, { email: 'lockme@test.local', username: 'lockme' });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(ctx.app)
        .post('/api/auth/login')
        .send({ email: 'lockme@test.local', password: 'WrongPassword123' });
      expect(response.status).toBe(401);
    }

    const locked = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'lockme@test.local', password: 'Password12345' });
    expect(locked.status).toBe(401);
    expect(locked.body.error.message).toMatch(/locked/i);
  });

  it('validates registration input', async () => {
    const response = await request(ctx.app).post('/api/auth/register').send({
      email: 'not-an-email',
      username: 'x',
      password: 'short',
    });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('Document lifecycle', () => {
  const content = '%PDF-1.4\nIntegration test document body\n%%EOF\n';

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

describe('Document sharing and access control', () => {
  it('enforces viewer, editor and owner permissions', async () => {
    const owner = await registerUser(ctx.app);
    const viewer = await registerUser(ctx.app);
    const editor = await registerUser(ctx.app);
    const stranger = await registerUser(ctx.app);

    const upload = await uploadDocument(ctx.app, owner.accessToken, { title: 'Shared report' });
    const documentId = upload.body.document.id as string;

    const viewerShare = await shareDocument(
      ctx.app,
      owner.accessToken,
      documentId,
      viewer.email,
      'viewer',
    );
    expect(viewerShare.status).toBe(201);
    expect(viewerShare.body.share.status).toBe('active');

    const editorShare = await shareDocument(
      ctx.app,
      owner.accessToken,
      documentId,
      editor.email,
      'editor',
    );
    expect(editorShare.status).toBe(201);

    const sharedWithViewer = await request(ctx.app)
      .get('/api/documents/shared-with-me')
      .set(bearer(viewer.accessToken));
    expect(sharedWithViewer.body.documents).toHaveLength(1);

    const viewerDownload = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(viewer.accessToken));
    expect(viewerDownload.status).toBe(200);

    const viewerUpdate = await request(ctx.app)
      .patch(`/api/documents/${documentId}`)
      .set(bearer(viewer.accessToken))
      .send({ title: 'Hijacked' });
    expect(viewerUpdate.status).toBe(403);

    const editorUpdate = await request(ctx.app)
      .patch(`/api/documents/${documentId}`)
      .set(bearer(editor.accessToken))
      .send({ title: 'Renamed by editor' });
    expect(editorUpdate.status).toBe(200);
    expect(editorUpdate.body.document.title).toBe('Renamed by editor');

    const editorDelete = await request(ctx.app)
      .delete(`/api/documents/${documentId}`)
      .set(bearer(editor.accessToken));
    expect(editorDelete.status).toBe(403);

    const strangerDownload = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(stranger.accessToken));
    expect(strangerDownload.status).toBe(403);

    const shares = await request(ctx.app)
      .get(`/api/documents/${documentId}/shares`)
      .set(bearer(owner.accessToken));
    expect(shares.status).toBe(200);
    expect(shares.body.shares).toHaveLength(2);

    const outsiderShares = await request(ctx.app)
      .get(`/api/documents/${documentId}/shares`)
      .set(bearer(viewer.accessToken));
    expect(outsiderShares.status).toBe(403);

    const revoke = await request(ctx.app)
      .delete(`/api/documents/${documentId}/shares/${viewerShare.body.share.id}`)
      .set(bearer(owner.accessToken));
    expect(revoke.status).toBe(204);

    const afterRevoke = await request(ctx.app)
      .get(`/api/documents/${documentId}/download`)
      .set(bearer(viewer.accessToken));
    expect(afterRevoke.status).toBe(403);
  });
});

describe('Administration and audit', () => {
  it('exposes the audit trail and verifies its hash chain for administrators', async () => {
    const owner = await registerUser(ctx.app);
    await uploadDocument(ctx.app, owner.accessToken, { title: 'Audited document' });
    const adminToken = await loginAdmin();

    const audit = await request(ctx.app)
      .get('/api/admin/audit?pageSize=100')
      .set(bearer(adminToken));
    expect(audit.status).toBe(200);
    expect(audit.body.total).toBeGreaterThan(0);
    expect(audit.body.items[0].recordHash).toHaveLength(64);
    expect(audit.body.items[0].prevHash).toHaveLength(64);

    const verification = await request(ctx.app)
      .post('/api/admin/audit/verify')
      .set(bearer(adminToken));
    expect(verification.status).toBe(200);
    expect(verification.body.verification.valid).toBe(true);

    const stats = await request(ctx.app)
      .get('/api/admin/stats')
      .set(bearer(adminToken));
    expect(stats.body.stats).toMatchObject({ users: expect.any(Number), documents: 1 });

    const forbidden = await request(ctx.app)
      .get('/api/admin/audit')
      .set(bearer(owner.accessToken));
    expect(forbidden.status).toBe(403);
  });

  it('deactivates users and invalidates their sessions', async () => {
    const user = await registerUser(ctx.app);
    const adminToken = await loginAdmin();

    const response = await request(ctx.app)
      .patch(`/api/admin/users/${user.id}/status`)
      .set(bearer(adminToken))
      .send({ isActive: false });
    expect(response.status).toBe(204);

    const me = await request(ctx.app)
      .get('/api/auth/me')
      .set(bearer(user.accessToken));
    expect(me.status).toBe(401);
  });
});
