import { Router } from "express";
import { z } from "zod";
import type {
  BackupExport,
  DailyTask,
  JournalEntry,
  Level,
  Skill,
  VocabularyRating,
  VocabularyReviewState,
  WorkDraft,
} from "../../shared/types.js";
import { requireAuth } from "../auth.js";
import type { AppDatabase } from "../db.js";
import { getDashboard, getProgressSummary, recordActivity } from "../services/progress.js";
import { getUserProfile } from "../services/users.js";
import { assertDateOnly } from "../utils/date.js";
import { parseBody, userIdOrThrow } from "../utils/http.js";
import { scheduleReview } from "../utils/srs.js";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const levelSchema = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);
const skillSchema = z.enum([
  "vocabulary",
  "grammar",
  "listening",
  "speaking",
  "pronunciation",
  "writing",
  "work",
]);

const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  currentLevel: levelSchema.optional(),
  learningGoal: z
    .enum(["career", "conversation", "travel", "certification", "immersion"])
    .optional(),
  dailyMinutes: z.number().int().min(5).max(240).optional(),
  dailyXpGoal: z.number().int().min(10).max(500).optional(),
  englishOnly: z.boolean().optional(),
  theme: z.enum(["system", "light", "dark"]).optional(),
  onboardingComplete: z.boolean().optional(),
});

