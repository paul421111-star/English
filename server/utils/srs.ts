import type { VocabularyRating, VocabularyState } from "../../shared/types.js";
import { addDays, addMinutes } from "./date.js";

export interface SrsInput {
  rating: VocabularyRating;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  now?: string;
}

export interface SrsResult {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
  state: VocabularyState;
  correct: boolean;
}

export function scheduleReview(input: SrsInput): SrsResult {
  const now = input.now ?? new Date().toISOString();
  const ease = Math.max(1.3, input.easeFactor || 2.5);

  if (input.rating === "again") {
    return {
      repetitions: 0,
      intervalDays: 0,
      easeFactor: Math.max(1.3, ease - 0.2),
      dueAt: addMinutes(now, 10),
      state: "learning",
      correct: false,
    };
  }

  if (input.rating === "hard") {
    const intervalDays = Math.max(1, Math.round(Math.max(1, input.intervalDays) * 1.2));
    return {
      repetitions: Math.max(1, input.repetitions),
      intervalDays,
      easeFactor: Math.max(1.3, ease - 0.15),
      dueAt: addDays(now, intervalDays),
      state: "learning",
      correct: true,
    };
  }

  const repetitions = input.repetitions + 1;
  const baseInterval =
    repetitions === 1
      ? input.rating === "easy"
        ? 4
        : 1
      : repetitions === 2
        ? 3
        : Math.max(1, input.intervalDays);
  const multiplier = input.rating === "easy" ? ease * 1.3 : ease;
  const intervalDays =
    repetitions <= 2 ? baseInterval : Math.max(4, Math.round(baseInterval * multiplier));
  const easeFactor = Math.min(3.2, ease + (input.rating === "easy" ? 0.15 : 0));

  return {
    repetitions,
    intervalDays,
    easeFactor,
    dueAt: addDays(now, intervalDays),
    state: repetitions >= 6 || intervalDays >= 45 ? "mastered" : "review",
    correct: true,
  };
}
