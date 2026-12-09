import type { PageSEOData } from "@/types/seo";

/**
 * Self-contained page data extraction function for chrome.scripting.executeScript.
 *
 * This function is serialized and injected into the page context. It CANNOT
 * reference any imports, closures, or external variables (type-only imports
 * are erased at compile time and are fine). Keep it self-contained;
 * extract-page-data-inline.test.ts runs it from its own source text to prove it.
 *
 * Used by the side panel (sidepanel/extract-page-data.ts), the service worker
 * (EXTRACT_PAGE_DATA, the panel's fallback) and the content script
 * (EXTRACT_SEO_DATA, via content/analyzer.ts). The dev harness (lib/fetch-page.ts) passes its
 * parsed document to reuse the main-content rules.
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

  const isChromeElement = (el: Element): boolean => {
    // A container that holds the page's H1 is content, whatever it is called.
    if (h1El && el.contains(h1El)) return false;
    if (el.matches(CHROME) || el.matches(LANDMARK_ROLE)) return true;
    if (el.matches(LANDMARK) && !el.parentElement?.closest(SECTIONING)) return true;
    const hint = `${el.id} ${el.getAttribute("class") ?? ""} ${el.getAttribute("aria-label") ?? ""}`;
    return CONSENT.test(hint);
  };

  const isPageChrome = (start: Element): boolean => {
    for (
      let el: Element | null = start;
      el && el !== doc.body && el !== doc.documentElement;
      el = el.parentElement
    ) {
      if (isChromeElement(el)) return true;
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

  const rootParagraphs = collectParagraphs(contentRoot);
  const contentParagraphs =
    rootParagraphs.length > 0 || contentRoot === doc.body
      ? rootParagraphs
      : collectParagraphs(doc.body);

  // --- Subheadings and word count (#104) ------------------------------------
  // The same scope as the paragraphs. An article or main with no subheadings
  // of its own may be just a hero, so then the whole body counts, still
  // without its chrome. H1s are read from the whole page: a second one is a
  // problem wherever it sits.
  const collectHeadings = (root: Element | null, tags: string): Element[] =>
    root ? Array.from(root.querySelectorAll(tags)).filter((el) => !isPageChrome(el)) : [];
  const outlineRoot =
    rootParagraphs.length > 0 && collectHeadings(contentRoot, "h2, h3, h4, h5, h6").length > 0
      ? contentRoot
      : doc.body;
  const headingTexts = (els: Element[]): string[] => els.map((el) => el.textContent?.trim() ?? "");
  const getSubheadings = (tag: string): string[] =>
    headingTexts(collectHeadings(outlineRoot, tag));

  // Words are counted the way lib/keyphrase.ts counts them for density, so this
  // total is never below the paragraph words that check reports.
  const NOT_TEXT = "script, style, svg, select, datalist, textarea, iframe, object";
  const countTextWords = (node: Node): number => {
    let words = 0;
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        words += (child.nodeValue?.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? []).length;
      } else if (child.nodeType === 1) {
        const el = child as Element;
        if (!el.matches(NOT_TEXT) && !isChromeElement(el)) words += countTextWords(el);
      }
    });
    return words;
  };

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

  // --- Image file sizes (#100) ----------------------------------------------
  // The Resource Timing API reports the bytes of every file the page loaded,
  // with no extra permissions. Cross-origin files without a
  // Timing-Allow-Origin header report 0: those stay unmeasured (null), never
  // 0 bytes. So do images that have not loaded (lazy, failed, inline data).
  const sizeByUrl = new Map<string, number>();
  const perf = doc.defaultView?.performance;
  if (perf && typeof perf.getEntriesByType === "function") {
    for (const entry of perf.getEntriesByType("resource") as PerformanceResourceTiming[]) {
      const bytes =
        entry.encodedBodySize > 0
          ? entry.encodedBodySize
          : entry.transferSize > 0
            ? entry.transferSize
            : 0;
      if (bytes > 0) {
        const key = entry.name.split("#")[0];
        sizeByUrl.set(key, Math.max(sizeByUrl.get(key) ?? 0, bytes));
      }
    }
  }

  const absoluteUrl = (url: string): string => {
    try {
      return new URL(url, doc.baseURI).href.split("#")[0];
    } catch {
      return "";
    }
  };

  // Candidate URLs in a srcset. A URL may itself contain commas; a candidate
  // ends at a comma after its descriptor or at a trailing comma on the URL.
  const srcsetUrls = (srcset: string | null): string[] => {
    const urls: string[] = [];
    let expectUrl = true;
    for (const token of (srcset ?? "").trim().split(/\s+/)) {
      if (!token) continue;
      if (expectUrl) {
        const url = token.replace(/,+$/, "");
        if (url) urls.push(url);
        expectUrl = token.endsWith(",");
      } else if (token.includes(",")) {
        const rest = token.slice(token.indexOf(",") + 1).replace(/^,+/, "");
        if (rest) {
          const url = rest.replace(/,+$/, "");
          if (url) urls.push(url);
          expectUrl = rest.endsWith(",");
        } else {
          expectUrl = true;
        }
      }
    }
    return urls;
  };

  const imageFileSizes = imageEls.map((img) => {
    const candidates: string[] = [];
    if (typeof img.currentSrc === "string" && img.currentSrc) candidates.push(img.currentSrc);
    if (img.src) candidates.push(img.src);
    candidates.push(...srcsetUrls(img.getAttribute("srcset")));
    const parent = img.parentElement;
    if (parent && parent.nodeName.toUpperCase() === "PICTURE") {
      parent.querySelectorAll("source").forEach((source) => {
        candidates.push(...srcsetUrls(source.getAttribute("srcset")));
      });
    }
    for (const candidate of candidates) {
      const url = absoluteUrl(candidate);
      const bytes = url ? sizeByUrl.get(url) : undefined;
      if (bytes) return { src: url, sizeBytes: bytes };
    }
    return { src: img.currentSrc || img.src, sizeBytes: null };
  });

  return {
    url: doc.location?.href ?? doc.URL,
    title: doc.title ?? "",
    metaDescription: getMetaContent("description"),
    metaKeywords: getMetaContent("keywords"),
    canonical:
      doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ??
      "",
    h1: headingTexts(Array.from(doc.querySelectorAll("h1"))),
    h2: getSubheadings("h2"),
    h3: getSubheadings("h3"),
    h4: getSubheadings("h4"),
    h5: getSubheadings("h5"),
    h6: getSubheadings("h6"),
    images,
    ogTags,
    twitterTags,
    wordCount: outlineRoot ? countTextWords(outlineRoot) : 0,
    internalLinks: internal,
    externalLinks: external,
    lang: doc.documentElement.lang ?? "",
    paragraphs: contentParagraphs.map(({ text }) => text),
    introduction,
    resources: { js: jsRes, css: cssRes },
    schemaMarkup: { types: schemaTypes, count: schemas.length },
    ogImage: getMetaContent("og:image"),
    imageFileSizes,
  };
}
