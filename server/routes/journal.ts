import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { JournalEntry } from "../../shared/types.js";
import { requireAuth } from "../auth.js";
import type { AppDatabase } from "../db.js";
import { recordActivity } from "../services/progress.js";
import { parseBody, userIdOrThrow } from "../utils/http.js";

const moodSchema = z.enum(["focused", "confident", "curious", "challenged", "proud"]);
const createSchema = z.object({
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(10).max(12_000),
  mood: moodSchema,
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  missionId: z.string().trim().max(120).optional(),
});
const updateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(10).max(12_000),
  mood: moodSchema,
});

interface JournalRow {
  id: string;
  title: string;
  content: string;
  mood: JournalEntry["mood"];
  created_at: string;
  updated_at: string;
}

function mapRow(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    mood: row.mood,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createJournalRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get("/", (request, response) => {
    const rows = db
      .prepare(
        `SELECT id, title, content, mood, created_at, updated_at
         FROM journal_entries WHERE user_id = ? ORDER BY updated_at DESC`,
      )
      .all(userIdOrThrow(request.userId)) as unknown as JournalRow[];
    response.json({ entries: rows.map(mapRow) });
  });

  router.post("/", (request, response) => {
    const body = parseBody(createSchema, request.body, response);
    if (!body) return;
    const userId = userIdOrThrow(request.userId);
    const id = randomUUID();
    db.prepare(
      "INSERT INTO journal_entries (id, user_id, title, content, mood) VALUES (?, ?, ?, ?, ?)",
    ).run(id, userId, body.title, body.content, body.mood);

    const wordCount = body.content.split(/\s+/).filter(Boolean).length;
    const score = Math.min(100, 45 + Math.round(wordCount / 2));
    recordActivity(db, userId, {
      skill: "writing",
      activityType: "journal",
      title: body.title,
      xp: Math.min(20, 5 + Math.floor(wordCount / 20) * 2),
      score,
      durationMinutes: Math.max(2, Math.round(wordCount / 18)),
      localDate: body.localDate,
      itemId: body.missionId ?? id,
      metadata: { wordCount, mood: body.mood, entryId: id },
    });

    const row = db
      .prepare(
        "SELECT id, title, content, mood, created_at, updated_at FROM journal_entries WHERE id = ?",
      )
      .get(id) as unknown as JournalRow;
    response.status(201).json({ entry: mapRow(row) });
  });

  router.put("/:id", (request, response) => {
    const body = parseBody(updateSchema, request.body, response);
    if (!body) return;
    const result = db
      .prepare(
        `UPDATE journal_entries
         SET title = ?, content = ?, mood = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ? AND user_id = ?`,
      )
      .run(body.title, body.content, body.mood, request.params.id, userIdOrThrow(request.userId));
    if (result.changes === 0) {
      response.status(404).json({ error: "NOT_FOUND", message: "Journal entry not found." });
      return;
    }
    const row = db
      .prepare(
        "SELECT id, title, content, mood, created_at, updated_at FROM journal_entries WHERE id = ?",
      )
      .get(request.params.id) as unknown as JournalRow;
    response.json({ entry: mapRow(row) });
  });

  router.delete("/:id", (request, response) => {
    const result = db
      .prepare("DELETE FROM journal_entries WHERE id = ? AND user_id = ?")
      .run(request.params.id, userIdOrThrow(request.userId));
    if (result.changes === 0) {
      response.status(404).json({ error: "NOT_FOUND", message: "Journal entry not found." });
      return;
    }
    response.status(204).end();
  });

  return router;
}
