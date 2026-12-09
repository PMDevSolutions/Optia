import Anthropic from "@anthropic-ai/sdk";
import { getLanguageByCode } from "./languages";
import { useStore } from "@/lib/store";

// Direct browser→Anthropic path for Pro users who bring their own key. The key
// never transits Optia's backend (that path is the hosted proxy in ai-proxy.ts).
// Free/entitlement-metered generation goes through the proxy instead.

// SEO snippet generation is short and latency-sensitive; Opus 4.8 is the default
// per Anthropic guidance. Change AI_MODEL if a cheaper tier is preferred.
export const AI_MODEL = "claude-opus-4-8";
const MAX_TOKENS = 1024;

const isDevMode =
  typeof window !== "undefined" && window.location?.hostname === "localhost";

function createClient(apiKey: string): Anthropic {
  return new Anthropic({
    apiKey,
    dangerouslyAllowBrowser: true,
    ...(isDevMode ? { baseURL: `${window.location.origin}/api/anthropic` } : {}),
  });
}

function extractText(message: Anthropic.Message): string {
  const block = message.content.find((b) => b.type === "text");
  const text = block && block.type === "text" ? block.text.trim() : "";
  // Strip wrapping quotes the model sometimes adds
  return text.replace(/^["']|["']$/g, "");
}

/**
 * The newest N models available on the user's own key (optia-backend#21).
 * The Anthropic list endpoint returns newest-first; throws on a bad key or
 * network failure so the caller can fall back to the built-in default.
 */
export async function listTopModels(apiKey: string, limit = 3): Promise<string[]> {
  const client = createClient(apiKey);
  const page = await client.models.list({ limit });
  return page.data.map((m) => m.id);
}

async function completeWithRetry(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxRetries = 2,
): Promise<string> {
  const client = createClient(apiKey);
  let retries = 0;
  // Model choice (optia-backend#21): the user's selected BYOK model, read at
  // call time; null falls back to the built-in default.
  const model = useStore.getState().byokModel ?? AI_MODEL;

  while (retries <= maxRetries) {
    try {
      const message = await client.messages.create({
        model,
        max_tokens: MAX_TOKENS,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      });
      return extractText(message);
    } catch (error: unknown) {
      // Auth/permission errors won't resolve on retry
      const status = (error as { status?: number }).status;
      if (status === 401 || status === 403) throw error;
      if (retries === maxRetries) throw error;
      retries++;
      await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, retries)));
    }
  }
  throw new Error("Max retries exceeded");
}

/**
 * The model sees the keyphrase and one current value, so anything else it says
 * about the page is invented (optia-backend#33). The hosted prompts
 * (optia-backend src/lib/ai.ts) carry the same sentence.
 */
export const NO_UNSUPPORTED_CLAIMS_RULE =
  "Use only facts from the current text and the keyphrase. " +
  "Do not add promises of rankings, traffic, leads or other results, guarantees, urgency, " +
  "superlatives or credentials (best, #1, top, expert), or any other claim about the business, " +
  "unless the current text or the keyphrase already makes it.";

/**
 * The site name a title ends with, separator included (" | PMDS"), or null. Only
 * a short last part after a spaced pipe, hyphen, dash or dot counts: a colon
 * usually introduces a subtitle. Same rule as the hosted service.
 */
function siteNameSuffix(title: string): string | null {
  const match = /\s[|\-–—·]\s+([^|–—·]{1,25})$/u.exec(title.trim());
  return match && match[1].split(/\s+/).length <= 3 ? match[0] : null;
}

export interface AdvancedOptions {
  pageType?: string;
  secondaryKeywords?: string;
  languageCode?: string;
}

function buildAdvancedContext(opts?: AdvancedOptions): string {
  if (!opts) return "";
  let ctx = "";
  if (opts.pageType || opts.secondaryKeywords) {
    ctx = "\n\nAdvanced Context:";
    if (opts.pageType) ctx += `\n- Page Type: ${opts.pageType}`;
    if (opts.secondaryKeywords) ctx += `\n- Secondary Keywords: ${opts.secondaryKeywords}`;
  }
  return ctx;
}

function buildLanguageInstruction(langCode?: string): string {
  if (!langCode || langCode === "en") return "";
  const lang = getLanguageByCode(langCode);
  if (!lang) return "";
  return `\n\nIMPORTANT: Generate all content in ${lang.name} (${lang.nativeName}). Provide recommendations entirely in this language.`;
}

