import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { AppConfig } from "./config.js";
import type { AppDatabase } from "./db.js";
import { createSessionToken, hashToken } from "./utils/security.js";

export const SESSION_COOKIE = "englishos_session";

export function createSession(
  db: AppDatabase,
  config: AppConfig,
  userId: string,
  response: Response,
): void {
  const { token, hash } = createSessionToken();
  const expiresAt = new Date(Date.now() + config.sessionDays * 86_400_000);

  db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").run(
    userId,
    new Date().toISOString(),
  );
  db.prepare("INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)").run(
    randomUUID(),
    userId,
    hash,
    expiresAt.toISOString(),
  );

  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.nodeEnv === "production",
    path: "/",
    maxAge: config.sessionDays * 86_400_000,
  });
}

export function clearSession(db: AppDatabase, request: Request, response: Response): void {
  const rawToken = request.cookies?.[SESSION_COOKIE] as string | undefined;
  if (rawToken) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(rawToken));
  response.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.app.get("env") === "production",
    path: "/",
  });
}

export function requireAuth(db: AppDatabase) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const rawToken = request.cookies?.[SESSION_COOKIE] as string | undefined;
    if (!rawToken) {
      response.status(401).json({ error: "UNAUTHENTICATED", message: "Sign in to continue." });
      return;
    }

    const tokenHash = hashToken(rawToken);
    const row = db
      .prepare(
        `SELECT user_id FROM sessions
         WHERE token_hash = ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
      )
      .get(tokenHash) as { user_id: string } | undefined;

    if (!row) {
      response.clearCookie(SESSION_COOKIE, { path: "/" });
      response
        .status(401)
        .json({ error: "UNAUTHENTICATED", message: "Your session expired. Sign in again." });
      return;
    }

    request.userId = row.user_id;
    request.sessionTokenHash = tokenHash;
    next();
  };
}
