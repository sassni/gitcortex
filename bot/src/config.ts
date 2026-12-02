import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { CONFIG_PATH } from "./paths.js";

const repoName = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, 'Repositories must look like "owner/name"');

export const configSchema = z.object({
  repos: z.array(repoName).default([]),
  staleDays: z.number().int().min(0).max(3650).default(14),
  staleLabel: z.string().min(1).default("stale"),
  exemptLabels: z.array(z.string()).default(["pinned", "security", "keep-open"]),
  comment: z.boolean().default(true),
  staleComment: z
    .string()
    .default(
      "This has had no activity for **{days} days**, so GitCortex marked it as `{label}`.\n\n" +
        "If it's still relevant, just leave a comment and the label will be removed on the next scan. " +
        "Otherwise, consider closing it to keep the backlog healthy. Thanks!",
    ),
  priorityPattern: z.string().default("priority|p0|p1|critical|urgent"),
  publishPrivate: z.boolean().default(false),
  checkOutdatedDeps: z.boolean().default(true),
  digest: z
    .object({
      repo: repoName.optional(),
      title: z.string().min(1).default("GitCortex Triage Digest"),
      pin: z.boolean().default(true),
    })
    .prefault({}),
});

export type Config = z.infer<typeof configSchema>;

export class ConfigError extends Error {}

/** Parse and validate raw config input. Throws ConfigError with readable messages. */
export function parseConfig(raw: unknown): Config {
  const result = configSchema.safeParse(raw ?? {});
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  • ${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new ConfigError(`Invalid gitcortex.config.json:\n${issues.join("\n")}`);
  }
  // Validate the regex early so a typo doesn't crash mid-scan.
  try {
    new RegExp(result.data.priorityPattern, "i");
  } catch {
    throw new ConfigError(`Invalid gitcortex.config.json: priorityPattern is not a valid regular expression`);
  }
  return { ...result.data, repos: dedupe(result.data.repos) };
}

/**
 * Load config from disk. `GITCORTEX_REPOS` (comma-separated) overrides the repo list,
 * which lets CI keep repo names in a secret instead of a committed file.
 */
export function loadConfig(path = CONFIG_PATH, env: NodeJS.ProcessEnv = process.env): Config {
  let raw: Record<string, unknown> = {};
  if (existsSync(path)) {
    try {
      raw = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    } catch (err) {
      throw new ConfigError(`Could not parse ${path}: ${(err as Error).message}`);
    }
  }
  const override = env.GITCORTEX_REPOS?.trim();
  if (override) {
    raw = { ...raw, repos: override.split(",").map((r) => r.trim()).filter(Boolean) };
  }
  return parseConfig(raw);
}

export function configExists(path = CONFIG_PATH): boolean {
  return existsSync(path);
}

/** Persist config, keeping any keys the user added by hand. */
export function saveConfig(config: Partial<Config>, path = CONFIG_PATH): void {
  let existing: Record<string, unknown> = {};
  if (existsSync(path)) {
    try {
      existing = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    } catch {
      existing = {};
    }
  }
  const merged = { ...existing, ...config };
  parseConfig(merged); // never write an invalid file
  writeFileSync(path, `${JSON.stringify(merged, null, 2)}\n`);
}

function dedupe(repos: string[]): string[] {
  const seen = new Set<string>();
  return repos.filter((r) => {
    const key = r.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
