import { and, eq, lte, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { newId } from '../../lib/ids.js';
import { nowIso } from '../../lib/time.js';
import type { RefreshTokensRepo } from '../repositories.js';
import type { NewRefreshToken, RefreshToken } from '../types.js';
import * as schema from './schema.js';

export function createPostgresRefreshTokensRepo(db: NodePgDatabase<typeof schema>): RefreshTokensRepo {
  return {
    async create(input: NewRefreshToken) {
      const token: RefreshToken = {
        id: newId(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        createdAt: nowIso(),
        revokedAt: null,
        userAgent: input.userAgent ?? null,
      };
      await db.insert(schema.refreshTokens).values(token);
      return token;
    },

    async findByHash(tokenHash) {
      const rows = await db
        .select()
        .from(schema.refreshTokens)
        .where(eq(schema.refreshTokens.tokenHash, tokenHash))
        .limit(1);
      return (rows[0] as RefreshToken | undefined) ?? null;
    },

    async revoke(id, revokedAt) {
      await db.update(schema.refreshTokens).set({ revokedAt }).where(eq(schema.refreshTokens.id, id));
    },

    async revokeAllForUser(userId, revokedAt) {
      const result = await db
        .update(schema.refreshTokens)
        .set({ revokedAt })
        .where(and(eq(schema.refreshTokens.userId, userId), sql`${schema.refreshTokens.revokedAt} is null`))
        .returning({ id: schema.refreshTokens.id });
      return result.length;
    },

    async deleteExpired(nowIsoString) {
      const result = await db
        .delete(schema.refreshTokens)
        .where(lte(schema.refreshTokens.expiresAt, nowIsoString))
        .returning({ id: schema.refreshTokens.id });
      return result.length;
    },
  };
}
