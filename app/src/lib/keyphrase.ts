/**
 * Keyphrase matching for the URL check.
 *
 * Words match without regard to case or accents, and a trailing possessive
 * is ignored ("Baltimore's" counts as "baltimore"). Common function words are
 * dropped from the keyphrase before matching, so "SEO in Baltimore" needs
 * "seo" and "baltimore", in any order, as Yoast SEO's slug check has done
 * since Yoast 9.0.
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
