import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Report, RepoReport } from "../../bot/src/types";

export type { Report, RepoReport };

const REPORT_FILE = process.env.GITCORTEX_REPORT ?? path.join(process.cwd(), "..", "data", "report.json");

/**
 * When GITCORTEX_PUBLIC=1 (set by the Pages workflow) private repositories are removed
 * before anything is rendered, unless the config explicitly sets publishPrivate.
 */
function publicView(report: Report): Report {
  if (process.env.GITCORTEX_PUBLIC !== "1" || report.publishPrivate) return report;
  const repos = report.repos.filter((r) => !r.isPrivate);
  const keep = new Set(repos.map((r) => r.fullName));
  const sum = (f: (r: RepoReport) => number) => repos.reduce((s, r) => s + f(r), 0);
  return {
    ...report,
    repos,
    items: report.items.filter((i) => keep.has(i.repo)),
    totals: {
      repos: repos.length,
      openIssues: sum((r) => r.triage.openIssues),
      openPRs: sum((r) => r.triage.openPRs),
      stale: sum((r) => r.triage.stale),
      needsReview: sum((r) => r.triage.needsReview),
      priority: sum((r) => r.triage.priority),
      averageHealth: repos.length ? Math.round(sum((r) => r.health.score) / repos.length) : 0,
    },
  };
}

let cached: Report | null | undefined;

export function getReport(): Report | null {
  if (cached !== undefined) return cached;
  if (!existsSync(REPORT_FILE)) return (cached = null);
  try {
    cached = publicView(JSON.parse(readFileSync(REPORT_FILE, "utf8")) as Report);
  } catch {
    cached = null;
  }
  return cached;
}

export function getRepo(owner: string, name: string): RepoReport | undefined {
  const full = `${owner}/${name}`.toLowerCase();
  return getReport()?.repos.find((r) => r.fullName.toLowerCase() === full);
}
