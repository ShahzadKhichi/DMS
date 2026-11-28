import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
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
  await ctx.pool.end();
});

describe('Auth entity - registration, sessions and lockout', () => {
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
