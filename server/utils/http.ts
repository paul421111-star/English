import type { Response } from "express";
import type { ZodType } from "zod";

export function parseBody<T>(schema: ZodType<T>, body: unknown, response: Response): T | null {
  const result = schema.safeParse(body);
  if (!result.success) {
    response.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Some fields are invalid.",
      details: result.error.flatten(),
    });
    return null;
  }
  return result.data;
}

export function userIdOrThrow(userId: string | undefined): string {
  if (!userId) throw new Error("Authenticated user missing from request context");
  return userId;
}
