import {
  buildRecommendations,
  detectStack,
  fetchLanguages,
  fetchRepoFiles,
  runHealthChecks,
  scoreChecks,
} from "./analyzer.js";
import type { Config } from "./config.js";
import { findOutdated } from "./deps.js";
import { type GitHub, errorMessage } from "./github.js";
import { summarize } from "./summarizer.js";
import { type ApplyResult, applyActions, fetchRepoTriage, triageRepo, triageStats } from "./triage.js";
import type { OutdatedDependency, RepoReport, TriageItem } from "./types.js";

export interface ScanOptions {
  apply: boolean;
  staleDays?: number;
  checkDeps?: boolean;
  onProgress?: (message: string) => void;
}

export interface ScanResult {
  repos: RepoReport[];
  items: TriageItem[];
  failures: { repo: string; error: string }[];
  applied: ApplyResult | null;
}

/** Scan every connected repo: triage, analyze, score, and (with apply) write labels/comments. */
export async function scanRepos(gh: GitHub, config: Config, options: ScanOptions): Promise<ScanResult> {
  const staleDays = options.staleDays ?? config.staleDays;
  const rules = {
    staleDays,
    staleLabel: config.staleLabel,
    exemptLabels: config.exemptLabels,
    priorityPattern: config.priorityPattern,
  };
  const checkDeps = options.checkDeps ?? config.checkOutdatedDeps;
  const result: ScanResult = { repos: [], items: [], failures: [], applied: null };

  for (const fullName of config.repos) {
    options.onProgress?.(fullName);
    try {
      const fetched = await fetchRepoTriage(gh, fullName);
      const meta = fetched.repo;
      const items = triageRepo(fetched, rules);
      const warnings: string[] = [];

      const [languages, files] = await Promise.all([
        fetchLanguages(gh, meta.nameWithOwner).catch((err) => {
          warnings.push(`Languages: ${errorMessage(err)}`);
          return [];
        }),
        fetchRepoFiles(gh, meta.nameWithOwner, meta.defaultBranchRef?.name ?? null).catch((err) => {
          warnings.push(`Files: ${errorMessage(err)}`);
          return { paths: [], truncated: false, readme: null, manifests: {} };
        }),
      ]);
      if (files.truncated) warnings.push("File tree was truncated (very large repo); some checks may be incomplete.");

      let outdated: OutdatedDependency[] = [];
      if (checkDeps) outdated = await findOutdated(files.manifests);

      const stats = triageStats(items);
      const stack = detectStack(files, languages);
      const topics = meta.repositoryTopics.nodes.map((n) => n.topic.name);
      const checks = runHealthChecks({
        fullName: meta.nameWithOwner,
        description: meta.description,
        license: meta.licenseInfo?.spdxId && meta.licenseInfo.spdxId !== "NOASSERTION" ? meta.licenseInfo.spdxId : meta.licenseInfo?.name ?? null,
        files,
        openItems: items.length,
        staleItems: stats.stale,
        outdatedDeps: outdated,
        depsChecked: checkDeps,
      });
      const { score, grade } = scoreChecks(checks);
      const [owner = "", name = ""] = meta.nameWithOwner.split("/");

      result.repos.push({
        fullName: meta.nameWithOwner,
        owner,
        name,
        url: meta.url,
        description: meta.description,
        homepage: meta.homepageUrl || null,
        topics,
        isPrivate: meta.isPrivate,
        isArchived: meta.isArchived,
        defaultBranch: meta.defaultBranchRef?.name ?? null,
        stars: meta.stargazerCount,
        forks: meta.forkCount,
        pushedAt: meta.pushedAt,
        license: meta.licenseInfo?.spdxId ?? null,
        summary: summarize({ name, description: meta.description, topics, readme: files.readme, languages, stack }),
        languages,
        stack,
        health: { score, grade, checks },
        recommendations: buildRecommendations(meta.nameWithOwner, checks),
        outdatedDeps: outdated,
        triage: stats,
        warnings,
      });
      result.items.push(...items);
    } catch (err) {
      result.failures.push({ repo: fullName, error: errorMessage(err) });
    }
  }

  if (options.apply) {
    result.applied = await applyActions(gh, result.items, { ...config, staleDays });
  }
  return result;
}

export async function getViewer(gh: GitHub): Promise<string | null> {
  try {
    const { data } = await gh.rest.users.getAuthenticated();
    return data.login;
  } catch {
    return null;
  }
}
