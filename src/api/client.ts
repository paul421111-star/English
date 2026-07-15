import type { ApiErrorShape } from "@shared/types";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, payload: Partial<ApiErrorShape>) {
    super(payload.message ?? "The request could not be completed.");
    this.name = "ApiError";
    this.status = status;
    this.code = payload.error ?? "REQUEST_FAILED";
    this.details = payload.details;
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    let payload: Partial<ApiErrorShape> = {};
    try {
      payload = (await response.json()) as Partial<ApiErrorShape>;
    } catch {
      payload = { message: response.statusText };
    }
    throw new ApiError(response.status, payload);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

export async function downloadBackup(date: string): Promise<void> {
  const response = await fetch(`/api/backup?date=${encodeURIComponent(date)}`, {
    credentials: "include",
  });
  if (!response.ok) throw new ApiError(response.status, { message: "Backup export failed." });
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `englishos-backup-${date}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
