import { describe, expect, it } from "vitest";
import {
  type HealthInput,
  type RepoFiles,
  buildRecommendations,
  detectStack,
  hasTests,
  manifestPaths,
  pythonDeps,
  runHealthChecks,
  scoreChecks,
  toLanguageShares,
} from "../src/analyzer.js";

const goodReadme = `# Acme\n\nAcme is a tool that does useful things for developers. ${"It is great. ".repeat(30)}\n\n## Installation\n\n\`npm i acme\``;

const healthyFiles: RepoFiles = {
  paths: [
    "README.md",
    "LICENSE",
    "CONTRIBUTING.md",
    ".github/SECURITY.md",
    ".github/dependabot.yml",
    ".github/workflows/ci.yml",
    ".gitignore",
    "src/index.ts",
    "src/index.test.ts",
    "Dockerfile",
    "package.json",
  ],
  truncated: false,
  readme: goodReadme,
  manifests: {
    "package.json": JSON.stringify({
      dependencies: { next: "^16.0.0", react: "^19.0.0", "@prisma/client": "^6.0.0" },
      devDependencies: { typescript: "^5.9.0", vitest: "^5.0.0", tailwindcss: "^4.0.0", eslint: "^9.0.0" },
      scripts: { test: "vitest run" },
    }),
  },
};

const baseInput: HealthInput = {
  fullName: "acme/app",
  description: "Acme app",
  license: "MIT",
  files: healthyFiles,
  openItems: 10,
  staleItems: 1,
  outdatedDeps: [],
  depsChecked: true,
};

describe("toLanguageShares", () => {
  it("computes percentages sorted by size", () => {
    expect(toLanguageShares({ CSS: 250, TypeScript: 750 })).toEqual([
      { name: "TypeScript", bytes: 750, percent: 75 },
      { name: "CSS", bytes: 250, percent: 25 },
    ]);
    expect(toLanguageShares({})).toEqual([]);
  });
});

describe("detectStack", () => {
  it("combines languages, manifests and files", () => {
    const stack = detectStack(healthyFiles, toLanguageShares({ TypeScript: 900, CSS: 100 }));
    const names = stack.map((s) => s.name);
    expect(names).toEqual(
      expect.arrayContaining(["TypeScript", "CSS", "Next.js", "React", "Prisma", "Vitest", "Tailwind CSS", "Docker", "GitHub Actions", "Node.js"]),
    );
    expect(stack[0]?.category).toBe("language");
    expect(new Set(names).size).toBe(names.length); // no duplicates
  });

  it("detects Python, Flutter, Go and Rust ecosystems", () => {
    const files: RepoFiles = {
      paths: [],
      truncated: false,
      readme: null,
      manifests: {
        "requirements.txt": "Django==4.2.1\nrequests>=2  # http\npytest\n-r dev.txt",
        "pubspec.yaml": "dependencies:\n  flutter:\n    sdk: flutter\n",
        "go.mod": "module example.com/x\nrequire github.com/gin-gonic/gin v1.9.0",
        "Cargo.toml": '[package]\nname = "x"\n[dependencies]\naxum = "0.7"',
      },
    };
    const names = detectStack(files, []).map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(["Django", "Requests", "pytest", "Flutter", "Gin", "Axum", "Go modules", "Cargo"]));
  });
});

describe("monorepo manifests", () => {
  it("finds workspace package.json files but skips fixtures and node_modules", () => {
    expect(
      manifestPaths(["package.json", "web/package.json", "packages/api/package.json", "test/fixtures/package.json", "node_modules/x/package.json", "a/b/c/package.json"]),
    ).toEqual(["package.json", "web/package.json", "packages/api/package.json"]);
  });

  it("detects frameworks declared in workspaces", () => {
    const files: RepoFiles = {
      paths: [],
      truncated: false,
      readme: null,
      manifests: {
        "package.json": JSON.stringify({ workspaces: ["web"], devDependencies: { typescript: "^5.9.0" } }),
        "web/package.json": JSON.stringify({ dependencies: { next: "^16.0.0" } }),
      },
    };
    const next = detectStack(files, []).find((s) => s.name === "Next.js");
    expect(next?.source).toBe("web/package.json");
  });
});

