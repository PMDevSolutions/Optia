import { extractPageDataInline } from "./extract-page-data-inline";
import { runSEOChecks, resolvePageType, GENERAL_PAGE_TYPE } from "./seo-analyzer";
import { measureKeyphraseDensity } from "./keyphrase";
import { loadPage, readPageFixture, unloadPage, type FixturePage } from "@/test/page-fixtures";
import type { PageSEOData, SEOCheck } from "@/types/seo";

function extract(page: FixturePage): PageSEOData {
  loadPage(page);
  return extractPageDataInline();
}

function check(checks: SEOCheck[], id: string): SEOCheck {
  const found = checks.find((c) => c.id === id);
  if (!found) throw new Error(`no check ${id}`);
  return found;
}

/** Wraps body markup in a minimal page. */
function page(body: string, url = "https://example.com/guides/test-page"): FixturePage {
  return { url, html: `<!doctype html><html lang="en"><head><title>T</title></head><body>${body}</body></html>` };
}

afterEach(() => unloadPage());

describe("extractPageDataInline on fixture pages", () => {
  describe("service page modeled on pmds.info/services/seo-baltimore", () => {
    const servicePage: FixturePage = {
      url: "https://pmds.info/services/seo-baltimore",
      html: readPageFixture("service-seo-baltimore.html"),
      resources: [
        { name: "https://pmds.info/logo-200.webp", encodedBodySize: 9_800 },
        { name: "https://pmds.info/media/seo-dashboard.webp", encodedBodySize: 84_000 },
        { name: "https://pmds.info/logo-80.webp", encodedBodySize: 3_100 },
      ],
    };

    it("reads the introduction after the H1, not the eyebrow label above it (#98)", () => {
      const data = extract(servicePage);
      expect(data.introduction).toBe(
        "You searched for Baltimore SEO. You probably found a long list of agencies that all promise the top spot on Google.",
      );
    });

    it("keeps nav, eyebrow, footer and cookie banner text out of the content paragraphs", () => {
      const data = extract(servicePage);
      expect(data.paragraphs).toHaveLength(10);
      expect(data.paragraphs[0]).toBe(data.introduction);
      const all = data.paragraphs.join(" | ");
      expect(all).not.toContain("SEO Services");
      expect(all).not.toContain("cookies");
      expect(all).not.toContain("newsletter");
      expect(all).not.toContain("Paul Mulligan Development Solutions");
      expect(all).not.toContain("PMDS, Baltimore, Maryland");
      // FAQ answers are main content.
      expect(all).toContain("Most local changes take a few months");
    });

    it("measures density over the content words only", () => {
      const data = extract(servicePage);
      expect(measureKeyphraseDensity(data.paragraphs, "Baltimore SEO")).toMatchObject({
        occurrences: 2,
        words: 188,
      });
    });

    it("reads real image sizes from Resource Timing (#100)", () => {
      const data = extract(servicePage);
      expect(data.imageFileSizes).toEqual([
        { src: "https://pmds.info/logo-200.webp", sizeBytes: 9_800 },
        { src: "https://pmds.info/media/seo-dashboard.webp", sizeBytes: 84_000 },
        { src: "https://pmds.info/logo-80.webp", sizeBytes: 3_100 },
      ]);
    });

    it("is not a homepage when no page type was chosen (#99)", () => {
      const data = extract(servicePage);
      expect(resolvePageType(undefined, data.url)).toBe(GENERAL_PAGE_TYPE);
    });

    it("scores the checks the bugs broke correctly for the keyword 'Baltimore SEO'", () => {
      const data = extract(servicePage);
      const checks = runSEOChecks(data, { keyword: "Baltimore SEO" });

      expect(check(checks, "keyword-intro").status).toBe("pass");

      const url = check(checks, "keyword-url");
      expect(url.status).toBe("pass");
      expect(url.details).toBe("Keyword found in the URL path: /services/seo-baltimore");

      expect(check(checks, "h2-keyword").status).toBe("pass");

      const density = check(checks, "keyword-density");
      expect(density.status).toBe("pass");
      const percent = Number(/: ([\d.]+)%/.exec(density.details ?? "")?.[1]);
      expect(percent).toBeGreaterThanOrEqual(0.5);
      expect(percent).toBeLessThanOrEqual(3);
      expect(density.details).toBe("2 occurrences in 188 paragraph words: 1.06%.");

      const images = check(checks, "image-file-size");
      expect(images.status).toBe("pass");
      expect(images.details).toBe("All images are under 500KB. Sizes were read for 3 of 3 images.");

      expect(check(checks, "word-count").title).toContain("600+");
    });
  });

  describe("homepage at /", () => {
    const homepage: FixturePage = {
      url: "https://bakery.example/",
      html: readPageFixture("homepage.html"),
      resources: [
        { name: "https://bakery.example/images/logo.png", encodedBodySize: 6_400 },
        { name: "https://bakery.example/images/storefront.jpg", encodedBodySize: 742_000 },
      ],
    };

    it("is a homepage when no page type was chosen", () => {
      const data = extract(homepage);
      expect(resolvePageType(undefined, data.url)).toBe("homepage");
      const checks = runSEOChecks(data, { keyword: "Baltimore bakery" });
      expect(check(checks, "keyword-url").details).toBe("Homepage URLs don't need the keyword in the URL.");
      expect(check(checks, "word-count").title).toContain("300+");
    });

    it("reads the hero introduction outside <main> and skips the site header tagline", () => {
      const data = extract(homepage);
      expect(data.introduction).toBe(
        "Hampden Bread Co. is a Baltimore bakery that bakes sourdough, rye and seasonal pastries every morning, with flour from a mill up the road.",
      );
      expect(data.paragraphs.join(" ")).not.toContain("before sunrise");
      expect(data.paragraphs.join(" ")).not.toContain("seasonal menu changes");
      expect(data.paragraphs).toHaveLength(4);
      expect(measureKeyphraseDensity(data.paragraphs, "Baltimore bakery").words).toBe(81);
      expect(check(runSEOChecks(data, { keyword: "Baltimore bakery" }), "keyword-intro").status).toBe("pass");
    });

    it("warns about the oversized storefront photo by name", () => {
      const data = extract(homepage);
      expect(data.imageFileSizes.map((img) => img.sizeBytes)).toEqual([6_400, 742_000]);
      const images = check(runSEOChecks(data, { keyword: "Baltimore bakery" }), "image-file-size");
      expect(images.status).toBe("warning");
      expect(images.details).toBe(
        "1 image exceeds 500KB: storefront.jpg (725 KB). Sizes were read for 2 of 2 images.",
      );
    });
  });

  describe("blog post", () => {
    const blogPost: FixturePage = {
      url: "https://blog.example/posts/how-to-choose-running-shoes/",
      html: readPageFixture("blog-post.html"),
    };

    it("skips the byline and reads the first paragraph of the post", () => {
      const data = extract(blogPost);
      expect(data.introduction).toBe(
        "Choosing running shoes for a first race is mostly about fit, and the best pair is the one you forget you are wearing after a mile.",
      );
    });

    it("keeps the sidebar, comments and tags out of the content", () => {
      const data = extract(blogPost);
      expect(data.paragraphs).toHaveLength(3);
      const density = measureKeyphraseDensity(data.paragraphs, "running shoes");
      expect(density).toMatchObject({ occurrences: 1, words: 72 });
      const checks = runSEOChecks(data, { keyword: "running shoes" });
      expect(check(checks, "keyword-density").status).toBe("pass");
      expect(check(checks, "keyword-url").status).toBe("pass");
      expect(check(checks, "keyword-intro").status).toBe("pass");
    });

    it("leaves image sizes unmeasured when the browser reported none", () => {
      const data = extract(blogPost);
      expect(data.imageFileSizes).toEqual([
        { src: "https://blog.example/images/shoe-fit.webp", sizeBytes: null },
      ]);
      const images = check(runSEOChecks(data, { keyword: "running shoes" }), "image-file-size");
      expect(images.status).toBe("warning");
      expect(images.details).toContain("Sizes were read for 0 of 1 image.");
    });
  });
});

