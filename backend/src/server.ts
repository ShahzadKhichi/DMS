import 'reflect-metadata';
import http from 'http';
import type { Worker } from 'bullmq';
import type { DataSource } from 'typeorm';
import { AuthService } from './services/AuthService';
import { createApp } from './app';
import { container } from './container';
import { env } from './config';
import { RedisService } from './infrastructure/cache/RedisService';
import { runMigrations } from './migrations/runner';
import { QueueService } from './infrastructure/queue/QueueService';
import { startWorkers } from './infrastructure/queue/workers';
import { SocketService } from './infrastructure/websocket/SocketService';
import { logger } from './config/logger';

async function main(): Promise<void> {
  const dataSource = container.resolve<DataSource>('DataSource');
  await runMigrations(dataSource);
  await container.resolve(AuthService).ensureAdmin();

  const app = createApp();
  const server = http.createServer(app);

  container.resolve(SocketService).init(server);
  const workers = startWorkers();
  await container.resolve(QueueService).scheduleAuditVerification();

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Secure DMS API is listening');
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down');

    server.close();
    await Promise.allSettled(workers.map((worker: Worker) => worker.close()));
    await Promise.allSettled([container.resolve(QueueService).close()]);
    container.resolve(SocketService).close();
    await Promise.allSettled([
      container.resolve(RedisService).close(),
      dataSource.isInitialized ? dataSource.destroy() : Promise.resolve(),
    ]);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start Secure DMS API');
  process.exit(1);
});
