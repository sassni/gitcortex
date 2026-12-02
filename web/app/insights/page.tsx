import type { Metadata } from "next";
import Link from "next/link";
import type { CheckCategory, Severity } from "../../../bot/src/types";
import { CheckIcon } from "../../components/icons";
import { EmptyState, PageHeader, SeverityChip, StatTile } from "../../components/ui";
import { getReport } from "../../lib/report";

export const metadata: Metadata = { title: "Insights" };

const CATEGORY: Record<CheckCategory, string> = {
  docs: "Documentation & onboarding",
  devops: "Code quality & DevOps",
  maintenance: "Maintenance & security",
};
const SEVERITIES: { key: Severity; title: string }[] = [
  { key: "high", title: "High impact" },
  { key: "medium", title: "Medium impact" },
  { key: "low", title: "Quick wins" },
];

interface Group {
  checkId: string;
  title: string;
  category: CheckCategory;
  severity: Severity;
  impact: number;
  recommendation: string;
  repos: { fullName: string; owner: string; name: string; detail?: string }[];
}

export default function InsightsPage() {
  const report = getReport();
  if (!report) return <EmptyState />;

  // One card per failing check, listing every repository it affects.
  const groups = new Map<string, Group>();
  for (const repo of report.repos) {
    for (const c of repo.health.checks.filter((x) => !x.passed)) {
      const g =
        groups.get(c.id) ??
        { checkId: c.id, title: c.label, category: c.category, severity: c.severity, impact: c.weight, recommendation: c.recommendation, repos: [] };
      g.repos.push({ fullName: repo.fullName, owner: repo.owner, name: repo.name, detail: c.detail });
      groups.set(c.id, g);
    }
  }
  const all = [...groups.values()].sort((a, b) => b.impact * b.repos.length - a.impact * a.repos.length);
  const byCategory = (c: CheckCategory) => all.filter((g) => g.category === c).reduce((s, g) => s + g.repos.length, 0);

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Insights" title="Engineering insights">
        Concrete, prioritized fixes from automated health checks, grouped by check. Each fix shows how many health points every affected repository gains.
      </PageHeader>

      <section aria-label="By category" className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(CATEGORY) as CheckCategory[]).map((c) => (
          <StatTile key={c} label={CATEGORY[c]} value={byCategory(c)} hint={byCategory(c) === 1 ? "open suggestion" : "open suggestions"} />
        ))}
      </section>

      {all.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 p-10 text-center">
          <CheckIcon className="text-good" width={32} height={32} />
          <p className="font-medium">Every connected repository passes every health check.</p>
        </div>
      ) : (
        SEVERITIES.map(({ key, title }) => {
          const list = all.filter((g) => g.severity === key);
          if (list.length === 0) return null;
          return (
            <section key={key}>
              <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold tracking-tight">
                {title} <span className="text-sm font-normal text-subtle">({list.length})</span>
              </h2>
              <ul className="grid gap-3 lg:grid-cols-2">
                {list.map((g) => (
                  <li key={g.checkId} className="card flex flex-col gap-2.5 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityChip severity={g.severity} />
                      <span className="text-xs text-subtle">{CATEGORY[g.category]}</span>
                      <span className="ml-auto text-xs font-semibold text-good tabular-nums">+{g.impact} pts each</span>
                    </div>
                    <h3 className="text-[17px] font-semibold tracking-tight">{g.title}</h3>
                    <p className="text-sm leading-relaxed text-muted">{g.recommendation}</p>
                    <div className="mt-auto pt-1">
                      <p className="mb-1.5 text-xs text-subtle">
                        Affects {g.repos.length} {g.repos.length === 1 ? "repository" : "repositories"}
                      </p>
                      <ul className="flex flex-wrap gap-1.5">
                        {g.repos.map((r) => (
                          <li key={r.fullName}>
                            <Link
                              href={`/repos/${r.owner}/${r.name}/`}
                              title={r.detail && r.detail !== "Not checked" ? r.detail : undefined}
                              className="chip chip-neutral font-mono transition-colors hover:text-accent"
                            >
                              {r.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
