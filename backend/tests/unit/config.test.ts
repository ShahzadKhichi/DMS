import { parseEnvironment } from '../../src/config';

const secureProductionEnvironment = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgres://secure_user:a-unique-db-password@db.internal:5432/securevault',
  REDIS_URL: 'rediss://cache.internal:6380/0',
  JWT_SECRET: 'unique-production-jwt-secret-with-at-least-32-characters',
  MASTER_KEY_BASE64: Buffer.alloc(32, 7).toString('base64'),
  CORS_ORIGIN: 'https://vault.example.com',
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_USERNAME: 'vault-owner',
  ADMIN_PASSWORD: 'UniqueAdminPassword123',
  MAIL_HOST: 'smtp.example.com',
  MAIL_PORT: '587',
  MAIL_USER: 'mailer@example.com',
  MAIL_PASS: 'unique-smtp-password',
  MAIL_FROM: 'SecureVault <mailer@example.com>',
};

describe('production environment validation', () => {
  it('rejects known development credentials when production is enabled', () => {
    expect(() => parseEnvironment({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
    expect(() => parseEnvironment({
      ...secureProductionEnvironment,
      MASTER_KEY_BASE64: 'PjXuLRaHrf8+2eqWln3ZzUDeNFA/lbPcvH0+Z1gG9kA=',
    })).toThrow(/MASTER_KEY_BASE64/);
    expect(() => parseEnvironment({
      ...secureProductionEnvironment,
      ADMIN_PASSWORD: 'Admin#12345',
    })).toThrow(/ADMIN_PASSWORD/);
  });

  it('requires HTTPS and SMTP delivery for production account recovery', () => {
    expect(() => parseEnvironment({
      ...secureProductionEnvironment,
      CORS_ORIGIN: 'http://vault.example.com',
    })).toThrow(/CORS_ORIGIN/);
    expect(() => parseEnvironment({
      ...secureProductionEnvironment,
      MAIL_PASS: '',
    })).toThrow(/MAIL_PASS/);
    expect(() => parseEnvironment({
      ...secureProductionEnvironment,
      MAIL_USER: 'your-account@gmail.com',
    })).toThrow(/MAIL_USER/);
    expect(() => parseEnvironment({
      ...secureProductionEnvironment,
      MAIL_PASS: 'your-gmail-app-password',
    })).toThrow(/MAIL_PASS/);
  });

  it('accepts explicit production settings and keeps development defaults usable', () => {
    expect(parseEnvironment(secureProductionEnvironment).NODE_ENV).toBe('production');
    expect(parseEnvironment({ NODE_ENV: 'development' }).ADMIN_PASSWORD).toBe('Admin#12345');
    expect(parseEnvironment({ NODE_ENV: 'development' }).TRUST_PROXY_HOPS).toBe(0);
  });
});