const activitySchema = z.object({
  skill: skillSchema,
  activityType: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(160),
  xp: z.number().int().min(0).max(50),
  score: z.number().int().min(0).max(100).optional(),
  durationMinutes: z.number().int().min(0).max(240).optional(),
  localDate: dateSchema,
  itemId: z.string().trim().max(120).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const vocabularyReviewSchema = z.object({
  wordId: z.string().trim().min(2).max(120),
  level: levelSchema,
  rating: z.enum(["again", "hard", "good", "easy"]),
  localDate: dateSchema,
  missionId: z.string().trim().max(120).optional(),
});

interface VocabularyRow {
  word_id: string;
  level: Level;
  state: VocabularyReviewState["state"];
  repetitions: number;
  interval_days: number;
  ease_factor: number;
  due_at: string;
  last_reviewed_at: string | null;
  correct_count: number;
  wrong_count: number;
}

function mapVocabulary(row: VocabularyRow): VocabularyReviewState {
  return {
    wordId: row.word_id,
    level: row.level,
    state: row.state,
    repetitions: row.repetitions,
    intervalDays: row.interval_days,
    easeFactor: row.ease_factor,
    dueAt: row.due_at,
    lastReviewedAt: row.last_reviewed_at,
    correctCount: row.correct_count,
    wrongCount: row.wrong_count,
  };
}

export function createCoreRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get("/dashboard", (request, response) => {
    const candidate =
      typeof request.query.date === "string"
        ? request.query.date
        : new Date().toISOString().slice(0, 10);
    const parsed = dateSchema.safeParse(candidate);
    if (!parsed.success) {
      response.status(400).json({ error: "INVALID_DATE", message: "Use a YYYY-MM-DD date." });
      return;
    }
    response.json(getDashboard(db, userIdOrThrow(request.userId), parsed.data));
  });

  router.get("/progress", (request, response) => {
    const userId = userIdOrThrow(request.userId);
    const candidate =
      typeof request.query.date === "string"
        ? request.query.date
        : new Date().toISOString().slice(0, 10);
    const localDate = assertDateOnly(candidate);
    const completedRows = db
      .prepare(
        "SELECT DISTINCT item_id FROM activities WHERE user_id = ? AND item_id IS NOT NULL AND item_id <> ''",
      )
      .all(userId) as Array<{ item_id: string }>;
    response.json({
      summary: getProgressSummary(db, userId, localDate),
      completedItemIds: completedRows.map((row) => row.item_id),
    });
  });

  router.put("/profile", (request, response) => {
    const body = parseBody(profileSchema, request.body, response);
    if (!body) return;
    const userId = userIdOrThrow(request.userId);
    const current = getUserProfile(db, userId);
    if (!current) {
      response
        .status(404)
        .json({ error: "USER_NOT_FOUND", message: "The user profile was not found." });
      return;
    }

    db.exec("BEGIN");
    try {
      db.prepare("UPDATE users SET display_name = ? WHERE id = ?").run(
        body.displayName ?? current.displayName,
        userId,
      );
      db.prepare(
        `UPDATE profiles SET
          current_level = ?, learning_goal = ?, daily_minutes = ?, daily_xp_goal = ?,
          english_only = ?, theme = ?, onboarding_complete = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE user_id = ?`,
      ).run(
        body.currentLevel ?? current.currentLevel,
        body.learningGoal ?? current.learningGoal,
        body.dailyMinutes ?? current.dailyMinutes,
        body.dailyXpGoal ?? current.dailyXpGoal,
        (body.englishOnly ?? current.englishOnly) ? 1 : 0,
        body.theme ?? current.theme,
        (body.onboardingComplete ?? current.onboardingComplete) ? 1 : 0,
        userId,
      );
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }

    response.json({ user: getUserProfile(db, userId) });
  });

  router.post("/activities", (request, response) => {
    const body = parseBody(activitySchema, request.body, response);
    if (!body) return;
    const id = recordActivity(db, userIdOrThrow(request.userId), body);
    response.status(201).json({ id });
  });

  router.get("/vocabulary/state", (request, response) => {
    const rows = db
      .prepare(
        `SELECT word_id, level, state, repetitions, interval_days, ease_factor,
                due_at, last_reviewed_at, correct_count, wrong_count
         FROM vocabulary_reviews WHERE user_id = ? ORDER BY due_at ASC`,
      )
      .all(userIdOrThrow(request.userId)) as unknown as VocabularyRow[];
    response.json({ reviews: rows.map(mapVocabulary) });
  });

  router.post("/vocabulary/review", (request, response) => {
    const body = parseBody(vocabularyReviewSchema, request.body, response);
    if (!body) return;
    const userId = userIdOrThrow(request.userId);
    const current = db
      .prepare(
        `SELECT word_id, level, state, repetitions, interval_days, ease_factor,
                due_at, last_reviewed_at, correct_count, wrong_count
         FROM vocabulary_reviews WHERE user_id = ? AND word_id = ?`,
      )
      .get(userId, body.wordId) as VocabularyRow | undefined;

    const next = scheduleReview({
      rating: body.rating,
      repetitions: current?.repetitions ?? 0,
      intervalDays: current?.interval_days ?? 0,
      easeFactor: current?.ease_factor ?? 2.5,
    });
    const reviewedAt = new Date().toISOString();
    const correctCount = (current?.correct_count ?? 0) + (next.correct ? 1 : 0);
    const wrongCount = (current?.wrong_count ?? 0) + (next.correct ? 0 : 1);

    db.prepare(
      `INSERT INTO vocabulary_reviews
       (user_id, word_id, level, state, repetitions, interval_days, ease_factor, due_at,
        last_reviewed_at, correct_count, wrong_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, word_id) DO UPDATE SET
         level = excluded.level,
         state = excluded.state,
         repetitions = excluded.repetitions,
         interval_days = excluded.interval_days,
         ease_factor = excluded.ease_factor,
         due_at = excluded.due_at,
         last_reviewed_at = excluded.last_reviewed_at,
         correct_count = excluded.correct_count,
         wrong_count = excluded.wrong_count`,
    ).run(
      userId,
      body.wordId,
      body.level,
      next.state,
      next.repetitions,
      next.intervalDays,
      next.easeFactor,
      next.dueAt,
      reviewedAt,
      correctCount,
      wrongCount,
    );

    const xpByRating: Record<VocabularyRating, number> = { again: 1, hard: 2, good: 4, easy: 6 };
    const scoreByRating: Record<VocabularyRating, number> = {
      again: 20,
      hard: 55,
      good: 82,
      easy: 100,
    };
    recordActivity(db, userId, {
      skill: "vocabulary",
      activityType: "srs-review",
      title: "Spaced repetition review",
      xp: xpByRating[body.rating],
      score: scoreByRating[body.rating],
      localDate: body.localDate,
      itemId: body.missionId ?? body.wordId,
      metadata: { rating: body.rating, intervalDays: next.intervalDays, wordId: body.wordId },
    });

    response.json({
      review: mapVocabulary({
        word_id: body.wordId,
        level: body.level,
        state: next.state,
        repetitions: next.repetitions,
        interval_days: next.intervalDays,
        ease_factor: next.easeFactor,
        due_at: next.dueAt,
        last_reviewed_at: reviewedAt,
        correct_count: correctCount,
        wrong_count: wrongCount,
      }),
      xpEarned: xpByRating[body.rating],
    });
  });

  router.get("/backup", (request, response) => {
    const userId = userIdOrThrow(request.userId);
    const profile = getUserProfile(db, userId);
    if (!profile) {
      response
        .status(404)
        .json({ error: "USER_NOT_FOUND", message: "The user profile was not found." });
      return;
    }
    const localDate =
      typeof request.query.date === "string"
        ? assertDateOnly(request.query.date)
        : new Date().toISOString().slice(0, 10);

    const activityRows = db
      .prepare(
        `SELECT id, skill, activity_type, title, xp, score, duration_minutes, created_at
         FROM activities WHERE user_id = ? ORDER BY created_at DESC`,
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
    const vocabularyRows = db
      .prepare(
        `SELECT word_id, level, state, repetitions, interval_days, ease_factor,
                due_at, last_reviewed_at, correct_count, wrong_count
         FROM vocabulary_reviews WHERE user_id = ?`,
      )
      .all(userId) as unknown as VocabularyRow[];
    const journalRows = db
      .prepare(
        "SELECT id, title, content, mood, created_at, updated_at FROM journal_entries WHERE user_id = ?",
      )
      .all(userId) as Array<{
      id: string;
      title: string;
      content: string;
      mood: JournalEntry["mood"];
      created_at: string;
      updated_at: string;
    }>;
    const taskRows = db
      .prepare(
        "SELECT id, title, context, completed, scheduled_for, created_at FROM daily_tasks WHERE user_id = ?",
      )
      .all(userId) as Array<{
      id: string;
      title: string;
      context: DailyTask["context"];
      completed: number;
      scheduled_for: string;
      created_at: string;
    }>;
    const draftRows = db
      .prepare(
        "SELECT id, draft_type, title, content, created_at, updated_at FROM work_drafts WHERE user_id = ?",
      )
      .all(userId) as Array<{
      id: string;
      draft_type: WorkDraft["draftType"];
      title: string;
      content: string;
      created_at: string;
      updated_at: string;
    }>;

    const backup: BackupExport = {
      exportedAt: new Date().toISOString(),
      profile,
      progress: getProgressSummary(db, userId, localDate),
      activities: activityRows.map((row) => ({
        id: row.id,
        skill: row.skill,
        activityType: row.activity_type,
        title: row.title,
        xp: row.xp,
        score: row.score,
        durationMinutes: row.duration_minutes,
        createdAt: row.created_at,
      })),
      vocabulary: vocabularyRows.map(mapVocabulary),
      journal: journalRows.map((row) => ({
        id: row.id,
        title: row.title,
        content: row.content,
        mood: row.mood,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
      tasks: taskRows.map((row) => ({
        id: row.id,
        title: row.title,
        context: row.context,
        completed: Boolean(row.completed),
        scheduledFor: row.scheduled_for,
        createdAt: row.created_at,
      })),
      workDrafts: draftRows.map((row) => ({
        id: row.id,
        draftType: row.draft_type,
        title: row.title,
        content: row.content,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    };

    response.setHeader(
      "Content-Disposition",
      `attachment; filename="englishos-backup-${localDate}.json"`,
    );
    response.json(backup);
  });

  return router;
}
