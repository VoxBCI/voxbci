import { desc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { newId } from '../../lib/ids.js';
import { nowIso } from '../../lib/time.js';
import type { ChatsRepo, MessagesRepo } from '../repositories.js';
import type { Chat, Message } from '../types.js';
import * as schema from './schema.js';

function dmKey(a: string, b: string): string {
  return [a, b].sort().join(':');
}

export function createPostgresChatsRepo(db: NodePgDatabase<typeof schema>): ChatsRepo {
  return {
    async create(participantIds) {
      const now = nowIso();
      const chat: Chat = {
        id: newId(),
        participantIds,
        createdAt: now,
        lastMessageAt: now,
        lastMessagePreview: '',
        unread: { [participantIds[0]]: 0, [participantIds[1]]: 0 },
      };
      await db.insert(schema.chats).values(chat);
      return chat;
    },

    async findById(id) {
      const rows = await db.select().from(schema.chats).where(eq(schema.chats.id, id)).limit(1);
      return (rows[0] as Chat | undefined) ?? null;
    },

    async findDm(userA, userB) {
      const key = dmKey(userA, userB);
      const rows = await db.select().from(schema.chats);
      return (
        (rows as Chat[]).find((chat) => dmKey(chat.participantIds[0], chat.participantIds[1]) === key) ?? null
      );
    },

    async listForUser(userId) {
      const rows = await db
        .select()
        .from(schema.chats)
        .where(sql`${schema.chats.participantIds} @> ${JSON.stringify([userId])}::jsonb`)
        .orderBy(desc(schema.chats.lastMessageAt));
      return rows as Chat[];
    },

    async touch(chatId, preview, at, unread) {
      const rows = await db
        .update(schema.chats)
        .set({ lastMessagePreview: preview, lastMessageAt: at, unread })
        .where(eq(schema.chats.id, chatId))
        .returning();
      return (rows[0] as Chat | undefined) ?? null;
    },

    async markRead(chatId, userId) {
      const currentRows = await db.select().from(schema.chats).where(eq(schema.chats.id, chatId)).limit(1);
      const chat = currentRows[0] as Chat | undefined;
      if (!chat) return null;
      const rows = await db
        .update(schema.chats)
        .set({ unread: { ...chat.unread, [userId]: 0 } })
        .where(eq(schema.chats.id, chatId))
        .returning();
      return (rows[0] as Chat | undefined) ?? null;
    },
  };
}

export function createPostgresMessagesRepo(db: NodePgDatabase<typeof schema>): MessagesRepo {
  return {
    async create(input) {
      const message: Message = {
        id: newId(),
        chatId: input.chatId,
        senderId: input.senderId,
        text: input.text,
        source: input.source,
        confidence: input.confidence ?? null,
        createdAt: nowIso(),
      };
      await db.insert(schema.messages).values(message);
      return message;
    },

    async listByChat(chatId, opts) {
      const rows = await db
        .select()
        .from(schema.messages)
        .where(eq(schema.messages.chatId, chatId))
        .orderBy(schema.messages.id);
      let result = rows as Message[];
      if (opts.before) result = result.filter((m) => m.id < opts.before!);
      return result.slice(0, opts.limit);
    },
  };
}
