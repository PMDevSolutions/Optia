import {
  countKeyphraseInSentence,
  decodedUrlPath,
  isDensityTooHigh,
  isDensityTooLow,
  keyphraseContentWords,
  measureKeyphraseDensity,
  splitSentences,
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

describe("splitSentences", () => {
  it("splits after sentence punctuation followed by whitespace", () => {
    expect(splitSentences('You searched. "Really?" Yes! Done… ok')).toEqual([
      "You searched.",
      '"Really?"',
      "Yes!",
      "Done…",
      "ok",
    ]);
  });

  it("does not split inside node.js or 3.5", () => {
    expect(splitSentences("Learn node.js in 3.5 hours. Then rest.")).toEqual([
      "Learn node.js in 3.5 hours.",
      "Then rest.",
    ]);
  });
});

describe("countKeyphraseInSentence", () => {
  it("needs every word, in any order", () => {
    expect(countKeyphraseInSentence(["seo", "for", "baltimore"], ["baltimore", "seo"])).toBe(1);
    expect(countKeyphraseInSentence(["seo", "only"], ["baltimore", "seo"])).toBe(0);
  });

  it("counts full repeats only", () => {
    expect(countKeyphraseInSentence(["seo", "baltimore", "seo"], ["baltimore", "seo"])).toBe(1);
    expect(countKeyphraseInSentence(["seo", "baltimore", "seo", "baltimore"], ["baltimore", "seo"])).toBe(2);
  });

  it("honours a word the keyphrase repeats", () => {
    expect(countKeyphraseInSentence(["new", "york"], ["new", "york", "new"])).toBe(0);
    expect(countKeyphraseInSentence(["new", "new", "york"], ["new", "york", "new"])).toBe(1);
  });

  it("returns 0 for an empty keyphrase", () => {
    expect(countKeyphraseInSentence(["anything"], [])).toBe(0);
  });
});

describe("measureKeyphraseDensity", () => {
  it("counts occurrences and words over the same paragraphs", () => {
    expect(
      measureKeyphraseDensity(
        ["You searched for Baltimore SEO.", "Most Baltimore owners skip national SEO campaigns. Fine."],
        "Baltimore SEO",
      ),
    ).toEqual({ occurrences: 2, words: 13, density: (2 / 13) * 100 });
  });

  it("returns zero density with no words", () => {
    expect(measureKeyphraseDensity([], "seo")).toEqual({ occurrences: 0, words: 0, density: 0 });
  });

  it("puts the range boundaries inside the range", () => {
    expect(isDensityTooLow({ occurrences: 1, words: 200, density: 0.5 })).toBe(false);
    expect(isDensityTooLow({ occurrences: 1, words: 201, density: 0.497 })).toBe(true);
    expect(isDensityTooHigh({ occurrences: 3, words: 100, density: 3 })).toBe(false);
    expect(isDensityTooHigh({ occurrences: 4, words: 133, density: 3.008 })).toBe(true);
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
