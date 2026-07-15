import fs from "node:fs";
import path from "node:path";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import type { AppConfig } from "./config.js";
import type { AppDatabase } from "./db.js";
import { createAuthRouter } from "./routes/auth.js";
import { createCoreRouter } from "./routes/core.js";
import { createJournalRouter } from "./routes/journal.js";
import { createTaskRouter } from "./routes/tasks.js";
import { createWorkRouter } from "./routes/work.js";

interface CreateAppOptions {
  db: AppDatabase;
  config: AppConfig;
  clientDist?: string;
}

export function createApp({ db, config, clientDist }: CreateAppOptions) {
  const app = express();
  app.disable("x-powered-by");
  if (config.nodeEnv === "production") app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy:
        config.nodeEnv === "production"
          ? {
              directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
                fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
                imgSrc: ["'self'", "data:"],
                connectSrc: ["'self'"],
                mediaSrc: ["'self'", "blob:"],
              },
            }
          : false,
    }),
  );
  app.use(compression());
  app.use(
    cors({
      origin: config.nodeEnv === "production" ? false : config.clientOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok", service: "englishos-api", time: new Date().toISOString() });
  });

  app.use("/api/auth", createAuthRouter(db, config));
  app.use("/api", createCoreRouter(db));
  app.use("/api/journal", createJournalRouter(db));
  app.use("/api/tasks", createTaskRouter(db));
  app.use("/api/work", createWorkRouter(db));

  app.use("/api", (_request, response) => {
    response
      .status(404)
      .json({ error: "API_NOT_FOUND", message: "The requested API endpoint does not exist." });
  });

  if (clientDist && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist, { maxAge: config.nodeEnv === "production" ? "1h" : 0 }));
    app.use((request, response, next) => {
      if (request.method !== "GET") return next();
      response.sendFile(path.join(clientDist, "index.html"));
    });
  }

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    console.error(error);
    const message =
      config.nodeEnv === "production"
        ? "An unexpected error occurred."
        : String(error?.message ?? error);
    response.status(500).json({ error: "INTERNAL_ERROR", message });
  };
  app.use(errorHandler);

  return app;
}
