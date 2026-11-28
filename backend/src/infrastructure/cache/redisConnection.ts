import type { ConnectionOptions } from 'bullmq';

/**
 * BullMQ requires `maxRetriesPerRequest: null` so blocking commands are not
 * aborted by ioredis when a worker is idle.
 */
export function redisConnectionFromUrl(url: string): ConnectionOptions {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    db: parsed.pathname && parsed.pathname !== '/' ? Number(parsed.pathname.replace('/', '')) : 0,
    maxRetriesPerRequest: null,
  };
}
