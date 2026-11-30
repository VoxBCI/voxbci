import { eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { newId } from '../../lib/ids.js';
import { nowIso } from '../../lib/time.js';
import type { UsersRepo } from '../repositories.js';
import { DEFAULT_SETTINGS, type NewUser, type User, type UserPatch } from '../types.js';
import * as schema from './schema.js';

export function createPostgresUsersRepo(db: NodePgDatabase<typeof schema>): UsersRepo {
  return {
    async create(input: NewUser) {
      const timestamp = nowIso();
      const user: User = {
        id: newId(),
        email: input.email,
        googleSub: input.googleSub ?? null,
        displayName: input.displayName,
        username: input.username,
        avatarUrl: null,
        headline: null,
        bio: null,
        settings: { ...DEFAULT_SETTINGS },
        devices: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await db.insert(schema.users).values(user);
      return user;
    },

    async findById(id) {
      const rows = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
      return (rows[0] as User | undefined) ?? null;
    },

    async findByEmail(email) {
      const rows = await db
        .select()
        .from(schema.users)
        .where(sql`lower(${schema.users.email}) = lower(${email})`)
        .limit(1);
      return (rows[0] as User | undefined) ?? null;
    },

    async findByUsername(username) {
      const rows = await db
        .select()
        .from(schema.users)
        .where(sql`lower(${schema.users.username}) = lower(${username})`)
        .limit(1);
      return (rows[0] as User | undefined) ?? null;
    },

    async findByGoogleSub(googleSub) {
      const rows = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.googleSub, googleSub))
        .limit(1);
      return (rows[0] as User | undefined) ?? null;
    },

    async update(id, patch: UserPatch) {
      const values: Partial<User> = {
        ...patch,
        ...(patch.settings ? { settings: { ...patch.settings } } : {}),
        updatedAt: nowIso(),
      };
      const rows = await db
        .update(schema.users)
        .set(values)
        .where(eq(schema.users.id, id))
        .returning();
      return (rows[0] as User | undefined) ?? null;
    },

    async count() {
      const rows = await db.select({ count: sql<number>`count(*)::int` }).from(schema.users);
      return rows[0]?.count ?? 0;
    },
  };
}