describe("pythonDeps", () => {
  it("parses requirements.txt and PEP 621 / Poetry pyproject", () => {
    const deps = pythonDeps({
      "requirements.txt": "Flask==3.0.0\nnumpy\n",
      "pyproject.toml":
        '[project]\nname = "demo"\ndescription = "Uses requests a lot"\ndependencies = ["fastapi==0.110.0", "pydantic>=2"]\n\n[tool.poetry.dependencies]\npython = "^3.12"\ncelery = "5.3.0"\n',
    });
    expect(deps.get("flask")).toBe("3.0.0");
    expect(deps.get("numpy")).toBeNull();
    expect(deps.get("fastapi")).toBe("0.110.0");
    expect(deps.has("pydantic")).toBe(true);
    expect(deps.get("celery")).toBe("5.3.0");
    expect(deps.has("demo")).toBe(false);
    expect(deps.has("python")).toBe(false);
  });
});

describe("health checks", () => {
  it("gives a fully healthy repo 100 / A", () => {
    const checks = runHealthChecks(baseInput);
    expect(checks.every((c) => c.passed)).toBe(true);
    expect(scoreChecks(checks)).toEqual({ score: 100, grade: "A" });
    expect(buildRecommendations("acme/app", checks)).toEqual([]);
  });

  it("weights sum to 100", () => {
    expect(runHealthChecks(baseInput).reduce((s, c) => s + c.weight, 0)).toBe(100);
  });

  it("scores an empty repo low and ranks high-severity recommendations first", () => {
    const checks = runHealthChecks({
      ...baseInput,
      description: null,
      license: null,
      files: { paths: [], truncated: false, readme: null, manifests: {} },
    });
    const { score, grade } = scoreChecks(checks);
    expect(score).toBe(15); // only stale-ratio (10) + outdated-deps (5) pass
    expect(grade).toBe("F");
    const recs = buildRecommendations("acme/empty", checks);
    expect(recs[0]?.severity).toBe("high");
    expect(recs.map((r) => r.checkId)).toEqual(expect.arrayContaining(["readme", "license", "ci", "security-policy"]));
  });

  it("flags untouched template READMEs", () => {
    const readme = `This is a [Next.js](https://nextjs.org) project bootstrapped with [\`create-next-app\`](https://x).\n\n${"Learn more. ".repeat(50)}`;
    const check = runHealthChecks({ ...baseInput, files: { ...healthyFiles, readme } }).find((c) => c.id === "readme");
    expect(check?.passed).toBe(false);
    expect(check?.detail).toMatch(/template/);
  });

  it("flags short READMEs and missing setup sections", () => {
    const checks = runHealthChecks({ ...baseInput, files: { ...healthyFiles, readme: "# Tiny\n\nhello" } });
    expect(checks.find((c) => c.id === "readme")?.passed).toBe(false);
    expect(checks.find((c) => c.id === "setup-docs")?.passed).toBe(false);
  });

  it("fails the backlog check above a 30% stale ratio", () => {
    const check = runHealthChecks({ ...baseInput, openItems: 10, staleItems: 4 }).find((c) => c.id === "stale-ratio");
    expect(check?.passed).toBe(false);
    expect(check?.detail).toBe("4/10 stale (40%)");
  });

  it("reports outdated dependencies", () => {
    const check = runHealthChecks({
      ...baseInput,
      outdatedDeps: [{ name: "react", ecosystem: "npm", current: "17.0.0", latest: "19.3.1" }],
    }).find((c) => c.id === "outdated-deps");
    expect(check?.passed).toBe(false);
    expect(check?.detail).toContain("react 17.0.0 → 19.3.1");
  });
});

describe("hasTests", () => {
  const empty: RepoFiles = { paths: [], truncated: false, readme: null, manifests: {} };
  it("recognises common test layouts", () => {
    for (const p of ["tests/test_app.py", "pkg/server_test.go", "src/__tests__/a.js", "app.spec.ts", "test_utils.py"]) {
      expect(hasTests({ ...empty, paths: [p] })).toBe(true);
    }
    expect(hasTests({ ...empty, paths: ["src/latest.ts", "contest/readme.md"] })).toBe(false);
  });
  it("ignores npm's placeholder test script", () => {
    const pkg = (test: string) => ({ ...empty, manifests: { "package.json": JSON.stringify({ scripts: { test } }) } });
    expect(hasTests(pkg('echo "Error: no test specified" && exit 1'))).toBe(false);
    expect(hasTests(pkg("jest"))).toBe(true);
  });
});
