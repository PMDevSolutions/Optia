/**
 * Extraction E2E: the built extension's EXTRACT_PAGE_DATA path (the same
 * chrome.scripting injection the side panel uses) against the fixture pages
 * in src/test/fixtures/pages, served from local servers, then scored with
 * the real analyzer and default settings.
 *
 * This covers what the jsdom tests cannot: image sizes the browser itself
 * reports through Resource Timing (#100), and cross-origin images with and
 * without Timing-Allow-Origin.
 */
import { createServer, type Server, type IncomingMessage, type ServerResponse } from "http";
import { readFileSync } from "fs";
import { resolve } from "path";
import type { AddressInfo } from "net";
import type { Page, Worker } from "@playwright/test";
import { test, expect } from "./fixtures";
import { runSEOChecks, resolvePageType } from "../src/lib/seo-analyzer";
import type { PageSEOData, SEOCheck } from "../src/types/seo";

const FIXTURES_DIR = resolve("src/test/fixtures/pages");

/** A valid SVG of exactly `bytes` bytes (padded with a comment). */
function svgOfSize(bytes: number): Buffer {
  const head = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="#4f46e5"/><!--';
  const tail = "--></svg>";
  return Buffer.from(head + "x".repeat(Math.max(0, bytes - head.length - tail.length)) + tail);
}

const SMALL = 2_000;
const LARGE = 700_000; // over 500KB (512,000 bytes)

let pageServer: Server;
let otherOriginServer: Server;
let origin = "";
let otherOrigin = "";

function send(res: ServerResponse, type: string, body: Buffer | string, headers: Record<string, string> = {}) {
  const buf = typeof body === "string" ? Buffer.from(body) : body;
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": String(buf.length),
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(buf);
}

function servePages(req: IncomingMessage, res: ServerResponse) {
  const path = new URL(req.url ?? "/", "http://placeholder").pathname;
  const html = (name: string) => send(res, "text/html; charset=utf-8", readFileSync(resolve(FIXTURES_DIR, name)));
  const image = (bytes: number) => send(res, "image/svg+xml", svgOfSize(bytes));
  switch (path) {
    case "/":
      return html("homepage.html");
    case "/services/seo-baltimore":
      return html("service-seo-baltimore.html");
    case "/posts/how-to-choose-running-shoes/":
      return html("blog-post.html");
    case "/gallery/mixed-origins":
      return send(
        res,
        "text/html; charset=utf-8",
        `<!doctype html><html lang="en"><head><title>Gallery</title></head><body><main><h1>Gallery</h1>
          <p>Three photos from three places, to show which sizes the browser reports.</p>
          <img src="/media/local.svg" alt="Local">
          <img src="${otherOrigin}/remote/no-timing.svg" alt="Remote without Timing-Allow-Origin">
          <img src="${otherOrigin}/remote/timing-allowed.svg" alt="Remote with Timing-Allow-Origin">
        </main></body></html>`,
      );
    case "/gallery/remote-only":
      return send(
        res,
        "text/html; charset=utf-8",
        `<!doctype html><html lang="en"><head><title>Remote</title></head><body><main><h1>Remote</h1>
          <p>Both photos come from another domain that does not allow timing.</p>
          <img src="${otherOrigin}/remote/no-timing.svg?a" alt="A">
          <img src="${otherOrigin}/remote/no-timing.svg?b" alt="B">
        </main></body></html>`,
      );
    case "/images/storefront.jpg":
      return image(LARGE);
    default:
      if (/\.(webp|png|jpg|svg)$/.test(path)) return image(SMALL);
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("not found");
  }
}

function serveOtherOrigin(req: IncomingMessage, res: ServerResponse) {
  const path = new URL(req.url ?? "/", "http://placeholder").pathname;
  if (path === "/remote/timing-allowed.svg") {
    return send(res, "image/svg+xml", svgOfSize(SMALL), { "Timing-Allow-Origin": "*" });
  }
  return send(res, "image/svg+xml", svgOfSize(SMALL));
}

