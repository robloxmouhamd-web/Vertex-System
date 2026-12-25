

const Database = require('better-sqlite3');
const path = require('node:path');
const fs = require('node:fs');

const dataDir = path.join(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'vertex.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS warnings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    moderator_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
  );

  CREATE TABLE IF NOT EXISTS afk (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    guild_id TEXT PRIMARY KEY,
    logs_channel_id TEXT,
    voice_channel_id TEXT,
    announcement_channel_id TEXT,
    warn1_role_id TEXT,
    warn2_role_id TEXT,
    warn3_role_id TEXT
  );

  CREATE TABLE IF NOT EXISTS pending_timeouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    moderator_id TEXT NOT NULL,
    warning_id INTEGER NOT NULL,
    reason TEXT NOT NULL,
    duration TEXT,
    created_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
  );
`);

const warningColumns = db.prepare(
  'PRAGMA table_info(warnings)'
).all().map(column => column.name);

if (!warningColumns.includes('status')) {
  db.exec(
    "ALTER TABLE warnings ADD COLUMN status TEXT NOT NULL DEFAULT 'active'"
  );
}

module.exports = db;
