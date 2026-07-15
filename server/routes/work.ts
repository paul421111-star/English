import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { WorkDraft } from "../../shared/types.js";
import { requireAuth } from "../auth.js";
import type { AppDatabase } from "../db.js";
import { recordActivity } from "../services/progress.js";
import { parseBody, userIdOrThrow } from "../utils/http.js";

const draftTypeSchema = z.enum(["email", "standup", "meeting", "presentation"]);
const createSchema = z.object({
  draftType: draftTypeSchema,
  title: z.string().trim().min(2).max(140),
  content: z.string().trim().min(10).max(20_000),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  missionId: z.string().trim().max(120).optional(),
});
const updateSchema = z.object({
  draftType: draftTypeSchema,
  title: z.string().trim().min(2).max(140),
  content: z.string().trim().min(10).max(20_000),
});

interface DraftRow {
  id: string;
  draft_type: WorkDraft["draftType"];
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

function mapRow(row: DraftRow): WorkDraft {
  return {
    id: row.id,
    draftType: row.draft_type,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createWorkRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get("/drafts", (request, response) => {
    const rows = db
      .prepare(
        `SELECT id, draft_type, title, content, created_at, updated_at
         FROM work_drafts WHERE user_id = ? ORDER BY updated_at DESC`,
      )
      .all(userIdOrThrow(request.userId)) as unknown as DraftRow[];
    response.json({ drafts: rows.map(mapRow) });
  });

  router.post("/drafts", (request, response) => {
    const body = parseBody(createSchema, request.body, response);
    if (!body) return;
    const userId = userIdOrThrow(request.userId);
    const id = randomUUID();
    db.prepare(
      `INSERT INTO work_drafts (id, user_id, draft_type, title, content)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(id, userId, body.draftType, body.title, body.content);

    recordActivity(db, userId, {
      skill: "work",
      activityType: body.draftType,
      title: body.title,
      xp: 12,
      score: 70,
      durationMinutes: Math.max(3, Math.round(body.content.split(/\s+/).length / 20)),
      localDate: body.localDate,
      itemId: body.missionId ?? id,
      metadata: { draftType: body.draftType, draftId: id },
    });

    const row = db
      .prepare(
        "SELECT id, draft_type, title, content, created_at, updated_at FROM work_drafts WHERE id = ?",
      )
      .get(id) as unknown as DraftRow;
    response.status(201).json({ draft: mapRow(row) });
  });

  router.put("/drafts/:id", (request, response) => {
    const body = parseBody(updateSchema, request.body, response);
    if (!body) return;
    const result = db
      .prepare(
        `UPDATE work_drafts SET draft_type = ?, title = ?, content = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ? AND user_id = ?`,
      )
      .run(
        body.draftType,
        body.title,
        body.content,
        request.params.id,
        userIdOrThrow(request.userId),
      );
    if (result.changes === 0) {
      response.status(404).json({ error: "NOT_FOUND", message: "Draft not found." });
      return;
    }
    const row = db
      .prepare(
        "SELECT id, draft_type, title, content, created_at, updated_at FROM work_drafts WHERE id = ?",
      )
      .get(request.params.id) as unknown as DraftRow;
    response.json({ draft: mapRow(row) });
  });

  router.delete("/drafts/:id", (request, response) => {
    const result = db
      .prepare("DELETE FROM work_drafts WHERE id = ? AND user_id = ?")
      .run(request.params.id, userIdOrThrow(request.userId));
    if (result.changes === 0) {
      response.status(404).json({ error: "NOT_FOUND", message: "Draft not found." });
      return;
    }
    response.status(204).end();
  });

  return router;
}
