import type { PageSEOData } from "@/types/seo";

/**
 * Self-contained page data extraction function for chrome.scripting.executeScript.
 *
 * This function is serialized and injected into the page context. It CANNOT
 * reference any imports, closures, or external variables (type-only imports
 * are erased at compile time and are fine). Keep it self-contained.
 *
 * Used by the service worker (EXTRACT_PAGE_DATA handler), the side panel
 * (directExecuteScript fallback) and the content script (EXTRACT_SEO_DATA,
 * via content/analyzer.ts). The dev harness (lib/fetch-page.ts) passes its
 * parsed document to reuse the paragraph and introduction rules.
 *
 * Called with no arguments it reads the live `document`.
 */
export function extractPageDataInline(doc: Document = document): PageSEOData {
  const getMetaContent = (name: string): string => {
    const el =
      doc.querySelector<HTMLMetaElement>(`meta[name="${name}"]`) ||
      doc.querySelector<HTMLMetaElement>(`meta[property="${name}"]`);
    return el?.content ?? "";
  };

  const getHeadings = (tag: string): string[] =>
    Array.from(doc.querySelectorAll(tag)).map(
      (el) => el.textContent?.trim() ?? "",
    );

  const imageEls = Array.from(doc.querySelectorAll<HTMLImageElement>("img"));
  const images = imageEls.map((img) => ({
    src: img.src,
    alt: img.alt ?? "",
    width: img.naturalWidth || null,
    height: img.naturalHeight || null,
  }));

  const links = Array.from(
    doc.querySelectorAll<HTMLAnchorElement>("a[href]"),
  );
  const host = doc.location?.hostname ?? "";
  let internal = 0;
  let external = 0;
  for (const link of links) {
    try {
      new URL(link.href).hostname === host ? internal++ : external++;
    } catch {
      internal++;
    }
  }

  // innerText (rendered text) in a browser; documents without layout fall
  // back to textContent minus scripts and styles.
  let bodyText = "";
  if (doc.body) {
    if (typeof doc.body.innerText === "string") {
      bodyText = doc.body.innerText;
    } else {
      const clone = doc.body.cloneNode(true) as HTMLElement;
      clone
        .querySelectorAll("script, style, noscript, template")
        .forEach((el) => el.remove());
      bodyText = clone.textContent ?? "";
    }
  }

  const ogTags: Record<string, string> = {};
  doc
    .querySelectorAll<HTMLMetaElement>('meta[property^="og:"]')
    .forEach((el) => {
      ogTags[el.getAttribute("property")!] = el.content;
    });

  const twitterTags: Record<string, string> = {};
  doc
    .querySelectorAll<HTMLMetaElement>('meta[name^="twitter:"]')
    .forEach((el) => {
      twitterTags[el.getAttribute("name")!] = el.content;
    });

  // --- Main content paragraphs and the introduction (#98) -------------------
  // Paragraphs come from the main content only: never from navigation, the
  // site header or footer, sidebars, dialogs or cookie/consent banners, and
  // never short label-like fragments (eyebrows, bylines, breadcrumbs). The
  // introduction is the first of them at or after the H1.
  const h1El = doc.querySelector("h1");
  const MAIN = "main, [role='main']";
  const CHROME =
    "nav, aside, dialog, noscript, template, [hidden]:not([hidden='until-found']), " +
    "[aria-hidden='true'], [aria-modal='true'], [role='navigation'], " +
    "[role='complementary'], [role='dialog'], [role='alertdialog'], [role='search']";
  const LANDMARK = "header, footer";
  const LANDMARK_ROLE = "[role='banner'], [role='contentinfo']";
  // A header or footer inside one of these belongs to that section, not to the site.
  const SECTIONING = "article, aside, main, nav, section, [role='main'], [role='article']";
  const CONSENT =
    /cookie|consent|gdpr|onetrust|cookiebot|cookieyes|cmplz|usercentrics|iubenda|termly/i;

  const isPageChrome = (p: Element): boolean => {
    for (
      let el: Element | null = p;
      el && el !== doc.body && el !== doc.documentElement;
      el = el.parentElement
    ) {
      // The container that holds the page's H1 is content, whatever it is
      // called; so is everything above it.
      if (h1El && el.contains(h1El)) return false;
      if (el.matches(CHROME) || el.matches(LANDMARK_ROLE)) return true;
      if (el.matches(LANDMARK) && !el.parentElement?.closest(SECTIONING)) return true;
      const hint = `${el.id} ${el.getAttribute("class") ?? ""} ${el.getAttribute("aria-label") ?? ""}`;
      if (CONSENT.test(hint)) return true;
    }
    return false;
  };

  const countWords = (text: string): number =>
    text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

  // Under 3 words, or under 8 words without closing punctuation: an eyebrow
  // ("SEO Services"), a byline, a date, a breadcrumb, a caption.
  const isLabelLike = (text: string): boolean => {
    const words = countWords(text);
    return words < 3 || (words < 8 && !/[.!?…:;]["'”’)\]]*$/u.test(text));
  };

  const paragraphText = (p: Element): string => {
    let text = p.textContent ?? "";
    if (p.querySelector("br")) {
      const clone = p.cloneNode(true) as Element;
      clone.querySelectorAll("br").forEach((br) => br.replaceWith(" "));
      text = clone.textContent ?? "";
    }
    return text.replace(/\s+/g, " ").trim();
  };

  const collectParagraphs = (root: Element | null) =>
    root
      ? Array.from(root.querySelectorAll("p"))
          .filter((p) => !isPageChrome(p))
          .map((p) => ({ el: p, text: paragraphText(p) }))
          .filter(({ text }) => text !== "" && !isLabelLike(text))
      : [];

  // The content root: the article or main that holds the H1; with no H1, the
  // page's main (or article); otherwise the whole body.
  const contentRoot: Element | null =
    (h1El
      ? (h1El.closest("article") ?? h1El.closest(MAIN))
      : (doc.querySelector(MAIN) ?? doc.querySelector("article"))) ?? doc.body;

  let contentParagraphs = collectParagraphs(contentRoot);
  if (contentParagraphs.length === 0 && contentRoot !== doc.body) {
    contentParagraphs = collectParagraphs(doc.body);
  }

  const follows = (a: Node, b: Node): boolean =>
    (a.compareDocumentPosition(b) & 4) !== 0; // Node.DOCUMENT_POSITION_FOLLOWING

  let introduction = "";
  if (h1El) {
    const afterH1 =
      contentParagraphs.find(({ el }) => follows(h1El, el)) ??
      (contentRoot !== doc.body
        ? collectParagraphs(doc.body).find(({ el }) => follows(h1El, el))
        : undefined);
    introduction = afterH1?.text ?? "";
  } else {
    introduction = contentParagraphs[0]?.text ?? "";
  }

  const jsRes = Array.from(
    doc.querySelectorAll<HTMLScriptElement>("script[src]"),
  )
    .map((el) => el.src)
    .filter(Boolean);

  const cssRes = Array.from(
    doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
  )
    .map((el) => el.href)
    .filter(Boolean);

  const schemas = Array.from(
    doc.querySelectorAll<HTMLScriptElement>(
      'script[type="application/ld+json"]',
    ),
  );
  const schemaTypes: string[] = [];
  for (const s of schemas) {
    try {
      const d = JSON.parse(s.textContent ?? "");
      if (d["@type"]) schemaTypes.push(d["@type"]);
    } catch {
      /* ignore invalid JSON-LD */
    }
  }

  return {
    url: doc.location?.href ?? doc.URL,
    title: doc.title ?? "",
    metaDescription: getMetaContent("description"),
    metaKeywords: getMetaContent("keywords"),
    canonical:
      doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ??
      "",
    h1: getHeadings("h1"),
    h2: getHeadings("h2"),
    h3: getHeadings("h3"),
    h4: getHeadings("h4"),
    h5: getHeadings("h5"),
    h6: getHeadings("h6"),
    images,
    ogTags,
    twitterTags,
    wordCount: bodyText.split(/\s+/).filter(Boolean).length,
    internalLinks: internal,
    externalLinks: external,
    lang: doc.documentElement.lang ?? "",
    paragraphs: contentParagraphs.map(({ text }) => text),
    introduction,
    resources: { js: jsRes, css: cssRes },
    schemaMarkup: { types: schemaTypes, count: schemas.length },
    ogImage: getMetaContent("og:image"),
    imageFileSizes: [],
  };
}
