import { describe, expect, it } from "vitest";
import { baseVersion, collectCandidates, findOutdated, isMajorBehind } from "../src/deps.js";

describe("baseVersion", () => {
  it("normalises ranges and skips non-registry specs", () => {
    expect(baseVersion("^18.2.0")).toBe("18.2.0");
    expect(baseVersion("~5.1")).toBe("5.1.0");
    expect(baseVersion(">=2")).toBe("2.0.0");
    expect(baseVersion("4.x")).toBe("4.0.0");
    expect(baseVersion("workspace:*")).toBeNull();
    expect(baseVersion("github:me/repo")).toBeNull();
    expect(baseVersion("latest")).toBeNull();
  });
});

describe("isMajorBehind", () => {
  it("compares majors, and minors for 0.x", () => {
    expect(isMajorBehind("17.0.2", "19.1.0")).toBe(true);
    expect(isMajorBehind("19.0.0", "19.3.0")).toBe(false);
    expect(isMajorBehind("0.4.0", "0.6.1")).toBe(true);
    expect(isMajorBehind("0.6.0", "0.6.9")).toBe(false);
  });
});

describe("findOutdated", () => {
  it("uses the lookup and reports only major lags", async () => {
    const manifests = {
      "package.json": JSON.stringify({ dependencies: { react: "^17.0.0", zod: "^4.0.0", local: "file:../x" } }),
      "requirements.txt": "django==3.2.0\nflask\n",
    };
    expect(collectCandidates(manifests).map((c) => c.name)).toEqual(["react", "zod", "django"]);
    const latest: Record<string, string> = { react: "19.3.1", zod: "4.6.7", django: "5.2.0" };
    const out = await findOutdated(manifests, async (_eco, name) => latest[name] ?? null);
    expect(out).toEqual([
      { ecosystem: "npm", name: "react", current: "17.0.0", latest: "19.3.1" },
      { ecosystem: "pypi", name: "django", current: "3.2.0", latest: "5.2.0" },
    ]);
  });

  it("treats lookup failures as unknown, not outdated", async () => {
    const out = await findOutdated({ "package.json": '{"dependencies":{"react":"^17.0.0"}}' }, async () => null);
    expect(out).toEqual([]);
  });
});
