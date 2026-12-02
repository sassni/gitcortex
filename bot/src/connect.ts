import { checkbox } from "@inquirer/prompts";
import pc from "picocolors";
import { type Config, loadConfig, saveConfig } from "./config.js";
import type { GitHub } from "./github.js";
import { CONFIG_PATH } from "./paths.js";

export interface AccessibleRepo {
  fullName: string;
  isPrivate: boolean;
  archived: boolean;
  description: string | null;
  openIssues: number;
}

/**
 * Repositories this token can access. With a fine-grained PAT set to "Only select
 * repositories", this is exactly the set you granted - GitCortex never sees the rest.
 */
export async function listAccessibleRepos(gh: GitHub): Promise<AccessibleRepo[]> {
  const repos = await gh.paginate(gh.rest.repos.listForAuthenticatedUser, {
    per_page: 100,
    sort: "full_name",
  });
  return repos.map((r) => ({
    fullName: r.full_name,
    isPrivate: r.private,
    archived: r.archived ?? false,
    description: r.description,
    openIssues: r.open_issues_count,
  }));
}

export interface ConnectOptions {
  repos?: string;
  list?: boolean;
}

export async function connect(gh: GitHub, options: ConnectOptions): Promise<Config | null> {
  const current = loadConfig(CONFIG_PATH, {}); // ignore GITCORTEX_REPOS here: we're editing the file
  const accessible = await listAccessibleRepos(gh);

  if (accessible.length === 0) {
    console.log(pc.yellow("This token can't access any repositories. Edit the token and grant it at least one repo."));
    return null;
  }

  if (options.list) {
    console.log(pc.bold(`Repositories this token can access (${accessible.length}):`));
    for (const r of accessible) {
      const on = current.repos.some((c) => c.toLowerCase() === r.fullName.toLowerCase());
      console.log(`  ${on ? pc.green("●") : pc.dim("○")} ${r.fullName}${r.isPrivate ? pc.dim(" (private)") : ""}`);
    }
    return current;
  }

  let selected: string[];
  if (options.repos) {
    // Non-interactive: --repos owner/a,owner/b (each must be accessible to the token).
    const wanted = options.repos.split(",").map((r) => r.trim()).filter(Boolean);
    const byLower = new Map(accessible.map((r) => [r.fullName.toLowerCase(), r.fullName]));
    const missing = wanted.filter((w) => !byLower.has(w.toLowerCase()));
    if (missing.length) {
      throw new Error(`The token can't access: ${missing.join(", ")}. Add them to the token or fix the names.`);
    }
    selected = wanted.map((w) => byLower.get(w.toLowerCase()) as string);
  } else {
    if (!process.stdin.isTTY) {
      throw new Error("No terminal available for the picker. Use: npm run connect -- --repos owner/repo,owner/other");
    }
    const connected = new Set(current.repos.map((r) => r.toLowerCase()));
    selected = await checkbox({
      message: "Which repositories should GitCortex scan? (space to toggle, enter to save)",
      pageSize: 15,
      loop: false,
      choices: accessible.map((r) => ({
        name: `${r.fullName}${r.isPrivate ? pc.dim(" · private") : ""}${r.archived ? pc.dim(" · archived") : ""}`,
        value: r.fullName,
        checked: connected.has(r.fullName.toLowerCase()),
        description: r.description ?? undefined,
      })),
    });
  }

  saveConfig({ repos: selected });
  console.log(
    selected.length
      ? pc.green(`✔ Connected ${selected.length} repo(s): ${selected.join(", ")}`)
      : pc.yellow("No repositories selected. GitCortex will not scan anything until you connect at least one."),
  );
  console.log(pc.dim(`Saved to ${CONFIG_PATH}`));
  return loadConfig(CONFIG_PATH, {});
}
