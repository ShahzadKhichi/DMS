import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/services/AuthService';
import {
  bearer,
  registerUser,
  resetState,
  setupTestContext,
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
  await ctx.close();
});

describe('Auth entity - registration, sessions and lockout', () => {
  it('requires email OTP verification before issuing a session', async () => {
    const agent = request.agent(ctx.app);
    const started = await agent.post('/api/auth/register').send({
      email: 'Alice@Test.Local',
      username: 'alice',
      password: 'Password12345',
    });

    expect(started.status).toBe(202);
    expect(started.body.accessToken).toBeUndefined();
    expect(started.body).not.toHaveProperty('code');

    const crossOriginLogin = await agent
      .post('/api/auth/login')
      .set('Origin', 'https://attacker.example')
      .send({ email: 'alice@test.local', password: 'Password12345' });
    expect(crossOriginLogin.status).toBe(403);

    const loginBeforeVerification = await agent
      .post('/api/auth/login')
      .send({ email: 'alice@test.local', password: 'Password12345' });
    expect(loginBeforeVerification.status).toBe(401);

    const sentCode = ctx.email.latestCode('alice@test.local', 'registration');
    const incorrectCode = sentCode === '000000' ? '000001' : '000000';
    const rejected = await agent
      .post('/api/auth/register/verify')
      .send({ email: 'alice@test.local', code: incorrectCode });
    expect(rejected.status).toBe(401);

    const registration = await agent
      .post('/api/auth/register/verify')
      .send({ email: 'alice@test.local', code: sentCode });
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

  it('resets passwords with a one-time email OTP without disclosing account existence', async () => {
    await registerUser(ctx.app, { email: 'reset@test.local', username: 'resetuser' });

    const requested = await request(ctx.app)
      .post('/api/auth/password/forgot')
      .send({ email: 'reset@test.local' });
    const unknown = await request(ctx.app)
      .post('/api/auth/password/forgot')
      .send({ email: 'missing@test.local' });
    expect(requested.status).toBe(202);
    expect(unknown.status).toBe(requested.status);
    expect(unknown.body).toEqual(requested.body);

    const code = ctx.email.latestCode('reset@test.local', 'password-reset');
    const wrongCode = code === '000000' ? '000001' : '000000';
    const rejected = await request(ctx.app)
      .post('/api/auth/password/verify')
      .send({ email: 'reset@test.local', code: wrongCode });
    expect(rejected.status).toBe(401);

    const resetAgent = request.agent(ctx.app);
    const verified = await resetAgent
      .post('/api/auth/password/verify')
      .send({ email: 'reset@test.local', code });
    expect(verified.status).toBe(200);
    expect(verified.body).toEqual({ verified: true });
    expect(verified.headers['set-cookie']?.[0]).toContain('dms_password_reset=');
    expect(verified.headers['set-cookie']?.[0]).toContain('HttpOnly');
    expect(verified.headers['set-cookie']?.[0]).toContain('Path=/api/auth/password');

    const invalidReset = await request(ctx.app)
      .post('/api/auth/password/reset')
      .send({ newPassword: 'NewPassword123' });
    expect(invalidReset.status).toBe(401);

    const crossOriginReset = await request(ctx.app)
      .post('/api/auth/password/reset')
      .set('Origin', 'https://attacker.example')
      .send({ newPassword: 'NewPassword123' });
    expect(crossOriginReset.status).toBe(403);

    const reset = await resetAgent
      .post('/api/auth/password/reset')
      .send({ newPassword: 'NewPassword123' });
    expect(reset.status).toBe(204);

    const reusedToken = await resetAgent
      .post('/api/auth/password/reset')
      .send({ newPassword: 'AnotherPassword123' });
    expect(reusedToken.status).toBe(401);

    const oldPassword = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'reset@test.local', password: 'Password12345' });
    const newPassword = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'reset@test.local', password: 'NewPassword123' });
    expect(oldPassword.status).toBe(401);
    expect(newPassword.status).toBe(200);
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
