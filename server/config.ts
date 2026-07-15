import path from "node:path";

export interface AppConfig {
  port: number;
  databasePath: string;
  clientOrigin: string;
  sessionDays: number;
  nodeEnv: "development" | "test" | "production";
  seedDemoUser: boolean;
}

function asBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const nodeEnv = (process.env.NODE_ENV ?? "development") as AppConfig["nodeEnv"];
  const configuredPath = process.env.DATABASE_PATH ?? "server/data/englishos.db";

  return {
    port: Number(process.env.PORT ?? 3333),
    databasePath:
      configuredPath === ":memory:" ? configuredPath : path.resolve(process.cwd(), configuredPath),
    clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
    sessionDays: Number(process.env.SESSION_DAYS ?? 30),
    nodeEnv,
    seedDemoUser: asBoolean(process.env.SEED_DEMO_USER, nodeEnv !== "test"),
    ...overrides,
  };
}
