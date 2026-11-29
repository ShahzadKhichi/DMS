import type Redis from 'ioredis';
import { inject, injectable } from 'tsyringe';

@injectable()
export class RedisService {
  constructor(@inject('Redis') private readonly client: Redis) {}

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async getAndDelete(key: string): Promise<string | null> {
    const value = await this.client.call('GETDEL', key);
    return typeof value === 'string' ? value : null;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.client.set(key, value, 'EX', ttlSeconds);
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  async exists(key: string): Promise<boolean> {
    return (await this.client.exists(key)) === 1;
  }

  async ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  async setDenylist(jti: string, ttlSeconds: number): Promise<void> {
    if (ttlSeconds > 0) {
      await this.client.set(`denylist:jti:${jti}`, '1', 'EX', ttlSeconds);
    }
  }

  async isDenylisted(jti: string): Promise<boolean> {
    return (await this.client.exists(`denylist:jti:${jti}`)) === 1;
  }

  async flushDb(): Promise<void> {
    await this.client.flushdb();
  }

  async ping(): Promise<string> {
    return this.client.ping();
  }

  async close(): Promise<void> {
    await this.client.quit();
  }
}
