/**
 * Every check runSEOChecks returns must be able to pass AND able to fail or
 * warn, on pages run through the real extractor with default settings (no
 * page type chosen), the way a free install scores a tab.
 *
 * The check ids come from the analyzer's own output, so a new check without
 * a pass and a fail scenario here fails the suite. A check that can never
 * pass (#100: image sizes were never collected) or never fail (#99: every
 * URL was scored as a homepage) fails it too.
 */
import { extractPageDataInline } from "./extract-page-data-inline";
import { runSEOChecks } from "./seo-analyzer";
import { calculateAnalysis } from "./scoring";
import { loadPage, unloadPage, type FakeResourceEntry, type FixturePage } from "@/test/page-fixtures";
import type { CheckStatus, PageSEOData, SEOCheck } from "@/types/seo";

const KEYWORD = "Baltimore SEO";

interface ImageSpec {
  src: string;
  alt: string;
  /** What Resource Timing reports for the file; null when the browser reports nothing. */
  bytes: number | null;
}

interface Section {
  h2?: string;
  h3?: string;
  paragraphs: string[];
}

interface PageParts {
  url: string;
  title: string;
  description: string;
  canonical: boolean;
  ogTags: boolean;
  ogImage: boolean;
  lang: string;
  schema: boolean;
  scripts: string[];
  stylesheets: string[];
  eyebrow: string;
  h1: string[];
  intro: string;
  sections: Section[];
  images: ImageSpec[];
  internalLinks: number;
  externalLinks: number;
  cookieBanner: boolean;
}

const FILLER = [
  "A clear page for each service helps people find the one thing they came to buy.",
  "Your business profile should list real hours, a real phone number and photos of the actual place.",
  "Reviews matter most when they are recent, specific and answered by the owner in a friendly way.",
  "Neighborhood names belong in the copy when you actually serve those streets and the people on them.",
  "Every change gets written down, so you can see what was done and why it was worth doing.",
];

/** n filler sentences, grouped three to a paragraph. */
function filler(n: number): string[] {
  const sentences = Array.from({ length: n }, (_, i) => FILLER[i % FILLER.length]);
  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) paragraphs.push(sentences.slice(i, i + 3).join(" "));
  return paragraphs;
}

const KEYPHRASE_SENTENCES = [
  "Baltimore SEO starts with the profile people see on the map.",
  "Most owners who ask about SEO in Baltimore need fewer pages, not more.",
  "Good Baltimore SEO work is mostly patient upkeep.",
  "The goal of SEO for a Baltimore shop is more calls from nearby customers.",
];

const WELL_BUILT: PageParts = {
  url: "https://pmds.example/services/baltimore-seo",
  title: "Baltimore SEO Services for Small Local Businesses | PMDS",
  description:
    "Baltimore SEO from one developer: a Google Business Profile tune-up, a page per service, and a plain answer on whether you need it.",
  canonical: true,
  ogTags: true,
  ogImage: true,
  lang: "en",
  schema: true,
  scripts: ["/assets/app.min.js"],
  stylesheets: ["/assets/site.min.css"],
  // A label above the H1: the introduction check must look past it (#98).
  eyebrow: "SEO Services",
  h1: ["Baltimore SEO for Small Businesses"],
  intro: "You searched for Baltimore SEO, and this page explains what the work involves for a small business.",
  sections: [
    { h2: "What Baltimore SEO Costs", paragraphs: [KEYPHRASE_SENTENCES[0], ...filler(12)] },
    { h2: "How the Work Goes", h3: "The first month", paragraphs: [KEYPHRASE_SENTENCES[1], ...filler(12)] },
    { h2: "Whether You Need It", paragraphs: [KEYPHRASE_SENTENCES[2], KEYPHRASE_SENTENCES[3], ...filler(12)] },
  ],
  images: [
    { src: "/media/rankings.webp", alt: "Search rankings dashboard", bytes: 90_000 },
    { src: "/media/storefront.avif", alt: "A client storefront", bytes: 60_000 },
  ],
  internalLinks: 4,
  externalLinks: 1,
  cookieBanner: true,
};

