import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { DailyTask } from "../../shared/types.js";
import { requireAuth } from "../auth.js";
import type { AppDatabase } from "../db.js";
import { parseBody, userIdOrThrow } from "../utils/http.js";

const taskSchema = z.object({
  title: z.string().trim().min(2).max(180),
  context: z.enum(["life", "work", "study"]),
  scheduledFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
const patchSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  context: z.enum(["life", "work", "study"]).optional(),
  scheduledFor: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  completed: z.boolean().optional(),
});

interface TaskRow {
  id: string;
  title: string;
  context: DailyTask["context"];
  completed: number;
  scheduled_for: string;
  created_at: string;
}

function mapRow(row: TaskRow): DailyTask {
  return {
    id: row.id,
    title: row.title,
    context: row.context,
    completed: Boolean(row.completed),
    scheduledFor: row.scheduled_for,
    createdAt: row.created_at,
  };
}

export function createTaskRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get("/", (request, response) => {
    const date = typeof request.query.date === "string" ? request.query.date : null;
    const rows = date
      ? (db
          .prepare(
            `SELECT id, title, context, completed, scheduled_for, created_at
             FROM daily_tasks WHERE user_id = ? AND scheduled_for = ?
             ORDER BY completed ASC, created_at ASC`,
          )
          .all(userIdOrThrow(request.userId), date) as unknown as TaskRow[])
      : (db
          .prepare(
            `SELECT id, title, context, completed, scheduled_for, created_at
             FROM daily_tasks WHERE user_id = ? ORDER BY scheduled_for DESC, completed ASC`,
          )
          .all(userIdOrThrow(request.userId)) as unknown as TaskRow[]);
    response.json({ tasks: rows.map(mapRow) });
  });

  router.post("/", (request, response) => {
    const body = parseBody(taskSchema, request.body, response);
    if (!body) return;
    const id = randomUUID();
    db.prepare(
      "INSERT INTO daily_tasks (id, user_id, title, context, scheduled_for) VALUES (?, ?, ?, ?, ?)",
    ).run(id, userIdOrThrow(request.userId), body.title, body.context, body.scheduledFor);
    const row = db
      .prepare(
        "SELECT id, title, context, completed, scheduled_for, created_at FROM daily_tasks WHERE id = ?",
      )
      .get(id) as unknown as TaskRow;
    response.status(201).json({ task: mapRow(row) });
  });

  router.patch("/:id", (request, response) => {
    const body = parseBody(patchSchema, request.body, response);
    if (!body) return;
    const userId = userIdOrThrow(request.userId);
    const existing = db
      .prepare(
        "SELECT id, title, context, completed, scheduled_for, created_at FROM daily_tasks WHERE id = ? AND user_id = ?",
      )
      .get(request.params.id, userId) as unknown as TaskRow | undefined;
    if (!existing) {
      response.status(404).json({ error: "NOT_FOUND", message: "Task not found." });
      return;
    }

    db.prepare(
      `UPDATE daily_tasks SET title = ?, context = ?, completed = ?, scheduled_for = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      body.title ?? existing.title,
      body.context ?? existing.context,
      (body.completed ?? Boolean(existing.completed)) ? 1 : 0,
      body.scheduledFor ?? existing.scheduled_for,
      request.params.id,
      userId,
    );
    const row = db
      .prepare(
        "SELECT id, title, context, completed, scheduled_for, created_at FROM daily_tasks WHERE id = ?",
      )
      .get(request.params.id) as unknown as TaskRow;
    response.json({ task: mapRow(row) });
  });

  router.delete("/:id", (request, response) => {
    const result = db
      .prepare("DELETE FROM daily_tasks WHERE id = ? AND user_id = ?")
      .run(request.params.id, userIdOrThrow(request.userId));
    if (result.changes === 0) {
      response.status(404).json({ error: "NOT_FOUND", message: "Task not found." });
      return;
    }
    response.status(204).end();
  });

  return router;
}
