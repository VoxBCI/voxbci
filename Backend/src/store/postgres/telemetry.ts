import { desc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { newId } from '../../lib/ids.js';
import { nowIso } from '../../lib/time.js';
import type { DevicesRepo, IntentsRepo, SessionsRepo } from '../repositories.js';
import type { Device, Intent, Session } from '../types.js';
import * as schema from './schema.js';

export const DEFAULT_DEVICES: Device[] = [
  { id: 'VB-A1F3', name: 'VoxBCI Neuroband', model: 'Neuroband', firmware: '1.4.2', ownerId: null, lastSeenAt: '2026-11-23T00:00:00.000Z' },
  { id: 'VB-B7C2', name: 'VoxBCI Neuroband Pro', model: 'Neuroband Pro', firmware: '1.4.2', ownerId: null, lastSeenAt: '2026-11-23T00:00:00.000Z' },
  { id: 'VB-C4D8', name: 'VoxBCI Lite', model: 'Lite', firmware: '1.2.0', ownerId: null, lastSeenAt: '2026-11-23T00:00:00.000Z' },
  { id: 'VB-D9E1', name: 'VoxBCI Neuroband X', model: 'Neuroband X', firmware: '2.0.0', ownerId: null, lastSeenAt: '2026-11-23T00:00:00.000Z' },
  { id: 'VB-E2F6', name: 'VoxBCI Air', model: 'Air', firmware: '0.9.1', ownerId: null, lastSeenAt: '2026-11-23T00:00:00.000Z' },
];

export function createPostgresDevicesRepo(db: NodePgDatabase<typeof schema>): DevicesRepo {
  return {
    async list() {
      const rows = await db.select().from(schema.devices).orderBy(schema.devices.name);
      return rows as Device[];
    },
    async findById(id) {
      const rows = await db.select().from(schema.devices).where(eq(schema.devices.id, id)).limit(1);
      return (rows[0] as Device | undefined) ?? null;
    },
    async upsert(device) {
      const rows = await db
        .insert(schema.devices)
        .values(device)
        .onConflictDoUpdate({ target: schema.devices.id, set: device })
        .returning();
      return (rows[0] as Device) ?? device;
    },
  };
}

export function createPostgresSessionsRepo(db: NodePgDatabase<typeof schema>): SessionsRepo {
  return {
    async create(input) {
      const session: Session = {
        id: newId(),
        userId: input.userId,
        deviceId: input.deviceId,
        startedAt: nowIso(),
        endedAt: null,
        status: 'streaming',
        stats: { intents: 0, meanConfidence: 0 },
      };
      await db.insert(schema.sessions).values(session);
      return session;
    },
    async findById(id) {
      const rows = await db.select().from(schema.sessions).where(eq(schema.sessions.id, id)).limit(1);
      return (rows[0] as Session | undefined) ?? null;
    },
    async listForUser(userId, limit) {
      const rows = await db
        .select()
        .from(schema.sessions)
        .where(eq(schema.sessions.userId, userId))
        .orderBy(desc(schema.sessions.startedAt))
        .limit(limit);
      return rows as Session[];
    },
    async end(id, endedAt, stats) {
      const rows = await db
        .update(schema.sessions)
        .set({ endedAt, status: 'ended', stats })
        .where(eq(schema.sessions.id, id))
        .returning();
      return (rows[0] as Session | undefined) ?? null;
    },
  };
}

export function createPostgresIntentsRepo(db: NodePgDatabase<typeof schema>): IntentsRepo {
  return {
    async create(input) {
      const intent: Intent = {
        id: newId(),
        sessionId: input.sessionId,
        userId: input.userId,
        label: input.label,
        confidence: input.confidence,
        createdAt: nowIso(),
      };
      await db.insert(schema.intents).values(intent);
      return intent;
    },
    async listBySession(sessionId, opts) {
      const rows = await db
        .select()
        .from(schema.intents)
        .where(eq(schema.intents.sessionId, sessionId))
        .orderBy(desc(schema.intents.id));
      let result = rows as Intent[];
      if (opts.before) result = result.filter((i) => i.id < opts.before!);
      return result.slice(0, opts.limit);
    },
  };
}
