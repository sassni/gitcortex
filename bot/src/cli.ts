#!/usr/bin/env node
import { Command, InvalidArgumentError } from "commander";
import { config as loadEnv } from "dotenv";
import pc from "picocolors";
import { ConfigError, configExists, loadConfig } from "./config.js";
import { connect } from "./connect.js";
import { postDigest, renderDigest } from "./digest.js";
import { MissingTokenError, createClient, errorMessage } from "./github.js";
import { ENV_PATH, REPORT_PATH } from "./paths.js";
import { buildReport, publicView, readReport, writeReport } from "./report.js";
import { getViewer, scanRepos } from "./scan.js";
import type { TriageItem } from "./types.js";

loadEnv({ path: ENV_PATH, quiet: true });

/** In public mode (CI on a public repo) we never print private repo details to logs. */
const PUBLIC_MODE = process.env.GITCORTEX_PUBLIC === "1";

function intArg(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new InvalidArgumentError("Must be a whole number ≥ 0.");
  return n;
}

function badgeText(i: TriageItem): string {
  const map = { stale: pc.yellow("stale"), "needs-review": pc.cyan("review"), priority: pc.red("priority"), draft: pc.dim("draft") };
  return i.badges.map((b) => map[b]).join(" ");
}

function actionText(i: TriageItem, apply: boolean): string {
  if (!i.action) return "";
  const verb = i.action === "mark-stale" ? "mark stale" : "remove stale";
  return apply ? pc.magenta(`→ ${verb}`) : pc.magenta(`→ would ${verb}`);
}

const program = new Command()
  .name("gitcortex")
  .description("GitCortex - triage issues & PRs and analyze the GitHub repos you connect.")
  .version("0.1.0");

program
  .command("connect")
  .description("Choose which repositories GitCortex may scan (saved to gitcortex.config.json)")
  .option("--repos <list>", "comma-separated owner/name list (non-interactive)")
  .option("--list", "show the repos this token can access and which are connected")
  .action(async (opts: { repos?: string; list?: boolean }) => {
    const gh = createClient();
    await connect(gh, opts);
  });

