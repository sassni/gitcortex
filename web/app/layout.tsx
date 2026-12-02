import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { GitHubMark, Logo } from "../components/icons";
import { Nav } from "../components/Nav";
import { ThemeToggle, themeScript } from "../components/ThemeToggle";
import { formatDate } from "../lib/format";
import { getReport } from "../lib/report";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GitCortex - GitHub triage & repository intelligence", template: "%s · GitCortex" },
  description:
    "GitCortex scans the GitHub repositories you connect to triage open issues and pull requests, flag stale items, summarize projects, detect tech stacks, and recommend improvements.",
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icon.svg` },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const report = getReport();
  const insightChecks = new Set(report?.repos.flatMap((r) => r.recommendations.map((x) => x.checkId)) ?? []);
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-raised focus:px-3 focus:py-2 focus:text-sm"
        >
          Skip to content
        </a>
        <header className="glass sticky top-0 z-30 border-b border-line/70">
          <div className="mx-auto grid h-14 max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-3 px-4 sm:px-6 md:grid-cols-[1fr_auto_1fr]">
            <Link href="/" className="flex items-center gap-2.5 justify-self-start rounded-lg" aria-label="GitCortex home">
              <Logo size={30} />
              <span className="hidden text-[17px] font-semibold tracking-tight sm:inline">
                Git<span className="text-muted">Cortex</span>
              </span>
            </Link>
            <div className="justify-self-center">
              <Nav triageCount={report?.items.length} insightCount={insightChecks.size} />
            </div>
            <div className="flex items-center gap-2 justify-self-end">
              <a
                href="https://github.com/sassni/gitcortex"
                className="inline-flex h-9 items-center gap-2 rounded-full px-2.5 text-sm font-medium text-muted transition-colors hover:bg-hover hover:text-fg lg:px-3.5"
                aria-label="GitCortex on GitHub"
              >
                <GitHubMark width={18} height={18} />
                <span className="hidden lg:inline">GitHub</span>
              </a>
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>{report ? <>Last scan {formatDate(report.generatedAt)} · stale after {report.staleDays} days</> : "No scan yet"}</p>
            <div className="flex items-center gap-4">
              <p>Built on the GitHub REST &amp; GraphQL APIs · Not affiliated with GitHub, Inc.</p>
              <div className="sm:hidden">
                <ThemeToggle />
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
