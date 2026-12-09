import type { PageSEOData, SEOCheck } from "@/types/seo";
import {
  runSEOChecks,
  groupChecksByCategory,
  resolvePageType,
  isHomepageUrl,
  getIntroduction,
  GENERAL_PAGE_TYPE,
} from "./seo-analyzer";

function makePageData(overrides: Partial<PageSEOData> = {}): PageSEOData {
  return {
    url: "https://example.com/test-page",
    title: "Test Page Title for SEO Analysis Keywords",
    metaDescription:
      "This is a test meta description that contains important keywords for search engine optimization and helps users understand the page content better and more clearly.",
    metaKeywords: "",
    canonical: "https://example.com/test-page",
    h1: ["Test H1 Heading with Keywords"],
    h2: ["Second Heading with Keywords"],
    h3: [],
    h4: [],
    h5: [],
    h6: [],
    images: [],
    ogTags: { "og:title": "Test", "og:description": "Test desc" },
    twitterTags: {},
    wordCount: 800,
    internalLinks: 5,
    externalLinks: 2,
    lang: "en",
    paragraphs: [
      "This is the first paragraph with keywords for testing the SEO analyzer tool.",
    ],
    resources: { js: [], css: [] },
    schemaMarkup: { types: ["Article"], count: 1 },
    ogImage: "https://example.com/og.jpg",
    imageFileSizes: [],
    ...overrides,
  };
}

function findCheck(checks: SEOCheck[], id: string): SEOCheck {
  const check = checks.find((c) => c.id === id);
  if (!check) throw new Error(`Check with id "${id}" not found`);
  return check;
}

const defaultOptions = { keyword: "keywords" };