program
  .command("scan")
  .description("Triage open issues/PRs and analyze connected repos (dry run unless --apply)")
  .option("--apply", "actually add/remove stale labels and post comments on GitHub", false)
  .option("--stale-days <n>", "override staleDays from config", intArg)
  .option("--no-deps", "skip the outdated-dependency check (no npm/PyPI lookups)")
  .option("--json", "print the report JSON to stdout instead of a table")
  .action(async (opts: { apply: boolean; staleDays?: number; deps: boolean; json?: boolean }) => {
    if (!configExists() && !process.env.GITCORTEX_REPOS) {
      throw new ConfigError(`No gitcortex.config.json yet. Run ${pc.bold("npm run connect")} to choose repositories first.`);
    }
    const config = loadConfig();
    if (config.repos.length === 0) {
      throw new ConfigError(`No repositories connected. Run ${pc.bold("npm run connect")} to choose at least one.`);
    }
    const gh = createClient();
    const viewer = await getViewer(gh);
    const staleDays = opts.staleDays ?? config.staleDays;
    const mode = opts.apply ? pc.red(pc.bold("APPLY")) : pc.green(pc.bold("DRY RUN"));
    if (!opts.json) {
      console.log(`${pc.bold("GitCortex scan")}  ${mode}  stale after ${staleDays}d  as ${viewer ?? "unknown"}`);
    }

    const result = await scanRepos(gh, config, {
      apply: opts.apply,
      staleDays,
      checkDeps: opts.deps ? undefined : false,
      onProgress: (repo) => !opts.json && console.log(pc.dim(`  scanning ${repo}…`)),
    });

    const report = buildReport({
      repos: result.repos,
      items: result.items,
      viewer,
      staleDays,
      applied: opts.apply,
      publishPrivate: config.publishPrivate,
    });
    const file = writeReport(report);
    const shown = PUBLIC_MODE ? publicView(report) : report;

    if (opts.json) {
      console.log(JSON.stringify(shown, null, 2));
    } else {
      for (const repo of shown.repos) {
        const score = repo.health.score;
        const colour = score >= 90 ? pc.green : score >= 60 ? pc.yellow : pc.red;
        console.log(
          `\n${pc.bold(repo.fullName)}  ${colour(`${score}/100 (${repo.health.grade})`)}  ` +
            pc.dim(`${repo.triage.openIssues} issues · ${repo.triage.openPRs} PRs · ${repo.triage.stale} stale`),
        );
        console.log(`  ${pc.dim(repo.summary)}`);
        if (repo.stack.length) console.log(`  ${pc.dim("stack:")} ${repo.stack.map((s) => s.name).join(", ")}`);
        for (const item of shown.items.filter((i) => i.repo === repo.fullName)) {
          const kind = item.kind === "pr" ? pc.blue("PR   ") : pc.green("issue");
          console.log(`  ${kind} #${String(item.number).padEnd(5)} ${item.title.slice(0, 60).padEnd(60)} ${pc.dim(`${item.daysInactive}d`)} ${badgeText(item)} ${actionText(item, opts.apply)}`);
        }
        for (const rec of repo.recommendations.slice(0, 3)) {
          console.log(`  ${pc.yellow("⚑")} ${rec.title} ${pc.dim(`(+${rec.impact})`)}`);
        }
        for (const w of repo.warnings) console.log(`  ${pc.yellow("!")} ${w}`);
      }
      const hidden = report.repos.length - shown.repos.length;
      if (hidden > 0) console.log(pc.dim(`\n(${hidden} private repo(s) hidden from public logs)`));

      const t = report.totals;
      const pending = report.items.filter((i) => i.action).length;
      console.log(
        `\n${pc.bold("Totals")}: ${t.repos} repos · ${t.openIssues} issues · ${t.openPRs} PRs · ` +
          `${pc.yellow(`${t.stale} stale`)} · ${pc.cyan(`${t.needsReview} need review`)} · avg health ${t.averageHealth}`,
      );
      if (result.applied) {
        const a = result.applied;
        console.log(pc.green(`✔ Applied: ${a.marked.length} marked stale, ${a.unmarked.length} un-staled`));
        for (const f of a.failed) console.log(pc.red(`✖ ${f.item.repo}#${f.item.number}: ${f.error}`));
      } else if (pending > 0) {
        console.log(pc.magenta(`${pending} change(s) pending - re-run with --apply to write them to GitHub.`));
      }
      console.log(pc.dim(`Report written to ${file}`));
    }

    for (const f of result.failures) console.error(pc.red(`✖ ${f.repo}: ${f.error}`));
    if (result.failures.length === config.repos.length) process.exitCode = 1;
    if (result.applied?.failed.length) process.exitCode = 1;
  });

program
  .command("digest")
  .description("Render the triage digest from the last scan; --apply posts it to the tracking issue")
  .option("--apply", "create/update (and pin) the digest issue on GitHub", false)
  .option("--dashboard-url <url>", "link to include in the digest footer", process.env.GITCORTEX_DASHBOARD_URL)
  .action(async (opts: { apply: boolean; dashboardUrl?: string }) => {
    const report = readReport();
    if (!report) throw new ConfigError(`No report found at ${REPORT_PATH}. Run ${pc.bold("npm run scan")} first.`);
    if (!opts.apply) {
      console.log(renderDigest(PUBLIC_MODE ? publicView(report) : report, opts.dashboardUrl));
      console.log(pc.dim("\n(dry run - re-run with --apply to post this to the tracking issue)"));
      return;
    }
    const config = loadConfig();
    const gh = createClient();
    const res = await postDigest(gh, report, config, opts.dashboardUrl);
    console.log(pc.green(`✔ Digest ${res.created ? "created" : "updated"}: ${res.url}${res.pinned ? " (pinned)" : ""}`));
    if (res.redactedPrivate) console.log(pc.dim("Private repositories were left out because the digest repo is public."));
  });

program.parseAsync().catch((err: unknown) => {
  if (err instanceof ConfigError || err instanceof MissingTokenError) {
    console.error(pc.red(`✖ ${err.message}`));
  } else if (err instanceof Error && err.name === "ExitPromptError") {
    console.error(pc.dim("Cancelled."));
  } else {
    console.error(pc.red(`✖ ${errorMessage(err)}`));
  }
  process.exitCode = 1;
});
