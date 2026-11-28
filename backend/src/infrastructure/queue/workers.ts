import { Worker, type ConnectionOptions } from 'bullmq';
import { container } from '../../container';
import { AuditService } from '../../application/services/AuditService';
import { IntegrityService } from '../../application/services/IntegrityService';
import { logger } from '../../shared/logger';
import { SocketService } from '../websocket/SocketService';
import { AUDIT_QUEUE, INTEGRITY_QUEUE } from './QueueService';

export function startWorkers(): Worker[] {
  const connection = container.resolve<ConnectionOptions>('RedisConnection');
  const integrity = container.resolve(IntegrityService);
  const audit = container.resolve(AuditService);
  const socket = container.resolve(SocketService);

  const integrityWorker = new Worker(
    INTEGRITY_QUEUE,
    async (job) => {
      if (job.name !== 'verify-document') {
        return null;
      }
      const result = await integrity.verifyDocument(job.data.documentId, 'scheduled');
      return result;
    },
    { connection },
  );

  const auditWorker = new Worker(
    AUDIT_QUEUE,
    async () => {
      const result = await audit.verifyChain();
      if (!result.valid) {
        logger.error({ result }, 'Scheduled audit hash-chain verification failed');
        socket.notifyAdmins('audit.integrity_alert', result);
      }
      return result;
    },
    { connection },
  );

  integrityWorker.on('failed', (job, error) => {
    logger.error({ jobId: job?.id, err: error }, 'Integrity verification job failed');
  });
  auditWorker.on('failed', (job, error) => {
    logger.error({ jobId: job?.id, err: error }, 'Audit verification job failed');
  });

  return [integrityWorker, auditWorker];
}
