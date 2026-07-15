import { randomUUID } from "node:crypto";
import type {
  ActivityInput,
  DashboardData,
  ProgressSummary,
  RecentActivity,
  Skill,
  SkillMastery,
  WeeklyActivity,
} from "../../shared/types.js";
import type { AppDatabase } from "../db.js";
import { dateRangeEndingAt, previousDate } from "../utils/date.js";
import { getUserProfile } from "./users.js";

const ALL_SKILLS: Skill[] = [
  "vocabulary",
  "grammar",
  "listening",
  "speaking",
  "pronunciation",
  "writing",
  "work",
];

interface ProgressRow {
  total_xp: number;
  streak: number;
  longest_streak: number;
  last_activity_date: string | null;
}

export function recordActivity(db: AppDatabase, userId: string, input: ActivityInput): string {
  const activityId = randomUUID();
  const metadataJson = JSON.stringify(input.metadata ?? {});

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO activities
       (id, user_id, skill, activity_type, title, item_id, xp, score, duration_minutes, activity_date, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      activityId,
      userId,
      input.skill,
      input.activityType,
      input.title,
      input.itemId ?? null,
      input.xp,
      input.score ?? null,
      input.durationMinutes ?? 0,
      input.localDate,
      metadataJson,
    );

    const progress = db
      .prepare(
        "SELECT total_xp, streak, longest_streak, last_activity_date FROM progress WHERE user_id = ?",
      )
      .get(userId) as unknown as ProgressRow;

    let nextStreak = progress.streak;
    if (progress.last_activity_date !== input.localDate) {
      nextStreak =
        progress.last_activity_date === previousDate(input.localDate) ? progress.streak + 1 : 1;
    }
    const longestStreak = Math.max(progress.longest_streak, nextStreak);

    db.prepare(
      `UPDATE progress
       SET total_xp = total_xp + ?, streak = ?, longest_streak = ?, last_activity_date = ?,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE user_id = ?`,
    ).run(input.xp, nextStreak, longestStreak, input.localDate, userId);

    if (input.score !== undefined) {
      const current = db
        .prepare("SELECT score, sessions FROM skill_mastery WHERE user_id = ? AND skill = ?")
        .get(userId, input.skill) as { score: number; sessions: number } | undefined;
      const sessions = (current?.sessions ?? 0) + 1;
      const historyWeight = Math.min(current?.sessions ?? 0, 9);
      const score = Math.round(
        ((current?.score ?? input.score) * historyWeight + input.score) / (historyWeight + 1),
      );
      db.prepare(
        `INSERT INTO skill_mastery (user_id, skill, score, sessions)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, skill) DO UPDATE SET
           score = excluded.score,
           sessions = excluded.sessions,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      ).run(userId, input.skill, score, sessions);
    }

    db.exec("COMMIT");
    return activityId;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function getProgressSummary(
  db: AppDatabase,
  userId: string,
  localDate: string,
): ProgressSummary {
  const progress = db
    .prepare(
      "SELECT total_xp, streak, longest_streak, last_activity_date FROM progress WHERE user_id = ?",
    )
    .get(userId) as unknown as ProgressRow;
  const today = db
    .prepare(
      "SELECT COALESCE(SUM(xp), 0) AS xp FROM activities WHERE user_id = ? AND activity_date = ?",
    )
    .get(userId, localDate) as { xp: number };
  const words = db
    .prepare(
      `SELECT
         SUM(CASE WHEN state = 'mastered' THEN 1 ELSE 0 END) AS mastered,
         SUM(CASE WHEN state <> 'mastered' THEN 1 ELSE 0 END) AS learning
       FROM vocabulary_reviews WHERE user_id = ?`,
    )
    .get(userId) as { mastered: number | null; learning: number | null };
  const completed = db
    .prepare("SELECT COUNT(*) AS count FROM activities WHERE user_id = ?")
    .get(userId) as {
    count: number;
  };

  return {
    totalXp: progress.total_xp,
    streak: progress.streak,
    longestStreak: progress.longest_streak,
    lastActivityDate: progress.last_activity_date,
    todayXp: today.xp,
    wordsLearning: words.learning ?? 0,
    wordsMastered: words.mastered ?? 0,
    completedActivities: completed.count,
  };
}

export function getDashboard(db: AppDatabase, userId: string, localDate: string): DashboardData {
  const profile = getUserProfile(db, userId);
  if (!profile) throw new Error("User profile not found");

  const ranges = dateRangeEndingAt(localDate, 7);
  const firstDate = ranges[0] ?? localDate;
  const weeklyRows = db
    .prepare(
      `SELECT activity_date AS date, COALESCE(SUM(xp), 0) AS xp,
              COALESCE(SUM(duration_minutes), 0) AS minutes
       FROM activities
       WHERE user_id = ? AND activity_date BETWEEN ? AND ?
       GROUP BY activity_date`,
    )
    .all(userId, firstDate, localDate) as Array<{ date: string; xp: number; minutes: number }>;
  const weeklyMap = new Map(weeklyRows.map((row) => [row.date, row]));
  const weeklyActivity: WeeklyActivity[] = ranges.map((date) => ({
    date,
    xp: weeklyMap.get(date)?.xp ?? 0,
    minutes: weeklyMap.get(date)?.minutes ?? 0,
  }));

  const masteryRows = db
    .prepare("SELECT skill, score, sessions, updated_at FROM skill_mastery WHERE user_id = ?")
    .all(userId) as Array<{ skill: Skill; score: number; sessions: number; updated_at: string }>;
  const masteryMap = new Map(masteryRows.map((row) => [row.skill, row]));
  const skillMastery: SkillMastery[] = ALL_SKILLS.map((skill) => {
    const row = masteryMap.get(skill);
    return {
      skill,
      score: row?.score ?? 0,
      sessions: row?.sessions ?? 0,
      updatedAt: row?.updated_at ?? profile.createdAt,
    };
  });

  const activityRows = db
    .prepare(
      `SELECT id, skill, activity_type, title, xp, score, duration_minutes, created_at
       FROM activities WHERE user_id = ? ORDER BY created_at DESC LIMIT 8`,
    )
    .all(userId) as Array<{
    id: string;
    skill: Skill;
    activity_type: string;
    title: string;
    xp: number;
    score: number | null;
    duration_minutes: number;
    created_at: string;
  }>;
  const recentActivities: RecentActivity[] = activityRows.map((row) => ({
    id: row.id,
    skill: row.skill,
    activityType: row.activity_type,
    title: row.title,
    xp: row.xp,
    score: row.score,
    durationMinutes: row.duration_minutes,
    createdAt: row.created_at,
  }));

  const due = db
    .prepare(
      "SELECT COUNT(*) AS count FROM vocabulary_reviews WHERE user_id = ? AND due_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
    )
    .get(userId) as { count: number };
  const tasks = db
    .prepare(
      "SELECT COUNT(*) AS count FROM daily_tasks WHERE user_id = ? AND scheduled_for <= ? AND completed = 0",
    )
    .get(userId, localDate) as { count: number };

  return {
    profile,
    progress: getProgressSummary(db, userId, localDate),
    skillMastery,
    weeklyActivity,
    recentActivities,
    dueVocabularyCount: due.count,
    openTasks: tasks.count,
  };
}
