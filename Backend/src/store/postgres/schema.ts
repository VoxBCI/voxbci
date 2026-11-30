import { boolean, integer, jsonb, pgTable, real, text, timestamp } from 'drizzle-orm/pg-core';
import type { UserSettings } from '../types.js';

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  googleSub: text('google_sub'),
  displayName: text('display_name').notNull(),
  username: text('username').notNull().unique(),
  avatarUrl: text('avatar_url'),
  headline: text('headline'),
  bio: text('bio'),
  settings: jsonb('settings').$type<UserSettings>().notNull(),
  devices: jsonb('devices').$type<string[]>().notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const refreshTokens = pgTable('refresh_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
  revokedAt: text('revoked_at'),
  userAgent: text('user_agent'),
});

export const presence = pgTable('presence', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  lat: real('lat').notNull(),
  lng: real('lng').notNull(),
  accuracyM: real('accuracy_m'),
  visible: boolean('visible').notNull(),
  radiusM: integer('radius_m').notNull(),
  updatedAt: text('updated_at').notNull(),
  expiresAt: text('expires_at').notNull(),
});

export const chats = pgTable('chats', {
  id: text('id').primaryKey(),
  participantIds: jsonb('participant_ids').$type<[string, string]>().notNull(),
  createdAt: text('created_at').notNull(),
  lastMessageAt: text('last_message_at').notNull(),
  lastMessagePreview: text('last_message_preview').notNull(),
  unread: jsonb('unread').$type<Record<string, number>>().notNull(),
});

export const messages = pgTable('messages', {
  id: text('id').primaryKey(),
  chatId: text('chat_id').notNull(),
  senderId: text('sender_id').notNull(),
  text: text('text').notNull(),
  source: text('source').$type<'typed' | 'bci'>().notNull(),
  confidence: real('confidence'),
  createdAt: text('created_at').notNull(),
});

export const devices = pgTable('devices', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  model: text('model').notNull(),
  firmware: text('firmware').notNull(),
  ownerId: text('owner_id'),
  lastSeenAt: text('last_seen_at').notNull(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  deviceId: text('device_id').notNull(),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  status: text('status').$type<'streaming' | 'ended'>().notNull(),
  stats: jsonb('stats').$type<{ intents: number; meanConfidence: number }>().notNull(),
});

export const intents = pgTable('intents', {
  id: text('id').primaryKey(),
  sessionId: text('session_id').notNull(),
  userId: text('user_id').notNull(),
  label: text('label').notNull(),
  confidence: real('confidence').notNull(),
  createdAt: text('created_at').notNull(),
});
