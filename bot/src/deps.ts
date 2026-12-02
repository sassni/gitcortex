import { packageJsons, pythonDeps } from "./analyzer.js";
import type { OutdatedDependency } from "./types.js";

/**
 * Outdated-dependency check. Compares the declared major version of each dependency
 * against the latest release on the public npm registry / PyPI. Only package names are
 * sent to those registries. Network failures are ignored (the check is best-effort).
 */

const MAX_DEPS = 40;
const CONCURRENCY = 8;
const TIMEOUT_MS = 6000;

export type LatestLookup = (ecosystem: "npm" | "pypi", name: string) => Promise<string | null>;

/** Pull a concrete "x.y.z" out of a semver range like "^18.2.0" or "~5.1". Returns null for tags/urls. */
export function baseVersion(range: string): string | null {
  if (/^(workspace:|file:|link:|git|github:|https?:|npm:)/.test(range) || /^[*x]$|latest|next/i.test(range)) return null;
  const m = range.match(/(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?/);
  if (!m) return null;
  return [m[1], m[2] ?? "0", m[3] ?? "0"].map((p) => (p === "x" || p === "*" ? "0" : p)).join(".");
}

export function majorOf(version: string): number | null {
  const m = version.match(/^v?(\d+)/);
  return m?.[1] ? Number(m[1]) : null;
}

/** True when `latest` is at least one major version ahead (for 0.x, a minor bump counts). */
export function isMajorBehind(current: string, latest: string): boolean {
  const c = majorOf(current);
  const l = majorOf(latest);
  if (c === null || l === null) return false;
  if (l > c) return true;
  if (c === 0 && l === 0) {
    const cm = Number(current.split(".")[1] ?? 0);
    const lm = Number(latest.split(".")[1] ?? 0);
    return lm > cm;
  }
  return false;
}

export const registryLookup: LatestLookup = async (ecosystem, name) => {
  const url =
    ecosystem === "npm"
      ? `https://registry.npmjs.org/${name.replace("/", "%2F")}/latest`
      : `https://pypi.org/pypi/${encodeURIComponent(name)}/json`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const body = (await res.json()) as { version?: string; info?: { version?: string } };
    return (ecosystem === "npm" ? body.version : body.info?.version) ?? null;
  } catch {
    return null;
  }
};

interface Candidate {
  ecosystem: "npm" | "pypi";
  name: string;
  current: string;
}

export function collectCandidates(manifests: Record<string, string>): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (const [, content] of packageJsons(manifests)) {
    try {
      const json = JSON.parse(content) as Record<string, Record<string, string> | undefined>;
      for (const [name, range] of Object.entries({ ...json.dependencies, ...json.devDependencies })) {
        const current = baseVersion(range);
        if (current && !seen.has(name)) {
          seen.add(name);
          out.push({ ecosystem: "npm", name, current });
        }
      }
    } catch {
      /* malformed package.json */
    }
  }
  for (const [name, version] of pythonDeps(manifests)) {
    if (version) out.push({ ecosystem: "pypi", name, current: version });
  }
  return out.slice(0, MAX_DEPS);
}

export async function findOutdated(
  manifests: Record<string, string>,
  lookup: LatestLookup = registryLookup,
): Promise<OutdatedDependency[]> {
  const candidates = collectCandidates(manifests);
  const outdated: OutdatedDependency[] = [];
  for (let i = 0; i < candidates.length; i += CONCURRENCY) {
    const batch = candidates.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map((c) => lookup(c.ecosystem, c.name)));
    batch.forEach((c, j) => {
      const latest = results[j];
      if (latest && isMajorBehind(c.current, latest)) outdated.push({ ...c, latest });
    });
  }
  return outdated;
}
