export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  const current = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const substitution = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, substitution);
    }
    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j]!;
  }

  return previous[b.length]!;
}

export function textSimilarity(actual: string, target: string): number {
  const normalizedActual = normalizeText(actual);
  const normalizedTarget = normalizeText(target);
  if (!normalizedActual && !normalizedTarget) return 100;
  if (!normalizedActual || !normalizedTarget) return 0;
  const distance = levenshtein(normalizedActual, normalizedTarget);
  return Math.round(
    Math.max(0, 1 - distance / Math.max(normalizedActual.length, normalizedTarget.length)) * 100,
  );
}

export function keywordCoverage(actual: string, keywords: string[]): number {
  if (!keywords.length) return 100;
  const normalized = normalizeText(actual);
  const matched = keywords.filter((keyword) => normalized.includes(normalizeText(keyword))).length;
  return Math.round((matched / keywords.length) * 100);
}

export function speakingScore(actual: string, example: string, keywords: string[]): number {
  const similarity = textSimilarity(actual, example);
  const coverage = keywordCoverage(actual, keywords);
  const wordCount = normalizeText(actual).split(" ").filter(Boolean).length;
  const completeness = Math.min(100, wordCount * 12);
  return Math.round(coverage * 0.5 + similarity * 0.25 + completeness * 0.25);
}

export function listeningScore(
  answers: Record<number, number>,
  expected: Array<{ answer: number }>,
  dictation: string,
  dictationTarget: string,
): number {
  const correct = expected.filter((question, index) => answers[index] === question.answer).length;
  const comprehension = expected.length ? (correct / expected.length) * 100 : 0;
  const dictationScore = textSimilarity(dictation, dictationTarget);
  return Math.round(comprehension * 0.65 + dictationScore * 0.35);
}
