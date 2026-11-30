import type { Pool } from 'pg';

const INIT_SQL = `
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  google_sub text,
  display_name text NOT NULL,
  username text NOT NULL UNIQUE,
  avatar_url text,
  headline text,
  bio text,
  settings jsonb NOT NULL,
  devices jsonb NOT NULL,
  created_at text NOT NULL,
  updated_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at text NOT NULL,
  created_at text NOT NULL,
  revoked_at text,
  user_agent text
);
CREATE INDEX IF NOT EXISTS refresh_tokens_user_id_idx ON refresh_tokens(user_id);

CREATE TABLE IF NOT EXISTS presence (
  id text PRIMARY KEY,
  user_id text NOT NULL UNIQUE,
  lat real NOT NULL,
  lng real NOT NULL,
  accuracy_m real,
  visible boolean NOT NULL,
  radius_m integer NOT NULL,
  updated_at text NOT NULL,
  expires_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS chats (
  id text PRIMARY KEY,
  participant_ids jsonb NOT NULL,
  created_at text NOT NULL,
  last_message_at text NOT NULL,
  last_message_preview text NOT NULL,
  unread jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id text PRIMARY KEY,
  chat_id text NOT NULL,
  sender_id text NOT NULL,
  text text NOT NULL,
  source text NOT NULL,
  confidence real,
  created_at text NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_chat_id_id_idx ON messages(chat_id, id);

CREATE TABLE IF NOT EXISTS devices (
  id text PRIMARY KEY,
  name text NOT NULL,
  model text NOT NULL,
  firmware text NOT NULL,
  owner_id text,
  last_seen_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  device_id text NOT NULL,
  started_at text NOT NULL,
  ended_at text,
  status text NOT NULL,
  stats jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_id_started_at_idx ON sessions(user_id, started_at);

CREATE TABLE IF NOT EXISTS intents (
  id text PRIMARY KEY,
  session_id text NOT NULL,
  user_id text NOT NULL,
  label text NOT NULL,
  confidence real NOT NULL,
  created_at text NOT NULL
);
CREATE INDEX IF NOT EXISTS intents_session_id_id_idx ON intents(session_id, id);
`;

export async function migratePostgres(pool: Pool): Promise<void> {
  await pool.query(INIT_SQL);
}