describe("runSEOChecks", () => {
  describe("Meta checks", () => {
    it("title-present: passes when title exists", () => {
      const checks = runSEOChecks(makePageData(), defaultOptions);
      expect(findCheck(checks, "title-present").status).toBe("pass");
    });

    it("title-present: fails when title is empty", () => {
      const checks = runSEOChecks(makePageData({ title: "" }), defaultOptions);
      expect(findCheck(checks, "title-present").status).toBe("fail");
    });

    it("title-length: passes a clear 43-character title (#107: there is no minimum)", () => {
      const title = "Baltimore SEO Services for Small Businesses";
      expect(title).toHaveLength(43);
      const checks = runSEOChecks(makePageData({ title }), defaultOptions);
      expect(findCheck(checks, "title-length").status).toBe("pass");
    });

    it("title-length: passes at exactly 60 characters", () => {
      const checks = runSEOChecks(makePageData({ title: "A".repeat(60) }), defaultOptions);
      expect(findCheck(checks, "title-length").status).toBe("pass");
    });

    it("title-length: warns at 61 characters, with the count in the details", () => {
      const checks = runSEOChecks(makePageData({ title: "A".repeat(61) }), defaultOptions);
      const check = findCheck(checks, "title-length");
      expect(check.status).toBe("warning");
      expect(check.details).toBe("Title is 61 characters.");
    });

    it("title-length: states its rule without the old 50-60 range or a Google claim (#107)", () => {
      const check = findCheck(runSEOChecks(makePageData(), defaultOptions), "title-length");
      expect(check.title).toBe("Title is 60 characters or fewer");
      expect(`${check.title} ${check.description}`).not.toMatch(/50/);
      expect(check.description).toMatch(/estimate/i);
    });

    it("title-length: fails for empty title", () => {
      const checks = runSEOChecks(makePageData({ title: "" }), defaultOptions);
      expect(findCheck(checks, "title-length").status).toBe("fail");
    });

    it("title-keyword: passes when keyword is in title (word boundary)", () => {
      const checks = runSEOChecks(
        makePageData({ title: "Best keywords guide" }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "title-keyword").status).toBe("pass");
    });

    it("title-keyword: fails when keyword is not in title", () => {
      const checks = runSEOChecks(
        makePageData({ title: "Unrelated title here" }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "title-keyword").status).toBe("fail");
    });

    it("title-keyword: passes when a secondary keyword matches", () => {
      const checks = runSEOChecks(
        makePageData({ title: "Boost your ranking today" }),
        { keyword: "seo", secondaryKeywords: "ranking, traffic" },
      );
      expect(findCheck(checks, "title-keyword").status).toBe("pass");
    });

    it("meta-description-present: passes when description exists", () => {
      const checks = runSEOChecks(makePageData(), defaultOptions);
      expect(findCheck(checks, "meta-description-present").status).toBe(
        "pass",
      );
    });

    it("meta-description-present: fails when description is empty", () => {
      const checks = runSEOChecks(
        makePageData({ metaDescription: "" }),
        defaultOptions,
      );
      expect(findCheck(checks, "meta-description-present").status).toBe(
        "fail",
      );
    });

    it("meta-description-length: passes for 120-155 characters", () => {
      const desc = "A".repeat(130);
      const checks = runSEOChecks(
        makePageData({ metaDescription: desc }),
        defaultOptions,
      );
      expect(findCheck(checks, "meta-description-length").status).toBe("pass");
    });

    it("meta-description-length: warns for non-empty description outside 120-155 range", () => {
      const checks = runSEOChecks(
        makePageData({ metaDescription: "Too short" }),
        defaultOptions,
      );
      expect(findCheck(checks, "meta-description-length").status).toBe(
        "warning",
      );
    });

    it("meta-description-length: fails for empty description", () => {
      const checks = runSEOChecks(
        makePageData({ metaDescription: "" }),
        defaultOptions,
      );
      expect(findCheck(checks, "meta-description-length").status).toBe("fail");
    });

    it("meta-description-keyword: passes when keyword present", () => {
      const checks = runSEOChecks(
        makePageData({
          metaDescription: "Learn about keywords in SEO optimization.",
        }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "meta-description-keyword").status).toBe(
        "pass",
      );
    });

    it("meta-description-keyword: fails when keyword absent", () => {
      const checks = runSEOChecks(
        makePageData({ metaDescription: "Nothing relevant here at all." }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "meta-description-keyword").status).toBe(
        "fail",
      );
    });

    it("keyword-url: passes when keyword is in URL", () => {
      const checks = runSEOChecks(
        makePageData({ url: "https://example.com/best-keywords-guide" }),
        { keyword: "keywords" },
      );
      const check = findCheck(checks, "keyword-url");
      expect(check.status).toBe("pass");
      expect(check.copyable).toBe(true);
    });

    it("keyword-url: auto-passes for homepage pageType", () => {
      const checks = runSEOChecks(
        makePageData({ url: "https://example.com/" }),
        { keyword: "keywords", pageType: "homepage" },
      );
      const check = findCheck(checks, "keyword-url");
      expect(check.status).toBe("pass");
      expect(check.copyable).toBe(false);
    });

    describe("keyword-url with no page type chosen (#99)", () => {
      it("fails on a non-root URL that lacks the keyword", () => {
        const checks = runSEOChecks(
          makePageData({ url: "https://example.com/about-us" }),
          { keyword: "keywords" },
        );
        const check = findCheck(checks, "keyword-url");
        expect(check.status).toBe("fail");
        expect(check.details).not.toContain("Homepage");
        expect(check.details).toContain("/about-us");
        expect(check.copyable).toBe(true);
      });

      it("still passes on the site root, with the homepage message", () => {
        for (const url of ["https://example.com/", "https://example.com"]) {
          const check = findCheck(runSEOChecks(makePageData({ url }), { keyword: "keywords" }), "keyword-url");
          expect(check.status, url).toBe("pass");
          expect(check.details).toBe("Homepage URLs don't need the keyword in the URL.");
          expect(check.copyable).toBe(false);
        }
      });

      it("treats an empty page type like no page type", () => {
        const checks = runSEOChecks(
          makePageData({ url: "https://example.com/about-us" }),
          { keyword: "keywords", pageType: "" },
        );
        expect(findCheck(checks, "keyword-url").status).toBe("fail");
      });

      it("an explicit Homepage choice still wins on a non-root URL", () => {
        const checks = runSEOChecks(
          makePageData({ url: "https://example.com/about-us" }),
          { keyword: "keywords", pageType: "homepage" },
        );
        expect(findCheck(checks, "keyword-url").status).toBe("pass");
      });
    });

    describe("keyword-url matching", () => {
      const urlCheck = (url: string, keyword: string, secondaryKeywords?: string) =>
        findCheck(runSEOChecks(makePageData({ url }), { keyword, secondaryKeywords }), "keyword-url");

      it("matches a multi-word keyword against a hyphenated slug", () => {
        expect(urlCheck("https://example.com/baltimore-seo", "Baltimore SEO").status).toBe("pass");
      });

      it("ignores word order: Baltimore SEO matches /services/seo-baltimore", () => {
        expect(urlCheck("https://pmds.info/services/seo-baltimore", "Baltimore SEO").status).toBe("pass");
      });

      it("reads underscores, dots and slashes as spaces", () => {
        expect(urlCheck("https://example.com/seo_tools.html", "seo tools").status).toBe("pass");
        expect(urlCheck("https://example.com/seo/tools/", "seo tools").status).toBe("pass");
      });

      it("decodes the path before matching", () => {
        expect(urlCheck("https://example.com/caf%C3%A9-menu", "café menu").status).toBe("pass");
        expect(urlCheck("https://example.com/coffee%20shop", "coffee shop").status).toBe("pass");
      });

      it("never matches the host", () => {
        expect(urlCheck("https://baltimore-seo.example.com/contact", "Baltimore SEO").status).toBe("fail");
      });

      it("needs every content word, not just one", () => {
        expect(urlCheck("https://example.com/services/seo", "Baltimore SEO").status).toBe("fail");
      });

      it("drops function words from the keyphrase", () => {
        expect(urlCheck("https://example.com/seo-baltimore", "SEO in Baltimore").status).toBe("pass");
      });

      it("does not match part of a word", () => {
        expect(urlCheck("https://example.com/seoul-travel", "seo").status).toBe("fail");
      });

      it("passes when a secondary keyword is in the path", () => {
        expect(urlCheck("https://example.com/local-search", "Baltimore SEO", "local search").status).toBe("pass");
      });

      it("says 'in any order' in the description", () => {
        expect(urlCheck("https://example.com/x", "Baltimore SEO").description).toContain("in any order");
      });
    });
  });

  describe("Content checks", () => {
    it("h1-present: passes for exactly one H1", () => {
      const checks = runSEOChecks(
        makePageData({ h1: ["Single H1"] }),
        defaultOptions,
      );
      expect(findCheck(checks, "h1-present").status).toBe("pass");
    });

    it("h1-present: fails for zero H1s", () => {
      const checks = runSEOChecks(makePageData({ h1: [] }), defaultOptions);
      expect(findCheck(checks, "h1-present").status).toBe("fail");
    });

    it("h1-present: fails for multiple H1s", () => {
      const checks = runSEOChecks(
        makePageData({ h1: ["First H1", "Second H1"] }),
        defaultOptions,
      );
      expect(findCheck(checks, "h1-present").status).toBe("fail");
    });

    it("h1-keyword: passes when keyword is in H1", () => {
      const checks = runSEOChecks(
        makePageData({ h1: ["Heading about keywords"] }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "h1-keyword").status).toBe("pass");
    });

    it("h1-keyword: fails when keyword is not in H1", () => {
      const checks = runSEOChecks(
        makePageData({ h1: ["Unrelated heading"] }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "h1-keyword").status).toBe("fail");
    });

    it("heading-hierarchy: passes for clean H1 -> H2 -> H3", () => {
      const checks = runSEOChecks(
        makePageData({
          h1: ["Main"],
          h2: ["Sub"],
          h3: ["Detail"],
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "heading-hierarchy").status).toBe("pass");
    });

    it("heading-hierarchy: warns when levels are skipped (H3 without H2)", () => {
      const checks = runSEOChecks(
        makePageData({
          h1: ["Main"],
          h2: [],
          h3: ["Skipped to H3"],
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "heading-hierarchy").status).toBe("warning");
    });

    it("heading-hierarchy: fails when no H1 present", () => {
      const checks = runSEOChecks(
        makePageData({ h1: [], h2: ["Sub"] }),
        defaultOptions,
      );
      expect(findCheck(checks, "heading-hierarchy").status).toBe("fail");
    });

    it("word-count: passes for 600+ words (blog-post default)", () => {
      const checks = runSEOChecks(
        makePageData({ wordCount: 800 }),
        defaultOptions,
      );
      expect(findCheck(checks, "word-count").status).toBe("pass");
    });

    it("says the count covers the main content (#104)", () => {
      const checks = runSEOChecks(makePageData({ wordCount: 742 }), { keyword: "seo" });
      expect(checks.find((c) => c.id === "word-count")!.details).toBe("Main content has 742 words.");
    });

    it("word-count: uses 300 threshold for homepage", () => {
      const checks = runSEOChecks(makePageData({ wordCount: 350 }), {
        keyword: "keywords",
        pageType: "homepage",
      });
      expect(findCheck(checks, "word-count").status).toBe("pass");

      const checks2 = runSEOChecks(makePageData({ wordCount: 350 }), {
        keyword: "keywords",
        pageType: "blog-post",
      });
      expect(findCheck(checks2, "word-count").status).toBe("fail");
    });

    it("word-count: with no page type chosen, a non-root URL uses 600 (#99)", () => {
      const check = findCheck(
        runSEOChecks(makePageData({ url: "https://example.com/services/seo", wordCount: 400 }), {
          keyword: "keywords",
        }),
        "word-count",
      );
      expect(check.status).toBe("fail");
      expect(check.title).toContain("600+");
    });

    it("word-count: with no page type chosen, the site root uses 300", () => {
      const check = findCheck(
        runSEOChecks(makePageData({ url: "https://example.com/", wordCount: 400 }), {
          keyword: "keywords",
        }),
        "word-count",
      );
      expect(check.status).toBe("pass");
      expect(check.title).toContain("300+");
    });

    describe("keyword-density", () => {
      // 18 words per sentence; the keyphrase words appear only where placed.
      const filler = (n: number) =>
        Array.from({ length: n }, () =>
          "Good local pages answer the questions a nearby visitor brings with them in plain and useful words today.",
        ).join(" ");
      const density = (paragraphs: string[], keyword = "Baltimore SEO", extra: Partial<PageSEOData> = {}) =>
        findCheck(runSEOChecks(makePageData({ paragraphs, ...extra }), { keyword }), "keyword-density");

      it("is titled for the 0.5%-3% range", () => {
        expect(density([filler(1)]).title).toBe("Keyphrase density is in range (0.5%-3%)");
      });

      it("passes inside the range and shows occurrences, paragraph words and the percentage", () => {
        // 2 matching sentences of 9 words + 9 filler sentences of 18 words = 180 words, 2 hits = 1.11%
        const check = density([
          "Our Baltimore SEO work starts with your Google profile.",
          "We explain SEO for Baltimore owners in plain English.",
          filler(9),
        ]);
        expect(check.status).toBe("pass");
        expect(check.details).toBe("2 occurrences in 180 paragraph words: 1.11%.");
      });

      it("counts the keyphrase words in any order within one sentence", () => {
        const check = density(["Most Baltimore small businesses do not need a national SEO campaign.", filler(3)]);
        expect(check.details).toMatch(/^1 occurrence in /);
      });

      it("does not count the words when they sit in different sentences", () => {
        const check = density(["We work in Baltimore.", "We also do SEO.", filler(3)]);
        expect(check.status).toBe("fail");
        expect(check.details).toContain("never appears");
      });

      it("counts a sentence twice when it holds every word twice", () => {
        const check = density(["Baltimore SEO is not national SEO for Baltimore.", filler(10)]);
        expect(check.details).toMatch(/^2 occurrences in /);
      });

      it("drops function words from the keyphrase but never all of them", () => {
        expect(density(["Our Baltimore SEO team.", filler(5)], "SEO in Baltimore").details).toMatch(/^1 occurrence/);
        // "in the" is all function words, so both words stay.
        expect(density(["Stay in the loop.", "Nothing else here matters much."], "in the").details).toMatch(
          /^1 occurrence in 9 paragraph words/,
        );
      });

      it("divides by the paragraph words, not the whole page word count", () => {
        // wordCount (whole body) is huge; density must ignore it.
        const check = density(["You searched for Baltimore SEO today.", filler(9)], "Baltimore SEO", { wordCount: 5000 });
        expect(check.details).toContain("in 168 paragraph words");
        expect(check.status).toBe("pass");
      });

      it("passes at exactly 0.5% and exactly 3%", () => {
        // 1 hit in 200 words = 0.5%
        const twoHundred = ["Baltimore SEO.", filler(11)];
        expect(density(twoHundred).details).toBe("1 occurrence in 200 paragraph words: 0.50%.");
        expect(density(twoHundred).status).toBe("pass");
        // 3 hits in 100 words = 3%
        const hundred = ["Baltimore SEO.", "Baltimore SEO.", "Baltimore SEO.", filler(5), "One two three four."];
        expect(density(hundred).details).toBe("3 occurrences in 100 paragraph words: 3.00%.");
        expect(density(hundred).status).toBe("pass");
      });

      it("warns under 0.5% as too sparse", () => {
        const check = density(["Baltimore SEO.", filler(20)]);
        expect(check.status).toBe("warning");
        expect(check.details).toContain("Under 0.5%");
      });

      it("warns over 3% as too many", () => {
        const check = density(["Baltimore SEO here.", "Baltimore SEO there.", "Baltimore SEO everywhere.", filler(1)]);
        expect(check.status).toBe("warning");
        expect(check.details).toContain("Over 3%");
      });

      it("fails only when the keyphrase never appears", () => {
        expect(density([filler(5)]).status).toBe("fail");
      });

      it("fails with a plain message when there is no main content", () => {
        const check = density([]);
        expect(check.status).toBe("fail");
        expect(check.details).toBe("No main content paragraphs found to measure.");
      });

      it("counts the primary keyword only, as before", () => {
        expect(
          findCheck(
            runSEOChecks(makePageData({ paragraphs: ["Local search help.", filler(3)] }), {
              keyword: "Baltimore SEO",
              secondaryKeywords: "local search",
            }),
            "keyword-density",
          ).status,
        ).toBe("fail");
      });
    });

    it("keyword-intro: passes when keyword in first paragraph", () => {
      const checks = runSEOChecks(
        makePageData({
          paragraphs: ["This paragraph mentions keywords early."],
        }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "keyword-intro").status).toBe("pass");
    });

    describe("keyword-intro reads the introduction, not the first <p> (#98)", () => {
      it("uses the extracted introduction even when paragraphs[0] is a label", () => {
        const check = findCheck(
          runSEOChecks(
            makePageData({
              paragraphs: ["SEO Services", "You searched for Baltimore SEO."],
              introduction: "You searched for Baltimore SEO.",
            }),
            { keyword: "Baltimore SEO" },
          ),
          "keyword-intro",
        );
        expect(check.status).toBe("pass");
      });

      it("fails when the introduction lacks the keyword, even if a later paragraph has it", () => {
        const check = findCheck(
          runSEOChecks(
            makePageData({
              paragraphs: ["Welcome to our site, glad you are here.", "Baltimore SEO is what we do."],
              introduction: "Welcome to our site, glad you are here.",
            }),
            { keyword: "Baltimore SEO" },
          ),
          "keyword-intro",
        );
        expect(check.status).toBe("fail");
      });

      it("shows an excerpt of the paragraph it read", () => {
        const introduction =
          "You searched for Baltimore SEO. You probably found a long list of agencies that all promise the top spot on Google.";
        const check = findCheck(
          runSEOChecks(makePageData({ introduction }), { keyword: "Baltimore SEO" }),
          "keyword-intro",
        );
        expect(check.details).toMatch(/^Keyword found in the introduction: "You searched for Baltimore SEO\./);
        expect(check.details!.endsWith('..."')).toBe(true);
      });

      it("fails plainly when no introduction was found", () => {
        const check = findCheck(
          runSEOChecks(makePageData({ introduction: "", paragraphs: [] }), { keyword: "Baltimore SEO" }),
          "keyword-intro",
        );
        expect(check.status).toBe("fail");
        expect(check.details).toBe("No introduction paragraph found in the main content.");
      });

      it("getIntroduction falls back to paragraphs[0] for older data", () => {
        expect(getIntroduction(makePageData({ paragraphs: ["Older first paragraph."] }))).toBe("Older first paragraph.");
        expect(getIntroduction(makePageData({ paragraphs: ["Older first paragraph."], introduction: "Newer." }))).toBe("Newer.");
      });
    });

    it("h2-keyword: passes when at least one H2 has keyword", () => {
      const checks = runSEOChecks(
        makePageData({ h2: ["Guide to keywords", "Unrelated heading"] }),
        { keyword: "keywords" },
      );
      const check = findCheck(checks, "h2-keyword");
      expect(check.status).toBe("pass");
      expect(check.h2Recommendations).toHaveLength(2);
    });

    it("h2-keyword: fails when no H2 has keyword", () => {
      const checks = runSEOChecks(
        makePageData({ h2: ["Unrelated heading"] }),
        { keyword: "keywords" },
      );
      expect(findCheck(checks, "h2-keyword").status).toBe("fail");
    });

    describe("h2-keyword says one heading is enough (#108)", () => {
      const h2Check = (h2: string[], keyword = "Baltimore SEO") =>
        findCheck(runSEOChecks(makePageData({ h2 }), { keyword }), "h2-keyword");

      it("titles the check for a single heading", () => {
        expect(h2Check(["Prices"]).title).toBe("An H2 heading contains the target keyword");
      });

      it("counts toward one while failing", () => {
        expect(h2Check(["Prices", "Questions", "Start Here"]).details).toBe(
          "None of the 3 H2 headings has the keyword. One is enough.",
        );
        expect(h2Check(["Prices"]).details).toBe("The only H2 heading doesn't have the keyword. One is enough.");
      });

      it("never shows a bare fraction while passing", () => {
        expect(h2Check(["What Baltimore SEO Costs", "Questions"]).details).toBe(
          "1 of 2 H2 headings has the keyword. One is enough.",
        );
        expect(h2Check(["Baltimore SEO Prices", "Baltimore SEO Questions"]).details).toBe(
          "2 of 2 H2 headings have the keyword. One is enough.",
        );
        expect(h2Check(["Baltimore SEO Prices"]).details).toBe("The only H2 heading has the keyword.");
      });

      it("suggests the heading that shares the most words with the keyword", () => {
        expect(h2Check(["Prices", "How SEO Works", "SEO for Baltimore Shops"]).suggestedH2Index).toBe(2);
      });

      it("suggests the first heading with text when none shares a word", () => {
        expect(h2Check(["", "Prices", "Questions"]).suggestedH2Index).toBe(1);
      });
    });

    it("h2-keyword: fails when no H2s exist", () => {
      const checks = runSEOChecks(makePageData({ h2: [] }), {
        keyword: "keywords",
      });
      expect(findCheck(checks, "h2-keyword").status).toBe("fail");
    });
  });

  describe("Links checks", () => {
    it("internal-links: passes for 3+", () => {
      const checks = runSEOChecks(
        makePageData({ internalLinks: 5 }),
        defaultOptions,
      );
      expect(findCheck(checks, "internal-links").status).toBe("pass");
    });

    it("internal-links: warns for 1-2", () => {
      const checks = runSEOChecks(
        makePageData({ internalLinks: 2 }),
        defaultOptions,
      );
      expect(findCheck(checks, "internal-links").status).toBe("warning");
    });

    it("internal-links: fails for 0", () => {
      const checks = runSEOChecks(
        makePageData({ internalLinks: 0 }),
        defaultOptions,
      );
      expect(findCheck(checks, "internal-links").status).toBe("fail");
    });

    it("outbound-links: passes for 1+", () => {
      const checks = runSEOChecks(
        makePageData({ externalLinks: 1 }),
        defaultOptions,
      );
      expect(findCheck(checks, "outbound-links").status).toBe("pass");
    });

    it("outbound-links: warns for 0", () => {
      const checks = runSEOChecks(
        makePageData({ externalLinks: 0 }),
        defaultOptions,
      );
      expect(findCheck(checks, "outbound-links").status).toBe("warning");
    });
  });

  describe("Images checks", () => {
    it("images-alt: passes when no images exist", () => {
      const checks = runSEOChecks(
        makePageData({ images: [] }),
        defaultOptions,
      );
      expect(findCheck(checks, "images-alt").status).toBe("pass");
    });

    it("images-alt: passes when all images have alt text", () => {
      const checks = runSEOChecks(
        makePageData({
          images: [
            { src: "a.jpg", alt: "Photo A", width: 100, height: 100 },
          ],
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "images-alt").status).toBe("pass");
    });

    it("images-alt: fails when some images lack alt text and populates imageData", () => {
      const images = [
        { src: "a.jpg", alt: "", width: 100, height: 100 },
        { src: "b.jpg", alt: "Has alt", width: 100, height: 100 },
      ];
      const checks = runSEOChecks(makePageData({ images }), defaultOptions);
      const check = findCheck(checks, "images-alt");
      expect(check.status).toBe("fail");
      expect(check.imageData).toHaveLength(1);
      expect(check.imageData![0].src).toBe("a.jpg");
    });

    it("next-gen-images: passes when 50%+ are webp/avif", () => {
      const images = [
        { src: "a.webp", alt: "A", width: 100, height: 100 },
        { src: "b.jpg", alt: "B", width: 100, height: 100 },
      ];
      const checks = runSEOChecks(makePageData({ images }), defaultOptions);
      expect(findCheck(checks, "next-gen-images").status).toBe("pass");
    });

    it("next-gen-images: warns when below 50%", () => {
      const images = [
        { src: "a.jpg", alt: "A", width: 100, height: 100 },
        { src: "b.png", alt: "B", width: 100, height: 100 },
        { src: "c.webp", alt: "C", width: 100, height: 100 },
      ];
      const checks = runSEOChecks(makePageData({ images }), defaultOptions);
      expect(findCheck(checks, "next-gen-images").status).toBe("warning");
    });

    it("next-gen-images: passes when no images", () => {
      const checks = runSEOChecks(
        makePageData({ images: [] }),
        defaultOptions,
      );
      expect(findCheck(checks, "next-gen-images").status).toBe("pass");
    });

    describe("image-file-size (#100)", () => {
      const img = (src: string) => ({ src, alt: "x", width: 100, height: 100 });
      const sizeCheck = (overrides: Partial<PageSEOData>) =>
        findCheck(runSEOChecks(makePageData(overrides), defaultOptions), "image-file-size");

      it("passes and says so when the page has no images", () => {
        const check = sizeCheck({ images: [], imageFileSizes: [] });
        expect(check.status).toBe("pass");
        expect(check.details).toContain("No images found");
        expect(check.details).toContain("0 of 0 images");
      });

      it("warns plainly when images exist but none could be measured, without dev mode wording", () => {
        const check = sizeCheck({
          images: [img("https://cdn.example.net/a.jpg"), img("https://cdn.example.net/b.jpg")],
          imageFileSizes: [
            { src: "https://cdn.example.net/a.jpg", sizeBytes: null },
            { src: "https://cdn.example.net/b.jpg", sizeBytes: null },
          ],
        });
        expect(check.status).toBe("warning");
        expect(check.details).toContain("Sizes were read for 0 of 2 images.");
        expect(check.details).not.toMatch(/dev mode/i);
      });

      it("treats a size of 0 as unmeasured, never as 0 bytes", () => {
        const check = sizeCheck({
          images: [img("https://cdn.example.net/a.jpg")],
          imageFileSizes: [{ src: "https://cdn.example.net/a.jpg", sizeBytes: 0 }],
        });
        expect(check.status).toBe("warning");
        expect(check.details).toContain("0 of 1 image.");
      });

      it("passes when every measured image is under 500KB and says how many were measured", () => {
        const check = sizeCheck({
          images: [img("https://example.com/a.webp"), img("https://cdn.example.net/b.jpg")],
          imageFileSizes: [
            { src: "https://example.com/a.webp", sizeBytes: 80_000 },
            { src: "https://cdn.example.net/b.jpg", sizeBytes: null },
          ],
        });
        expect(check.status).toBe("pass");
        expect(check.details).toBe("All measured images are under 500KB. Sizes were read for 1 of 2 images.");
      });

      it("says 'All images are under 500KB.' when all were measured", () => {
        const check = sizeCheck({
          images: [img("https://example.com/a.webp")],
          imageFileSizes: [{ src: "https://example.com/a.webp", sizeBytes: 80_000 }],
        });
        expect(check.details).toBe("All images are under 500KB. Sizes were read for 1 of 1 image.");
      });

      it("warns over 500KB and names the largest images first", () => {
        const check = sizeCheck({
          images: [img("https://example.com/a.webp"), img("https://example.com/hero.jpg"), img("https://example.com/team.png")],
          imageFileSizes: [
            { src: "https://example.com/a.webp", sizeBytes: 80_000 },
            { src: "https://example.com/team.png", sizeBytes: 600 * 1024 },
            { src: "https://example.com/hero.jpg", sizeBytes: 900 * 1024 },
          ],
        });
        expect(check.status).toBe("warning");
        expect(check.details).toBe(
          "2 images exceed 500KB: hero.jpg (900 KB), team.png (600 KB). Sizes were read for 3 of 3 images.",
        );
      });

      it("treats exactly 500KB as within the limit", () => {
        const check = sizeCheck({
          images: [img("https://example.com/a.jpg")],
          imageFileSizes: [{ src: "https://example.com/a.jpg", sizeBytes: 500 * 1024 }],
        });
        expect(check.status).toBe("pass");
      });
    });

    it("image-file-size: passes when all under 500KB", () => {
      const checks = runSEOChecks(
        makePageData({
          imageFileSizes: [{ src: "a.jpg", sizeBytes: 100_000 }],
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "image-file-size").status).toBe("pass");
    });

    it("image-file-size: warns when an image exceeds 500KB", () => {
      const checks = runSEOChecks(
        makePageData({
          imageFileSizes: [{ src: "big.jpg", sizeBytes: 600_000 }],
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "image-file-size").status).toBe("warning");
    });

    it("og-image: passes when og image set", () => {
      const checks = runSEOChecks(
        makePageData({ ogImage: "https://example.com/og.jpg" }),
        defaultOptions,
      );
      expect(findCheck(checks, "og-image").status).toBe("pass");
    });

    it("og-image: fails when og image empty", () => {
      const checks = runSEOChecks(
        makePageData({ ogImage: "" }),
        defaultOptions,
      );
      expect(findCheck(checks, "og-image").status).toBe("fail");
    });
  });

  describe("Technical checks", () => {
    it("canonical: passes when canonical is set", () => {
      const checks = runSEOChecks(makePageData(), defaultOptions);
      expect(findCheck(checks, "canonical").status).toBe("pass");
    });

    it("canonical: fails when canonical is empty", () => {
      const checks = runSEOChecks(
        makePageData({ canonical: "" }),
        defaultOptions,
      );
      expect(findCheck(checks, "canonical").status).toBe("fail");
    });

    it("og-tags: passes when og:title and og:description present", () => {
      const checks = runSEOChecks(
        makePageData({
          ogTags: { "og:title": "T", "og:description": "D" },
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "og-tags").status).toBe("pass");
    });

    it("og-tags: fails when og:title or og:description missing", () => {
      const checks = runSEOChecks(
        makePageData({ ogTags: { "og:title": "T" } }),
        defaultOptions,
      );
      expect(findCheck(checks, "og-tags").status).toBe("fail");
    });

    it("lang: passes when lang attribute set", () => {
      const checks = runSEOChecks(
        makePageData({ lang: "en" }),
        defaultOptions,
      );
      expect(findCheck(checks, "lang").status).toBe("pass");
    });

    it("lang: warns when lang attribute empty", () => {
      const checks = runSEOChecks(
        makePageData({ lang: "" }),
        defaultOptions,
      );
      expect(findCheck(checks, "lang").status).toBe("warning");
    });

    it("schema-markup: passes when count > 0", () => {
      const checks = runSEOChecks(
        makePageData({ schemaMarkup: { types: ["Article"], count: 1 } }),
        defaultOptions,
      );
      expect(findCheck(checks, "schema-markup").status).toBe("pass");
    });

    it("schema-markup: fails when count is 0", () => {
      const checks = runSEOChecks(
        makePageData({ schemaMarkup: { types: [], count: 0 } }),
        defaultOptions,
      );
      expect(findCheck(checks, "schema-markup").status).toBe("fail");
    });

    it("code-minification: passes when 80%+ resources look minified", () => {
      const checks = runSEOChecks(
        makePageData({
          resources: {
            js: ["app.min.js", "vendor.abc123.js", "cdn/lib.js", "raw.js"],
            css: ["style.min.css"],
          },
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "code-minification").status).toBe("pass");
    });

    it("code-minification: warns when below 80% minified", () => {
      const checks = runSEOChecks(
        makePageData({
          resources: {
            js: ["app.js", "vendor.js", "utils.js"],
            css: ["style.css", "theme.min.css"],
          },
        }),
        defaultOptions,
      );
      expect(findCheck(checks, "code-minification").status).toBe("warning");
    });
  });

  describe("containsKeywordWB behavior (implicit)", () => {
    it("does not match partial words (keyword 'test' should not match 'testing')", () => {
      const checks = runSEOChecks(
        makePageData({ title: "Testing your website today" }),
        { keyword: "test" },
      );
      expect(findCheck(checks, "title-keyword").status).toBe("fail");
    });

    it("escapes special regex characters in keyword without throwing", () => {
      // Keywords with special regex chars like C++ should not cause a regex error.
      // Note: \b word boundary requires a word char adjacent to a non-word char,
      // so "C++" won't match via \b because "+" is non-word. This tests no crash.
      expect(() =>
        runSEOChecks(
          makePageData({ title: "Guide to C++ programming" }),
          { keyword: "C++" },
        ),
      ).not.toThrow();
    });

    it("escapes special regex characters and matches when boundaries align", () => {
      // Parentheses are special regex chars; "node.js" has a word boundary after "js"
      const checks = runSEOChecks(
        makePageData({ title: "Learn about node.js development today" }),
        { keyword: "node.js" },
      );
      expect(findCheck(checks, "title-keyword").status).toBe("pass");
    });
  });

  describe("learnMoreUrl", () => {
    const DOCS_BASE = "https://pmdevsolutions.github.io/Optia/docs/";

    it("every check links to a specific page on Optia's own docs site", () => {
      const checks = runSEOChecks(makePageData(), defaultOptions);
      for (const check of checks) {
        expect(check.learnMoreUrl, check.id).toContain(DOCS_BASE);
        // Every shipped check must have an explicit mapping, never the fallback.
        expect(check.learnMoreUrl, check.id).not.toContain("/docs/index.html");
      }
    });

    it("every linked docs page exists in site/docs (generated by scripts/build-docs-site.mjs)", async () => {
      const { existsSync } = await import("node:fs");
      const { resolve } = await import("node:path");
      const checks = runSEOChecks(makePageData(), defaultOptions);
      for (const check of checks) {
        const relPath = (check.learnMoreUrl ?? "").replace(DOCS_BASE, "");
        const file = resolve(__dirname, "../../../site/docs", relPath);
        expect(existsSync(file), `${check.id} → ${check.learnMoreUrl}`).toBe(true);
      }
    });
  });
});

describe("resolvePageType (#99)", () => {
  it("uses an explicit choice whatever the URL", () => {
    expect(resolvePageType("blog-post", "https://example.com/")).toBe("blog-post");
    expect(resolvePageType("homepage", "https://example.com/services/seo")).toBe("homepage");
  });

  it("infers homepage for the site root when nothing was chosen", () => {
    expect(resolvePageType(undefined, "https://example.com/")).toBe("homepage");
    expect(resolvePageType("", "https://example.com")).toBe("homepage");
    expect(resolvePageType("  ", "https://example.com/?utm_source=x#top")).toBe("homepage");
    expect(resolvePageType(undefined, "https://example.com/index.html")).toBe("homepage");
  });

  it("infers a general page for every other URL", () => {
    expect(resolvePageType(undefined, "https://example.com/services/seo-baltimore")).toBe(GENERAL_PAGE_TYPE);
    expect(resolvePageType("", "https://example.com/blog/")).toBe(GENERAL_PAGE_TYPE);
    expect(resolvePageType(undefined, "not a url")).toBe(GENERAL_PAGE_TYPE);
  });

  it("isHomepageUrl reads the path only", () => {
    expect(isHomepageUrl("https://blog.example.com/")).toBe(true);
    expect(isHomepageUrl("https://example.com/about")).toBe(false);
  });
});

describe("groupChecksByCategory", () => {
  it("groups checks into the correct categories", () => {
    const checks = runSEOChecks(makePageData(), defaultOptions);
    const groups = groupChecksByCategory(checks);

    expect(Object.keys(groups)).toEqual(
      expect.arrayContaining(["meta", "content", "links", "images", "technical"]),
    );

    for (const category of Object.keys(groups) as Array<keyof typeof groups>) {
      for (const check of groups[category]) {
        expect(check.category).toBe(category);
      }
    }

    const totalGrouped = Object.values(groups).reduce(
      (sum, arr) => sum + arr.length,
      0,
    );
    expect(totalGrouped).toBe(checks.length);
  });
});
