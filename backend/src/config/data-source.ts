import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { env } from './index';
import {
  AuditLogSchema,
  DocumentEntity,
  DocumentPermissionEntity,
  IdempotencySchema,
  RefreshTokenSchema,
  UserEntity,
} from '../infrastructure/db/entities';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: env.DATABASE_URL,
  entities: [
    UserEntity,
    DocumentEntity,
    DocumentPermissionEntity,
    RefreshTokenSchema,
    AuditLogSchema,
    IdempotencySchema,
  ],
  synchronize: false,
  logging: false,
  extra: {
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  },
});
