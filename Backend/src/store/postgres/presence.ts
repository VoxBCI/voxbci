import { and, eq, gt, gte, lte, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { snapToGrid } from '../../lib/geo.js';
import { addSecondsIso, nowIso } from '../../lib/time.js';
import type { PresenceRepo } from '../repositories.js';
import type { Presence, PresenceUpsert } from '../types.js';
import * as schema from './schema.js';

const PRESENCE_TTL_SECONDS = 5 * 60;
const DEFAULT_RADIUS_M = 5000;
const MIN_RADIUS_M = 500;
const MAX_RADIUS_M = 50_000;

function clampRadius(radiusM: number | undefined): number {
  const value = radiusM ?? DEFAULT_RADIUS_M;
  return Math.min(MAX_RADIUS_M, Math.max(MIN_RADIUS_M, Math.round(value)));
}

export function createPostgresPresenceRepo(db: NodePgDatabase<typeof schema>): PresenceRepo {
  return {
    async upsert(input: PresenceUpsert) {
      const now = nowIso();
      const snapped = snapToGrid(input.lat, input.lng);
      const currentRows = await db
        .select()
        .from(schema.presence)
        .where(eq(schema.presence.userId, input.userId))
        .limit(1);
      const current = currentRows[0] as Presence | undefined;

      const next: Presence = {
        id: input.userId,
        userId: input.userId,
        lat: snapped.lat,
        lng: snapped.lng,
        accuracyM: input.accuracyM ?? current?.accuracyM ?? null,
        visible: input.visible ?? current?.visible ?? false,
        radiusM: clampRadius(input.radiusM ?? current?.radiusM),
        updatedAt: now,
        expiresAt: addSecondsIso(PRESENCE_TTL_SECONDS),
      };

      await db
        .insert(schema.presence)
        .values(next)
        .onConflictDoUpdate({ target: schema.presence.userId, set: next });

      return next;
    },

    async getByUserId(userId) {
      const rows = await db.select().from(schema.presence).where(eq(schema.presence.userId, userId)).limit(1);
      return (rows[0] as Presence | undefined) ?? null;
    },

    async findActiveInBox(box) {
      const now = nowIso();
      const rows = await db
        .select()
        .from(schema.presence)
        .where(
          and(
            eq(schema.presence.visible, true),
            gt(schema.presence.expiresAt, now),
            gte(schema.presence.lat, box.minLat),
            lte(schema.presence.lat, box.maxLat),
            gte(schema.presence.lng, box.minLng),
            lte(schema.presence.lng, box.maxLng),
          ),
        );
      return rows as Presence[];
    },

    async setVisible(userId, visible, radiusM) {
      const currentRows = await db.select().from(schema.presence).where(eq(schema.presence.userId, userId)).limit(1);
      const current = currentRows[0] as Presence | undefined;
      if (!current) return null;

      const rows = await db
        .update(schema.presence)
        .set({
          visible,
          radiusM: clampRadius(radiusM ?? current.radiusM),
          updatedAt: nowIso(),
          expiresAt: addSecondsIso(PRESENCE_TTL_SECONDS),
        })
        .where(eq(schema.presence.userId, userId))
        .returning();
      return (rows[0] as Presence | undefined) ?? null;
    },

    async remove(userId) {
      const rows = await db
        .delete(schema.presence)
        .where(eq(schema.presence.userId, userId))
        .returning({ id: schema.presence.id });
      return rows.length > 0;
    },

    async sweepExpired(nowIsoString) {
      const rows = await db
        .delete(schema.presence)
        .where(lte(schema.presence.expiresAt, nowIsoString))
        .returning({ id: schema.presence.id });
      return rows.length;
    },
  };
}
