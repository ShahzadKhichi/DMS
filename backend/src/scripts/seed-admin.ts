import 'reflect-metadata';
import type { DataSource } from 'typeorm';
import { AuthService } from '../services/AuthService';
import { container } from '../container';
import { RedisService } from '../infrastructure/cache/RedisService';
import { runMigrations } from '../migrations/runner';

async function main(): Promise<void> {
  const dataSource = container.resolve<DataSource>('DataSource');
  await runMigrations(dataSource);
  await container.resolve(AuthService).ensureAdmin();
  await dataSource.destroy();
  await container.resolve(RedisService).close();
  // eslint-disable-next-line no-console
  console.log('Administrator ensured');
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exit(1);
});
