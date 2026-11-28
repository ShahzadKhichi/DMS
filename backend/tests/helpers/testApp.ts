import { promises as fs } from 'fs';
import path from 'path';
import type { Express } from 'express';
import type { Pool } from 'pg';
import type { DataSource } from 'typeorm';
import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/services/AuthService';
import { createApp } from '../../src/app';
import '../../src/container';
import { env } from '../../src/config';
import { RedisService } from '../../src/infrastructure/cache/RedisService';
import type { EmailPurpose, IEmailService } from '../../src/infrastructure/email/EmailService';
import { QueueService } from '../../src/infrastructure/queue/QueueService';
import { runMigrations } from '../../src/migrations/runner';

export class TestEmailService implements IEmailService {
  private readonly messages: Array<{ to: string; code: string; purpose: EmailPurpose }> = [];

  async sendOtp(to: string, code: string, purpose: EmailPurpose): Promise<void> {
    this.messages.push({ to, code, purpose });
  }

  latestCode(to: string, purpose: EmailPurpose): string {
    const message = [...this.messages]
      .reverse()
      .find((item) => item.to === to && item.purpose === purpose);
    if (!message) {
      throw new Error(`No ${purpose} OTP was sent to ${to}`);
    }
    return message.code;
  }

  clear(): void {
    this.messages.length = 0;
  }
}

export interface TestContext {
  app: Express;
  pool: Pool;
  redis: RedisService;
  email: TestEmailService;
  close(): Promise<void>;
}

let testEmail: TestEmailService | null = null;

export async function resetState(): Promise<void> {
  const pool = container.resolve<Pool>('Pool');
  await pool.query('ALTER TABLE audit_logs DISABLE TRIGGER USER');
  await pool.query(
    `TRUNCATE audit_logs, idempotency_keys, document_permissions, documents, refresh_tokens, users
     RESTART IDENTITY CASCADE`,
  );
  await pool.query('ALTER TABLE audit_logs ENABLE TRIGGER USER');

  const redis = container.resolve(RedisService);
  await redis.flushDb();
  testEmail?.clear();

  const storageDir = path.resolve(process.cwd(), env.STORAGE_DIR);
  await fs.rm(storageDir, { recursive: true, force: true });
}

export async function setupTestContext(): Promise<TestContext> {
  testEmail = new TestEmailService();
  container.registerInstance<IEmailService>('IEmailService', testEmail);
  const pool = container.resolve<Pool>('Pool');
  const dataSource = container.resolve<DataSource>('DataSource');
  await runMigrations(dataSource);
  await resetState();
  await container.resolve(AuthService).ensureAdmin();
  const redis = container.resolve(RedisService);
  return {
    app: createApp(),
    pool,
    redis,
    email: testEmail,
    close: async () => {
      await Promise.all([
        pool.end(),
        dataSource.isInitialized ? dataSource.destroy() : Promise.resolve(),
        redis.close(),
        container.resolve(QueueService).close(),
      ]);
    },
  };
}

export interface TestUser {
  id: string;
  email: string;
  username: string;
  accessToken: string;
}

export async function registerUser(
  app: Express,
  overrides: Partial<{ email: string; username: string; password: string }> = {},
): Promise<TestUser> {
  const suffix = Math.random().toString(36).slice(2, 10);
  const email = overrides.email ?? `user_${suffix}@test.local`;
  const username = overrides.username ?? `user_${suffix}`;
  const password = overrides.password ?? 'Password12345';

  const started = await request(app).post('/api/auth/register').send({ email, username, password });
  if (started.status !== 202) {
    throw new Error(`Registration start failed (${started.status}): ${JSON.stringify(started.body)}`);
  }
  const verification = await request(app)
    .post('/api/auth/register/verify')
    .send({ email, code: testEmail!.latestCode(email, 'registration') });
  if (verification.status !== 201) {
    throw new Error(`Registration verification failed (${verification.status}): ${JSON.stringify(verification.body)}`);
  }
  return {
    id: verification.body.user.id,
    email: verification.body.user.email,
    username: verification.body.user.username,
    accessToken: verification.body.accessToken,
  };
}

export function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export interface UploadOptions {
  title?: string;
  filename?: string;
  contentType?: string;
  content?: Buffer | string;
  idempotencyKey?: string;
}

export function uploadDocument(
  app: Express,
  token: string,
  options: UploadOptions = {},
) {
  const content = options.content ?? '%PDF-1.4\n% secure dms test document\n%%EOF\n';
  const req = request(app)
    .post('/api/documents')
    .set(bearer(token))
    .set('Idempotency-Key', options.idempotencyKey ?? `upload-${Date.now()}-${Math.random()}`);
  return req
    .field('title', options.title ?? 'Test document')
    .attach('file', Buffer.isBuffer(content) ? content : Buffer.from(content), {
      filename: options.filename ?? 'test.pdf',
      contentType: options.contentType ?? 'application/pdf',
    });
}

export async function shareDocument(
  app: Express,
  ownerToken: string,
  documentId: string,
  granteeEmail: string,
  permission: 'viewer' | 'editor' = 'viewer',
) {
  return request(app)
    .post(`/api/documents/${documentId}/shares`)
    .set(bearer(ownerToken))
    .set('Idempotency-Key', `share-${Date.now()}-${Math.random()}`)
    .send({ granteeEmail, permission });
}
