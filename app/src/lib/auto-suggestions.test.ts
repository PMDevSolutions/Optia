import { generateAutoSuggestions } from "./auto-suggestions";
import { generateH2Suggestion, generateRecommendation } from "@/lib/ai";
import { calculateAnalysis } from "@/lib/scoring";
import { runSEOChecks } from "@/lib/seo-analyzer";
import type { PageSEOData, SEOAnalysis, SEOCheck } from "@/types/seo";

vi.mock("@/lib/ai", () => ({
  generateRecommendation: vi.fn(),
  generateH2Suggestion: vi.fn(),
}));

const recommend = vi.mocked(generateRecommendation);
const suggestH2 = vi.mocked(generateH2Suggestion);

const NINE_H2S = ["Prices", "Who It Is For", "SEO Basics", "Process", "Reports", "Reviews", "FAQ", "About", "Contact"];

function analyze(h2: string[]): SEOAnalysis {
  const data: PageSEOData = {
    url: "https://example.com/services/seo",
    title: "Services",
    metaDescription: "What we do.",
    metaKeywords: "",
    canonical: "",
    h1: ["Services"],
    h2,
    h3: [],
    h4: [],
    h5: [],
    h6: [],
    images: [],
    ogTags: {},
    twitterTags: {},
    wordCount: 700,
    internalLinks: 3,
    externalLinks: 1,
    lang: "en",
    paragraphs: ["This is what we do for local shops."],
    introduction: "This is what we do for local shops.",
    resources: { js: [], css: [] },
    schemaMarkup: { types: [], count: 0 },
    ogImage: "",
    imageFileSizes: [],
  };
  return calculateAnalysis(runSEOChecks(data, { keyword: "Baltimore SEO" }), data, "Baltimore SEO");
}

function h2Check(analysis: SEOAnalysis): SEOCheck {
  return analysis.categories.flatMap((c) => c.checks).find((c) => c.id === "h2-keyword")!;
}

beforeEach(() => {
  recommend.mockReset().mockResolvedValue("a suggestion");
  suggestH2.mockReset().mockResolvedValue("Baltimore SEO Basics");
});

describe("generateAutoSuggestions", () => {
  it("makes one H2 request however many H2s the page has (#108)", async () => {
    const analysis = analyze(NINE_H2S);

    await generateAutoSuggestions(analysis, "Baltimore SEO");

    expect(suggestH2).toHaveBeenCalledTimes(1);
    expect(suggestH2).toHaveBeenCalledWith("SEO Basics", "Baltimore SEO", undefined);
    const filled = h2Check(analysis).h2Recommendations!.filter((h) => h.suggestion);
    expect(filled).toEqual([{ index: 2, text: "SEO Basics", suggestion: "Baltimore SEO Basics" }]);
  });

  it("makes no H2 request once a heading has the keyword", async () => {
    await generateAutoSuggestions(analyze(["Baltimore SEO Prices", "FAQ"]), "Baltimore SEO");

    expect(suggestH2).not.toHaveBeenCalled();
  });

  it("makes no H2 request for a page without H2s", async () => {
    await generateAutoSuggestions(analyze([]), "Baltimore SEO");

    expect(suggestH2).not.toHaveBeenCalled();
    expect(recommend.mock.calls.map(([checkId]) => checkId)).not.toContain("h2-keyword");
  });

  it("fills the other failing checks from the text each one read", async () => {
    const analysis = analyze(NINE_H2S);

    expect(await generateAutoSuggestions(analysis, "Baltimore SEO")).toBeNull();

    expect(recommend).toHaveBeenCalledWith("title-keyword", "Baltimore SEO", "Services", undefined);
    expect(recommend).toHaveBeenCalledWith(
      "keyword-intro",
      "Baltimore SEO",
      "This is what we do for local shops.",
      undefined,
    );
  });

  it("returns the AI service's own message when a request fails", async () => {
    suggestH2.mockRejectedValue(Object.assign(new Error("AI quota reached."), { name: "AiProxyError" }));

    expect(await generateAutoSuggestions(analyze(NINE_H2S), "Baltimore SEO")).toBe("AI quota reached.");
  });
});
