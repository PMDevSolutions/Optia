import { generateH2Suggestion, generateRecommendation, type AdvancedOptions } from "@/lib/ai";
import { getIntroduction } from "@/lib/seo-analyzer";
import type { SEOAnalysis, SEOCheck } from "@/types/seo";

/**
 * Writes suggestions into an analysis for every copyable check that did not
 * pass. Runs after each analysis on Pro, hosted or with the user's own key.
 * Returns a message to show when something failed, otherwise null.
 */
export async function generateAutoSuggestions(
  analysis: SEOAnalysis,
  keyword: string,
  advancedOptions?: AdvancedOptions,
): Promise<string | null> {
  const allChecks = analysis.categories.flatMap((c) => c.checks);
  const promises: Promise<void>[] = [];
  for (const check of allChecks) {
    if (check.status === "pass") continue;

    // One H2 with the keyword passes the check, so ask for one (#108).
    if (check.id === "h2-keyword") {
      const heading = check.h2Recommendations?.[check.suggestedH2Index ?? 0];
      if (heading) {
        promises.push(
          generateH2Suggestion(heading.text, keyword, advancedOptions).then((suggestion) => {
            heading.suggestion = suggestion;
          }),
        );
      }
      continue;
    }

    // Auto-generate text recommendations for copyable checks
    if (check.copyable) {
      const context = getCheckContext(check, analysis);
      promises.push(
        generateRecommendation(check.id, keyword, context, advancedOptions)
          .then((rec) => { check.recommendation = rec; }),
      );
    }
  }

  if (promises.length === 0) return null;

  const settled = await Promise.allSettled(promises);
  const failures = settled.filter((r) => r.status === "rejected");

  if (failures.length === 0) return null;

  // Determine error type from the first failure
  const firstError = (failures[0] as PromiseRejectedResult).reason as Error | undefined;
  const errorName = firstError?.name ?? "";
  const errorMsg = firstError?.message ?? String(firstError);

  // Proxy quota / unavailable errors carry friendly, actionable copy — surface it.
  if (errorName === "AiUnavailableError" || errorName === "AiProxyError") {
    return errorMsg;
  }
  // BYO-key (Anthropic SDK) auth/rate errors.
  if (errorMsg.includes("401") || errorMsg.includes("authentication")) {
    return "Invalid Anthropic API key — AI suggestions could not be generated.";
  }
  if (errorMsg.includes("429") || errorMsg.includes("rate_limit")) {
    return "Anthropic rate limit reached — some AI suggestions were skipped.";
  }

  if (failures.length === settled.length) {
    return `AI suggestions failed: ${errorMsg}`;
  }

  return `${failures.length} of ${settled.length} AI suggestions failed to generate.`;
}

function getCheckContext(check: SEOCheck, analysis: SEOAnalysis): string {
  switch (check.id) {
    case "title-keyword": return analysis.pageData.title;
    case "meta-description-keyword": return analysis.pageData.metaDescription;
    case "keyword-url": return analysis.pageData.url;
    case "h1-keyword": return analysis.pageData.h1[0] ?? "";
    // The same paragraph the check read, never just the first <p> (#98).
    case "keyword-intro": return getIntroduction(analysis.pageData);
    default: return check.details ?? "";
  }
}
