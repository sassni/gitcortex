import Link from "next/link";
import type { RepoReport } from "../../bot/src/types";
import { ArrowIcon, LockIcon } from "./icons";
import { LanguageBar, ScoreRing, StackChips } from "./ui";

export function RepoCard({ repo }: { repo: RepoReport }) {
  const top = repo.recommendations[0];
  const stats = [
    { label: "Issues", value: repo.triage.openIssues },
    { label: "PRs", value: repo.triage.openPRs },
    { label: "Stale", value: repo.triage.stale, warn: repo.triage.stale > 0 },
    { label: "Review", value: repo.triage.needsReview },
  ];
  return (
    <article className="card group relative flex flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] dark:hover:shadow-md">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-xs text-subtle">{repo.owner}</p>
          <h3 className="flex items-center gap-1.5 truncate text-base font-semibold">
            <Link href={`/repos/${repo.owner}/${repo.name}/`} className="truncate after:absolute after:inset-0">
              {repo.name}
            </Link>
            {repo.isPrivate ? <LockIcon className="shrink-0 text-subtle" aria-label="Private" /> : null}
            {repo.isArchived ? <span className="chip chip-muted">Archived</span> : null}
          </h3>
        </div>
        <ScoreRing score={repo.health.score} grade={repo.health.grade} size={56} />
      </header>

      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted">{repo.summary}</p>

      <div className="mt-4">
        <LanguageBar languages={repo.languages} showLegend={false} />
      </div>
      <div className="mt-3">
        <StackChips stack={repo.stack.filter((s) => s.category !== "language")} limit={5} />
      </div>

      <dl className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-4 text-center">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="text-[11px] text-subtle">{s.label}</dt>
            <dd className={`text-lg font-semibold tabular-nums ${s.warn ? "text-warn" : ""}`}>{s.value}</dd>
          </div>
        ))}
      </dl>

      <footer className="mt-auto pt-4 text-xs">
        {top ? (
          <p className="flex items-center gap-1.5 text-muted">
            <span className="font-medium text-accent">Next step</span>
            <span className="truncate">{top.title}</span>
            <span className="ml-auto shrink-0 text-subtle">+{top.impact}</span>
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-good">
            All health checks pass <ArrowIcon className="ml-auto" />
          </p>
        )}
      </footer>
    </article>
  );
}
