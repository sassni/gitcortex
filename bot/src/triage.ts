import type { Config } from "./config.js";
import { type GitHub, isNotFound, splitRepo } from "./github.js";
import type { Badge, ItemKind, RepoTriageStats, TriageAction, TriageItem } from "./types.js";

/** Hidden marker in GitCortex's stale comment, so we can recognise our own comments. */
export const STALE_MARKER = "<!-- gitcortex:stale -->";
const MAX_ITEMS_PER_REPO = 1000;
const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------
// GraphQL: one query returns repo metadata + first page of open issues and PRs.
// ---------------------------------------------------------------------------

const ITEM_FIELDS = `
  number title url createdAt updatedAt
  author { login }
  labels(first: 30) { nodes { name } }
  comments(last: 5) { nodes { body createdAt author { login } } }
`;

export const REPO_TRIAGE_QUERY = /* GraphQL */ `
  query RepoTriage($owner: String!, $name: String!) {
    repository(owner: $owner, name: $name) {
      nameWithOwner url description homepageUrl isPrivate isArchived
      stargazerCount forkCount pushedAt
      defaultBranchRef { name }
      licenseInfo { spdxId name }
      repositoryTopics(first: 20) { nodes { topic { name } } }
      issues(states: OPEN, first: 100, orderBy: { field: UPDATED_AT, direction: ASC }) {
        totalCount pageInfo { hasNextPage endCursor }
        nodes { ${ITEM_FIELDS} }
      }
      pullRequests(states: OPEN, first: 100, orderBy: { field: UPDATED_AT, direction: ASC }) {
        totalCount pageInfo { hasNextPage endCursor }
        nodes { ${ITEM_FIELDS} isDraft reviewDecision reviews(first: 1) { totalCount } }
      }
    }
  }
`;

const MORE_ISSUES_QUERY = /* GraphQL */ `
  query MoreIssues($owner: String!, $name: String!, $after: String!) {
    repository(owner: $owner, name: $name) {
      issues(states: OPEN, first: 100, after: $after, orderBy: { field: UPDATED_AT, direction: ASC }) {
        pageInfo { hasNextPage endCursor }
        nodes { ${ITEM_FIELDS} }
      }
    }
  }
`;

const MORE_PRS_QUERY = /* GraphQL */ `
  query MorePRs($owner: String!, $name: String!, $after: String!) {
    repository(owner: $owner, name: $name) {
      pullRequests(states: OPEN, first: 100, after: $after, orderBy: { field: UPDATED_AT, direction: ASC }) {
        pageInfo { hasNextPage endCursor }
        nodes { ${ITEM_FIELDS} isDraft reviewDecision reviews(first: 1) { totalCount } }
      }
    }
  }
`;

interface RawComment {
  body: string;
  createdAt: string;
  author: { login: string } | null;
}

export interface RawItem {
  number: number;
  title: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  author: { login: string } | null;
  labels: { nodes: { name: string }[] };
  comments: { nodes: RawComment[] };
  isDraft?: boolean;
  reviewDecision?: "APPROVED" | "CHANGES_REQUESTED" | "REVIEW_REQUIRED" | null;
  reviews?: { totalCount: number };
}

interface Connection {
  totalCount?: number;
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: RawItem[];
}

export interface RawRepo {
  nameWithOwner: string;
  url: string;
  description: string | null;
  homepageUrl: string | null;
  isPrivate: boolean;
  isArchived: boolean;
  stargazerCount: number;
  forkCount: number;
  pushedAt: string | null;
  defaultBranchRef: { name: string } | null;
  licenseInfo: { spdxId: string | null; name: string } | null;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
  issues: Connection;
  pullRequests: Connection;
}

export interface FetchedRepo {
  repo: RawRepo;
  issues: RawItem[];
  pullRequests: RawItem[];
}

/** Fetch repo metadata and all open issues/PRs (paginated, capped). */
export async function fetchRepoTriage(gh: GitHub, fullName: string): Promise<FetchedRepo> {
  const { owner, repo: name } = splitRepo(fullName);
  const data = await gh.graphql<{ repository: RawRepo | null }>(REPO_TRIAGE_QUERY, { owner, name });
  if (!data.repository) throw new Error(`Repository ${fullName} not found or not accessible`);
  const repo = data.repository;

  const issues = [...repo.issues.nodes];
  let page = repo.issues.pageInfo;
  while (page.hasNextPage && page.endCursor && issues.length < MAX_ITEMS_PER_REPO) {
    const more = await gh.graphql<{ repository: { issues: Connection } }>(MORE_ISSUES_QUERY, {
      owner,
      name,
      after: page.endCursor,
    });
    issues.push(...more.repository.issues.nodes);
    page = more.repository.issues.pageInfo;
  }

  const pullRequests = [...repo.pullRequests.nodes];
  page = repo.pullRequests.pageInfo;
  while (page.hasNextPage && page.endCursor && pullRequests.length < MAX_ITEMS_PER_REPO) {
    const more = await gh.graphql<{ repository: { pullRequests: Connection } }>(MORE_PRS_QUERY, {
      owner,
      name,
      after: page.endCursor,
    });
    pullRequests.push(...more.repository.pullRequests.nodes);
    page = more.repository.pullRequests.pageInfo;
  }

  return { repo, issues, pullRequests };
}

// ---------------------------------------------------------------------------
// Pure triage logic (unit-tested).
// ---------------------------------------------------------------------------

export interface TriageRules {
  staleDays: number;
  staleLabel: string;
  exemptLabels: string[];
  priorityPattern: string;
}

export function daysBetween(fromIso: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(fromIso).getTime()) / DAY_MS));
}