describe("introduction and main content rules", () => {
  it("without an H1, reads the first paragraph inside main", () => {
    const data = extract(
      page(`<nav><p>Menu text here for the whole site.</p></nav>
        <main><p>Intro paragraph without a heading above it.</p><p>Second paragraph of the page.</p></main>`),
    );
    expect(data.introduction).toBe("Intro paragraph without a heading above it.");
    expect(data.paragraphs).toEqual(["Intro paragraph without a heading above it.", "Second paragraph of the page."]);
  });

  it("without an H1 or main, reads the first paragraph of the body outside the site chrome", () => {
    const data = extract(
      page(`<header><p>Site tagline that is long enough to count.</p></header>
        <div><p>The first real paragraph of this page.</p></div>
        <footer><p>Footer words that should never count here.</p></footer>`),
    );
    expect(data.introduction).toBe("The first real paragraph of this page.");
    expect(data.paragraphs).toEqual(["The first real paragraph of this page."]);
  });

  it("reads the introduction inside a hero <header> that holds the H1", () => {
    const data = extract(
      page(`<main><header class="hero"><p>Eyebrow</p><h1>Title</h1><p>The hero introduction paragraph.</p></header>
        <section><p>Body paragraph follows the hero.</p></section></main>`),
    );
    expect(data.introduction).toBe("The hero introduction paragraph.");
  });

  it("keeps a section's own header and footer as content", () => {
    const data = extract(
      page(`<main><h1>Title</h1><section><header><p>Section lead paragraph that matters.</p></header>
        <p>Section body paragraph.</p><footer><p>Section closing note that matters too.</p></footer></section></main>`),
    );
    expect(data.paragraphs).toEqual([
      "Section lead paragraph that matters.",
      "Section body paragraph.",
      "Section closing note that matters too.",
    ]);
  });

  it("skips hidden text, sidebars, dialogs and consent banners", () => {
    const data = extract(
      page(`<main><h1>Title</h1>
        <p>Visible introduction paragraph here.</p>
        <div hidden><p>Hidden menu paragraph text here.</p></div>
        <div aria-hidden="true"><p>Decorative duplicate paragraph text.</p></div>
        <div hidden="until-found"><p>Collapsed answer that search can find.</p></div>
        <aside><p>Sidebar promotion paragraph text here.</p></aside>
        <div role="dialog"><p>Newsletter popup paragraph text here.</p></div>
        <div class="cc-window cookie-notice"><p>We use cookies on this site, okay.</p></div>
        <div id="onetrust-banner-sdk"><p>Consent manager paragraph text here.</p></div>
        <div aria-label="Consent preferences"><p>Choose your privacy settings here.</p></div>
      </main>`),
    );
    expect(data.paragraphs).toEqual([
      "Visible introduction paragraph here.",
      "Collapsed answer that search can find.",
    ]);
  });

  it("never treats the H1's own container as chrome, whatever its class", () => {
    const data = extract(
      page(`<div class="layout cookie-consent-given"><h1>Title</h1><p>Introduction inside the wrapper.</p></div>`),
    );
    expect(data.introduction).toBe("Introduction inside the wrapper.");
  });

  it("skips label-like fragments but keeps short real sentences", () => {
    const data = extract(
      page(`<main><h1>Title</h1>
        <p>Updated December 1, 2026</p>
        <p>By Jane Doe</p>
        <p>Read more</p>
        <p>Yes.</p>
        <p>Baltimore SEO, explained.</p>
        <p>Sometimes you do not.</p>
      </main>`),
    );
    expect(data.paragraphs).toEqual(["Baltimore SEO, explained.", "Sometimes you do not."]);
    expect(data.introduction).toBe("Baltimore SEO, explained.");
  });

  it("separates words across <br> and collapses whitespace", () => {
    const data = extract(page(`<main><h1>T</h1><p>Line one<br>line two
        here.</p></main>`));
    expect(data.paragraphs).toEqual(["Line one line two here."]);
  });

  it("looks past the H1's article when the article has no paragraphs after the H1", () => {
    const data = extract(
      page(`<main><article class="hero"><h1>Title</h1></article><section><p>The introduction lives here instead.</p></section></main>`),
    );
    expect(data.introduction).toBe("The introduction lives here instead.");
  });

  it("finds no introduction when nothing follows the H1", () => {
    const data = extract(page(`<main><p>A paragraph before the heading only.</p><h1>Title</h1></main>`));
    expect(data.introduction).toBe("");
    expect(data.paragraphs).toEqual(["A paragraph before the heading only."]);
  });
});