function escape(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function buildPage(overrides: Partial<PageParts>): FixturePage {
  const p: PageParts = { ...WELL_BUILT, ...overrides };
  const origin = new URL(p.url).origin;
  const img = (i: ImageSpec) => `<img src="${i.src}" alt="${escape(i.alt)}" width="800" height="500">`;
  const [heroImage, ...otherImages] = p.images;
  const head = [
    `<meta charset="utf-8">`,
    p.title ? `<title>${escape(p.title)}</title>` : "",
    p.description ? `<meta name="description" content="${escape(p.description)}">` : "",
    p.canonical ? `<link rel="canonical" href="${p.url}">` : "",
    p.ogTags
      ? `<meta property="og:title" content="${escape(p.title)}"><meta property="og:description" content="${escape(p.description)}">`
      : "",
    p.ogImage ? `<meta property="og:image" content="${origin}/og.jpg">` : "",
    p.schema ? `<script type="application/ld+json">{"@context":"https://schema.org","@type":"ProfessionalService"}</script>` : "",
    ...p.stylesheets.map((href) => `<link rel="stylesheet" href="${href}">`),
    ...p.scripts.map((src) => `<script src="${src}"></script>`),
  ].join("\n");
  const body = `
<nav class="site-nav">${Array.from({ length: p.internalLinks }, (_, i) => `<a href="/page-${i}">Page ${i}</a>`).join(" ")}</nav>
<main>
  <nav aria-label="Breadcrumb"><ol><li>Home</li><li>Services</li></ol></nav>
  <section class="hero">
    ${p.eyebrow ? `<p class="eyebrow">${p.eyebrow}</p>` : ""}
    ${p.h1.map((h) => `<h1>${h}</h1>`).join("")}
    ${p.intro ? `<p>${p.intro}</p>` : ""}
    ${heroImage ? img(heroImage) : ""}
  </section>
  ${p.sections
    .map(
      (s, i) => `<section>
    ${s.h2 ? `<h2>${s.h2}</h2>` : ""}
    ${s.h3 ? `<h3>${s.h3}</h3>` : ""}
    ${s.paragraphs.map((t) => `<p>${t}</p>`).join("\n    ")}
    ${otherImages[i] ? img(otherImages[i]) : ""}
  </section>`,
    )
    .join("\n  ")}
  ${otherImages.slice(p.sections.length).map(img).join("")}
  <ul>${Array.from({ length: p.externalLinks }, (_, i) => `<li><a href="https://example.org/source-${i}">Source ${i}</a></li>`).join("")}</ul>
</main>
<footer><p>Sign up for monthly notes on Baltimore SEO, Baltimore SEO tools and Baltimore SEO news.</p></footer>
${
  p.cookieBanner
    ? `<div class="cookie-banner" role="dialog" aria-label="Cookie consent">
  <h2>I value your privacy</h2>
  <p>This site uses cookies to see how visitors use it. Accept or decline them at any time.</p>
</div>`
    : ""
}`;
  const resources: FakeResourceEntry[] = p.images
    .filter((i) => i.bytes !== null)
    .map((i) => ({ name: new URL(i.src, p.url).href, encodedBodySize: i.bytes as number }));
  return {
    url: p.url,
    html: `<!doctype html><html${p.lang ? ` lang="${p.lang}"` : ""}><head>${head}</head><body>${body}</body></html>`,
    resources,
  };
}

function score(overrides: Partial<PageParts>, secondaryKeywords?: string): { data: PageSEOData; checks: SEOCheck[] } {
  loadPage(buildPage(overrides));
  const data = extractPageDataInline();
  unloadPage();
  // Default settings: no page type, as on a free install.
  return { data, checks: runSEOChecks(data, { keyword: KEYWORD, secondaryKeywords }) };
}

function statusOf(checks: SEOCheck[], id: string): CheckStatus {
  const check = checks.find((c) => c.id === id);
  if (!check) throw new Error(`runSEOChecks returned no "${id}" check`);
  return check.status;
}

interface Scenarios {
  /** Changes to the well-built page that make the check pass ({} = the page as is). */
  pass: Partial<PageParts>;
  /** Changes that make it fail or warn, and which of the two. */
  fail: Partial<PageParts>;
  failsWith: Exclude<CheckStatus, "pass">;
}

const SCENARIOS: Record<string, Scenarios> = {
  "title-present": { pass: {}, fail: { title: "" }, failsWith: "fail" },
  "title-length": {
    pass: {},
    fail: { title: "Baltimore SEO Services for Small Local Businesses in Maryland | PMDS" },
    failsWith: "warning",
  },
  "title-keyword": {
    pass: {},
    fail: { title: "Local Search Help for Small Businesses in Maryland | PMDS" },
    failsWith: "fail",
  },
  "meta-description-present": { pass: {}, fail: { description: "" }, failsWith: "fail" },
  "meta-description-length": { pass: {}, fail: { description: "Baltimore SEO help." }, failsWith: "warning" },
  "meta-description-keyword": {
    pass: {},
    fail: {
      description:
        "Local search help from one developer: a Google Business Profile tune-up, a page per service, and a plain answer on whether you need it.",
    },
    failsWith: "fail",
  },
  // With no page type chosen: a non-root URL must be able to fail (#99).
  "keyword-url": {
    pass: {},
    fail: { url: "https://pmds.example/services/local-search" },
    failsWith: "fail",
  },
  "h1-present": { pass: {}, fail: { h1: [] }, failsWith: "fail" },
  "h1-keyword": { pass: {}, fail: { h1: ["Search Help for Small Businesses"] }, failsWith: "fail" },
  // Headings are still read from the whole page, so the banner's own H2
  // would hide the skipped level; this scenario leaves the banner out.
  "heading-hierarchy": {
    pass: {},
    fail: {
      cookieBanner: false,
      sections: WELL_BUILT.sections.map((s) => ({ ...s, h2: undefined, h3: "Skipped a level" })),
    },
    failsWith: "warning",
  },
  // A general page needs 600 words with no page type chosen (#99).
  "word-count": {
    pass: {},
    fail: { sections: [{ h2: "What Baltimore SEO Costs", paragraphs: [KEYPHRASE_SENTENCES[0], ...filler(15)] }] },
    failsWith: "fail",
  },
  "keyword-density": {
    pass: {},
    fail: {
      intro: "This page explains what local search work involves for a small business.",
      sections: [{ h2: "What Baltimore SEO Costs", paragraphs: filler(40) }],
    },
    failsWith: "fail",
  },
  // The eyebrow label above the H1 must not be read as the introduction (#98).
  "keyword-intro": {
    pass: {},
    fail: { intro: "This page explains what local search work involves for a small business." },
    failsWith: "fail",
  },
  "h2-keyword": {
    pass: {},
    fail: { sections: WELL_BUILT.sections.map((s, i) => ({ ...s, h2: `Section ${i + 1}` })) },
    failsWith: "fail",
  },
  "internal-links": { pass: {}, fail: { internalLinks: 0 }, failsWith: "fail" },
  "outbound-links": { pass: {}, fail: { externalLinks: 0 }, failsWith: "warning" },
  "images-alt": {
    pass: {},
    fail: { images: [{ src: "/media/rankings.webp", alt: "", bytes: 90_000 }] },
    failsWith: "fail",
  },
  "next-gen-images": {
    pass: {},
    fail: {
      images: [
        { src: "/media/rankings.jpg", alt: "Rankings", bytes: 90_000 },
        { src: "/media/storefront.png", alt: "Storefront", bytes: 60_000 },
      ],
    },
    failsWith: "warning",
  },
  // Measured sizes must be able to pass (#100).
  "image-file-size": {
    pass: {},
    fail: { images: [{ src: "/media/rankings.webp", alt: "Rankings", bytes: 900_000 }] },
    failsWith: "warning",
  },
  "og-image": { pass: {}, fail: { ogImage: false }, failsWith: "fail" },
  canonical: { pass: {}, fail: { canonical: false }, failsWith: "fail" },
  "og-tags": { pass: {}, fail: { ogTags: false }, failsWith: "fail" },
  lang: { pass: {}, fail: { lang: "" }, failsWith: "warning" },
  "schema-markup": { pass: {}, fail: { schema: false }, failsWith: "fail" },
  "code-minification": {
    pass: {},
    fail: { scripts: ["/assets/app.js", "/assets/vendor.js"], stylesheets: ["/assets/site.css"] },
    failsWith: "warning",
  },
};

afterEach(() => unloadPage());

const checkIds = score({}).checks.map((c) => c.id);

describe("every check can pass and can fail", () => {
  it("has a pass and a fail scenario for every check the analyzer returns, and none for checks it does not", () => {
    expect(Object.keys(SCENARIOS).sort()).toEqual([...checkIds].sort());
  });

  describe.each(checkIds)("%s", (id) => {
    const scenarios = SCENARIOS[id];

    it("can pass", () => {
      if (!scenarios) throw new Error(`Add pass and fail scenarios for "${id}" to SCENARIOS`);
      expect(statusOf(score(scenarios.pass).checks, id)).toBe("pass");
    });

    it("can fail or warn", () => {
      if (!scenarios) throw new Error(`Add pass and fail scenarios for "${id}" to SCENARIOS`);
      expect(statusOf(score(scenarios.fail).checks, id)).toBe(scenarios.failsWith);
    });
  });
});

describe("the well-built page", () => {
  it("passes every check and scores 100 with default settings", () => {
    const { data, checks } = score({});
    const notPassing = checks.filter((c) => c.status !== "pass").map((c) => `${c.id}: ${c.details}`);
    expect(notPassing).toEqual([]);
    expect(calculateAnalysis(checks, data, KEYWORD).overallScore).toBe(100);
  });

  it("is a realistic page: title and description lengths, and the footer and banner hold the keyphrase", () => {
    expect(WELL_BUILT.title.length).toBeLessThanOrEqual(60);
    expect(WELL_BUILT.description.length).toBeGreaterThanOrEqual(120);
    expect(WELL_BUILT.description.length).toBeLessThanOrEqual(155);
    const { data } = score({});
    expect(data.paragraphs.join(" ")).not.toContain("monthly notes");
    expect(data.paragraphs.join(" ")).not.toContain("cookies");
  });
});

describe("homepage defaults", () => {
  it("the site root passes the URL check without the keyword and needs only 300 words", () => {
    const { checks } = score({
      url: "https://pmds.example/",
      sections: [{ h2: "What Baltimore SEO Costs", paragraphs: [KEYPHRASE_SENTENCES[0], ...filler(18)] }],
    });
    expect(statusOf(checks, "keyword-url")).toBe("pass");
    expect(statusOf(checks, "word-count")).toBe("pass");
  });

  it("the same short page fails the word count away from the root", () => {
    const { checks } = score({
      url: "https://pmds.example/about",
      sections: [{ h2: "What Baltimore SEO Costs", paragraphs: [KEYPHRASE_SENTENCES[0], ...filler(18)] }],
    });
    expect(statusOf(checks, "word-count")).toBe("fail");
  });
});
