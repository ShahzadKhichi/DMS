import { Queue, type ConnectionOptions } from 'bullmq';
import { inject, injectable } from 'tsyringe';
import { CryptoService, type SealedSecret } from '../crypto/CryptoService';
import type { EmailPurpose } from '../email/EmailService';
import { logger } from '../../config/logger';
import { ServiceUnavailableError } from '../../shared/errors';

export const INTEGRITY_QUEUE = 'document-integrity';
export const AUDIT_QUEUE = 'audit-verification';
export const AUTH_EMAIL_QUEUE = 'auth-email';

export interface OtpEmailJobData {
  to: string;
  purpose: EmailPurpose;
  encryptedCode: SealedSecret;
}

@injectable()
export class QueueService {
  private readonly integrityQueue: Queue;
  private readonly auditQueue: Queue;
  private readonly authEmailQueue: Queue<OtpEmailJobData>;

  constructor(
    @inject('RedisConnection') connection: ConnectionOptions,
    @inject(CryptoService) private readonly crypto: CryptoService,
  ) {
    this.integrityQueue = new Queue(INTEGRITY_QUEUE, { connection });
    this.auditQueue = new Queue(AUDIT_QUEUE, { connection });
    this.authEmailQueue = new Queue<OtpEmailJobData>(AUTH_EMAIL_QUEUE, { connection });
  }

  async enqueueOtpEmail(to: string, code: string, purpose: EmailPurpose): Promise<void> {
    try {
      await this.authEmailQueue.add(
        'send-otp',
        { to, purpose, encryptedCode: this.crypto.sealSecret(code) },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 100,
          removeOnFail: 100,
        },
      );
    } catch (error) {
      logger.error({ err: error, purpose }, 'Could not queue authentication email');
      throw new ServiceUnavailableError('Email delivery is temporarily unavailable');
    }
  }

  async enqueueIntegrityCheck(documentId: string): Promise<void> {
    await this.integrityQueue.add(
      'verify-document',
      { documentId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    );
  }

  async enqueueAuditVerification(): Promise<void> {
    await this.auditQueue.add(
      'verify-chain',
      {},
      { removeOnComplete: 100, removeOnFail: 100 },
    );
  }

  async scheduleAuditVerification(): Promise<void> {
    await this.auditQueue.add(
      'verify-chain',
      {},
      {
        repeat: { every: 10 * 60 * 1000 },
        jobId: 'scheduled-audit-chain-verification',
        removeOnComplete: 10,
        removeOnFail: 10,
      },
    );
  }

  async close(): Promise<void> {
    await Promise.all([
      this.integrityQueue.close(),
      this.auditQueue.close(),
      this.authEmailQueue.close(),
    ]);
  }
}
