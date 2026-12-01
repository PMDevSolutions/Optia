/**
 * Loads HTML pages into the test's jsdom document so the real extractor
 * (extractPageDataInline) can run against them exactly as it runs in a tab:
 * called with no arguments, reading the global document and its URL.
 *
 * jsdom has no Resource Timing, so a page can declare the entries a browser
 * would report for the files it loaded; the extractor reads them through
 * document.defaultView.performance.getEntriesByType("resource").
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** What a browser's PerformanceResourceTiming would report for one file. */
export interface FakeResourceEntry {
  /** Absolute URL of the file. */
  name: string;
  /** Compressed body size; 0 for a cross-origin file without Timing-Allow-Origin. */
  encodedBodySize: number;
  /** Defaults to encodedBodySize plus 300 bytes of headers (0 when encodedBodySize is 0). */
  transferSize?: number;
  initiatorType?: string;
}

export interface FixturePage {
  url: string;
  html: string;
  resources?: FakeResourceEntry[];
}

interface JsdomHandle {
  reconfigure(options: { url?: string }): void;
}

/** Reads app/src/test/fixtures/pages/<name>. */
export function readPageFixture(name: string): string {
  return readFileSync(resolve(__dirname, "fixtures/pages", name), "utf8");
}

let restorePerformance: (() => void) | null = null;

/**
 * Replaces the test document with the page, sets the document URL, and
 * installs the fake Resource Timing entries. Call unloadPage() (or load
 * another page) to restore the performance object.
 */
export function loadPage({ url, html, resources = [] }: FixturePage): void {
  unloadPage();
  (globalThis as unknown as { jsdom: JsdomHandle }).jsdom.reconfigure({ url });
  // reconfigure() leaves jsdom's cached base URL behind; replaceState clears it,
  // so relative src and href values resolve against the new URL.
  document.defaultView!.history.replaceState(null, "", url);
  const parsed = new DOMParser().parseFromString(html, "text/html");
  document.replaceChild(document.adoptNode(parsed.documentElement), document.documentElement);

  // jsdom's performance object has no getEntriesByType of its own.
  const perf = document.defaultView!.performance as unknown as { getEntriesByType?: unknown };
  const original = Object.getOwnPropertyDescriptor(perf, "getEntriesByType");
  const entries = resources.map((entry) => ({
    entryType: "resource",
    initiatorType: "img",
    ...entry,
    transferSize:
      entry.transferSize ?? (entry.encodedBodySize > 0 ? entry.encodedBodySize + 300 : 0),
  }));
  Object.defineProperty(perf, "getEntriesByType", {
    configurable: true,
    value: (type: string) => (type === "resource" ? entries : []),
  });
  restorePerformance = () => {
    if (original) Object.defineProperty(perf, "getEntriesByType", original);
    else delete perf.getEntriesByType;
  };
}

export function unloadPage(): void {
  restorePerformance?.();
  restorePerformance = null;
}
