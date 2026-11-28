import { promises as fs } from 'fs';
import path from 'path';
import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { container } from 'tsyringe';
import { AuthService } from '../../src/application/services/AuthService';
import { createApp } from '../../src/app';
import '../../src/container';
import { env } from '../../src/config/env';
import { RedisService } from '../../src/infrastructure/cache/RedisService';
import { runMigrations } from '../../src/infrastructure/db/migrate';

export interface TestContext {
  app: Express;
  pool: Pool;
  redis: RedisService;
}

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

  const storageDir = path.resolve(process.cwd(), env.STORAGE_DIR);
  await fs.rm(storageDir, { recursive: true, force: true });
}

export async function setupTestContext(): Promise<TestContext> {
  const pool = container.resolve<Pool>('Pool');
  await runMigrations(pool);
  await resetState();
  await container.resolve(AuthService).ensureAdmin();
  return {
    app: createApp(),
    pool,
    redis: container.resolve(RedisService),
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

  const response = await request(app).post('/api/auth/register').send({ email, username, password });
  if (response.status !== 201) {
    throw new Error(`Registration failed (${response.status}): ${JSON.stringify(response.body)}`);
  }
  return {
    id: response.body.user.id,
    email: response.body.user.email,
    username: response.body.user.username,
    accessToken: response.body.accessToken,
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
