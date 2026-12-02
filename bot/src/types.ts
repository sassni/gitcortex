/**
 * Shared report schema. The bot writes `data/report.json` in this shape and the
 * web dashboard reads it at build time. Keep this file dependency-free so the
 * dashboard can import it as a type-only module.
 */

export const REPORT_VERSION = 1;

export type Badge = "stale" | "needs-review" | "priority" | "draft";
export type ItemKind = "issue" | "pr";
export type Severity = "high" | "medium" | "low";
export type CheckCategory = "docs" | "devops" | "maintenance";
export type StackCategory =
  | "language"
  | "framework"
  | "testing"
  | "tooling"
  | "database"
  | "devops"
  | "platform";

export type TriageAction = "mark-stale" | "unmark-stale";

export interface TriageItem {
  repo: string;
  kind: ItemKind;
  number: number;
  title: string;
  url: string;
  author: string | null;
  createdAt: string;
  updatedAt: string;
  daysInactive: number;
  labels: string[];
  badges: Badge[];
  /** What GitCortex decided to do with this item during the scan (if anything). */
  action: TriageAction | null;
}

export interface LanguageShare {
  name: string;
  bytes: number;
  percent: number;
}

export interface StackEntry {
  name: string;
  category: StackCategory;
  /** Where it was detected, e.g. "package.json", "Languages API", "Dockerfile". */
  source: string;
}

export interface HealthCheck {
  id: string;
  label: string;
  category: CheckCategory;
  passed: boolean;
  weight: number;
  severity: Severity;
  recommendation: string;
  detail?: string;
}

export interface Recommendation {
  repo: string;
  checkId: string;
  category: CheckCategory;
  severity: Severity;
  /** Points the repo would gain by fixing this. */
  impact: number;
  title: string;
  description: string;
}

export interface OutdatedDependency {
  name: string;
  ecosystem: "npm" | "pypi";
  current: string;
  latest: string;
}

export interface RepoTriageStats {
  openIssues: number;
  openPRs: number;
  stale: number;
  needsReview: number;
  priority: number;
}

export interface RepoReport {
  fullName: string;
  owner: string;
  name: string;
  url: string;
  description: string | null;
  homepage: string | null;
  topics: string[];
  isPrivate: boolean;
  isArchived: boolean;
  defaultBranch: string | null;
  stars: number;
  forks: number;
  pushedAt: string | null;
  license: string | null;
  summary: string;
  languages: LanguageShare[];
  stack: StackEntry[];
  health: {
    score: number;
    grade: "A" | "B" | "C" | "D" | "F";
    checks: HealthCheck[];
  };
  recommendations: Recommendation[];
  outdatedDeps: OutdatedDependency[];
  triage: RepoTriageStats;
  /** Non-fatal problems hit while analysing this repo. */
  warnings: string[];
}

export interface ReportTotals extends RepoTriageStats {
  repos: number;
  averageHealth: number;
}

export interface Report {
  version: number;
  generatedAt: string;
  viewer: string | null;
  staleDays: number;
  applied: boolean;
  publishPrivate: boolean;
  totals: ReportTotals;
  repos: RepoReport[];
  items: TriageItem[];
}
