import { Router, type RequestHandler } from 'express';
import { container } from 'tsyringe';
import type { DataSource } from 'typeorm';
import { AdminController } from '../controller/AdminController';
import { AuthController } from '../controller/AuthController';
import { DocumentController } from '../controller/DocumentController';
import { ShareController } from '../controller/ShareController';
import { UserController } from '../controller/UserController';
import { RedisService } from '../infrastructure/cache/RedisService';
import { asyncHandler } from '../shared/asyncHandler';
import { authenticate, requireAdmin } from '../middleware/auth';
import { apiRateLimiter, authRateLimiter } from '../middleware/rateLimits';
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin';
import { uploadSingleFile } from '../middleware/upload';

const healthHandler: RequestHandler = (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
};

const readinessHandler = asyncHandler(async (_req, res) => {
  const dataSource = container.resolve<DataSource>('DataSource');
  const redis = container.resolve(RedisService);
  await dataSource.query('SELECT 1');
  await redis.ping();
  res.json({ status: 'ready' });
});

export function createApiRouter(): Router {
  const router = Router();
  const auth = container.resolve(AuthController);
  const documents = container.resolve(DocumentController);
  const shares = container.resolve(ShareController);
  const users = container.resolve(UserController);
  const admin = container.resolve(AdminController);

  router.get('/health', healthHandler);
  router.get('/health/ready', readinessHandler);

  router.post('/auth/register', authRateLimiter, requireTrustedOrigin, auth.register);
  router.post('/auth/register/verify', authRateLimiter, requireTrustedOrigin, auth.verifyRegistration);
  router.post('/auth/login', authRateLimiter, requireTrustedOrigin, auth.login);
  router.post('/auth/password/forgot', authRateLimiter, requireTrustedOrigin, auth.requestPasswordReset);
  router.post('/auth/password/verify', authRateLimiter, requireTrustedOrigin, auth.verifyPasswordReset);
  router.post('/auth/password/reset', authRateLimiter, requireTrustedOrigin, auth.resetPassword);
  router.post('/auth/refresh', authRateLimiter, requireTrustedOrigin, auth.refresh);
  router.post('/auth/logout', authenticate, requireTrustedOrigin, auth.logout);
  router.get('/auth/me', authenticate, auth.me);

  router.get('/documents/shared-with-me', authenticate, apiRateLimiter, shares.listSharedWithMe);
  router.post('/documents', authenticate, apiRateLimiter, uploadSingleFile, documents.upload);
  router.get('/documents', authenticate, apiRateLimiter, documents.list);
  router.get('/documents/:id', authenticate, apiRateLimiter, documents.get);
  router.get('/documents/:id/download', authenticate, apiRateLimiter, documents.download);
  router.patch('/documents/:id', authenticate, apiRateLimiter, documents.update);
  router.delete('/documents/:id', authenticate, apiRateLimiter, documents.remove);
  router.post('/documents/:id/verify', authenticate, apiRateLimiter, documents.verify);
  router.get('/documents/:id/audit', authenticate, apiRateLimiter, documents.auditTrail);
  router.post('/documents/:id/shares', authenticate, apiRateLimiter, shares.create);
  router.get('/documents/:id/shares', authenticate, apiRateLimiter, shares.list);
  router.delete('/documents/:id/shares/:shareId', authenticate, apiRateLimiter, shares.revoke);

  router.get('/users/lookup', authenticate, apiRateLimiter, users.lookup);

  router.get('/admin/users', authenticate, requireAdmin, apiRateLimiter, admin.listUsers);
  router.patch('/admin/users/:id/status', authenticate, requireAdmin, apiRateLimiter, admin.setUserStatus);
  router.get('/admin/audit', authenticate, requireAdmin, apiRateLimiter, admin.listAudit);
  router.post('/admin/audit/verify', authenticate, requireAdmin, apiRateLimiter, admin.verifyAudit);
  router.get('/admin/stats', authenticate, requireAdmin, apiRateLimiter, admin.stats);

  return router;
}
