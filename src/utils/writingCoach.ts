export interface WritingSuggestion {
  title: string;
  detail: string;
  severity: "info" | "improve" | "strong";
}

export function reviewWriting(content: string): WritingSuggestion[] {
  const text = content.trim();
  if (!text) return [];
  const suggestions: WritingSuggestion[] = [];
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const words = text.split(/\s+/).filter(Boolean);

  if (!/^[A-Z]/.test(text)) {
    suggestions.push({
      title: "Start with a capital letter",
      detail: "English sentences begin with a capital letter.",
      severity: "improve",
    });
  }
  if (!/[.!?]$/.test(text)) {
    suggestions.push({
      title: "Close the final sentence",
      detail: "Add final punctuation so the thought feels complete.",
      severity: "improve",
    });
  }
  if (/\bvery\b/gi.test(text)) {
    suggestions.push({
      title: "Replace “very” once",
      detail: "Try a more precise adjective: very tired → exhausted; very important → essential.",
      severity: "info",
    });
  }
  if (/\bactually\b/gi.test(text)) {
    suggestions.push({
      title: "Check “actually”",
      detail: "In English, “actually” usually means “in fact,” not “currently.”",
      severity: "info",
    });
  }
  if (/\bpretend\b/gi.test(text)) {
    suggestions.push({
      title: "Check “pretend”",
      detail: "“Pretend” means to act as if something is true. Use “intend” for “pretender.”",
      severity: "info",
    });
  }
  const longSentences = sentences.filter((sentence) => sentence.split(/\s+/).length > 28).length;
  if (longSentences > 0) {
    suggestions.push({
      title: "Shorten one long sentence",
      detail: `${longSentences} sentence${longSentences > 1 ? "s are" : " is"} over 28 words. Split ideas for clarity.`,
      severity: "improve",
    });
  }
  if (
    sentences.length >= 3 &&
    !/\b(because|however|although|therefore|while|so|but)\b/i.test(text)
  ) {
    suggestions.push({
      title: "Connect your ideas",
      detail: "Add a connector such as because, however, while or therefore.",
      severity: "info",
    });
  }
  if (words.length >= 60) {
    suggestions.push({
      title: "Strong writing volume",
      detail: `You produced ${words.length} words in English. Now revise for precision, not perfection.`,
      severity: "strong",
    });
  }

  return suggestions.slice(0, 5);
}
