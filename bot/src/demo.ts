/**
 * `npm run demo` - writes a sample data/report.json using made-up repositories so you can
 * preview the dashboard without a token. It runs the real triage/analyzer/summarizer logic
 * on fixture input. Running `npm run scan` replaces it with real data.
 */
import pc from "picocolors";
import { type RepoFiles, buildRecommendations, detectStack, runHealthChecks, scoreChecks, toLanguageShares } from "./analyzer.js";
import { buildReport, writeReport } from "./report.js";
import { summarize } from "./summarizer.js";
import { type FetchedRepo, type RawItem, triageRepo, triageStats } from "./triage.js";
import type { OutdatedDependency, RepoReport } from "./types.js";

const now = new Date();
const ago = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
let n = 0;

function item(title: string, days: number, opts: Partial<RawItem> & { labelNames?: string[] } = {}): RawItem {
  n += 1;
  const { labelNames = [], ...rest } = opts;
  return {
    number: n,
    title,
    url: `https://example.com/demo/example/issues/${n}`,
    createdAt: ago(days + 10),
    updatedAt: ago(days),
    author: { login: "demo-user" },
    labels: { nodes: labelNames.map((name) => ({ name })) },
    comments: { nodes: [] },
    ...rest,
  };
}

const pr = (title: string, days: number, extra: Partial<RawItem> = {}) =>
  item(title, days, { isDraft: false, reviewDecision: null, reviews: { totalCount: 0 }, ...extra });

interface DemoRepo {
  name: string;
  description: string | null;
  topics: string[];
  isPrivate?: boolean;
  languages: Record<string, number>;
  files: RepoFiles;
  issues: RawItem[];
  prs: RawItem[];
  outdated?: OutdatedDependency[];
}

const README_WEB = `# Taskflow\n\nTaskflow is a collaborative kanban board for small teams. It syncs boards in real time and works offline, so nobody loses their place.\n\n## Getting started\n\n\`\`\`\nnpm install\nnpm run dev\n\`\`\`\n\n${"More docs about architecture and deployment. ".repeat(8)}`;
const README_API = `# Weather API\n\nA small FastAPI service that aggregates forecasts from public providers and caches them in Redis.\n`;

const demoRepos: DemoRepo[] = [
  {
    name: "taskflow-web",
    description: "Real-time kanban board for small teams",
    topics: ["nextjs", "kanban", "productivity"],
    languages: { TypeScript: 182_000, CSS: 14_000, JavaScript: 3_000 },
    files: {
      paths: ["README.md", "LICENSE", "CONTRIBUTING.md", ".gitignore", ".github/workflows/ci.yml", ".github/dependabot.yml", "src/app/page.tsx", "src/lib/board.test.ts", "Dockerfile", "package.json"],
      truncated: false,
      readme: README_WEB,
      manifests: {
        "package.json": JSON.stringify({
          dependencies: { next: "^16.0.0", react: "^19.0.0", "@prisma/client": "^6.0.0", zod: "^4.0.0" },
          devDependencies: { typescript: "^5.9.0", tailwindcss: "^4.0.0", vitest: "^5.0.0", eslint: "^9.0.0", "@playwright/test": "^1.50.0" },
          scripts: { test: "vitest run" },
        }),
      },
    },
    issues: [
      item("Board drag-and-drop jumps on Safari", 3, { labelNames: ["bug", "priority: high"] }),
      item("Add keyboard shortcuts for moving cards", 9, { labelNames: ["enhancement"] }),
      item("Dark mode colours too low contrast", 21, { labelNames: ["design"] }),
      item("Export board to CSV", 47, { labelNames: ["enhancement"] }),
    ],
    prs: [pr("Fix Safari drag offset", 1), pr("WIP: offline sync rewrite", 5, { isDraft: true }), pr("Bump next to 16.4", 2, { reviewDecision: "APPROVED", reviews: { totalCount: 1 } })],
  },
  {
    name: "weather-api",
    description: "Forecast aggregation microservice",
    topics: ["fastapi", "python", "redis"],
    languages: { Python: 48_000, Dockerfile: 900 },
    files: {
      paths: ["README.md", ".gitignore", "app/main.py", "tests/test_forecast.py", "Dockerfile", "docker-compose.yml", "requirements.txt"],
      truncated: false,
      readme: README_API,
      manifests: { "requirements.txt": "fastapi==0.110.0\nredis==4.6.0\nrequests\npytest\n" },
    },
    issues: [
      item("Provider B returns 500 during DST change", 33, { labelNames: ["bug"] }),
      item("Document rate limits", 60),
      item("Add /health endpoint", 18, { labelNames: ["good first issue"] }),
    ],
    prs: [pr("Cache forecasts per lat/long grid", 25)],
    outdated: [{ name: "redis", ecosystem: "pypi", current: "4.6.0", latest: "6.1.0" }],
  },
  {
    name: "flutter-habits",
    description: null,
    topics: [],
    languages: { Dart: 96_000, Swift: 1_200, Kotlin: 800 },
    files: {
      paths: ["README.md", "lib/main.dart", "pubspec.yaml"],
      truncated: false,
      readme: "# flutter_habits\n\nA new Flutter project.",
      manifests: { "pubspec.yaml": "name: flutter_habits\ndependencies:\n  flutter:\n    sdk: flutter\n  firebase_core: ^3.0.0\n" },
    },
    issues: [item("Streak resets at midnight UTC instead of local time", 15, { labelNames: ["bug", "critical"] })],
    prs: [],
  },
];

