/**
 * Keyphrase matching for the URL and density checks.
 *
 * Words match without regard to case or accents, and a trailing possessive
 * is ignored ("Baltimore's" counts as "baltimore"). Common function words are
 * dropped from the keyphrase before matching, so "SEO in Baltimore" needs
 * "seo" and "baltimore", in any order. Yoast SEO matches the keyphrase the
 * same way in the slug and in the text (word order ignored since Yoast 9.0).
 */

/** Function words dropped from a keyphrase before matching. */
export const KEYPHRASE_STOP_WORDS: ReadonlySet<string> = new Set([
  "a",
  "an",
  "the",
  "of",
  "in",
  "on",
  "for",
  "to",
  "and",
  "or",
  "with",
  "by",
  "at",
  "from",
  "is",
  "are",
]);

/** Density at or above this percentage passes. */
export const DENSITY_MIN_PERCENT = 0.5;
/** Density at or below this percentage passes. */
export const DENSITY_MAX_PERCENT = 3;

// A word is a run of letters or digits; an inner apostrophe keeps "don't" and
// "Baltimore's" whole. Hyphens, dots, slashes and underscores separate words.
const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/['’]s$/u, "");
}

/** The words of a piece of text, normalized for matching. */
export function tokenizeWords(text: string): string[] {
  return (text.match(WORD_RE) ?? []).map(normalizeWord).filter(Boolean);
}

/**
 * The keyphrase words that must all be present for a match: every word minus
 * the function words, or every word when the keyphrase is nothing but
 * function words.
 */
export function keyphraseContentWords(keyphrase: string): string[] {
  const words = tokenizeWords(keyphrase);
  const content = words.filter((word) => !KEYPHRASE_STOP_WORDS.has(word));
  return content.length > 0 ? content : words;
}

/** Splits a paragraph into sentences at ., !, ? or an ellipsis followed by whitespace. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…]["'”’)\]]*)\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * How many times the keyphrase occurs in one sentence: the sentence must hold
 * every content word, in any order. A sentence that holds each word twice
 * counts twice.
 */
export function countKeyphraseInSentence(
  sentenceWords: string[],
  keyWords: string[],
): number {
  if (keyWords.length === 0) return 0;
  const have = new Map<string, number>();
  for (const word of sentenceWords) have.set(word, (have.get(word) ?? 0) + 1);
  const need = new Map<string, number>();
  for (const word of keyWords) need.set(word, (need.get(word) ?? 0) + 1);
  let occurrences = Number.POSITIVE_INFINITY;
  for (const [word, count] of need) {
    occurrences = Math.min(occurrences, Math.floor((have.get(word) ?? 0) / count));
  }
  return Number.isFinite(occurrences) ? occurrences : 0;
}

export interface KeyphraseDensity {
  /** Sentences (or repeats within a sentence) that hold every content word. */
  occurrences: number;
  /** Words in the same text the occurrences were counted in. */
  words: number;
  /** occurrences / words, as a percentage. */
  density: number;
}

/**
 * Keyphrase density over the given paragraphs: occurrences counted per
 * sentence, divided by the word count of those same paragraphs.
 */
export function measureKeyphraseDensity(
  paragraphs: string[],
  keyphrase: string,
): KeyphraseDensity {
  const keyWords = keyphraseContentWords(keyphrase);
  let occurrences = 0;
  let words = 0;
  for (const paragraph of paragraphs) {
    for (const sentence of splitSentences(paragraph)) {
      const sentenceWords = tokenizeWords(sentence);
      words += sentenceWords.length;
      occurrences += countKeyphraseInSentence(sentenceWords, keyWords);
    }
  }
  return {
    occurrences,
    words,
    density: words > 0 ? (occurrences / words) * 100 : 0,
  };
}

/** Under 0.5% (in whole-number arithmetic, so 0.5% exactly is in range). */
export function isDensityTooLow({ occurrences, words }: KeyphraseDensity): boolean {
  return occurrences * 100 < DENSITY_MIN_PERCENT * words;
}

/** Over 3% (in whole-number arithmetic, so 3% exactly is in range). */
export function isDensityTooHigh({ occurrences, words }: KeyphraseDensity): boolean {
  return occurrences * 100 > DENSITY_MAX_PERCENT * words;
}

/** The URL's path, percent-decoded. Empty when the URL cannot be parsed. */
export function decodedUrlPath(url: string): string {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return "";
  }
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/**
 * True when every content word of the keyphrase appears in the URL path, in
 * any order. The host is ignored; "-", "_", "/" and "." separate words.
 */
export function urlPathContainsKeyphrase(url: string, keyphrase: string): boolean {
  const keyWords = keyphraseContentWords(keyphrase.replace(/[-_/.]+/g, " "));
  if (keyWords.length === 0) return false;
  const pathWords = new Set(tokenizeWords(decodedUrlPath(url).replace(/[-_/.]+/g, " ")));
  return keyWords.every((word) => pathWords.has(word));
}
