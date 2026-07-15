import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { AppConfig } from "./config.js";
import { hashPassword } from "./utils/security.js";

export type AppDatabase = DatabaseSync;

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  current_level TEXT NOT NULL DEFAULT 'A1' CHECK (current_level IN ('A1','A2','B1','B2','C1','C2')),
  learning_goal TEXT NOT NULL DEFAULT 'immersion' CHECK (learning_goal IN ('career','conversation','travel','certification','immersion')),
  daily_minutes INTEGER NOT NULL DEFAULT 25 CHECK (daily_minutes BETWEEN 5 AND 240),
  daily_xp_goal INTEGER NOT NULL DEFAULT 50 CHECK (daily_xp_goal BETWEEN 10 AND 500),
  english_only INTEGER NOT NULL DEFAULT 0 CHECK (english_only IN (0,1)),
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system','light','dark')),
  onboarding_complete INTEGER NOT NULL DEFAULT 0 CHECK (onboarding_complete IN (0,1)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  total_xp INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_activity_date TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS sessions_token_idx ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill TEXT NOT NULL CHECK (skill IN ('vocabulary','grammar','listening','speaking','pronunciation','writing','work')),
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  item_id TEXT,
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp BETWEEN 0 AND 100),
  score INTEGER CHECK (score BETWEEN 0 AND 100),
  duration_minutes INTEGER NOT NULL DEFAULT 0 CHECK (duration_minutes BETWEEN 0 AND 480),
  activity_date TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS activities_user_date_idx ON activities(user_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS activities_user_skill_idx ON activities(user_id, skill);
CREATE INDEX IF NOT EXISTS activities_user_item_idx ON activities(user_id, item_id);

CREATE TABLE IF NOT EXISTS skill_mastery (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill TEXT NOT NULL CHECK (skill IN ('vocabulary','grammar','listening','speaking','pronunciation','writing','work')),
  score INTEGER NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  sessions INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, skill)
);

CREATE TABLE IF NOT EXISTS vocabulary_reviews (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word_id TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1','C2')),
  state TEXT NOT NULL DEFAULT 'new' CHECK (state IN ('new','learning','review','mastered')),
  repetitions INTEGER NOT NULL DEFAULT 0,
  interval_days INTEGER NOT NULL DEFAULT 0,
  ease_factor REAL NOT NULL DEFAULT 2.5,
  due_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_reviewed_at TEXT,
  correct_count INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, word_id)
);
CREATE INDEX IF NOT EXISTS vocabulary_due_idx ON vocabulary_reviews(user_id, due_at);

CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  mood TEXT NOT NULL CHECK (mood IN ('focused','confident','curious','challenged','proud')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS journal_user_updated_idx ON journal_entries(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS daily_tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  context TEXT NOT NULL CHECK (context IN ('life','work','study')),
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
  scheduled_for TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS tasks_user_date_idx ON daily_tasks(user_id, scheduled_for, completed);

CREATE TABLE IF NOT EXISTS work_drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  draft_type TEXT NOT NULL CHECK (draft_type IN ('email','standup','meeting','presentation')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS work_drafts_user_updated_idx ON work_drafts(user_id, updated_at DESC);
`;

export function createDatabase(config: AppConfig): AppDatabase {
  if (config.databasePath !== ":memory:") {
    fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });
  }

  const db = new DatabaseSync(config.databasePath);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  if (config.databasePath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;");
  }
  db.exec(SCHEMA);
  db.prepare(
    "DELETE FROM sessions WHERE expires_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
  ).run();

  if (config.seedDemoUser) seedDemoUser(db);
  return db;
}

function seedDemoUser(db: AppDatabase): void {
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get("demo@englishos.local") as { id: string } | undefined;
  if (existing) return;

  const now = new Date();
  const userId = randomUUID();
  const today = now.toISOString().slice(0, 10);
  const dateDaysAgo = (days: number): string => {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() - days);
    return date.toISOString().slice(0, 10);
  };

  db.exec("BEGIN");
  try {
    db.prepare(
      "INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)",
    ).run(userId, "demo@englishos.local", hashPassword("Demo123!"), "Alex");
    db.prepare(
      `INSERT INTO profiles
        (user_id, current_level, learning_goal, daily_minutes, daily_xp_goal, english_only, theme, onboarding_complete)
       VALUES (?, 'B1', 'career', 30, 60, 0, 'system', 1)`,
    ).run(userId);
    db.prepare(
      `INSERT INTO progress (user_id, total_xp, streak, longest_streak, last_activity_date)
       VALUES (?, 1480, 8, 14, ?)`,
    ).run(userId, today);

    const mastery = [
      ["vocabulary", 68, 22],
      ["grammar", 61, 14],
      ["listening", 54, 11],
      ["speaking", 47, 9],
      ["pronunciation", 58, 8],
      ["writing", 64, 10],
      ["work", 72, 12],
    ] as const;
    const masteryStatement = db.prepare(
      "INSERT INTO skill_mastery (user_id, skill, score, sessions) VALUES (?, ?, ?, ?)",
    );
    for (const [skill, score, sessions] of mastery) {
      masteryStatement.run(userId, skill, score, sessions);
    }

    const sampleActivities = [
      [6, "vocabulary", "srs-review", "Daily vocabulary review", 35, 74, 12],
      [5, "grammar", "lesson", "Past experiences", 40, 80, 18],
      [4, "listening", "dictation", "Remote work revolution", 30, 67, 14],
      [3, "speaking", "roleplay", "Leading a project update", 45, 62, 16],
      [2, "writing", "journal", "English thinking journal", 20, 76, 10],
      [1, "work", "email", "Client follow-up email", 35, 82, 15],
      [0, "pronunciation", "minimal-pairs", "TH sound lab", 25, 70, 9],
    ] as const;
    const activityStatement = db.prepare(
      `INSERT INTO activities
       (id, user_id, skill, activity_type, title, xp, score, duration_minutes, activity_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const [daysAgo, skill, type, title, xp, score, minutes] of sampleActivities) {
      activityStatement.run(
        randomUUID(),
        userId,
        skill,
        type,
        title,
        xp,
        score,
        minutes,
        dateDaysAgo(daysAgo),
      );
    }

    const reviewStatement = db.prepare(
      `INSERT INTO vocabulary_reviews
       (user_id, word_id, level, state, repetitions, interval_days, ease_factor, due_at, last_reviewed_at, correct_count, wrong_count)
       VALUES (?, ?, 'B1', ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const dueNow = new Date(now.getTime() - 60_000).toISOString();
    const later = new Date(now.getTime() + 86_400_000 * 4).toISOString();
    reviewStatement.run(
      userId,
      "b1-opportunity",
      "review",
      3,
      8,
      2.5,
      dueNow,
      now.toISOString(),
      4,
      1,
    );
    reviewStatement.run(
      userId,
      "b1-challenge",
      "learning",
      1,
      1,
      2.3,
      dueNow,
      now.toISOString(),
      1,
      1,
    );
    reviewStatement.run(
      userId,
      "b1-achievement",
      "mastered",
      7,
      52,
      2.8,
      later,
      now.toISOString(),
      9,
      0,
    );

    const taskStatement = db.prepare(
      `INSERT INTO daily_tasks (id, user_id, title, context, completed, scheduled_for)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    taskStatement.run(
      randomUUID(),
      userId,
      "Give my morning plan out loud in English",
      "life",
      0,
      today,
    );
    taskStatement.run(
      randomUUID(),
      userId,
      "Prepare three phrases for today’s meeting",
      "work",
      0,
      today,
    );
    taskStatement.run(
      randomUUID(),
      userId,
      "Complete one focused vocabulary review",
      "study",
      1,
      today,
    );

    db.prepare(
      `INSERT INTO journal_entries (id, user_id, title, content, mood)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      randomUUID(),
      userId,
      "A small win today",
      "Today I explained a project decision in English without translating every sentence first. I paused twice, but I kept the conversation moving and asked a clear follow-up question.",
      "proud",
    );

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function closeDatabase(db: AppDatabase): void {
  db.close();
}
