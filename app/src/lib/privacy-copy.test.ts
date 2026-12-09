import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

// The install id is a persistent identifier, and a Pro seat ties it to a
// license, so no copy may say or imply that nobody can be recognized (#97).
const REPO = resolve(__dirname, "../../..");
const CLAIMS = /anonym|rather than your name or account|not linked to|contains nothing about/i;

function textFiles(path: string): string[] {
  if (statSync(path).isFile()) return [path];
  return readdirSync(path)
    .flatMap((name) => textFiles(join(path, name)))
    .filter((file) => /\.(md|html|json|tsx?)$/.test(file) && !/\.test\.tsx?$/.test(file));
}

describe("privacy copy", () => {
  it.each(["README.md", "brand-guidelines.json", "docs", "site", "app/src"])(
    "%s never calls the usage count or the install id unidentifiable",
    (path) => {
      const hits = textFiles(join(REPO, path)).flatMap((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .flatMap((line, i) => (CLAIMS.test(line) ? [`${file.slice(REPO.length + 1)}:${i + 1}`] : [])),
      );
      expect(hits).toEqual([]);
    },
  );

  it("shows the same \"Last updated\" date in the policy page and its Markdown mirror", () => {
    const html = readFileSync(join(REPO, "site/privacy.html"), "utf8");
    const markdown = readFileSync(join(REPO, "docs/privacy-policy.md"), "utf8");
    const published = /Last updated: ([A-Z][a-z]+ \d+, \d{4})/.exec(html)![1];
    const mirrored = /\*\*Last updated:\*\* (\S+)/.exec(markdown)![1];
    expect(new Date(`${published} UTC`).toISOString().slice(0, 10)).toBe(mirrored);
  });
});
