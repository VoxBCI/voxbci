import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Store } from '../repositories.js';
import { createPostgresChatsRepo, createPostgresMessagesRepo } from './chats.js';
import { migratePostgres } from './migrate.js';
import { createPostgresPresenceRepo } from './presence.js';
import { createPostgresRefreshTokensRepo } from './refresh-tokens.js';
import * as schema from './schema.js';
import { DEFAULT_DEVICES, createPostgresDevicesRepo, createPostgresIntentsRepo, createPostgresSessionsRepo } from './telemetry.js';
import { createPostgresUsersRepo } from './users.js';

export async function createPostgresStore(databaseUrl: string): Promise<Store & { close(): Promise<void> }> {
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined,
  });

  await migratePostgres(pool);
  const db = drizzle(pool, { schema });

  const devices = createPostgresDevicesRepo(db);
  for (const device of DEFAULT_DEVICES) {
    await devices.upsert(device);
  }

  return {
    users: createPostgresUsersRepo(db),
    refreshTokens: createPostgresRefreshTokensRepo(db),
    presence: createPostgresPresenceRepo(db),
    chats: createPostgresChatsRepo(db),
    messages: createPostgresMessagesRepo(db),
    devices,
    sessions: createPostgresSessionsRepo(db),
    intents: createPostgresIntentsRepo(db),
    async flush() {
      // No-op for Postgres; writes are committed immediately.
    },
    async close() {
      await pool.end();
    },
  };
}
