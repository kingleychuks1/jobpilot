import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Creates tables on first use, so there is no separate migration step.
// Works the same for a local SQLite file and a hosted Turso database.
const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS profile (
    id INTEGER PRIMARY KEY,
    full_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    links TEXT NOT NULL DEFAULT '',
    headline TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '',
    experience TEXT NOT NULL DEFAULT '',
    education TEXT NOT NULL DEFAULT '',
    target_roles TEXT NOT NULL DEFAULT '',
    exclude_keywords TEXT NOT NULL DEFAULT '',
    preferred_locations TEXT NOT NULL DEFAULT '',
    remote_ok INTEGER NOT NULL DEFAULT 1,
    min_salary INTEGER NOT NULL DEFAULT 0,
    right_to_work TEXT NOT NULL DEFAULT '',
    writing_tone TEXT NOT NULL DEFAULT 'confident, warm, concise',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keywords TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    distance_miles INTEGER NOT NULL DEFAULT 15,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    ats TEXT NOT NULL,
    slug TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,
    external_id TEXT NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    remote INTEGER NOT NULL DEFAULT 0,
    salary_min INTEGER,
    salary_max INTEGER,
    url TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    posted_at TEXT,
    score REAL NOT NULL DEFAULT 0,
    score_reasons TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'new',
    cover_letter TEXT NOT NULL DEFAULT '',
    cv_bullets TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    applied_at TEXT,
    follow_up_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS jobs_source_ext_idx ON jobs (source, external_id)`,
  `CREATE INDEX IF NOT EXISTS jobs_status_score_idx ON jobs (status, score DESC)`,
  `CREATE TABLE IF NOT EXISTS fetch_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    found INTEGER NOT NULL DEFAULT 0,
    inserted INTEGER NOT NULL DEFAULT 0,
    errors TEXT NOT NULL DEFAULT '[]'
  )`,
  `INSERT OR IGNORE INTO profile (id) VALUES (1)`,
];

type DB = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as {
  __jp_client?: Client;
  __jp_db?: DB;
  __jp_ready?: Promise<void>;
};

function getClient(): Client {
  if (!globalForDb.__jp_client) {
    globalForDb.__jp_client = createClient({
      url: process.env.DATABASE_URL || "file:jobpilot.db",
      authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
    });
  }
  return globalForDb.__jp_client;
}

export async function getDb(): Promise<DB> {
  const client = getClient();
  if (!globalForDb.__jp_ready) {
    globalForDb.__jp_ready = client.batch(SCHEMA_SQL, "write").then(() => undefined);
  }
  await globalForDb.__jp_ready;
  if (!globalForDb.__jp_db) {
    globalForDb.__jp_db = drizzle(client, { schema });
  }
  return globalForDb.__jp_db;
}

export { schema };