const rules = { staleDays: 14, staleLabel: "stale", exemptLabels: ["pinned", "security", "keep-open"], priorityPattern: "priority|p0|p1|critical|urgent" };
const repos: RepoReport[] = [];
const allItems = [];

for (const d of demoRepos) {
  const fullName = `demo/${d.name}`;
  for (const i of [...d.issues, ...d.prs]) i.url = `https://example.com/${fullName}/${i.isDraft === undefined ? "issues" : "pull"}/${i.number}`;
  const fetched = {
    repo: { nameWithOwner: fullName, isArchived: false },
    issues: d.issues,
    pullRequests: d.prs,
  } as unknown as FetchedRepo;
  const items = triageRepo(fetched, rules, now);
  const stats = triageStats(items);
  const languages = toLanguageShares(d.languages);
  const stack = detectStack(d.files, languages);
  const license = d.files.paths.includes("LICENSE") ? "MIT" : null;
  const checks = runHealthChecks({
    fullName,
    description: d.description,
    license,
    files: d.files,
    openItems: items.length,
    staleItems: stats.stale,
    outdatedDeps: d.outdated ?? [],
    depsChecked: true,
  });
  repos.push({
    fullName,
    owner: "demo",
    name: d.name,
    url: `https://example.com/${fullName}`,
    description: d.description,
    homepage: null,
    topics: d.topics,
    isPrivate: d.isPrivate ?? false,
    isArchived: false,
    defaultBranch: "main",
    stars: 0,
    forks: 0,
    pushedAt: ago(1),
    license,
    summary: summarize({ name: d.name, description: d.description, topics: d.topics, readme: d.files.readme, languages, stack }),
    languages,
    stack,
    health: { ...scoreChecks(checks), checks },
    recommendations: buildRecommendations(fullName, checks),
    outdatedDeps: d.outdated ?? [],
    triage: stats,
    warnings: [],
  });
  allItems.push(...items);
}

const file = writeReport(
  buildReport({ repos, items: allItems, viewer: "demo-user", staleDays: rules.staleDays, applied: false, publishPrivate: false, now }),
);
console.log(pc.green(`✔ Demo report written to ${file}`));
console.log(pc.dim("This is sample data. Run `npm run dev` to preview it, and `npm run scan` to replace it with your real repos."));
