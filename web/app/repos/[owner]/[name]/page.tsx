import type { Metadata } from "next";
import Link from "next/link";
import type { CheckCategory, StackCategory } from "../../../../../bot/src/types";
import { ArrowIcon, CheckIcon, CrossIcon, ExternalIcon, LockIcon } from "../../../../components/icons";
import { BadgeChip, LanguageBar, ScoreRing, SeverityChip, StatTile } from "../../../../components/ui";
import { formatDay } from "../../../../lib/format";
import { getReport, getRepo } from "../../../../lib/report";

type Params = { owner: string; name: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  const repos = getReport()?.repos ?? [];
  // Static export needs at least one path; "_" renders a friendly not-found message.
  return repos.length ? repos.map((r) => ({ owner: r.owner, name: r.name })) : [{ owner: "_", name: "_" }];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { owner, name } = await params;
  return { title: `${owner}/${name}` };
}

const CATEGORY: Record<CheckCategory, string> = { docs: "Documentation", devops: "Code quality & DevOps", maintenance: "Maintenance & security" };
const STACK_LABEL: Record<StackCategory, string> = {
  language: "Languages",
  framework: "Frameworks & libraries",
  database: "Data",
  platform: "Platforms & services",
  testing: "Testing",
  tooling: "Tooling",
  devops: "DevOps & CI/CD",
};

