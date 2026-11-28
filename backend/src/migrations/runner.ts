import type { DataSource } from 'typeorm';
import { logger } from '../config/logger';
import { migrations } from './index';

export async function runMigrations(dataSource: DataSource): Promise<void> {
  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }

  const runner = dataSource.createQueryRunner();
  await runner.connect();
  try {
    await runner.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    for (const migration of migrations) {
      const applied = await runner.query(
        'SELECT id FROM schema_migrations WHERE id = $1',
        [migration.id],
      ) as Array<{ id: string }>;
      if (applied.length > 0) continue;

      await runner.startTransaction();
      try {
        await runner.query(migration.sql);
        await runner.query('INSERT INTO schema_migrations (id) VALUES ($1)', [migration.id]);
        await runner.commitTransaction();
        logger.info({ migration: migration.id }, 'Migration applied');
      } catch (error) {
        await runner.rollbackTransaction();
        throw error;
      }
    }
  } finally {
    await runner.release();
  }
}
