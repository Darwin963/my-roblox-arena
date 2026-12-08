/**
 * Run this script to push the database schema to your PostgreSQL database.
 * استخدم هذا السكربت لإنشاء جداول قاعدة البيانات.
 *
 * Usage: npx tsx scripts/migrate.ts
 */
import * as dotenv from "dotenv";
dotenv.config();

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { users, chats, messages, studioJobs } from "../src/db/schema";
import { sql } from "drizzle-orm";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");

  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);

  console.log("🔄 Creating tables...");

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      arena_id TEXT UNIQUE,
      email TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT 'User',
      avatar_url TEXT,
      arena_api_key TEXT,
      bridge_api_key TEXT NOT NULL UNIQUE,
      studio_connected BOOLEAN NOT NULL DEFAULT false,
      studio_last_seen TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS chats (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT 'New Chat',
      model TEXT NOT NULL DEFAULT 'coding-router-preview',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS studio_jobs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chat_id INTEGER,
      message_id INTEGER,
      script_name TEXT NOT NULL DEFAULT 'BridgeScript',
      script_type TEXT NOT NULL DEFAULT 'Script',
      container TEXT NOT NULL DEFAULT 'ServerScriptService',
      code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      result JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  console.log("✅ All tables created successfully!");
  await pool.end();
}

main().catch((e) => {
  console.error("❌ Migration failed:", e);
  process.exit(1);
});
