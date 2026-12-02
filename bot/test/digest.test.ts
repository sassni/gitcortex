import { describe, expect, it } from "vitest";
import { renderDigest } from "../src/digest.js";
import { buildReport, publicView } from "../src/report.js";
import type { RepoReport, TriageItem } from "../src/types.js";

function repo(fullName: string, isPrivate: boolean, score: number): RepoReport {
  const [owner = "", name = ""] = fullName.split("/");
  return {
    fullName, owner, name, url: `https://github.com/${fullName}`, description: null, homepage: null, topics: [],
    isPrivate, isArchived: false, defaultBranch: "main", stars: 0, forks: 0, pushedAt: null, license: null,
    summary: "", languages: [], stack: [], outdatedDeps: [], warnings: [],
    health: { score, grade: "C", checks: [] },
    recommendations: [{ repo: fullName, checkId: "ci", category: "devops", severity: "high", impact: 15, title: "CI/CD workflow", description: "" }],
    triage: { openIssues: 1, openPRs: 0, stale: 1, needsReview: 0, priority: 0 },
  };
}

function item(repoName: string, title: string): TriageItem {
  return {
    repo: repoName, kind: "issue", number: 7, title, url: `https://github.com/${repoName}/issues/7`, author: "me",
    createdAt: "", updatedAt: "", daysInactive: 30, labels: ["stale"], badges: ["stale"], action: null,
  };
}

const report = buildReport({
  repos: [repo("me/public-app", false, 80), repo("me/secret-app", true, 40)],
  items: [item("me/public-app", "Public bug"), item("me/secret-app", "Secret roadmap")],
  viewer: "me",
  staleDays: 14,
  applied: false,
  publishPrivate: false,
  now: new Date("2026-12-01T00:00:00Z"),
});

describe("report totals", () => {
  it("aggregates across repos", () => {
    expect(report.totals).toMatchObject({ repos: 2, openIssues: 2, stale: 2, averageHealth: 60 });
  });
});

describe("publicView", () => {
  it("drops private repos and their items unless publishPrivate is set", () => {
    const pub = publicView(report);
    expect(pub.repos.map((r) => r.fullName)).toEqual(["me/public-app"]);
    expect(pub.items.map((i) => i.title)).toEqual(["Public bug"]);
    expect(pub.totals.repos).toBe(1);
    expect(publicView({ ...report, publishPrivate: true }).repos).toHaveLength(2);
  });
});

describe("renderDigest", () => {
  it("renders totals, health table and stale list", () => {
    const md = renderDigest(publicView(report), "https://me.github.io/gitcortex/");
    expect(md).toContain("GitCortex Triage Digest - 2026-12-01");
    expect(md).toContain("[me/public-app](https://github.com/me/public-app)");
    expect(md).toContain("### Stale (1)");
    expect(md).toContain("[Open the dashboard](https://me.github.io/gitcortex/)");
    expect(md).not.toContain("Secret roadmap");
  });
});
