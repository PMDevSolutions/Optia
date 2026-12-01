import {
  decodedUrlPath,
  keyphraseContentWords,
  tokenizeWords,
  urlPathContainsKeyphrase,
} from "./keyphrase";

describe("tokenizeWords", () => {
  it("lowercases, strips accents and possessives, and splits on punctuation", () => {
    expect(tokenizeWords("Baltimore's café SEO-friendly node.js")).toEqual([
      "baltimore",
      "cafe",
      "seo",
      "friendly",
      "node",
      "js",
    ]);
  });

  it("keeps contractions whole and ignores symbols", () => {
    expect(tokenizeWords("Don't pay $75 · ever")).toEqual(["don't", "pay", "75", "ever"]);
  });
});

describe("keyphraseContentWords", () => {
  it("drops the function words", () => {
    expect(keyphraseContentWords("The best SEO in Baltimore for a bakery")).toEqual([
      "best",
      "seo",
      "baltimore",
      "bakery",
    ]);
  });

  it("never drops every word", () => {
    expect(keyphraseContentWords("in the")).toEqual(["in", "the"]);
  });
});

describe("urlPathContainsKeyphrase", () => {
  it("matches the path in any order and ignores the host", () => {
    expect(urlPathContainsKeyphrase("https://pmds.info/services/seo-baltimore", "Baltimore SEO")).toBe(true);
    expect(urlPathContainsKeyphrase("https://baltimore.example/seo", "Baltimore SEO")).toBe(false);
  });

  it("treats separators in the keyphrase like the path does", () => {
    expect(urlPathContainsKeyphrase("https://example.com/e-commerce-seo", "e-commerce SEO")).toBe(true);
  });

  it("is false for an empty keyphrase or an unparseable URL", () => {
    expect(urlPathContainsKeyphrase("https://example.com/seo", "")).toBe(false);
    expect(urlPathContainsKeyphrase("not a url", "seo")).toBe(false);
  });

  it("decodedUrlPath survives malformed escapes", () => {
    expect(decodedUrlPath("https://example.com/100%-guide")).toBe("/100%-guide");
  });
});
