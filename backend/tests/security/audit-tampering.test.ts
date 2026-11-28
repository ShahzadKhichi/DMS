import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
import { env } from '../../src/config/env';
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
  await ctx.pool.end();
});

describe('Audit entity - adversarial tampering scenario', () => {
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
