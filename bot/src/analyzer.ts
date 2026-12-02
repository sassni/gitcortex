import { type GitHub, isNotFound, splitRepo } from "./github.js";
import { isTemplateReadme } from "./summarizer.js";
import type {
  CheckCategory,
  HealthCheck,
  LanguageShare,
  OutdatedDependency,
  Recommendation,
  RepoReport,
  Severity,
  StackCategory,
  StackEntry,
} from "./types.js";

/** Manifests we read (repo root only) to detect frameworks and tools. */
export const MANIFESTS = [
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "pubspec.yaml",
  "go.mod",
  "Cargo.toml",
  "Gemfile",
  "composer.json",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
] as const;

export interface RepoFiles {
  /** All file paths in the default branch (may be truncated for very large repos). */
  paths: string[];
  truncated: boolean;
  readme: string | null;
  /** Root manifest contents keyed by file name. */
  manifests: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Fetching (REST)
// ---------------------------------------------------------------------------

export async function fetchLanguages(gh: GitHub, fullName: string): Promise<LanguageShare[]> {
  const { owner, repo } = splitRepo(fullName);
  const { data } = await gh.rest.repos.listLanguages({ owner, repo });
  return toLanguageShares(data);
}

export function toLanguageShares(data: Record<string, number>): LanguageShare[] {
  const total = Object.values(data).reduce((a, b) => a + b, 0);
  if (total === 0) return [];
  return Object.entries(data)
    .map(([name, bytes]) => ({ name, bytes, percent: Math.round((bytes / total) * 1000) / 10 }))
    .sort((a, b) => b.bytes - a.bytes);
}

export async function fetchRepoFiles(gh: GitHub, fullName: string, branch: string | null): Promise<RepoFiles> {
  const { owner, repo } = splitRepo(fullName);
  const files: RepoFiles = { paths: [], truncated: false, readme: null, manifests: {} };
  if (!branch) return files; // empty repository

  try {
    const { data } = await gh.rest.git.getTree({ owner, repo, tree_sha: branch, recursive: "1" });
    files.paths = data.tree.filter((t) => t.type === "blob" && t.path).map((t) => t.path as string);
    files.truncated = Boolean(data.truncated);
  } catch (err) {
    if (!isNotFound(err)) throw err;
  }

  try {
    const { data } = await gh.rest.repos.getReadme({ owner, repo, mediaType: { format: "raw" } });
    files.readme = typeof data === "string" ? data : null;
  } catch (err) {
    if (!isNotFound(err)) throw err;
  }

  await Promise.all(
    manifestPaths(files.paths).map(async (path) => {
      try {
        const { data } = await gh.rest.repos.getContent({ owner, repo, path, mediaType: { format: "raw" } });
        if (typeof data === "string") files.manifests[path] = data;
      } catch (err) {
        if (!isNotFound(err)) throw err;
      }
    }),
  );
  return files;
}

const MAX_WORKSPACE_MANIFESTS = 6;
const WORKSPACE_PKG = /^(?:(?:packages|apps|services|libs)\/)?[^/]+\/package\.json$/;

/** Root manifests plus package.json files of monorepo workspaces (e.g. web/, packages/api/). */
export function manifestPaths(paths: string[]): string[] {
  const set = new Set(paths);
  const root = MANIFESTS.filter((m) => set.has(m));
  const workspaces = paths
    .filter((p) => WORKSPACE_PKG.test(p) && !p.includes("node_modules/") && !/(^|\/)(test|tests|fixtures|examples?)\//.test(p))
    .slice(0, MAX_WORKSPACE_MANIFESTS);
  return [...root, ...workspaces];
}

/** All package.json contents (root first, then workspaces). */
export function packageJsons(manifests: Record<string, string>): [path: string, content: string][] {
  return Object.entries(manifests)
    .filter(([path]) => path === "package.json" || path.endsWith("/package.json"))
    .sort(([a], [b]) => (a === "package.json" ? -1 : b === "package.json" ? 1 : a.localeCompare(b)));
}

// ---------------------------------------------------------------------------
// Tech-stack detection (pure)
// ---------------------------------------------------------------------------

type Rule = [match: string, name: string, category: StackCategory];

const NPM_RULES: Rule[] = [
  ["next", "Next.js", "framework"],
  ["react", "React", "framework"],
  ["react-native", "React Native", "framework"],
  ["expo", "Expo", "framework"],
  ["vue", "Vue", "framework"],
  ["nuxt", "Nuxt", "framework"],
  ["svelte", "Svelte", "framework"],
  ["@sveltejs/kit", "SvelteKit", "framework"],
  ["@angular/core", "Angular", "framework"],
  ["solid-js", "SolidJS", "framework"],
  ["astro", "Astro", "framework"],
  ["@remix-run/react", "Remix", "framework"],
  ["express", "Express", "framework"],
  ["fastify", "Fastify", "framework"],
  ["@nestjs/core", "NestJS", "framework"],
  ["koa", "Koa", "framework"],
  ["hono", "Hono", "framework"],
  ["electron", "Electron", "framework"],
  ["tailwindcss", "Tailwind CSS", "framework"],
  ["three", "Three.js", "framework"],
  ["d3", "D3", "framework"],
  ["socket.io", "Socket.IO", "framework"],
  ["graphql", "GraphQL", "framework"],
  ["@apollo/client", "Apollo Client", "framework"],
  ["octokit", "Octokit", "framework"],
  ["@octokit/rest", "Octokit", "framework"],
  ["zod", "Zod", "framework"],
  ["typescript", "TypeScript", "language"],
  ["vite", "Vite", "tooling"],
  ["webpack", "webpack", "tooling"],
  ["eslint", "ESLint", "tooling"],
  ["prettier", "Prettier", "tooling"],
  ["@biomejs/biome", "Biome", "tooling"],
  ["jest", "Jest", "testing"],
  ["vitest", "Vitest", "testing"],
  ["mocha", "Mocha", "testing"],
  ["@playwright/test", "Playwright", "testing"],
  ["cypress", "Cypress", "testing"],
  ["@testing-library/react", "Testing Library", "testing"],
  ["prisma", "Prisma", "database"],
  ["@prisma/client", "Prisma", "database"],
  ["drizzle-orm", "Drizzle ORM", "database"],
  ["mongoose", "MongoDB", "database"],
  ["mongodb", "MongoDB", "database"],
  ["pg", "PostgreSQL", "database"],
  ["mysql2", "MySQL", "database"],
  ["redis", "Redis", "database"],
  ["ioredis", "Redis", "database"],
  ["firebase", "Firebase", "platform"],
  ["@supabase/supabase-js", "Supabase", "platform"],
  ["stripe", "Stripe", "platform"],
];

const PY_RULES: Rule[] = [
  ["django", "Django", "framework"],
  ["flask", "Flask", "framework"],
  ["fastapi", "FastAPI", "framework"],
  ["streamlit", "Streamlit", "framework"],
  ["numpy", "NumPy", "framework"],
  ["pandas", "pandas", "framework"],
  ["scikit-learn", "scikit-learn", "framework"],
  ["tensorflow", "TensorFlow", "framework"],
  ["torch", "PyTorch", "framework"],
  ["requests", "Requests", "framework"],
  ["sqlalchemy", "SQLAlchemy", "database"],
  ["celery", "Celery", "framework"],
  ["pydantic", "Pydantic", "framework"],
  ["pytest", "pytest", "testing"],
  ["black", "Black", "tooling"],
  ["ruff", "Ruff", "tooling"],
];

const TEXT_RULES: { file: string; pattern: RegExp; entry: Omit<StackEntry, "source"> }[] = [
  { file: "pubspec.yaml", pattern: /^\s*flutter\s*:/m, entry: { name: "Flutter", category: "framework" } },
  { file: "pubspec.yaml", pattern: /firebase_core/, entry: { name: "Firebase", category: "platform" } },
  { file: "go.mod", pattern: /gin-gonic\/gin/, entry: { name: "Gin", category: "framework" } },
  { file: "go.mod", pattern: /labstack\/echo/, entry: { name: "Echo", category: "framework" } },
  { file: "go.mod", pattern: /gofiber\/fiber/, entry: { name: "Fiber", category: "framework" } },
  { file: "Cargo.toml", pattern: /^\s*actix-web\s*=/m, entry: { name: "Actix Web", category: "framework" } },
  { file: "Cargo.toml", pattern: /^\s*axum\s*=/m, entry: { name: "Axum", category: "framework" } },
  { file: "Cargo.toml", pattern: /^\s*tokio\s*=/m, entry: { name: "Tokio", category: "framework" } },
  { file: "Cargo.toml", pattern: /^\s*rocket\s*=/m, entry: { name: "Rocket", category: "framework" } },
  { file: "Gemfile", pattern: /gem\s+["']rails["']/, entry: { name: "Ruby on Rails", category: "framework" } },
  { file: "Gemfile", pattern: /gem\s+["']rspec/, entry: { name: "RSpec", category: "testing" } },
  { file: "composer.json", pattern: /"laravel\/framework"/, entry: { name: "Laravel", category: "framework" } },
  { file: "composer.json", pattern: /"symfony\//, entry: { name: "Symfony", category: "framework" } },
  { file: "pom.xml", pattern: /spring-boot/, entry: { name: "Spring Boot", category: "framework" } },
  { file: "pom.xml", pattern: /<project/, entry: { name: "Maven", category: "tooling" } },
  { file: "build.gradle", pattern: /spring-boot|org\.springframework\.boot/, entry: { name: "Spring Boot", category: "framework" } },
  { file: "build.gradle", pattern: /./, entry: { name: "Gradle", category: "tooling" } },
  { file: "build.gradle.kts", pattern: /./, entry: { name: "Gradle", category: "tooling" } },
  { file: "go.mod", pattern: /^module /m, entry: { name: "Go modules", category: "tooling" } },
  { file: "Cargo.toml", pattern: /\[package\]/, entry: { name: "Cargo", category: "tooling" } },
];

const FILE_RULES: { test: (path: string) => boolean; entry: Omit<StackEntry, "source">; source: string }[] = [
  { test: (p) => /(^|\/)Dockerfile[^/]*$/i.test(p), entry: { name: "Docker", category: "devops" }, source: "Dockerfile" },
  {
    test: (p) => /(^|\/)(docker-)?compose\.ya?ml$/i.test(p),
    entry: { name: "Docker Compose", category: "devops" },
    source: "compose file",
  },
  {
    test: (p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p),
    entry: { name: "GitHub Actions", category: "devops" },
    source: ".github/workflows",
  },
  { test: (p) => p === ".gitlab-ci.yml", entry: { name: "GitLab CI", category: "devops" }, source: ".gitlab-ci.yml" },
  { test: (p) => /\.tf$/.test(p), entry: { name: "Terraform", category: "devops" }, source: "*.tf" },
  { test: (p) => p === "vercel.json", entry: { name: "Vercel", category: "platform" }, source: "vercel.json" },
  { test: (p) => p === "netlify.toml", entry: { name: "Netlify", category: "platform" }, source: "netlify.toml" },
  { test: (p) => p === "firebase.json", entry: { name: "Firebase", category: "platform" }, source: "firebase.json" },
  { test: (p) => /(^|\/)(k8s|kubernetes|helm)\//.test(p), entry: { name: "Kubernetes", category: "devops" }, source: "k8s manifests" },
];

function npmDeps(pkgJson: string): Record<string, string> {
  try {
    const pkg = JSON.parse(pkgJson) as Record<string, Record<string, string> | undefined>;
    return { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  } catch {
    return {};
  }
}

/** Extract normalised package names from requirements.txt / pyproject.toml. */
export function pythonDeps(manifests: Record<string, string>): Map<string, string | null> {
  const deps = new Map<string, string | null>();
  const req = manifests["requirements.txt"];
  if (req) {
    for (const line of req.split("\n")) {
      const clean = line.split("#")[0]?.trim() ?? "";
      if (!clean || clean.startsWith("-")) continue;
      const m = clean.match(/^([A-Za-z0-9._-]+)(?:\[[^\]]*\])?\s*(?:==\s*([0-9][^\s;,]*))?/);
      if (m?.[1]) deps.set(m[1].toLowerCase().replace(/_/g, "-"), m[2] ?? null);
    }
  }
  const pyproject = manifests["pyproject.toml"];
  if (pyproject) {
    const setDep = (rawName: string | undefined, version: string | null) => {
      const name = rawName?.toLowerCase().replace(/_/g, "-");
      if (name && name !== "python" && !deps.has(name)) deps.set(name, version);
    };
    // PEP 621: dependencies = ["fastapi==0.110.0", "pydantic>=2"] (also optional-dependencies groups)
    for (const block of pyproject.matchAll(/^\s*[\w-]*dependencies\s*=\s*\[([\s\S]*?)\]/gm)) {
      for (const m of (block[1] ?? "").matchAll(/["']([A-Za-z0-9._-]+)(?:\[[^\]]*\])?\s*(?:==\s*([0-9][^"',;\s]*))?/g)) {
        setDep(m[1], m[2] ?? null);
      }
    }
    // Poetry: [tool.poetry.dependencies] / [tool.poetry.group.dev.dependencies] tables
    for (const table of pyproject.matchAll(/^\[tool\.poetry\.(?:group\.[\w-]+\.)?(?:dev-)?dependencies\]\s*\n([\s\S]*?)(?=^\[|$(?![\s\S]))/gm)) {
      for (const m of (table[1] ?? "").matchAll(/^\s*([A-Za-z0-9._-]+)\s*=\s*["']?(?:==)?([0-9][^"'\s]*)?/gm)) {
        setDep(m[1], m[2] ?? null);
      }
    }
  }
  return deps;
}

export function detectStack(files: RepoFiles, languages: LanguageShare[]): StackEntry[] {
  const found = new Map<string, StackEntry>();
  const add = (e: Omit<StackEntry, "source">, source: string) => {
    if (!found.has(e.name)) found.set(e.name, { ...e, source });
  };

  for (const lang of languages.filter((l) => l.percent >= 1)) {
    add({ name: lang.name, category: "language" }, "Languages API");
  }

  for (const [path, content] of packageJsons(files.manifests)) {
    const deps = npmDeps(content);
    add({ name: "Node.js", category: "platform" }, path);
    for (const [match, name, category] of NPM_RULES) {
      if (match in deps) add({ name, category }, path);
    }
  }

  const py = pythonDeps(files.manifests);
  if (py.size > 0) {
    for (const [match, name, category] of PY_RULES) {
      if (py.has(match)) add({ name, category }, files.manifests["requirements.txt"] ? "requirements.txt" : "pyproject.toml");
    }
  }

  for (const rule of TEXT_RULES) {
    const content = files.manifests[rule.file];
    if (content && rule.pattern.test(content)) add(rule.entry, rule.file);
  }

  for (const path of files.paths) {
    for (const rule of FILE_RULES) {
      if (rule.test(path)) add(rule.entry, rule.source);
    }
  }

  const order: StackCategory[] = ["language", "framework", "database", "platform", "testing", "tooling", "devops"];
  return [...found.values()].sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
}

// ---------------------------------------------------------------------------
// Health checks (pure)
// ---------------------------------------------------------------------------

export interface HealthInput {
  fullName: string;
  description: string | null;
  license: string | null;
  files: RepoFiles;
  openItems: number;
  staleItems: number;
  outdatedDeps: OutdatedDependency[];
  /** False when the outdated-dependency check was skipped (config or network). */
  depsChecked: boolean;
}

const hasFile = (paths: string[], ...candidates: RegExp[]) => paths.some((p) => candidates.some((c) => c.test(p)));
// Community files may live in the root, docs/ or .github/.
const community = (name: string) => new RegExp(`^(\\.github\\/|docs\\/)?${name}(\\.(md|txt|rst))?$`, "i");

const SETUP_HEADING =
  /^#{1,4}\s*.*\b(install(ation|ing)?|setup|set up|getting started|quick ?start|usage|run(ning)? locally|development|how to (use|run))\b/im;

export function hasTests(files: RepoFiles): boolean {
  const testPath = /(^|\/)(tests?|__tests__|specs?|e2e)\/|\.(test|spec)\.[cm]?[jt]sx?$|_test\.(go|py|rb)$|(^|\/)test_[^/]+\.py$|Tests?\.(java|kt|cs|swift)$/;
  if (files.paths.some((p) => testPath.test(p))) return true;
  return packageJsons(files.manifests).some(([, content]) => {
    try {
      const script = (JSON.parse(content) as { scripts?: Record<string, string> }).scripts?.test;
      return Boolean(script && !/no test specified/.test(script));
    } catch {
      return false; // malformed package.json
    }
  });
}

interface CheckDef {
  id: string;
  label: string;
  category: CheckCategory;
  weight: number;
  severity: Severity;
  recommendation: string;
  run: (input: HealthInput) => { passed: boolean; detail?: string };
}

export const STALE_RATIO_LIMIT = 0.3;

export const CHECKS: CheckDef[] = [
  {
    id: "readme",
    label: "README with real content",
    category: "docs",
    weight: 15,
    severity: "high",
    recommendation:
      "Add a README.md that explains what the project does, who it's for, and how to use it (aim for at least a few paragraphs).",
    run: ({ files }) => {
      const len = files.readme?.trim().length ?? 0;
      if (!files.readme) return { passed: false, detail: "No README found" };
      if (isTemplateReadme(files.readme)) return { passed: false, detail: "README is still the default project template" };
      return len >= 300 ? { passed: true } : { passed: false, detail: `README is only ${len} characters` };
    },
  },
  {
    id: "setup-docs",
    label: "Setup / usage instructions",
    category: "docs",
    weight: 5,
    severity: "medium",
    recommendation: 'Add an "Installation" or "Getting started" section to the README with copy-pasteable commands.',
    run: ({ files }) => ({ passed: Boolean(files.readme && SETUP_HEADING.test(files.readme)) }),
  },
  {
    id: "license",
    label: "License",
    category: "docs",
    weight: 10,
    severity: "high",
    recommendation:
      "Add a LICENSE file (MIT and Apache-2.0 are common choices) so others know how they can use your code.",
    run: ({ license, files }) => ({ passed: Boolean(license) || hasFile(files.paths, /^(LICENSE|LICENCE|COPYING)(\.\w+)?$/i) }),
  },
  {
    id: "contributing",
    label: "Contributing guide",
    category: "docs",
    weight: 5,
    severity: "medium",
    recommendation: "Add a CONTRIBUTING.md describing how to set up the project, run tests, and open a pull request.",
    run: ({ files }) => ({ passed: hasFile(files.paths, community("CONTRIBUTING")) }),
  },
  {
    id: "description",
    label: "Repository description",
    category: "docs",
    weight: 5,
    severity: "low",
    recommendation: "Add a one-line description (and topics) in the repository's About section so it's discoverable.",
    run: ({ description }) => ({ passed: Boolean(description?.trim()) }),
  },
  {
    id: "ci",
    label: "CI/CD workflow",
    category: "devops",
    weight: 15,
    severity: "high",
    recommendation:
      "Add a GitHub Actions workflow in .github/workflows that installs dependencies, lints, and runs tests on every push and pull request.",
    run: ({ files }) => ({
      passed: hasFile(files.paths, /^\.github\/workflows\/[^/]+\.ya?ml$/, /^\.gitlab-ci\.yml$/, /^\.circleci\/config\.yml$/),
    }),
  },
  {
    id: "gitignore",
    label: ".gitignore",
    category: "devops",
    weight: 5,
    severity: "low",
    recommendation: "Add a .gitignore so build output, dependencies, and secrets like .env are never committed.",
    run: ({ files }) => ({ passed: hasFile(files.paths, /^\.gitignore$/) }),
  },
  {
    id: "tests",
    label: "Automated tests",
    category: "devops",
    weight: 10,
    severity: "medium",
    recommendation: "Add automated tests (e.g. a tests/ folder or *.test.ts files) and a test script so changes can be verified.",
    run: ({ files }) => ({ passed: hasTests(files) }),
  },
  {
    id: "security-policy",
    label: "Security policy",
    category: "maintenance",
    weight: 10,
    severity: "high",
    recommendation: "Add a SECURITY.md explaining how to privately report vulnerabilities and which versions are supported.",
    run: ({ files }) => ({ passed: hasFile(files.paths, community("SECURITY")) }),
  },
  {
    id: "dependency-updates",
    label: "Automated dependency updates",
    category: "maintenance",
    weight: 5,
    severity: "medium",
    recommendation: "Enable Dependabot by adding .github/dependabot.yml so dependency and security updates arrive as pull requests.",
    run: ({ files }) => ({
      passed: hasFile(files.paths, /^\.github\/dependabot\.ya?ml$/, /^(\.github\/)?renovate\.json5?$/, /^\.renovaterc(\.json)?$/),
    }),
  },
  {
    id: "stale-ratio",
    label: "Healthy backlog",
    category: "maintenance",
    weight: 10,
    severity: "medium",
    recommendation:
      "Over 30% of open issues/PRs are stale. Close what's obsolete, label what's blocked, and answer what's waiting on you.",
    run: ({ openItems, staleItems }) => {
      if (openItems === 0) return { passed: true };
      const ratio = staleItems / openItems;
      return { passed: ratio <= STALE_RATIO_LIMIT, detail: `${staleItems}/${openItems} stale (${Math.round(ratio * 100)}%)` };
    },
  },
  {
    id: "outdated-deps",
    label: "Dependencies up to date",
    category: "maintenance",
    weight: 5,
    severity: "medium",
    recommendation: "Some dependencies are a major version behind. Upgrade them to pick up security and performance fixes.",
    run: ({ outdatedDeps, depsChecked }) => {
      if (!depsChecked) return { passed: true, detail: "Not checked" };
      if (outdatedDeps.length === 0) return { passed: true };
      const names = outdatedDeps.slice(0, 5).map((d) => `${d.name} ${d.current} → ${d.latest}`);
      return { passed: false, detail: `${outdatedDeps.length} outdated: ${names.join(", ")}${outdatedDeps.length > 5 ? ", …" : ""}` };
    },
  },
];

export function runHealthChecks(input: HealthInput): HealthCheck[] {
  return CHECKS.map((c) => {
    const { passed, detail } = c.run(input);
    const check: HealthCheck = {
      id: c.id,
      label: c.label,
      category: c.category,
      passed,
      weight: c.weight,
      severity: c.severity,
      recommendation: c.recommendation,
    };
    if (detail) check.detail = detail;
    return check;
  });
}

export function scoreChecks(checks: HealthCheck[]): { score: number; grade: RepoReport["health"]["grade"] } {
  const total = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const score = total === 0 ? 0 : Math.round((earned / total) * 100);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  return { score, grade };
}

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

export function buildRecommendations(fullName: string, checks: HealthCheck[]): Recommendation[] {
  return checks
    .filter((c) => !c.passed)
    .map((c) => ({
      repo: fullName,
      checkId: c.id,
      category: c.category,
      severity: c.severity,
      impact: c.weight,
      title: c.label,
      description: c.detail ? `${c.recommendation} (${c.detail})` : c.recommendation,
    }))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.impact - a.impact);
}
