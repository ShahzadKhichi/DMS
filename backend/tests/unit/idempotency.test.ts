import type {
  IdempotencyRecord,
  IIdempotencyRepository,
} from '../../src/domain/repositories';
import { IdempotencyService } from '../../src/application/services/IdempotencyService';
import { BadRequestError, ConflictError } from '../../src/shared/errors';

class InMemoryIdempotencyRepository implements IIdempotencyRepository {
  private readonly records = new Map<string, IdempotencyRecord>();

  private key(userId: string, key: string): string {
    return `${userId}:${key}`;
  }

  async find(userId: string, key: string): Promise<IdempotencyRecord | null> {
    const record = this.records.get(this.key(userId, key));
    if (!record || record.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    return record;
  }

  async tryInsert(
    userId: string,
    key: string,
    requestHash: string,
    expiresAt: Date,
  ): Promise<boolean> {
    if (this.records.has(this.key(userId, key))) {
      return false;
    }
    this.records.set(this.key(userId, key), {
      userId,
      key,
      requestHash,
      statusCode: null,
      responseBody: null,
      expiresAt,
    });
    return true;
  }

  async complete(
    userId: string,
    key: string,
    statusCode: number,
    responseBody: unknown,
  ): Promise<void> {
    const record = this.records.get(this.key(userId, key));
    if (record) {
      record.statusCode = statusCode;
      record.responseBody = responseBody;
    }
  }

  async remove(userId: string, key: string): Promise<void> {
    this.records.delete(this.key(userId, key));
  }

  async deleteExpired(): Promise<void> {
    for (const [key, record] of this.records) {
      if (record.expiresAt.getTime() <= Date.now()) {
        this.records.delete(key);
      }
    }
  }
}

describe('IdempotencyService', () => {
  const userId = 'user-1';
  const key = 'idem-key-12345';
  const requestHash = 'a'.repeat(64);

  it('executes a handler once and replays the stored response', async () => {
    const service = new IdempotencyService(new InMemoryIdempotencyRepository());
    const handler = jest.fn(async () => ({ statusCode: 201, body: { id: 'doc-1' } }));

    const first = await service.run(userId, key, requestHash, handler);
    const second = await service.run(userId, key, requestHash, handler);

    expect(first).toEqual({ statusCode: 201, body: { id: 'doc-1' }, replayed: false });
    expect(second).toEqual({ statusCode: 201, body: { id: 'doc-1' }, replayed: true });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('rejects reuse of a key with a different request payload', async () => {
    const service = new IdempotencyService(new InMemoryIdempotencyRepository());
    await service.run(userId, key, requestHash, async () => ({ statusCode: 201, body: {} }));

    await expect(
      service.run(userId, key, 'b'.repeat(64), async () => ({ statusCode: 201, body: {} })),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('requires a well-formed idempotency key', async () => {
    const service = new IdempotencyService(new InMemoryIdempotencyRepository());
    await expect(
      service.run(userId, 'short', requestHash, async () => ({ statusCode: 201, body: {} })),
    ).rejects.toBeInstanceOf(BadRequestError);
  });

  it('releases the key when the handler fails so the client can retry', async () => {
    const service = new IdempotencyService(new InMemoryIdempotencyRepository());
    const handler = jest
      .fn()
      .mockRejectedValueOnce(new Error('transient failure'))
      .mockResolvedValueOnce({ statusCode: 201, body: { ok: true } });

    await expect(service.run(userId, key, requestHash, handler)).rejects.toThrow('transient failure');
    const retry = await service.run(userId, key, requestHash, handler);

    expect(retry.replayed).toBe(false);
    expect(retry.body).toEqual({ ok: true });
  });
});
