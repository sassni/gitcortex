import Link from "next/link";
import { RepoCard } from "../components/RepoCard";
import { ArrowIcon, IssueIcon, PullIcon } from "../components/icons";
import { BadgeChip, EmptyState, PageHeader, SectionTitle, StatTile } from "../components/ui";
import { formatDate, plural } from "../lib/format";
import { getReport } from "../lib/report";

export default function OverviewPage() {
  const report = getReport();
  if (!report) return <EmptyState />;
  const t = report.totals;
  const repos = [...report.repos].sort((a, b) => a.health.score - b.health.score);
  const attention = report.items
    .filter((i) => i.badges.includes("priority") || i.badges.includes("needs-review") || i.badges.includes("stale"))
    .sort((a, b) => Number(b.badges.includes("priority")) - Number(a.badges.includes("priority")) || b.daysInactive - a.daysInactive)
    .slice(0, 6);

  return (
    <div className="space-y-12">
      <PageHeader eyebrow="Repository intelligence" title="Your connected repos at a glance">
        {plural(t.repos, "connected repository", "connected repositories")} · scanned {formatDate(report.generatedAt)}
        {report.viewer ? (
          <>
            {" "}
            as <span className="font-medium text-fg">@{report.viewer}</span>
          </>
        ) : null}
      </PageHeader>

      <section aria-label="Totals" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Repositories" value={t.repos} />
        <StatTile label="Open issues" value={t.openIssues} />
        <StatTile label="Open PRs" value={t.openPRs} />
        <StatTile label="Stale" value={t.stale} tone={t.stale ? "warn" : "default"} hint={`No activity for ${report.staleDays}+ days`} />
        <StatTile label="Needs review" value={t.needsReview} tone={t.needsReview ? "info" : "default"} />
        <StatTile label="Avg. health" value={t.averageHealth} tone={t.averageHealth >= 90 ? "good" : t.averageHealth >= 60 ? "warn" : "danger"} hint="out of 100" />
      </section>

      <section>
        <SectionTitle>Repository health</SectionTitle>
        {repos.length === 0 ? (
          <p className="text-muted">No repositories in this report.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {repos.map((r) => (
              <RepoCard key={r.fullName} repo={r} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle
          action={
            <Link href="/triage/" className="link inline-flex items-center gap-1 text-sm">
              Open triage queue <ArrowIcon />
            </Link>
          }
        >
          Needs attention
        </SectionTitle>
        {attention.length === 0 ? (
          <div className="card p-6 text-center text-muted">Nothing is stale, waiting for review, or marked priority.</div>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {attention.map((i) => (
              <li key={`${i.repo}#${i.number}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-hover">
                <span className={i.kind === "pr" ? "text-accent" : "text-good"}>{i.kind === "pr" ? <PullIcon /> : <IssueIcon />}</span>
                <a href={i.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm font-medium hover:text-accent">
                  {i.title}
                  <span className="ml-2 font-mono text-xs font-normal text-subtle">
                    {i.repo}#{i.number}
                  </span>
                </a>
                <div className="hidden gap-1 sm:flex">
                  {i.badges.map((b) => (
                    <BadgeChip key={b} badge={b} />
                  ))}
                </div>
                <span className="w-10 text-right text-sm text-muted tabular-nums">{i.daysInactive}d</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
