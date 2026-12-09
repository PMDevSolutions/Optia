import type { PageSEOData, SEOCheck, CheckCategory } from "@/types/seo";
import { getLearnMoreUrl } from "@/lib/docs-links";
import {
  decodedUrlPath,
  keyphraseContentWords,
  isDensityTooHigh,
  isDensityTooLow,
  measureKeyphraseDensity,
  tokenizeWords,
  urlPathContainsKeyphrase,
} from "@/lib/keyphrase";
import { SUGGESTION_LENGTHS } from "@/lib/suggestion-length";

export interface AnalyzerOptions {
  keyword: string;
  secondaryKeywords?: string;
  /**
   * The page type the user chose (Pro advanced options). Empty or absent
   * means "not chosen": the type is inferred from the URL (resolvePageType).
   */
  pageType?: string;
}

/** The inferred type of any page that is not the site root. */
export const GENERAL_PAGE_TYPE = "page";

/** True for the site root: an empty path, "/", or a root index file. */
export function isHomepageUrl(url: string): boolean {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return false;
  }
  return path === "" || path === "/" || /^\/index\.(?:html?|php)$/i.test(path);
}

/**
 * The page type to score against: the user's explicit choice when there is
 * one, otherwise "homepage" for the site root and GENERAL_PAGE_TYPE for
 * every other URL (#99).
 */
export function resolvePageType(pageType: string | undefined, url: string): string {
  const chosen = pageType?.trim();
  if (chosen) return chosen;
  return isHomepageUrl(url) ? "homepage" : GENERAL_PAGE_TYPE;
}

/**
 * The paragraph the introduction check reads. The AI suggestion for that
 * check must send this same paragraph.
 */
export function getIntroduction(data: PageSEOData): string {
  return data.introduction ?? data.paragraphs[0] ?? "";
}

const IMAGE_SIZE_LIMIT_BYTES = 500 * 1024;

