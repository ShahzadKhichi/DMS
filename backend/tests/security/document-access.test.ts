import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
import { env } from '../../src/config/env';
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

describe('Document access control - adversarial scenarios', () => {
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
});