export default async function RepoPage({ params }: { params: Promise<Params> }) {
  const { owner, name } = await params;
  const repo = getRepo(owner, name);
  if (!repo) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-semibold">Repository not found</h1>
        <p className="mt-2 text-muted">It isn&apos;t in the latest scan. Connect it with <code>npm run connect</code> and scan again.</p>
        <Link href="/" className="link mt-4 inline-block">Back to overview</Link>
      </div>
    );
  }
  const items = (getReport()?.items ?? []).filter((i) => i.repo === repo.fullName);
  const stackGroups = (Object.keys(STACK_LABEL) as StackCategory[])
    .map((c) => ({ c, entries: repo.stack.filter((s) => s.category === c) }))
    .filter((g) => g.entries.length > 0);

  return (
    <div className="space-y-8">
      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-fg">Overview</Link> <span aria-hidden>/</span> <span>{repo.fullName}</span>
      </nav>

      <header className="card flex flex-col gap-6 p-6 md:flex-row md:items-center">
        <ScoreRing score={repo.health.score} grade={repo.health.grade} size={96} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{repo.fullName}</h1>
            {repo.isPrivate ? <span className="chip chip-neutral"><LockIcon width={12} height={12} /> Private</span> : null}
            {repo.isArchived ? <span className="chip chip-muted">Archived</span> : null}
            {repo.license ? <span className="chip chip-neutral">{repo.license}</span> : null}
          </div>
          <p className="mt-2 text-[17px] leading-relaxed text-fg/90">{repo.summary}</p>
          {repo.topics.length ? (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Topics">
              {repo.topics.map((t) => (
                <li key={t} className="chip bg-accent-soft text-accent dark:border-violet-500/30">{t}</li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a href={repo.url} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">
              View on GitHub <ExternalIcon width={14} height={14} />
            </a>
            {repo.homepage ? (
              <a href={repo.homepage} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted hover:text-fg">
                Website <ExternalIcon width={14} height={14} />
              </a>
            ) : null}
            <span className="text-subtle">★ {repo.stars} · {repo.forks} forks{repo.pushedAt ? ` · last push ${formatDay(repo.pushedAt)}` : ""}</span>
          </div>
        </div>
      </header>

      <section aria-label="Triage" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatTile label="Open issues" value={repo.triage.openIssues} />
        <StatTile label="Open PRs" value={repo.triage.openPRs} />
        <StatTile label="Stale" value={repo.triage.stale} tone={repo.triage.stale ? "warn" : "default"} />
        <StatTile label="Needs review" value={repo.triage.needsReview} tone={repo.triage.needsReview ? "info" : "default"} />
        <StatTile label="Priority" value={repo.triage.priority} tone={repo.triage.priority ? "danger" : "default"} />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-6 lg:col-span-3">
          <h2 className="text-lg font-semibold tracking-tight">Health checklist</h2>
          <div className="mt-4 space-y-6">
            {(Object.keys(CATEGORY) as CheckCategory[]).map((cat) => (
              <div key={cat}>
                <h3 className="mb-2 text-xs font-medium tracking-wide text-subtle uppercase">{CATEGORY[cat]}</h3>
                <ul className="space-y-2">
                  {repo.health.checks.filter((c) => c.category === cat).map((c) => (
                    <li key={c.id} className="flex gap-3">
                      <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${c.passed ? "bg-good-soft text-good" : "bg-bad-soft text-bad"}`}>
                        {c.passed ? <CheckIcon width={12} height={12} /> : <CrossIcon width={12} height={12} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium">{c.label}</span>
                          {!c.passed ? <SeverityChip severity={c.severity} /> : null}
                          <span className="ml-auto text-xs text-subtle tabular-nums">{c.weight} pts</span>
                        </div>
                        {!c.passed ? <p className="mt-0.5 text-sm text-muted">{c.recommendation}</p> : null}
                        {c.detail && c.detail !== "Not checked" ? <p className="mt-0.5 text-xs text-subtle">{c.detail}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-6 lg:col-span-2">
          <section className="card p-6">
            <h2 className="text-lg font-semibold tracking-tight">Languages</h2>
            <div className="mt-4"><LanguageBar languages={repo.languages} /></div>
          </section>
          <section className="card p-6">
            <h2 className="text-lg font-semibold tracking-tight">Tech stack</h2>
            {stackGroups.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing detected.</p> : (
              <dl className="mt-4 space-y-3">
                {stackGroups.map(({ c, entries }) => (
                  <div key={c}>
                    <dt className="text-xs font-medium tracking-wide text-subtle uppercase">{STACK_LABEL[c]}</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {entries.map((s) => (
                        <span key={s.name} title={`Detected from ${s.source}`} className="chip chip-neutral">{s.name}</span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
          {repo.outdatedDeps.length ? (
            <section className="card p-6">
              <h2 className="text-lg font-semibold tracking-tight">Outdated dependencies</h2>
              <table className="mt-3 w-full text-sm">
                <thead className="text-left text-xs text-subtle"><tr><th className="pb-1 font-medium">Package</th><th className="pb-1 font-medium">Current</th><th className="pb-1 font-medium">Latest</th></tr></thead>
                <tbody>
                  {repo.outdatedDeps.map((d) => (
                    <tr key={d.name} className="border-t border-line">
                      <td className="py-1.5 font-mono text-xs">{d.name}</td>
                      <td className="py-1.5 text-muted tabular-nums">{d.current}</td>
                      <td className="py-1.5 font-medium tabular-nums">{d.latest}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}
          {repo.warnings.length ? (
            <section className="card p-6 dark:border-amber-500/30">
              <h2 className="text-sm font-semibold">Scan warnings</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">{repo.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </section>
          ) : null}
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Open items</h2>
          <Link href={`/triage/?repo=${encodeURIComponent(repo.fullName)}`} className="link inline-flex items-center gap-1 text-sm">
            Filter in triage queue <ArrowIcon />
          </Link>
        </div>
        {items.length === 0 ? <div className="card p-6 text-center text-muted">No open issues or pull requests.</div> : (
          <ul className="card divide-y divide-line overflow-hidden">
            {items.slice(0, 15).map((i) => (
              <li key={i.number} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="w-10 shrink-0 font-mono text-xs text-subtle">#{i.number}</span>
                <a href={i.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium hover:text-accent">{i.title}</a>
                <div className="hidden gap-1 sm:flex">{i.badges.map((b) => <BadgeChip key={b} badge={b} />)}</div>
                <span className="w-10 text-right text-muted tabular-nums">{i.daysInactive}d</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