/**
 * Decide whether to un-stale an item: we only remove the label when GitCortex itself
 * added it (our marker comment exists) and someone commented after that.
 * A stale label applied by a human is never removed automatically.
 */
export function hasActivityAfterStaleComment(comments: RawComment[]): boolean {
  let markerIndex = -1;
  comments.forEach((c, i) => {
    if (c.body.includes(STALE_MARKER)) markerIndex = i;
  });
  if (markerIndex === -1) return false;
  return comments.slice(markerIndex + 1).some((c) => !c.body.includes(STALE_MARKER));
}

export function classifyItem(
  raw: RawItem,
  kind: ItemKind,
  repo: string,
  rules: TriageRules,
  now: Date,
  repoArchived = false,
): TriageItem {
  const labels = raw.labels.nodes.map((l) => l.name);
  const lower = labels.map((l) => l.toLowerCase());
  const daysInactive = daysBetween(raw.updatedAt, now);
  const hasStaleLabel = lower.includes(rules.staleLabel.toLowerCase());
  const exempt = rules.exemptLabels.some((e) => lower.includes(e.toLowerCase()));
  const priorityRe = new RegExp(rules.priorityPattern, "i");

  let action: TriageAction | null = null;
  if (!repoArchived) {
    if (hasStaleLabel && hasActivityAfterStaleComment(raw.comments.nodes)) {
      action = "unmark-stale";
    } else if (!hasStaleLabel && !exempt && daysInactive >= rules.staleDays) {
      action = "mark-stale";
    }
  }

  const isStale = action === "mark-stale" || (hasStaleLabel && action !== "unmark-stale");
  const badges: Badge[] = [];
  if (isStale) badges.push("stale");
  if (kind === "pr" && raw.isDraft) badges.push("draft");
  if (kind === "pr" && !raw.isDraft && needsReview(raw)) badges.push("needs-review");
  if (labels.some((l) => priorityRe.test(l))) badges.push("priority");

  return {
    repo,
    kind,
    number: raw.number,
    title: raw.title,
    url: raw.url,
    author: raw.author?.login ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    daysInactive,
    labels,
    badges,
    action,
  };
}

function needsReview(raw: RawItem): boolean {
  if (raw.reviewDecision === "REVIEW_REQUIRED") return true;
  if (raw.reviewDecision === "APPROVED" || raw.reviewDecision === "CHANGES_REQUESTED") return false;
  return (raw.reviews?.totalCount ?? 0) === 0;
}

export function triageRepo(fetched: FetchedRepo, rules: TriageRules, now = new Date()): TriageItem[] {
  const name = fetched.repo.nameWithOwner;
  const archived = fetched.repo.isArchived;
  return [
    ...fetched.issues.map((i) => classifyItem(i, "issue", name, rules, now, archived)),
    ...fetched.pullRequests.map((p) => classifyItem(p, "pr", name, rules, now, archived)),
  ].sort((a, b) => b.daysInactive - a.daysInactive);
}

export function triageStats(items: TriageItem[]): RepoTriageStats {
  return {
    openIssues: items.filter((i) => i.kind === "issue").length,
    openPRs: items.filter((i) => i.kind === "pr").length,
    stale: items.filter((i) => i.badges.includes("stale")).length,
    needsReview: items.filter((i) => i.badges.includes("needs-review")).length,
    priority: items.filter((i) => i.badges.includes("priority")).length,
  };
}

export function renderStaleComment(template: string, days: number, label: string): string {
  return `${template.replaceAll("{days}", String(days)).replaceAll("{label}", label)}\n\n${STALE_MARKER}`;
}

// ---------------------------------------------------------------------------
// Writes (only with --apply). Uses REST: labels and comments live on the Issues API,
// which also covers pull requests.
// ---------------------------------------------------------------------------

const ensuredLabels = new Set<string>();

async function ensureLabel(gh: GitHub, fullName: string, label: string): Promise<void> {
  const key = `${fullName}#${label}`.toLowerCase();
  if (ensuredLabels.has(key)) return;
  const { owner, repo } = splitRepo(fullName);
  try {
    await gh.rest.issues.getLabel({ owner, repo, name: label });
  } catch (err) {
    if (!isNotFound(err)) throw err;
    await gh.rest.issues.createLabel({
      owner,
      repo,
      name: label,
      color: "cfd3d7",
      description: "No recent activity - flagged by GitCortex",
    });
  }
  ensuredLabels.add(key);
}

export interface ApplyResult {
  marked: TriageItem[];
  unmarked: TriageItem[];
  failed: { item: TriageItem; error: string }[];
}

export async function applyActions(
  gh: GitHub,
  items: TriageItem[],
  config: Pick<Config, "staleLabel" | "staleDays" | "comment" | "staleComment">,
): Promise<ApplyResult> {
  const result: ApplyResult = { marked: [], unmarked: [], failed: [] };
  for (const item of items) {
    if (!item.action) continue;
    const { owner, repo } = splitRepo(item.repo);
    try {
      if (item.action === "mark-stale") {
        await ensureLabel(gh, item.repo, config.staleLabel);
        await gh.rest.issues.addLabels({ owner, repo, issue_number: item.number, labels: [config.staleLabel] });
        if (config.comment) {
          await gh.rest.issues.createComment({
            owner,
            repo,
            issue_number: item.number,
            body: renderStaleComment(config.staleComment, item.daysInactive, config.staleLabel),
          });
        }
        result.marked.push(item);
      } else {
        await gh.rest.issues.removeLabel({ owner, repo, issue_number: item.number, name: config.staleLabel });
        result.unmarked.push(item);
      }
    } catch (err) {
      result.failed.push({ item, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return result;
}