function excerpt(text: string, max = 90): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}...` : text;
}

function fileName(url: string): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    return parts.length > 0 ? decodeURIComponent(parts[parts.length - 1]) : url;
  } catch {
    return url;
  }
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function containsKeywordWB(text: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

function containsAnyKeyword(text: string, primary: string, secondary: string[]): boolean {
  if (containsKeywordWB(text, primary)) return true;
  return secondary.some((kw) => kw.trim() && containsKeywordWB(text, kw.trim()));
}

/**
 * The H2 to suggest rewriting: the one that already shares the most words with
 * the keyword, or the first one with any text when none does.
 */
function pickH2ForKeyword(h2s: string[], keyword: string): number {
  const wanted = keyphraseContentWords(keyword);
  let best = -1;
  let bestShared = -1;
  h2s.forEach((text, index) => {
    if (!text) return;
    const words = new Set(tokenizeWords(text));
    const shared = wanted.filter((word) => words.has(word)).length;
    if (shared > bestShared) {
      best = index;
      bestShared = shared;
    }
  });
  return Math.max(best, 0);
}

/** Counts toward the one H2 the check needs, never as a bare fraction (#108). */
function describeH2Count(withKeyword: number, total: number): string {
  if (total === 0) return "No H2 headings found.";
  if (total === 1) {
    return withKeyword === 1
      ? "The only H2 heading has the keyword."
      : "The only H2 heading doesn't have the keyword. One is enough.";
  }
  return withKeyword === 0
    ? `None of the ${total} H2 headings has the keyword. One is enough.`
    : `${withKeyword} of ${total} H2 headings ${withKeyword === 1 ? "has" : "have"} the keyword. One is enough.`;
}

/**
 * The longest title the `title-length` check passes. An estimate of what
 * usually fits on a results page, not a Google number: Google gives no limit
 * and truncates "as needed, typically to fit the device width"
 * (https://developers.google.com/search/docs/appearance/title-link).
 * There is no floor (#107): a short title that describes the page passes.
 */
const TITLE_LENGTH_ESTIMATE = SUGGESTION_LENGTHS["title-keyword"].max;
const DESCRIPTION_LENGTH = SUGGESTION_LENGTHS["meta-description-keyword"];

export function runSEOChecks(
  data: PageSEOData,
  options: AnalyzerOptions,
): SEOCheck[] {
  const { keyword } = options;
  const pageType = resolvePageType(options.pageType, data.url);
  const isHomepage = pageType === "homepage";
  const secondaryKws = (options.secondaryKeywords ?? "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const checks: SEOCheck[] = [];

  // --- META ---

  checks.push({
    id: "title-present",
    title: "Page has a title tag",
    description: "Every page should have a unique title tag.",
    status: data.title ? "pass" : "fail",
    priority: "high",
    category: "meta",
    details: data.title ? `Title: "${data.title}"` : "No title tag found.",
  });

  checks.push({
    id: "title-length",
    title: `Title is ${TITLE_LENGTH_ESTIMATE} characters or fewer`,
    description: `Google sets no title length and cuts long titles to fit the screen. ${TITLE_LENGTH_ESTIMATE} characters is an estimate of what usually fits, not a Google limit. There is no minimum.`,
    status:
      data.title.length === 0
        ? "fail"
        : data.title.length <= TITLE_LENGTH_ESTIMATE
          ? "pass"
          : "warning",
    priority: "medium",
    category: "meta",
    details: `Title is ${data.title.length} characters.`,
  });

  checks.push({
    id: "title-keyword",
    title: "Title contains target keyword",
    description: `The title should contain your target keyword "${keyword}".`,
    status: containsAnyKeyword(data.title, keyword, secondaryKws) ? "pass" : "fail",
    priority: "high",
    category: "meta",
    details: containsAnyKeyword(data.title, keyword, secondaryKws)
      ? "Keyword found in title."
      : "Keyword not found in title.",
    copyable: true,
  });

  checks.push({
    id: "meta-description-present",
    title: "Page has a meta description",
    description: "A meta description helps search engines understand your page.",
    status: data.metaDescription ? "pass" : "fail",
    priority: "high",
    category: "meta",
    details: data.metaDescription
      ? `Description: "${data.metaDescription.slice(0, 80)}..."`
      : "No meta description found.",
  });

  checks.push({
    id: "meta-description-length",
    title: `Meta description length is optimal (${DESCRIPTION_LENGTH.min}-${DESCRIPTION_LENGTH.max} characters)`,
    description: `Meta descriptions should be between ${DESCRIPTION_LENGTH.min}-${DESCRIPTION_LENGTH.max} characters.`,
    status:
      data.metaDescription.length >= DESCRIPTION_LENGTH.min &&
      data.metaDescription.length <= DESCRIPTION_LENGTH.max
        ? "pass"
        : data.metaDescription.length > 0
          ? "warning"
          : "fail",
    priority: "medium",
    category: "meta",
    details: `Meta description is ${data.metaDescription.length} characters.`,
  });

  checks.push({
    id: "meta-description-keyword",
    title: "Meta description contains target keyword",
    description: `The meta description should contain your keyword "${keyword}".`,
    status: containsAnyKeyword(data.metaDescription, keyword, secondaryKws) ? "pass" : "fail",
    priority: "high",
    category: "meta",
    details: containsAnyKeyword(data.metaDescription, keyword, secondaryKws)
      ? "Keyword found in meta description."
      : "Keyword not found in meta description.",
    copyable: true,
  });

  // The path only (never the host), with "-", "_", "/" and "." read as
  // spaces; every content word of the keyphrase must be there, in any order.
  const urlPath = decodedUrlPath(data.url) || data.url;
  const urlHasKeyword = [keyword, ...secondaryKws].some(
    (kw) => kw.trim() !== "" && urlPathContainsKeyphrase(data.url, kw),
  );
  checks.push({
    id: "keyword-url",
    title: "URL contains target keyword",
    description: `The URL path should contain every word of your keyword "${keyword}", in any order.`,
    status: isHomepage ? "pass" : urlHasKeyword ? "pass" : "fail",
    priority: "medium",
    category: "meta",
    details: isHomepage
      ? "Homepage URLs don't need the keyword in the URL."
      : urlHasKeyword
        ? `Keyword found in the URL path: ${urlPath}`
        : `Keyword not found in the URL path: ${urlPath}`,
    copyable: !isHomepage,
  });

  // --- CONTENT ---

  checks.push({
    id: "h1-present",
    title: "Page has an H1 heading",
    description: "Every page should have exactly one H1 heading.",
    status: data.h1.length === 1 ? "pass" : "fail",
    priority: "high",
    category: "content",
    details:
      data.h1.length === 0
        ? "No H1 heading found."
        : data.h1.length > 1
          ? `Found ${data.h1.length} H1 headings. Should be exactly 1.`
          : `H1: "${data.h1[0]}"`,
  });

  checks.push({
    id: "h1-keyword",
    title: "H1 contains target keyword",
    description: `Your H1 should include your target keyword "${keyword}".`,
    status:
      data.h1.length > 0 && containsAnyKeyword(data.h1[0], keyword, secondaryKws)
        ? "pass"
        : "fail",
    priority: "high",
    category: "content",
    details:
      data.h1.length > 0 && containsAnyKeyword(data.h1[0], keyword, secondaryKws)
        ? "Keyword found in H1."
        : "Keyword not found in H1.",
    copyable: true,
  });

  // Heading hierarchy — proper sequential gap detection
  const headingLevels: number[] = [];
  for (let i = 1; i <= 6; i++) {
    const key = `h${i}` as keyof PageSEOData;
    const headings = data[key] as string[];
    for (const _h of headings) {
      headingLevels.push(i);
    }
  }
  // Rebuild in document order isn't possible from grouped data, so check for existence of levels
  let hierarchyOk = data.h1.length === 1;
  // Check that no heading level is used without a parent (e.g., H3 without H2)
  if (hierarchyOk) {
    const usedLevels = new Set<number>();
    if (data.h1.length > 0) usedLevels.add(1);
    if (data.h2.length > 0) usedLevels.add(2);
    if (data.h3.length > 0) usedLevels.add(3);
    if (data.h4.length > 0) usedLevels.add(4);
    if (data.h5.length > 0) usedLevels.add(5);
    if (data.h6.length > 0) usedLevels.add(6);
    for (const level of usedLevels) {
      if (level > 1 && !usedLevels.has(level - 1)) {
        hierarchyOk = false;
        break;
      }
    }
  }

  checks.push({
    id: "heading-hierarchy",
    title: "Heading hierarchy is correct",
    description: "Headings should follow a logical hierarchy (H1 → H2 → H3, etc.) without skipping levels.",
    status: hierarchyOk ? "pass" : data.h1.length === 1 ? "warning" : "fail",
    priority: "high",
    category: "content",
    details: `H1: ${data.h1.length}, H2: ${data.h2.length}, H3: ${data.h3.length}, H4: ${data.h4.length}`,
  });

  const minWords = isHomepage ? 300 : 600;
  checks.push({
    id: "word-count",
    title: `Page has sufficient content (${minWords}+ words)`,
    description: `Pages should have at least ${minWords} words for good rankings.`,
    status: data.wordCount >= minWords ? "pass" : "fail",
    priority: "high",
    category: "content",
    details: `Main content has ${plural(data.wordCount, "word", "words")}.`,
  });

  // Keyphrase density, Yoast's method: one occurrence per sentence that holds
  // every content word of the keyphrase (in any order), divided by the word
  // count of the same main-content paragraphs the sentences come from.
  const densityResult = measureKeyphraseDensity(data.paragraphs, keyword);
  const { occurrences, words: contentWords } = densityResult;
  const densityTooLow = isDensityTooLow(densityResult);
  const densityTooHigh = isDensityTooHigh(densityResult);
  const densitySummary = `${plural(occurrences, "occurrence", "occurrences")} in ${plural(contentWords, "paragraph word", "paragraph words")}: ${densityResult.density.toFixed(2)}%.`;

  checks.push({
    id: "keyword-density",
    title: "Keyphrase density is in range (0.5%-3%)",
    description:
      "Counts each sentence of your main content that contains every word of the keyphrase, in any order, against the words in that content.",
    status:
      occurrences === 0
        ? "fail"
        : densityTooLow || densityTooHigh
          ? "warning"
          : "pass",
    priority: "medium",
    category: "content",
    details:
      contentWords === 0
        ? "No main content paragraphs found to measure."
        : occurrences === 0
          ? `${densitySummary} The keyphrase never appears in the main content.`
          : densityTooLow
            ? `${densitySummary} Under 0.5%: use the keyphrase a few more times.`
            : densityTooHigh
              ? `${densitySummary} Over 3%: the keyphrase repeats too often. Vary the wording.`
              : densitySummary,
  });

  // Keyphrase in introduction: the first main-content paragraph after the H1
  const introduction = getIntroduction(data);
  const introHasKeyword =
    introduction !== "" && containsAnyKeyword(introduction, keyword, secondaryKws);
  checks.push({
    id: "keyword-intro",
    title: "Keyphrase appears in introduction",
    description:
      "The target keyword should appear in the first paragraph of your main content, the one after the H1.",
    status: introHasKeyword ? "pass" : "fail",
    priority: "medium",
    category: "content",
    details: introduction
      ? `${introHasKeyword ? "Keyword found" : "Keyword not found"} in the introduction: "${excerpt(introduction)}"`
      : "No introduction paragraph found in the main content.",
    copyable: true,
  });

  // Keyphrase in an H2 heading: one is enough
  const h2WithKeyword = data.h2.filter((h) => containsAnyKeyword(h, keyword, secondaryKws));
  checks.push({
    id: "h2-keyword",
    title: "An H2 heading contains the target keyword",
    description: `At least one H2 heading should include your keyword "${keyword}".`,
    status:
      data.h2.length === 0
        ? "fail"
        : h2WithKeyword.length > 0
          ? "pass"
          : "fail",
    priority: "medium",
    category: "content",
    details: describeH2Count(h2WithKeyword.length, data.h2.length),
    suggestedH2Index: pickH2ForKeyword(data.h2, keyword),
    h2Recommendations: data.h2.map((text, index) => ({
      index,
      text,
      suggestion: "",
    })),
    copyable: true,
  });

  // --- LINKS ---

  checks.push({
    id: "internal-links",
    title: "Page has internal links",
    description: "Internal links help search engines discover and understand your site structure.",
    status: data.internalLinks >= 3 ? "pass" : data.internalLinks > 0 ? "warning" : "fail",
    priority: "medium",
    category: "links",
    details: `${data.internalLinks} internal links found.`,
  });

  checks.push({
    id: "outbound-links",
    title: "Page has outbound links",
    description: "Outbound links to authoritative sources can improve your content's credibility.",
    status: data.externalLinks > 0 ? "pass" : "warning",
    priority: "low",
    category: "links",
    details: `${data.externalLinks} outbound links found.`,
  });

  // --- IMAGES ---

  const imagesMissingAlt = data.images.filter((img) => img.alt.trim() === "");
  const imagesWithAlt = data.images.filter((img) => img.alt.trim() !== "");

  checks.push({
    id: "images-alt",
    title: "All images have alt text",
    description: "Alt text improves accessibility and helps search engines understand images.",
    status:
      data.images.length === 0
        ? "pass"
        : imagesMissingAlt.length === 0
          ? "pass"
          : "fail",
    priority: "low",
    category: "images",
    details:
      data.images.length === 0
        ? "No images found on page."
        : `${imagesWithAlt.length}/${data.images.length} images have alt text.`,
    imageData: imagesMissingAlt,
    copyable: true,
  });

  // Next-gen image formats
  const nextGenExts = [".webp", ".avif", ".heic"];
  const totalImages = data.images.length;
  const nextGenCount = data.images.filter((img) => {
    const lower = img.src.toLowerCase().split("?")[0];
    return nextGenExts.some((ext) => lower.endsWith(ext));
  }).length;
  const nextGenPct = totalImages > 0 ? (nextGenCount / totalImages) * 100 : 100;

  checks.push({
    id: "next-gen-images",
    title: "Images use next-gen formats (WebP/AVIF)",
    description: "Modern image formats like WebP and AVIF provide better compression.",
    status: totalImages === 0 ? "pass" : nextGenPct >= 50 ? "pass" : "warning",
    priority: "low",
    category: "images",
    details:
      totalImages === 0
        ? "No images to check."
        : `${nextGenCount}/${totalImages} images (${nextGenPct.toFixed(0)}%) use next-gen formats.`,
  });

  // Image file size (#100). A size of null (or 0) means the browser would not
  // report it, typically a cross-origin image without Timing-Allow-Origin:
  // unmeasured, never 0 bytes.
  const imagesOnPage = Math.max(data.images.length, data.imageFileSizes.length);
  const measuredImages = data.imageFileSizes.filter(
    (img): img is { src: string; sizeBytes: number } =>
      img.sizeBytes !== null && img.sizeBytes > 0,
  );
  const oversizedImages = measuredImages
    .filter((img) => img.sizeBytes > IMAGE_SIZE_LIMIT_BYTES)
    .sort((a, b) => b.sizeBytes - a.sizeBytes);
  const measuredNote = `Sizes were read for ${measuredImages.length} of ${plural(imagesOnPage, "image", "images")}.`;
  const largestList = oversizedImages
    .slice(0, 3)
    .map((img) => `${fileName(img.src)} (${Math.round(img.sizeBytes / 1024)} KB)`)
    .join(", ");
  checks.push({
    id: "image-file-size",
    title: "Images are under 500KB",
    description: "Large images slow down page load. Keep images under 500KB.",
    status:
      imagesOnPage === 0
        ? "pass"
        : measuredImages.length === 0 || oversizedImages.length > 0
          ? "warning"
          : "pass",
    priority: "medium",
    category: "images",
    details:
      imagesOnPage === 0
        ? "No images found on page, so there is nothing to measure (0 of 0 images)."
        : measuredImages.length === 0
          ? `${measuredNote} The browser does not report the size of images from other domains that don't send a Timing-Allow-Origin header, or of images that have not loaded yet.`
          : oversizedImages.length > 0
            ? `${plural(oversizedImages.length, "image exceeds", "images exceed")} 500KB: ${largestList}${oversizedImages.length > 3 ? ", and more" : ""}. ${measuredNote}`
            : measuredImages.length === imagesOnPage
              ? `All images are under 500KB. ${measuredNote}`
              : `All measured images are under 500KB. ${measuredNote}`,
  });

  // OG image
  checks.push({
    id: "og-image",
    title: "Open Graph image is set",
    description: "An OG image controls how your page thumbnail appears when shared on social media.",
    status: data.ogImage ? "pass" : "fail",
    priority: "medium",
    category: "images",
    details: data.ogImage ? `OG Image: ${data.ogImage}` : "No og:image meta tag found.",
  });

  // --- TECHNICAL ---

  checks.push({
    id: "canonical",
    title: "Page has a canonical URL",
    description: "A canonical URL prevents duplicate content issues.",
    status: data.canonical ? "pass" : "fail",
    priority: "medium",
    category: "technical",
    details: data.canonical
      ? `Canonical: ${data.canonical}`
      : "No canonical tag found.",
  });

  checks.push({
    id: "og-tags",
    title: "Open Graph title and description are present",
    description: "OG tags control how your page appears when shared on social media.",
    status:
      data.ogTags["og:title"] && data.ogTags["og:description"]
        ? "pass"
        : "fail",
    priority: "medium",
    category: "technical",
    details: `Found ${Object.keys(data.ogTags).length} OG tags.`,
  });

  checks.push({
    id: "lang",
    title: "Page has a language attribute",
    description: "The HTML lang attribute helps search engines and screen readers.",
    status: data.lang ? "pass" : "warning",
    priority: "low",
    category: "technical",
    details: data.lang ? `Language: ${data.lang}` : "No lang attribute found.",
  });

  // Schema markup
  checks.push({
    id: "schema-markup",
    title: "Schema markup is present",
    description: "Structured data helps search engines understand your content and enables rich results.",
    status: data.schemaMarkup.count > 0 ? "pass" : "fail",
    priority: "medium",
    category: "technical",
    details:
      data.schemaMarkup.count > 0
        ? `Found ${data.schemaMarkup.count} schema(s): ${data.schemaMarkup.types.join(", ")}`
        : "No JSON-LD schema markup found.",
  });

  // Code minification
  const allResources = [...data.resources.js, ...data.resources.css];
  const minifiedCount = allResources.filter((url) => {
    const path = url.split("?")[0].toLowerCase();
    return (
      path.includes(".min.") ||
      /\.[a-f0-9]{6,}\./.test(path) ||
      path.includes("cdn") ||
      path.includes("/_next/") ||
      path.includes("/chunks/")
    );
  }).length;
  const minPct = allResources.length > 0 ? (minifiedCount / allResources.length) * 100 : 100;

  checks.push({
    id: "code-minification",
    title: "Code is minified",
    description: "Minified JS/CSS files load faster and improve page performance.",
    status: allResources.length === 0 ? "pass" : minPct >= 80 ? "pass" : "warning",
    priority: "low",
    category: "technical",
    details:
      allResources.length === 0
        ? "No external JS/CSS resources found."
        : `${minifiedCount}/${allResources.length} resources (${minPct.toFixed(0)}%) appear minified.`,
  });

  return checks.map((check) => ({
    ...check,
    learnMoreUrl: getLearnMoreUrl(check.id),
  }));
}

export function groupChecksByCategory(
  checks: SEOCheck[],
): Record<CheckCategory, SEOCheck[]> {
  const groups: Record<CheckCategory, SEOCheck[]> = {
    meta: [],
    content: [],
    links: [],
    images: [],
    technical: [],
  };
  for (const check of checks) {
    groups[check.category].push(check);
  }
  return groups;
}