/** Direct Anthropic generation for a single SEO check (BYO-key path). */
export async function generateRecommendationDirect(
  apiKey: string,
  checkId: string,
  keyword: string,
  context: string,
  advancedOptions?: AdvancedOptions,
): Promise<string> {
  const advCtx = buildAdvancedContext(advancedOptions);
  const langInst = buildLanguageInstruction(advancedOptions?.languageCode);
  const pageTypeStr = advancedOptions?.pageType
    ? ` for a ${advancedOptions.pageType.replace("-", " ")}`
    : "";

  const copyableSystem = `You are an SEO editor providing ready-to-use content.
Write a single, concise piece of content that describes the page accurately and uses the keyphrase naturally.
${NO_UNSUPPORTED_CLAIMS_RULE}
Return ONLY the final content with no additional explanation, quotes, or formatting.
The content must be directly usable by copying and pasting.${advCtx ? " Consider the page type and additional context provided." : ""}${langInst}`;

  const advisorySystem = `You are an SEO expert providing actionable advice.
Provide a concise recommendation for improving this SEO issue.${advCtx ? " Consider the page type and additional context provided." : ""}${langInst}`;

  switch (checkId) {
    case "title-keyword": {
      const siteName = siteNameSuffix(context);
      return completeWithRetry(apiKey, copyableSystem,
        `Write an SEO title for the keyphrase "${keyword}"${pageTypeStr}.
Current title: ${context}${advCtx}
Requirements:
- 60 characters or fewer
- Naturally incorporate the keyphrase "${keyword}"
- Keep what the current title says the page is about and who it is for
${
  siteName
    ? `- End with "${siteName.trim()}" exactly as the current title does; it counts toward the length`
    : "- Do not add a slogan or other text after a separator such as | or -"
}
Return ONLY the title text.`);
    }

    case "meta-description-keyword":
      return completeWithRetry(apiKey, copyableSystem,
        `Write a meta description for the keyphrase "${keyword}"${pageTypeStr}.
Current description: ${context}${advCtx}
Requirements:
- 120-155 characters
- Naturally incorporate the keyphrase "${keyword}"
- Keep the specific details the current description gives
- A plain next step at the end is fine, without urgency or a promise
Return ONLY the description text.`);

    case "keyword-url":
      return completeWithRetry(apiKey, copyableSystem,
        `Create an SEO-friendly URL slug for the keyphrase "${keyword}".
Current URL: ${context}${advCtx}
Requirements:
- Extract ONLY the page slug (the part after the last slash)
- Ignore protocol, domain name, and folder paths
- Use lowercase letters only
- Separate words with hyphens
- Include the main keyphrase naturally
- Keep it concise and readable
Return ONLY the page slug with no slashes, protocol, or domain.`);

    case "h1-keyword":
      return completeWithRetry(apiKey, copyableSystem,
        `Write an H1 heading for the keyphrase "${keyword}"${pageTypeStr}.
Current H1: ${context}${advCtx}
Requirements:
- Must contain the exact keyphrase "${keyword}"
- Keep it clear and readable
Return ONLY the H1 heading text.`);

    case "keyword-intro":
      return completeWithRetry(apiKey, copyableSystem,
        `Rewrite this introduction${pageTypeStr} to naturally include the keyphrase "${keyword}".
Current introduction: ${context}${advCtx}
Requirements:
- Maintain the original message and tone
- Naturally incorporate the keyphrase "${keyword}"
- 2-3 sentences maximum
Return ONLY the rewritten introduction.`);

    default:
      return completeWithRetry(apiKey, advisorySystem,
        `Fix this SEO issue: "${checkId}" for keyphrase "${keyword}" if applicable.
Current status: ${context}${advCtx}
Provide concise but actionable advice in 2-3 sentences${pageTypeStr}.`);
  }
}

/** Direct Anthropic H2 heading generation (BYO-key path). */
export async function generateH2SuggestionDirect(
  apiKey: string,
  h2Text: string,
  keyword: string,
  advancedOptions?: AdvancedOptions,
): Promise<string> {
  const advCtx = buildAdvancedContext(advancedOptions);
  const langInst = buildLanguageInstruction(advancedOptions?.languageCode);
  const pageTypeStr = advancedOptions?.pageType
    ? ` for a ${advancedOptions.pageType.replace("-", " ")}`
    : "";

  return completeWithRetry(
    apiKey,
    `You are an SEO editor providing ready-to-use content.
${NO_UNSUPPORTED_CLAIMS_RULE}
Return ONLY the final H2 heading text with no explanation, quotes, or formatting.${langInst}`,
    `Write an H2 heading for the keyphrase "${keyword}"${pageTypeStr}.
Current H2: "${h2Text}"${advCtx}
CRITICAL: The H2 heading must contain the exact word "${keyword}" literally in the text.
Requirements:
- Include the exact keyphrase "${keyword}" (not synonyms)
- Keep it clear and readable (40-60 characters ideal)
- Keep the topic of the current H2
- Use title case capitalization
Return ONLY the H2 heading text.`,
  );
}

/** Direct Anthropic alt-text generation (BYO-key path). */
export async function generateAltTextDirect(
  apiKey: string,
  imageSrc: string,
  keyword: string,
  advancedOptions?: AdvancedOptions,
): Promise<string> {
  const advCtx = buildAdvancedContext(advancedOptions);
  const langInst = buildLanguageInstruction(advancedOptions?.languageCode);
  const filename = imageSrc.split("/").pop()?.split("?")[0] ?? "unknown";

  return completeWithRetry(
    apiKey,
    `You are an SEO and accessibility expert. Return ONLY the alt text string with no explanations, quotes, or formatting.${langInst}`,
    `Create a concise, descriptive alt tag for this image that naturally incorporates the keyphrase "${keyword}".
Image URL: ${imageSrc}
Image filename: ${filename}${advCtx}
Requirements:
- Under 125 characters
- Naturally incorporate the keyphrase "${keyword}"
- Describe what the image likely shows based on the filename and context
- Make it specific and descriptive
Return ONLY the alt text.`,
  );
}