describe("headings and word count (#104)", () => {
  it("leaves the cookie banner's H2 out of the service page's headings", () => {
    const data = extract({
      url: "https://pmds.info/services/seo-baltimore",
      html: readPageFixture("service-seo-baltimore.html"),
    });
    expect(data.h2).toEqual([
      "What Local SEO Means for a Business Like Yours",
      "What Baltimore SEO Costs",
      "Frequently Asked Questions",
      "Start Here",
    ]);
    const hierarchy = check(runSEOChecks(data, { keyword: "Baltimore SEO" }), "heading-hierarchy");
    expect(hierarchy.details).toContain("H2: 4");
  });

  it("counts paragraphs, headings, lists and tables, not page chrome, scripts or form options", () => {
    const data = extract(
      page(`
        <nav><h2>Menu</h2><ul><li>Skipped link</li></ul></nav>
        <main>
          <h1>One two</h1>
          <p>Three four five six seven eight nine ten.</p>
          <h2>Eleven</h2>
          <ul><li>twelve</li><li>thirteen</li></ul>
          <table><tbody><tr><td>fourteen</td></tr></tbody></table>
          <select><option>Skipped option</option></select>
          <svg><title>Skipped icon</title></svg>
          <script>skipped();</script><style>.skipped { color: red; }</style>
        </main>
        <footer><h3>Skipped footer</h3></footer>
        <div class="cookie-banner"><h2>I value your privacy</h2><p>Skipped banner text.</p></div>`),
    );
    expect(data.wordCount).toBe(14);
    expect(data.h2).toEqual(["Eleven"]);
    expect(data.h3).toEqual([]);
  });

  it("never reports fewer words than the paragraphs the density check counts", () => {
    const data = extract(
      page(`<main><h1>Guide</h1><h2>Part</h2><p>A well-made, small-business site isn't a one-page job.</p></main>`),
    );
    const { words } = measureKeyphraseDensity(data.paragraphs, "guide");
    expect(data.wordCount).toBe(words + 2);
  });

  it("leaves related posts and comments out when the article has its own headings", () => {
    const data = extract(
      page(`<main>
        <article><h1>Post</h1><p>The post itself says this much.</p><h2>Details</h2></article>
        <section><h2>Related posts</h2><p>Another post you might like to read.</p></section>
      </main>`),
    );
    expect(data.h2).toEqual(["Details"]);
    expect(data.wordCount).toBe(8);
  });

  it("reads the whole page when the H1's article is only a hero", () => {
    const data = extract(
      page(`<main>
        <article><h1>Acme</h1><p>We fix bikes in Baltimore.</p></article>
        <section><h2>Prices</h2><p>A basic tune-up costs less than you think.</p></section>
      </main>`),
    );
    expect(data.h2).toEqual(["Prices"]);
    expect(data.wordCount).toBe(16);
  });

  it("still counts every H1 on the page", () => {
    const data = extract(page(`<main><h1>First</h1></main><footer><h1>Second</h1></footer>`));
    expect(data.h1).toEqual(["First", "Second"]);
  });
});

