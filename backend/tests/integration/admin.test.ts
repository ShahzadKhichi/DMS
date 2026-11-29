import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/services/AuthService';
import { env } from '../../src/config';
import {
  bearer,
  registerUser,
  resetState,
  setupTestContext,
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
  await ctx.close();
});

describe('Administration entity - users and audit operations', () => {
  it('exposes the audit trail and verifies its hash chain for administrators', async () => {
    const guestDocuments = await request(ctx.app).get('/api/documents');
    expect(guestDocuments.status).toBe(401);

    const guestAdminStats = await request(ctx.app).get('/api/admin/stats');
    expect(guestAdminStats.status).toBe(401);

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
