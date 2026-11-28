import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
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

describe('Permission entity - sharing and access control', () => {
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
