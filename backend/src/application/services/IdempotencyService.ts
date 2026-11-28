import { inject, injectable } from 'tsyringe';
import type { IIdempotencyRepository } from '../../domain/repositories';
import { BadRequestError, ConflictError } from '../../shared/errors';

const KEY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const RETENTION_MS = 24 * 60 * 60 * 1000;

export interface IdempotentResult<T> {
  statusCode: number;
  body: T;
  replayed: boolean;
}

@injectable()
export class IdempotencyService {
  constructor(
    @inject('IIdempotencyRepository') private readonly repository: IIdempotencyRepository,
  ) {}

  async run<T>(
    userId: string,
    key: string | undefined,
    requestHash: string,
    handler: () => Promise<{ statusCode: number; body: T }>,
  ): Promise<IdempotentResult<T>> {
    if (!key || !KEY_PATTERN.test(key)) {
      throw new BadRequestError(
        'A valid Idempotency-Key header (8-128 chars: letters, digits, . _ : -) is required',
      );
    }

    const existing = await this.repository.find(userId, key);
    if (existing) {
      return this.replay<T>(existing.requestHash, requestHash, existing.statusCode, existing.responseBody);
    }

    const expiresAt = new Date(Date.now() + RETENTION_MS);
    const inserted = await this.repository.tryInsert(userId, key, requestHash, expiresAt);
    if (!inserted) {
      const concurrent = await this.repository.find(userId, key);
      if (!concurrent) {
        throw new ConflictError('Could not reserve idempotency key; retry the request');
      }
      return this.replay<T>(
        concurrent.requestHash,
        requestHash,
        concurrent.statusCode,
        concurrent.responseBody,
      );
    }

    try {
      const result = await handler();
      await this.repository.complete(userId, key, result.statusCode, result.body);
      return { ...result, replayed: false };
    } catch (error) {
      // Allow the client to retry with the same key after a failed attempt.
      await this.repository.remove(userId, key);
      throw error;
    }
  }

  private replay<T>(
    storedHash: string,
    requestHash: string,
    statusCode: number | null,
    responseBody: unknown,
  ): IdempotentResult<T> {
    if (storedHash !== requestHash) {
      throw new ConflictError(
        'This Idempotency-Key was already used with a different request payload',
      );
    }
    if (statusCode === null) {
      throw new ConflictError('A request with this Idempotency-Key is still in progress');
    }
    return { statusCode, body: responseBody as T, replayed: true };
  }
}
