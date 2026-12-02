import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { REPORT_PATH } from "./paths.js";
import { REPORT_VERSION, type Report, type RepoReport, type TriageItem } from "./types.js";

export function buildTotals(repos: RepoReport[]): Report["totals"] {
  const sum = (f: (r: RepoReport) => number) => repos.reduce((s, r) => s + f(r), 0);
  return {
    repos: repos.length,
    openIssues: sum((r) => r.triage.openIssues),
    openPRs: sum((r) => r.triage.openPRs),
    stale: sum((r) => r.triage.stale),
    needsReview: sum((r) => r.triage.needsReview),
    priority: sum((r) => r.triage.priority),
    averageHealth: repos.length ? Math.round(sum((r) => r.health.score) / repos.length) : 0,
  };
}

export function buildReport(input: {
  repos: RepoReport[];
  items: TriageItem[];
  viewer: string | null;
  staleDays: number;
  applied: boolean;
  publishPrivate: boolean;
  now?: Date;
}): Report {
  return {
    version: REPORT_VERSION,
    generatedAt: (input.now ?? new Date()).toISOString(),
    viewer: input.viewer,
    staleDays: input.staleDays,
    applied: input.applied,
    publishPrivate: input.publishPrivate,
    totals: buildTotals(input.repos),
    repos: input.repos,
    items: input.items,
  };
}

/**
 * Remove private repositories (and their items) from a report. Used before anything is
 * published publicly (GitHub Pages, a public digest issue, public Action logs).
 */
export function publicView(report: Report): Report {
  if (report.publishPrivate) return report;
  const repos = report.repos.filter((r) => !r.isPrivate);
  const keep = new Set(repos.map((r) => r.fullName));
  return { ...report, repos, items: report.items.filter((i) => keep.has(i.repo)), totals: buildTotals(repos) };
}

export function writeReport(report: Report, file = REPORT_PATH): string {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  return file;
}

export function readReport(file = REPORT_PATH): Report | null {
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf8")) as Report;
}
