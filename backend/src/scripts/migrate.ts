import 'reflect-metadata';
import type { Pool } from 'pg';
import { container } from '../container';
import { RedisService } from '../infrastructure/cache/RedisService';
import { runMigrations } from '../infrastructure/db/migrate';

async function main(): Promise<void> {
  const pool = container.resolve<Pool>('Pool');
  await runMigrations(pool);
  await pool.end();
  await container.resolve(RedisService).close();
  // eslint-disable-next-line no-console
  console.log('Migrations applied');
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exit(1);
});
