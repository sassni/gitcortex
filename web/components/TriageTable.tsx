"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { Badge, ItemKind, TriageItem } from "../../bot/src/types";
import { ExternalIcon, IssueIcon, PullIcon, SearchIcon } from "./icons";
import { Segmented } from "./Segmented";
import { Select } from "./Select";
import { BADGE_LABELS, BadgeChip } from "./ui";

type Sort = "inactive" | "recent" | "repo";
type KindFilter = "all" | ItemKind;
const ALL_BADGES: Badge[] = ["stale", "needs-review", "priority", "draft"];

interface Initial {
  repo: string;
  kind: KindFilter;
  badges: Badge[];
}

interface Props {
  items: TriageItem[];
  repos: string[];
  initial?: Initial;
}

/** Reads deep-link filters such as /triage/?badge=stale&repo=owner/name. Render inside <Suspense>. */
export function TriageTableFromUrl(props: Omit<Props, "initial">) {
  const p = useSearchParams();
  const r = p.get("repo");
  const k = p.get("kind");
  const initial: Initial = {
    repo: r && props.repos.includes(r) ? r : "all",
    kind: k === "issue" || k === "pr" ? k : "all",
    badges: p.getAll("badge").filter((x): x is Badge => (ALL_BADGES as string[]).includes(x)),
  };
  return <TriageTable {...props} initial={initial} />;
}

export function TriageTable({ items, repos, initial }: Props) {
  const [query, setQuery] = useState("");
  const [repo, setRepo] = useState(initial?.repo ?? "all");
  const [kind, setKind] = useState<KindFilter>(initial?.kind ?? "all");
  const [badges, setBadges] = useState<Badge[]>(initial?.badges ?? []);
  const [sort, setSort] = useState<Sort>("inactive");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = items.filter(
      (i) =>
        (repo === "all" || i.repo === repo) &&
        (kind === "all" || i.kind === kind) &&
        badges.every((b) => i.badges.includes(b)) &&
        (!q ||
          i.title.toLowerCase().includes(q) ||
          `#${i.number}`.includes(q) ||
          i.labels.some((l) => l.toLowerCase().includes(q)) ||
          (i.author ?? "").toLowerCase().includes(q)),
    );
    return out.sort((a, b) =>
      sort === "inactive"
        ? b.daysInactive - a.daysInactive
        : sort === "recent"
          ? b.updatedAt.localeCompare(a.updatedAt)
          : a.repo.localeCompare(b.repo) || a.number - b.number,
    );
  }, [items, query, repo, kind, badges, sort]);

  const toggleBadge = (b: Badge) => setBadges((cur) => (cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b]));
  const count = (b: Badge) => items.filter((i) => i.badges.includes(b)).length;
  const perRepo = (r: string) => items.filter((i) => i.repo === r).length;

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-subtle" />
          <input
            className="input w-full pl-10"
            type="search"
            placeholder="Search title, #number, label or author"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            label="Repository"
            className="w-full sm:w-60"
            value={repo}
            onChange={setRepo}
            options={[
              { value: "all", label: "All repositories", hint: String(items.length) },
              ...repos.map((r) => ({ value: r, label: r, hint: String(perRepo(r)) })),
            ]}
          />
          <Segmented<KindFilter>
            label="Type"
            value={kind}
            onChange={setKind}
            options={[
              { value: "all", label: "All" },
              { value: "issue", label: "Issues" },
              { value: "pr", label: "PRs" },
            ]}
          />
          <Select<Sort>
            label="Sort by"
            className="w-44"
            align="end"
            value={sort}
            onChange={setSort}
            options={[
              { value: "inactive", label: "Most inactive" },
              { value: "recent", label: "Recently updated" },
              { value: "repo", label: "Repository" },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by badge">
        {ALL_BADGES.map((b) => {
          const on = badges.includes(b);
          return (
            <button
              key={b}
              type="button"
              onClick={() => toggleBadge(b)}
              aria-pressed={on}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${
                on ? "bg-accent-solid text-white" : "bg-track text-fg hover:bg-hover dark:text-zinc-300"
              }`}
            >
              {BADGE_LABELS[b]} <span className={`tabular-nums ${on ? "text-white/80" : "text-subtle"}`}>{count(b)}</span>
            </button>
          );
        })}
        <span className="ml-auto text-sm text-muted" aria-live="polite">
          Showing {filtered.length} of {items.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center text-muted">
          {items.length === 0 ? "No open issues or pull requests. Inbox zero." : "Nothing matches these filters."}
        </div>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {filtered.map((i) => (
            <li key={`${i.repo}#${i.number}`} className="flex gap-3 p-4 transition-colors hover:bg-hover">
              <span className={`mt-0.5 shrink-0 ${i.kind === "pr" ? "text-accent" : "text-good"}`} title={i.kind === "pr" ? "Pull request" : "Issue"}>
                {i.kind === "pr" ? <PullIcon /> : <IssueIcon />}
              </span>
              <div className="min-w-0 flex-1">
                <a href={i.url} target="_blank" rel="noreferrer" className="group inline-flex items-start gap-1 font-medium hover:text-accent">
                  <span className="break-words">{i.title}</span>
                  <ExternalIcon className="mt-1 shrink-0 opacity-0 transition-opacity group-hover:opacity-60" width={12} height={12} />
                </a>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <span className="font-mono">
                    {i.repo}#{i.number}
                  </span>
                  {i.author ? <span>by {i.author}</span> : null}
                  {i.labels.slice(0, 4).map((l) => (
                    <span key={l} className="chip chip-neutral">
                      {l}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span className={`text-sm tabular-nums ${i.badges.includes("stale") ? "font-semibold text-warn" : "text-muted"}`} title={`Last activity ${i.updatedAt.slice(0, 10)}`}>
                  {i.daysInactive}d
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {i.badges.map((b) => (
                    <BadgeChip key={b} badge={b} />
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
