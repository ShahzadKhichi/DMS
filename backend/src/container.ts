import 'reflect-metadata';
import Redis from 'ioredis';
import { Pool } from 'pg';
import { container } from 'tsyringe';
import { AdminService } from './application/services/AdminService';
import { AuditService } from './application/services/AuditService';
import { AuthService } from './application/services/AuthService';
import { DocumentService } from './application/services/DocumentService';
import { IdempotencyService } from './application/services/IdempotencyService';
import { IntegrityService } from './application/services/IntegrityService';
import { PermissionService } from './application/services/PermissionService';
import { ShareService } from './application/services/ShareService';
import { UserService } from './application/services/UserService';
import { env } from './config/env';
import { redisConnectionFromUrl } from './infrastructure/cache/redisConnection';
import { RedisService } from './infrastructure/cache/RedisService';
import { CryptoService } from './infrastructure/crypto/CryptoService';
import { PasswordService } from './infrastructure/crypto/PasswordService';
import { PostgresAuditRepository } from './infrastructure/db/repositories/PostgresAuditRepository';
import { PostgresDocumentRepository } from './infrastructure/db/repositories/PostgresDocumentRepository';
import { PostgresIdempotencyRepository } from './infrastructure/db/repositories/PostgresIdempotencyRepository';
import { PostgresPermissionRepository } from './infrastructure/db/repositories/PostgresPermissionRepository';
import { PostgresRefreshTokenRepository } from './infrastructure/db/repositories/PostgresRefreshTokenRepository';
import { PostgresUserRepository } from './infrastructure/db/repositories/PostgresUserRepository';
import { QueueService } from './infrastructure/queue/QueueService';
import { TokenService } from './infrastructure/security/TokenService';
import { LocalStorageService } from './infrastructure/storage/LocalStorageService';
import { SocketService } from './infrastructure/websocket/SocketService';
import { AdminController } from './interfaces/http/controllers/AdminController';
import { AuthController } from './interfaces/http/controllers/AuthController';
import { DocumentController } from './interfaces/http/controllers/DocumentController';
import { ShareController } from './interfaces/http/controllers/ShareController';
import { UserController } from './interfaces/http/controllers/UserController';

container.register('Pool', {
  useFactory: () =>
    new Pool({
      connectionString: env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    }),
});

container.register('Redis', {
  useFactory: () =>
    new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    }),
});

container.register('RedisConnection', { useValue: redisConnectionFromUrl(env.REDIS_URL) });

container.registerSingleton('IUserRepository', PostgresUserRepository);
container.registerSingleton('IRefreshTokenRepository', PostgresRefreshTokenRepository);
container.registerSingleton('IDocumentRepository', PostgresDocumentRepository);
container.registerSingleton('IPermissionRepository', PostgresPermissionRepository);
container.registerSingleton('IAuditRepository', PostgresAuditRepository);
container.registerSingleton('IIdempotencyRepository', PostgresIdempotencyRepository);

container.registerSingleton(CryptoService);
container.registerSingleton(PasswordService);
container.registerSingleton(TokenService);
container.registerSingleton(RedisService);
container.registerSingleton(LocalStorageService);
container.registerSingleton(SocketService);
container.registerSingleton(QueueService);

container.registerSingleton(AuditService);
container.registerSingleton(PermissionService);
container.registerSingleton(IntegrityService);
container.registerSingleton(IdempotencyService);
container.registerSingleton(DocumentService);
container.registerSingleton(ShareService);
container.registerSingleton(AuthService);
container.registerSingleton(UserService);
container.registerSingleton(AdminService);

container.registerSingleton(AuthController);
container.registerSingleton(DocumentController);
container.registerSingleton(ShareController);
container.registerSingleton(UserController);
container.registerSingleton(AdminController);

export { container };
