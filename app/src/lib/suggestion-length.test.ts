import { describeLength, SUGGESTION_LENGTHS } from "./suggestion-length";

describe("describeLength", () => {
  const description = SUGGESTION_LENGTHS["meta-description-keyword"];

  it("gives the plain count inside the range", () => {
    expect(describeLength("x".repeat(120), description)).toEqual({ label: "120 characters", inRange: true });
    expect(describeLength("x", SUGGESTION_LENGTHS["title-keyword"])).toEqual({ label: "1 character", inRange: true });
  });

  it("names the limit that was missed", () => {
    expect(describeLength("x".repeat(162), description)).toEqual({
      label: "162 characters, over 155",
      inRange: false,
    });
    expect(describeLength("x".repeat(90), description)).toEqual({
      label: "90 characters, under 120",
      inRange: false,
    });
  });

  it("uses the same limits as the length checks and the prompts", () => {
    expect(SUGGESTION_LENGTHS).toEqual({
      "title-keyword": { max: 60 },
      "meta-description-keyword": { min: 120, max: 155 },
      "images-alt": { max: 124 },
    });
  });
});
