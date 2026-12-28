/**
 * Tiny extractive summarizer over OCR text (pure JS, offline).
 * Scores sentences by keyword frequency and returns the top
 * sentences in original order. No AI/network involved — it is
 * a readability aid over text already extracted on-device.
 */

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'was', 'were',
  'be', 'been', 'for', 'on', 'at', 'by', 'with', 'as', 'it', 'its', 'this',
  'that', 'from', 'an', 'we', 'you', 'your', 'our', 'their', 'they', 'he',
  'she', 'his', 'her', 'not', 'no', 'yes', 'if', 'but', 'so', 'than', 'then',
  'when', 'while', 'will', 'can', 'could', 'should', 'would',
]);

function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const parts = normalized.match(/[^.!?\n]+[.!?]+|[^.!?\n]+$/g) ?? [];
  return parts.map((s) => s.trim()).filter((s) => s.length >= 12);
}

export function summarizeText(text: string, maxSentences = 5): string {
  const sentences = splitSentences(text);
  if (sentences.length <= maxSentences) {
    return sentences.join(' ');
  }
  const freq = new Map<string, number>();
  for (const sentence of sentences) {
    const words = sentence.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    for (const w of words) {
      if (w.length >= 3 && !STOPWORDS.has(w)) {
        freq.set(w, (freq.get(w) ?? 0) + 1);
      }
    }
  }
  const scored = sentences.map((sentence, index) => {
    const words = sentence.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    let score = 0;
    for (const w of words) {
      if (!STOPWORDS.has(w)) score += freq.get(w) ?? 0;
    }
    // Slight preference for earlier sentences (topic sentences).
    score += Math.max(0, 3 - index * 0.3);
    return { sentence, index, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.index - b.index)
    .map((s) => s.sentence)
    .join(' ');
}