function listen(server: Server): Promise<string> {
  return new Promise((done) => {
    server.listen(0, "127.0.0.1", () => {
      done(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
}

test.beforeAll(async () => {
  pageServer = createServer(servePages);
  otherOriginServer = createServer(serveOtherOrigin);
  origin = await listen(pageServer);
  otherOrigin = await listen(otherOriginServer); // another port is another origin
});

test.afterAll(async () => {
  await Promise.all([
    new Promise((done) => pageServer.close(done)),
    new Promise((done) => otherOriginServer.close(done)),
  ]);
});

/** Opens the page in a tab, then asks the service worker to extract it. */
async function extractViaExtension(
  context: { newPage(): Promise<Page> },
  worker: Worker,
  optionsPage: Page,
  path: string,
): Promise<PageSEOData> {
  const url = `${origin}${path}`;
  const tab = await context.newPage();
  await tab.goto(url, { waitUntil: "load" });
  const tabId = await worker.evaluate(async (pageUrl) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((t) => t.url === pageUrl)?.id ?? null;
  }, url);
  expect(tabId, `tab for ${url}`).not.toBeNull();
  const response = await optionsPage.evaluate(
    (id) =>
      new Promise<{ data?: unknown; error?: string }>((done, fail) => {
        chrome.runtime.sendMessage({ type: "EXTRACT_PAGE_DATA", tabId: id }, (res) => {
          if (chrome.runtime.lastError) fail(new Error(chrome.runtime.lastError.message));
          else done(res);
        });
      }),
    tabId,
  );
  expect(response.error).toBeUndefined();
  return response.data as PageSEOData;
}

function check(checks: SEOCheck[], id: string): SEOCheck {
  const found = checks.find((c) => c.id === id);
  if (!found) throw new Error(`no check ${id}`);
  return found;
}

test.describe("Page extraction in a real browser", () => {
  test("service page: introduction, URL, H2, density and measured image sizes", async ({
    extensionContext,
    extensionServiceWorker,
    optionsPage,
  }) => {
    const data = await extractViaExtension(extensionContext, extensionServiceWorker, optionsPage, "/services/seo-baltimore");

    expect(data.introduction).toBe(
      "You searched for Baltimore SEO. You probably found a long list of agencies that all promise the top spot on Google.",
    );
    expect(data.paragraphs).toHaveLength(10);
    expect(data.h2).not.toContain("I value your privacy");
    expect(data.imageFileSizes.map((img) => img.sizeBytes)).toEqual([SMALL, SMALL, SMALL]);
    expect(resolvePageType(undefined, data.url)).toBe("page");

    const checks = runSEOChecks(data, { keyword: "Baltimore SEO" });
    expect(check(checks, "keyword-intro").status).toBe("pass");
    expect(check(checks, "keyword-url").status).toBe("pass");
    expect(check(checks, "h2-keyword").status).toBe("pass");
    const density = check(checks, "keyword-density");
    expect(density.status).toBe("pass");
    expect(density.details).toBe("2 occurrences in 188 paragraph words: 1.06%.");
    const images = check(checks, "image-file-size");
    expect(images.status).toBe("pass");
    expect(images.details).toBe("All images are under 500KB. Sizes were read for 3 of 3 images.");
    expect(check(checks, "word-count").title).toContain("600+");
  });

  test("homepage at /: homepage rules and an oversized image named", async ({
    extensionContext,
    extensionServiceWorker,
    optionsPage,
  }) => {
    const data = await extractViaExtension(extensionContext, extensionServiceWorker, optionsPage, "/");

    expect(resolvePageType(undefined, data.url)).toBe("homepage");
    const checks = runSEOChecks(data, { keyword: "Baltimore bakery" });
    expect(check(checks, "keyword-url").details).toBe("Homepage URLs don't need the keyword in the URL.");
    expect(check(checks, "word-count").title).toContain("300+");
    expect(check(checks, "keyword-intro").status).toBe("pass");
    const images = check(checks, "image-file-size");
    expect(images.status).toBe("warning");
    expect(images.details).toBe("1 image exceeds 500KB: storefront.jpg (684 KB). Sizes were read for 2 of 2 images.");
  });

  test("blog post: byline skipped, comments and sidebar excluded", async ({
    extensionContext,
    extensionServiceWorker,
    optionsPage,
  }) => {
    const data = await extractViaExtension(
      extensionContext,
      extensionServiceWorker,
      optionsPage,
      "/posts/how-to-choose-running-shoes/",
    );

    expect(data.introduction).toMatch(/^Choosing running shoes for a first race/);
    expect(data.paragraphs).toHaveLength(3);
    const checks = runSEOChecks(data, { keyword: "running shoes" });
    expect(check(checks, "keyword-density").details).toBe("1 occurrence in 72 paragraph words: 1.39%.");
    expect(check(checks, "keyword-url").status).toBe("pass");
    expect(check(checks, "image-file-size").status).toBe("pass");
  });

  test("cross-origin images are measured only with Timing-Allow-Origin", async ({
    extensionContext,
    extensionServiceWorker,
    optionsPage,
  }) => {
    const data = await extractViaExtension(extensionContext, extensionServiceWorker, optionsPage, "/gallery/mixed-origins");

    expect(data.imageFileSizes.map((img) => img.sizeBytes)).toEqual([SMALL, null, SMALL]);
    const images = check(runSEOChecks(data, { keyword: "gallery" }), "image-file-size");
    expect(images.status).toBe("pass");
    expect(images.details).toBe("All measured images are under 500KB. Sizes were read for 2 of 3 images.");
  });

  test("a page whose images cannot be measured says so plainly", async ({
    extensionContext,
    extensionServiceWorker,
    optionsPage,
  }) => {
    const data = await extractViaExtension(extensionContext, extensionServiceWorker, optionsPage, "/gallery/remote-only");

    expect(data.imageFileSizes.map((img) => img.sizeBytes)).toEqual([null, null]);
    const images = check(runSEOChecks(data, { keyword: "remote" }), "image-file-size");
    expect(images.status).toBe("warning");
    expect(images.details).toContain("Sizes were read for 0 of 2 images.");
    expect(images.details).not.toMatch(/dev mode/i);
  });

  test("the panel reads the page itself, so a stale service worker cannot feed it old data (#106)", async ({
    extensionContext,
    extensionServiceWorker,
    optionsPage,
    sidePanelPage,
  }) => {
    const path = "/services/seo-baltimore";
    const real = await extractViaExtension(extensionContext, extensionServiceWorker, optionsPage, path);
    // Stands in for a worker one version behind: it answers first, with the
    // label above the H1 as the introduction, as 1.2.0 did.
    await extensionServiceWorker.evaluate(async (stale) => {
      chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
        if (message.type === "EXTRACT_PAGE_DATA") sendResponse({ data: stale });
      });
      await chrome.storage.local.set({ onboarding_dismissed: true });
    }, { ...real, introduction: "SEO Services" });

    await sidePanelPage.reload();
    await sidePanelPage.getByLabel(/main keyword/i).fill("Baltimore SEO");
    // The panel analyzes the active tab. Opened as a page it would be that tab
    // itself, so put the fixture in front and click the button from script.
    const fixtureTab = extensionContext.pages().find((page) => page.url() === `${origin}${path}`)!;
    await fixtureTab.bringToFront();
    const usageReport = sidePanelPage.waitForEvent("requestfailed", (request) =>
      request.url().endsWith("/usage/analysis"),
    );
    await sidePanelPage
      .getByRole("button", { name: /optimize my seo/i })
      .evaluate((button: HTMLButtonElement) => button.click());

    const savedIntroduction = () =>
      extensionServiceWorker.evaluate(async () => {
        const saved = Object.entries(await chrome.storage.session.get(null)).find(([key]) =>
          key.startsWith("tab_analysis_"),
        );
        return (saved?.[1] as { analysis: { pageData: { introduction: string } } } | undefined)?.analysis
          .pageData.introduction;
      });
    await expect.poll(savedIntroduction).toBe(real.introduction);
    // A real analysis reports a usage count; from a test it must not arrive.
    await usageReport;
  });
});
