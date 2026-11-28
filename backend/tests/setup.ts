process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://dms:dms_password@localhost:5432/dms_test';
process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? 'redis://localhost:6379/1';
process.env.JWT_SECRET = 'test-jwt-secret-0123456789abcdef0123456789abcdef';
process.env.ACCESS_TOKEN_TTL_SECONDS = '900';
process.env.REFRESH_TOKEN_TTL_DAYS = '7';
process.env.BCRYPT_ROUNDS = '10';
process.env.MASTER_KEY_BASE64 = 'PjXuLRaHrf8+2eqWln3ZzUDeNFA/lbPcvH0+Z1gG9kA=';
process.env.STORAGE_DIR = './storage/test-documents';
process.env.MAX_FILE_SIZE_MB = '5';
process.env.ADMIN_EMAIL = 'admin@dms.local';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'Admin#12345';

import 'reflect-metadata';
