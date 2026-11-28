import pino from 'pino';
import { env, isProduction } from '../config/env';

export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: 'secure-dms-api', env: env.NODE_ENV },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'password',
      '*.password',
      '*.passwordHash',
      '*.refreshToken',
      '*.accessToken',
      '*.privateKey',
      '*.encryptedPrivateKey',
      '*.wrappedDek',
      '*.dek',
    ],
    censor: '[REDACTED]',
  },
  transport: !isProduction && env.NODE_ENV !== 'test' && env.LOG_LEVEL !== 'silent'
    ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname,service,env' } }
    : undefined,
});