describe("image sizes from Resource Timing", () => {
  const url = "https://shop.example/products/mug";

  it("matches a srcset candidate when src itself was not loaded", () => {
    const data = extract({
      ...page(`<img src="/img/mug.jpg" srcset="/img/mug.jpg 1x, /img/mug@2x.jpg 2x" alt="Mug">`, url),
      resources: [{ name: "https://shop.example/img/mug@2x.jpg", encodedBodySize: 120_000 }],
    });
    expect(data.imageFileSizes).toEqual([{ src: "https://shop.example/img/mug@2x.jpg", sizeBytes: 120_000 }]);
  });

  it("matches srcset URLs that contain commas", () => {
    const data = extract({
      ...page(`<img src="/x.jpg" srcset="https://cdn.shop.example/w_400,h_300/mug.jpg 400w, https://cdn.shop.example/w_800,h_600/mug.jpg 800w" alt="Mug">`, url),
      resources: [{ name: "https://cdn.shop.example/w_800,h_600/mug.jpg", encodedBodySize: 90_000 }],
    });
    expect(data.imageFileSizes[0].sizeBytes).toBe(90_000);
  });

  it("matches a <picture> source", () => {
    const data = extract({
      ...page(`<picture><source srcset="/img/mug.avif" type="image/avif"><img src="/img/mug.jpg" alt="Mug"></picture>`, url),
      resources: [{ name: "https://shop.example/img/mug.avif", encodedBodySize: 40_000 }],
    });
    expect(data.imageFileSizes).toEqual([{ src: "https://shop.example/img/mug.avif", sizeBytes: 40_000 }]);
  });

  it("leaves cross-origin images without Timing-Allow-Origin unmeasured, never 0 bytes", () => {
    const data = extract({
      ...page(`<img src="https://cdn.other.example/a.jpg" alt="A">`, url),
      resources: [{ name: "https://cdn.other.example/a.jpg", encodedBodySize: 0, transferSize: 0 }],
    });
    expect(data.imageFileSizes).toEqual([{ src: "https://cdn.other.example/a.jpg", sizeBytes: null }]);
  });

  it("falls back to transferSize when encodedBodySize is 0", () => {
    const data = extract({
      ...page(`<img src="/a.png" alt="A">`, url),
      resources: [{ name: "https://shop.example/a.png", encodedBodySize: 0, transferSize: 5_000 }],
    });
    expect(data.imageFileSizes[0].sizeBytes).toBe(5_000);
  });

  it("leaves images with no timing entry and inline data images unmeasured", () => {
    const data = extract({
      ...page(`<img src="/lazy.jpg" loading="lazy" alt="Lazy"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Dot">`, url),
      resources: [],
    });
    expect(data.imageFileSizes.map((img) => img.sizeBytes)).toEqual([null, null]);
  });

  it("ignores URL fragments and measures every <img> that shows the same file", () => {
    const data = extract({
      ...page(`<img src="/sprite.png#a" alt="A"><img src="/sprite.png" alt="B">`, url),
      resources: [{ name: "https://shop.example/sprite.png", encodedBodySize: 2_000 }],
    });
    expect(data.imageFileSizes.map((img) => img.sizeBytes)).toEqual([2_000, 2_000]);
  });

  it("returns one entry per image, in page order", () => {
    const data = extract({
      ...page(`<img src="/a.png" alt="A"><img src="/b.png" alt="B"><img src="/c.png" alt="C">`, url),
      resources: [
        { name: "https://shop.example/c.png", encodedBodySize: 3 },
        { name: "https://shop.example/a.png", encodedBodySize: 1 },
      ],
    });
    expect(data.images.map((img) => img.src)).toEqual(data.imageFileSizes.map((img) => img.src));
    expect(data.imageFileSizes.map((img) => img.sizeBytes)).toEqual([1, null, 3]);
  });
});

describe("serialization", () => {
  it("runs from its own source text, as chrome.scripting.executeScript runs it", () => {
    const servicePage: FixturePage = {
      url: "https://pmds.info/services/seo-baltimore",
      html: readPageFixture("service-seo-baltimore.html"),
      resources: [{ name: "https://pmds.info/media/seo-dashboard.webp", encodedBodySize: 84_000 }],
    };
    const direct = extract(servicePage);
    // Rebuilt in a scope with no access to this module: any reference to an
    // import or a module-level helper would throw here.
    const isolated = new Function(`return (${extractPageDataInline.toString()});`)() as () => PageSEOData;
    expect(isolated()).toEqual(direct);
  });
});
