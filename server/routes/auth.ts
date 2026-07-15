import { randomUUID } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { AppConfig } from "../config.js";
import type { AppDatabase } from "../db.js";
import { clearSession, createSession, requireAuth } from "../auth.js";
import { getUserProfile } from "../services/users.js";
import { parseBody, userIdOrThrow } from "../utils/http.js";
import { hashPassword, verifyPassword } from "../utils/security.js";

const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z
    .string()
    .min(8)
    .max(128)
    .regex(/[a-z]/, "Use at least one lowercase letter.")
    .regex(/[A-Z]/, "Use at least one uppercase letter.")
    .regex(/[0-9]/, "Use at least one number."),
});

const registerSchema = credentialsSchema.extend({
  displayName: z.string().trim().min(2).max(60),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[a-z]/, "Use at least one lowercase letter.")
    .regex(/[A-Z]/, "Use at least one uppercase letter.")
    .regex(/[0-9]/, "Use at least one number."),
});

export function createAuthRouter(db: AppDatabase, config: AppConfig): Router {
  const router = Router();
  const authLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: config.nodeEnv === "test" ? 1_000 : 25,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  router.post("/register", authLimiter, (request, response) => {
    const body = parseBody(registerSchema, request.body, response);
    if (!body) return;

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(body.email);
    if (existing) {
      response
        .status(409)
        .json({ error: "EMAIL_IN_USE", message: "An account already exists for this email." });
      return;
    }

    const userId = randomUUID();
    db.exec("BEGIN");
    try {
      db.prepare(
        "INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)",
      ).run(userId, body.email, hashPassword(body.password), body.displayName);
      db.prepare("INSERT INTO profiles (user_id) VALUES (?)").run(userId);
      db.prepare("INSERT INTO progress (user_id) VALUES (?)").run(userId);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }

    createSession(db, config, userId, response);
    const user = getUserProfile(db, userId);
    response.status(201).json({ user });
  });

  router.post("/login", authLimiter, (request, response) => {
    const body = parseBody(credentialsSchema, request.body, response);
    if (!body) return;

    const row = db
      .prepare("SELECT id, password_hash FROM users WHERE email = ?")
      .get(body.email) as { id: string; password_hash: string } | undefined;

    if (!row || !verifyPassword(body.password, row.password_hash)) {
      response
        .status(401)
        .json({ error: "INVALID_CREDENTIALS", message: "Email or password is incorrect." });
      return;
    }

    createSession(db, config, row.id, response);
    response.json({ user: getUserProfile(db, row.id) });
  });

  router.post("/logout", (request, response) => {
    clearSession(db, request, response);
    response.status(204).end();
  });

  router.post("/password", requireAuth(db), (request, response) => {
    const body = parseBody(passwordChangeSchema, request.body, response);
    if (!body) return;
    const userId = userIdOrThrow(request.userId);
    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(userId) as
      | { password_hash: string }
      | undefined;
    if (!row || !verifyPassword(body.currentPassword, row.password_hash)) {
      response
        .status(400)
        .json({ error: "INVALID_PASSWORD", message: "The current password is incorrect." });
      return;
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      hashPassword(body.newPassword),
      userId,
    );
    if (request.sessionTokenHash) {
      db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").run(
        userId,
        request.sessionTokenHash,
      );
    }
    response.status(204).end();
  });

  router.get("/me", requireAuth(db), (request, response) => {
    const user = getUserProfile(db, userIdOrThrow(request.userId));
    if (!user) {
      response
        .status(404)
        .json({ error: "USER_NOT_FOUND", message: "The user profile was not found." });
      return;
    }
    response.json({ user });
  });

  return router;
}
