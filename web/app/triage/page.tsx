import type { Metadata } from "next";
import { Suspense } from "react";
import { TriageTable, TriageTableFromUrl } from "../../components/TriageTable";
import { EmptyState, PageHeader } from "../../components/ui";
import { getReport } from "../../lib/report";

export const metadata: Metadata = { title: "Triage queue" };

export default function TriagePage() {
  const report = getReport();
  if (!report) return <EmptyState />;
  const repos = report.repos.map((r) => r.fullName);
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Triage" title="Unified triage queue">
        Every open issue and pull request across your connected repositories. Items idle for {report.staleDays}+ days are flagged stale.
      </PageHeader>
      {/* The fallback is the same list without URL filters, so the static HTML is complete. */}
      <Suspense fallback={<TriageTable items={report.items} repos={repos} />}>
        <TriageTableFromUrl items={report.items} repos={repos} />
      </Suspense>
    </div>
  );
}
