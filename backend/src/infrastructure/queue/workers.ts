import { Worker, type ConnectionOptions, type Job } from 'bullmq';
import { container } from '../../container';
import { AuditService } from '../../services/AuditService';
import { IntegrityService } from '../../services/IntegrityService';
import { CryptoService } from '../crypto/CryptoService';
import { type IEmailService } from '../email/EmailService';
import { logger } from '../../config/logger';
import { SocketService } from '../websocket/SocketService';
import { AUDIT_QUEUE, AUTH_EMAIL_QUEUE, INTEGRITY_QUEUE, type OtpEmailJobData } from './QueueService';

export async function processOtpEmailJob(
  job: Job<OtpEmailJobData>,
  email: IEmailService,
  crypto: CryptoService,
): Promise<void> {
  if (job.name !== 'send-otp') {
    throw new Error(`Unsupported authentication email job: ${job.name}`);
  }

  const code = crypto.openSecret(job.data.encryptedCode);
  await email.sendOtp(job.data.to, code, job.data.purpose);
}

export function startWorkers(): Worker[] {
  const connection = container.resolve<ConnectionOptions>('RedisConnection');
  const integrity = container.resolve(IntegrityService);
  const audit = container.resolve(AuditService);
  const socket = container.resolve(SocketService);
  const crypto = container.resolve(CryptoService);
  const email = container.resolve<IEmailService>('IEmailService');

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

  const authEmailWorker = new Worker<OtpEmailJobData>(
    AUTH_EMAIL_QUEUE,
    (job) => processOtpEmailJob(job, email, crypto),
    { connection, concurrency: 5 },
  );

  integrityWorker.on('failed', (job, error) => {
    logger.error({ jobId: job?.id, err: error }, 'Integrity verification job failed');
  });
  auditWorker.on('failed', (job, error) => {
    logger.error({ jobId: job?.id, err: error }, 'Audit verification job failed');
  });
  authEmailWorker.on('failed', (job, error) => {
    logger.error(
      { jobId: job?.id, purpose: job?.data.purpose, err: error },
      'Authentication email job failed',
    );
  });
  authEmailWorker.on('error', (error) => {
    logger.error({ err: error }, 'Authentication email worker error');
  });

  return [integrityWorker, auditWorker, authEmailWorker];
}
