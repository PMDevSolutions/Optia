import type { PageSEOData } from "@/types/seo";
import { extractPageDataInline } from "@/lib/extract-page-data-inline";

/**
 * The content script's EXTRACT_SEO_DATA handler. It runs the same extraction
 * the service worker injects with chrome.scripting, so the two paths read the
 * same paragraphs, introduction and image sizes and cannot drift apart.
 */
export function extractPageSEOData(): PageSEOData {
  return extractPageDataInline();
}
