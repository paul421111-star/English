import { describe, expect, it } from "vitest";
import { scheduleReview } from "../server/utils/srs.js";

const now = "2026-07-15T12:00:00.000Z";

describe("spaced repetition scheduler", () => {
  it("returns a failed card to a short learning interval", () => {
    const result = scheduleReview({
      rating: "again",
      repetitions: 4,
      intervalDays: 12,
      easeFactor: 2.5,
      now,
    });

    expect(result.correct).toBe(false);
    expect(result.state).toBe("learning");
    expect(result.repetitions).toBe(0);
    expect(result.intervalDays).toBe(0);
    expect(result.easeFactor).toBeCloseTo(2.3);
    expect(result.dueAt).toBe("2026-07-15T12:10:00.000Z");
  });

  it("graduates successful repetitions into longer review intervals", () => {
    const first = scheduleReview({
      rating: "good",
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      now,
    });
    const second = scheduleReview({
      rating: "good",
      repetitions: first.repetitions,
      intervalDays: first.intervalDays,
      easeFactor: first.easeFactor,
      now,
    });
    const third = scheduleReview({
      rating: "easy",
      repetitions: second.repetitions,
      intervalDays: second.intervalDays,
      easeFactor: second.easeFactor,
      now,
    });

    expect(first.intervalDays).toBe(1);
    expect(second.intervalDays).toBe(3);
    expect(third.intervalDays).toBeGreaterThan(second.intervalDays);
    expect(third.correct).toBe(true);
  });

  it("marks mature cards as mastered", () => {
    const result = scheduleReview({
      rating: "good",
      repetitions: 5,
      intervalDays: 20,
      easeFactor: 2.5,
      now,
    });

    expect(result.repetitions).toBe(6);
    expect(result.intervalDays).toBe(50);
    expect(result.state).toBe("mastered");
  });
});
