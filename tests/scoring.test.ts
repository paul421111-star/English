import { describe, expect, it } from "vitest";
import {
  keywordCoverage,
  listeningScore,
  normalizeText,
  speakingScore,
  textSimilarity,
} from "../src/utils/scoring";

describe("practice scoring", () => {
  it("normalizes case, accents, punctuation and extra whitespace", () => {
    expect(normalizeText("  Café, TEAM!  ")).toBe("cafe team");
  });

  it("keeps exact and near-exact dictation scores predictable", () => {
    expect(textSimilarity("We need a clear decision.", "We need a clear decision.")).toBe(100);
    expect(textSimilarity("", "We need a clear decision.")).toBe(0);
    expect(textSimilarity("We need clear decision", "We need a clear decision")).toBeGreaterThan(
      85,
    );
  });

  it("weights target language and completeness in speaking", () => {
    const strong = speakingScore(
      "I recommend that we test a smaller version before committing to the full launch.",
      "I recommend testing a smaller version before committing to the full launch.",
      ["recommend", "smaller version", "before committing"],
    );
    const weak = speakingScore(
      "Maybe later.",
      "I recommend testing a smaller version before committing.",
      ["recommend", "smaller version", "before committing"],
    );

    expect(
      keywordCoverage("I recommend a smaller version before committing.", [
        "recommend",
        "smaller version",
      ]),
    ).toBe(100);
    expect(strong).toBeGreaterThan(weak);
    expect(strong).toBeGreaterThanOrEqual(75);
  });

  it("combines comprehension and dictation for listening", () => {
    const score = listeningScore(
      { 0: 1, 1: 0 },
      [{ answer: 1 }, { answer: 0 }],
      "The team needs one clear owner.",
      "The team needs one clear owner.",
    );
    expect(score).toBe(100);
  });
});
