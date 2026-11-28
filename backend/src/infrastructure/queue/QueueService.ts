import { Queue, type ConnectionOptions } from 'bullmq';
import { inject, injectable } from 'tsyringe';

export const INTEGRITY_QUEUE = 'document-integrity';
export const AUDIT_QUEUE = 'audit-verification';

@injectable()
export class QueueService {
  private readonly integrityQueue: Queue;
  private readonly auditQueue: Queue;

  constructor(@inject('RedisConnection') connection: ConnectionOptions) {
    this.integrityQueue = new Queue(INTEGRITY_QUEUE, { connection });
    this.auditQueue = new Queue(AUDIT_QUEUE, { connection });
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
    await this.integrityQueue.close();
    await this.auditQueue.close();
  }
}
