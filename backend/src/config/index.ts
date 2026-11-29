import 'dotenv/config';
import { z } from 'zod';

const base64Key32 = z
  .string()
  .refine((value) => {
    try {
      const decoded = Buffer.from(value, 'base64');
      return decoded.length === 32 && decoded.toString('base64') === value;
    } catch {
      return false;
    }
  }, 'must be a base64-encoded 32-byte key');

const DEVELOPMENT_JWT_SECRET = 'dev-jwt-secret-change-me-0123456789abcdef0123456789abcdef';
const DEVELOPMENT_MASTER_KEY = 'PjXuLRaHrf8+2eqWln3ZzUDeNFA/lbPcvH0+Z1gG9kA=';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1).default('postgres://dms:dms_password@localhost:5432/dms'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379/0'),
  JWT_SECRET: z.string().min(32).default(DEVELOPMENT_JWT_SECRET),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  MASTER_KEY_BASE64: base64Key32.default(DEVELOPMENT_MASTER_KEY),
  STORAGE_DIR: z.string().min(1).default('./storage/documents'),
  MAX_FILE_SIZE_MB: z.coerce.number().int().min(1).max(100).default(20),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  ADMIN_EMAIL: z.string().email().default('admin@dms.local'),
  ADMIN_USERNAME: z.string().min(3).default('admin'),
  ADMIN_PASSWORD: z.string().min(10).default('Admin#12345'),
  MAIL_HOST: z.string().min(1).optional(),
  MAIL_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  MAIL_USER: z.string().min(1).optional(),
  MAIL_PASS: z.string().min(1).optional(),
  MAIL_FROM: z.string().min(1).optional(),
}).superRefine((config, context) => {
  if (config.NODE_ENV !== 'production') return;

  const requireProductionValue = (
    condition: boolean,
    key: keyof typeof config,
    message: string,
  ) => {
    if (!condition) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key],
        message,
      });
    }
  };

  requireProductionValue(
    config.JWT_SECRET !== DEVELOPMENT_JWT_SECRET,
    'JWT_SECRET',
    'must be replaced with a unique production secret',
  );
  requireProductionValue(
    config.MASTER_KEY_BASE64 !== DEVELOPMENT_MASTER_KEY,
    'MASTER_KEY_BASE64',
    'must be replaced with a unique production key',
  );
  requireProductionValue(
    config.ADMIN_PASSWORD !== 'Admin#12345',
    'ADMIN_PASSWORD',
    'must be replaced with a unique production password',
  );
  requireProductionValue(
    config.ADMIN_EMAIL !== 'admin@dms.local',
    'ADMIN_EMAIL',
    'must be changed from the development administrator',
  );
  requireProductionValue(
    config.ADMIN_USERNAME !== 'admin',
    'ADMIN_USERNAME',
    'must be changed from the development administrator',
  );
  requireProductionValue(
    !config.DATABASE_URL.includes('dms_password'),
    'DATABASE_URL',
    'must not use the published development database password',
  );
  requireProductionValue(
    Boolean(config.MAIL_HOST),
    'MAIL_HOST',
    'is required in production for account verification and recovery',
  );
  requireProductionValue(
    Boolean(config.MAIL_USER),
    'MAIL_USER',
    'is required in production for account verification and recovery',
  );
  requireProductionValue(
    config.MAIL_USER !== 'your-account@gmail.com',
    'MAIL_USER',
    'must not use the example SMTP address in production',
  );
  requireProductionValue(
    Boolean(config.MAIL_PASS) && config.MAIL_PASS !== 'your-gmail-app-password',
    'MAIL_PASS',
    'must contain a real SMTP credential in production',
  );

  let isSecureOrigin = false;
  try {
    const origin = new URL(config.CORS_ORIGIN);
    isSecureOrigin = origin.protocol === 'https:' && origin.origin === config.CORS_ORIGIN;
  } catch {
    isSecureOrigin = false;
  }
  requireProductionValue(
    isSecureOrigin,
    'CORS_ORIGIN',
    'must be a valid HTTPS origin without a path in production',
  );
});

export type Environment = z.infer<typeof envSchema>;

export function parseEnvironment(source: NodeJS.ProcessEnv = process.env): Environment {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'environment'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

function loadEnvironment(): Environment {
  try {
    return parseEnvironment();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error instanceof Error ? error.message : 'Invalid environment configuration');
    process.exit(1);
  }
}

export const env = loadEnvironment();
export const isTest = env.NODE_ENV === 'test';
export const isProduction = env.NODE_ENV === 'production';
export const MAX_FILE_SIZE_BYTES = env.MAX_FILE_SIZE_MB * 1024 * 1024;
