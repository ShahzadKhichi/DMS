import 'reflect-metadata';
import Redis from 'ioredis';
import { Pool } from 'pg';
import { container } from 'tsyringe';
import { AdminService } from './services/AdminService';
import { AuditService } from './services/AuditService';
import { AuthService } from './services/AuthService';
import { DocumentService } from './services/DocumentService';
import { IdempotencyService } from './services/IdempotencyService';
import { IntegrityService } from './services/IntegrityService';
import { PermissionService } from './services/PermissionService';
import { ShareService } from './services/ShareService';
import { UserService } from './services/UserService';
import { env, isTest } from './config';
import { redisConnectionFromUrl } from './infrastructure/cache/redisConnection';
import { RedisService } from './infrastructure/cache/RedisService';
import { CryptoService } from './infrastructure/crypto/CryptoService';
import { PasswordService } from './infrastructure/crypto/PasswordService';
import { SmtpEmailService, type IEmailService } from './infrastructure/email/EmailService';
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
import { AppDataSource } from './config/data-source';
import { AdminController } from './controller/AdminController';
import { AuthController } from './controller/AuthController';
import { DocumentController } from './controller/DocumentController';
import { ShareController } from './controller/ShareController';
import { UserController } from './controller/UserController';

container.register('DataSource', { useValue: AppDataSource });

if (isTest) {
  container.register('Pool', {
    useFactory: () =>
      new Pool({
        connectionString: env.DATABASE_URL,
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
      }),
  });
}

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
container.registerSingleton<IEmailService>('IEmailService', SmtpEmailService);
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
