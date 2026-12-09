import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { extractPageDataInline } from "./extract-page-data-inline";
import { runSEOChecks } from "./seo-analyzer";

// What the store listing, the landing page and the welcome screen say Optia
// checks must match what the analyzer runs (#101).
const read = (path: string) => readFileSync(resolve(__dirname, "../../..", path), "utf8");
const SURFACES = ["docs/chrome-web-store-listing.md", "site/index.html", "app/src/components/Onboarding.tsx"];

describe("feature copy", () => {
  const checks = runSEOChecks(extractPageDataInline(), { keyword: "seo" });

  it.each(SURFACES)("%s states the real number of checks, if any", (path) => {
    const counts = [...read(path).matchAll(/\b(\d{2,}) (?:SEO )?checks\b/gi)].map((match) => Number(match[1]));
    expect(counts.filter((count) => count !== checks.length)).toEqual([]);
  });

  it.each(SURFACES)("%s claims no Twitter Card check and no keyword check on alt text", (path) => {
    const copy = read(path);
    expect(copy).not.toMatch(/twitter cards?/i);
    expect(copy).not.toMatch(/keyword[^.\n]*\b(?:used|appears)\b[^.\n]*alt text/i);
  });

  it("the listing names every priority a check can have", () => {
    expect(new Set(checks.map((check) => check.priority))).toEqual(new Set(["high", "medium", "low"]));
    expect(read("docs/chrome-web-store-listing.md")).not.toMatch(/\(High, Medium\)|High or Medium priority/);
  });
});
