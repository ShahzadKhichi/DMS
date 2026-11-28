import 'reflect-metadata';
import type { DataSource } from 'typeorm';
import { container } from '../container';
import { RedisService } from '../infrastructure/cache/RedisService';
import { runMigrations } from '../migrations/runner';

async function main(): Promise<void> {
  const dataSource = container.resolve<DataSource>('DataSource');
  await runMigrations(dataSource);
  await dataSource.destroy();
  await container.resolve(RedisService).close();
  // eslint-disable-next-line no-console
  console.log('Migrations applied');
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exit(1);
});
