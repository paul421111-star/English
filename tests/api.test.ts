import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app.js";
import { loadConfig, type AppConfig } from "../server/config.js";
import { createDatabase, type AppDatabase } from "../server/db.js";

const today = "2026-07-15";

describe("EnglishOS API", () => {
  let db: AppDatabase;
  let config: AppConfig;
  let agent: ReturnType<typeof request.agent>;

  beforeAll(() => {
    config = loadConfig({
      databasePath: ":memory:",
      nodeEnv: "test",
      seedDemoUser: false,
      clientOrigin: "http://localhost:5173",
      sessionDays: 1,
    });
    db = createDatabase(config);
    agent = request.agent(createApp({ db, config }));
  });

  afterAll(() => {
    db.close();
  });

  it("rejects private endpoints before authentication", async () => {
    const response = await request(createApp({ db, config })).get(`/api/dashboard?date=${today}`);
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("UNAUTHENTICATED");
  });

  it("registers, persists a session and configures the learning profile", async () => {
    const registered = await agent.post("/api/auth/register").send({
      displayName: "Marina Silva",
      email: "marina@example.com",
      password: "StrongPass9",
    });

    expect(registered.status).toBe(201);
    expect(registered.headers["set-cookie"]?.[0]).toContain("englishos_session=");
    expect(registered.body.user.onboardingComplete).toBe(false);

    const profile = await agent.put("/api/profile").send({
      currentLevel: "B2",
      learningGoal: "career",
      dailyMinutes: 35,
      dailyXpGoal: 70,
      englishOnly: true,
      theme: "dark",
      onboardingComplete: true,
    });

    expect(profile.status).toBe(200);
    expect(profile.body.user).toMatchObject({
      currentLevel: "B2",
      learningGoal: "career",
      dailyMinutes: 35,
      dailyXpGoal: 70,
      englishOnly: true,
      theme: "dark",
      onboardingComplete: true,
    });

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("marina@example.com");
  });

  it("records learning evidence and updates XP, streak and mastery", async () => {
    const activity = await agent.post("/api/activities").send({
      skill: "grammar",
      activityType: "active-recall",
      title: "Conditionals under pressure",
      xp: 25,
      score: 84,
      durationMinutes: 18,
      localDate: today,
      itemId: "b2-conditionals-01",
      metadata: { attempts: 6 },
    });
    expect(activity.status).toBe(201);
    expect(activity.body.id).toEqual(expect.any(String));

    const dashboard = await agent.get(`/api/dashboard?date=${today}`);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.progress).toMatchObject({ totalXp: 25, todayXp: 25, streak: 1 });
    expect(
      dashboard.body.skillMastery.find((item: { skill: string }) => item.skill === "grammar"),
    ).toMatchObject({
      score: 84,
      sessions: 1,
    });
  });

  it("persists spaced repetition, tasks, journal entries and work drafts", async () => {
    const review = await agent.post("/api/vocabulary/review").send({
      wordId: "b2-trade-off",
      level: "B2",
      rating: "easy",
      localDate: today,
      missionId: "b2-vocabulary-mission",
    });
    expect(review.status).toBe(200);
    expect(review.body.review).toMatchObject({
      wordId: "b2-trade-off",
      repetitions: 1,
      intervalDays: 4,
    });
    expect(review.body.xpEarned).toBe(6);

    const task = await agent.post("/api/tasks").send({
      title: "Describe the product decision in English",
      context: "work",
      scheduledFor: today,
    });
    expect(task.status).toBe(201);

    const taskUpdate = await agent
      .patch(`/api/tasks/${task.body.task.id}`)
      .send({ completed: true });
    expect(taskUpdate.status).toBe(200);
    expect(taskUpdate.body.task.completed).toBe(true);

    const journal = await agent.post("/api/journal").send({
      title: "Decision reflection",
      content:
        "Today I explained one difficult trade-off and made the next action explicit for the team.",
      mood: "focused",
      localDate: today,
      missionId: "b2-writing-mission",
    });
    expect(journal.status).toBe(201);
    expect(journal.body.entry.title).toBe("Decision reflection");

    const draft = await agent.post("/api/work/drafts").send({
      draftType: "email",
      title: "Launch decision",
      content:
        "Hi team, I am writing to confirm the launch decision and the owner of the next action.",
      localDate: today,
      missionId: "b2-work-mission",
    });
    expect(draft.status).toBe(201);
    expect(draft.body.draft.draftType).toBe("email");

    const dashboard = await agent.get(`/api/dashboard?date=${today}`);
    expect(dashboard.body.progress.totalXp).toBeGreaterThan(25);
    expect(dashboard.body.progress.wordsLearning).toBe(1);
  });

  it("exports a complete user-owned backup and invalidates the session on logout", async () => {
    const backup = await agent.get(`/api/backup?date=${today}`);
    expect(backup.status).toBe(200);
    expect(backup.body.profile.email).toBe("marina@example.com");
    expect(backup.body.activities.length).toBeGreaterThanOrEqual(4);
    expect(backup.body.vocabulary).toHaveLength(1);
    expect(backup.body.journal).toHaveLength(1);
    expect(backup.body.tasks).toHaveLength(1);
    expect(backup.body.workDrafts).toHaveLength(1);

    const logout = await agent.post("/api/auth/logout");
    expect(logout.status).toBe(204);

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(401);
  });
});
