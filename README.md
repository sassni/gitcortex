# GitCortex

**Automated GitHub issue/PR triage bot and repository intelligence dashboard.**

[![CI](https://github.com/sassni/gitcortex/actions/workflows/ci.yml/badge.svg)](https://github.com/sassni/gitcortex/actions/workflows/ci.yml)
[![GitCortex triage](https://github.com/sassni/gitcortex/actions/workflows/triage.yml/badge.svg)](https://github.com/sassni/gitcortex/actions/workflows/triage.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

GitCortex scans the GitHub repositories **you connect** to triage open issues and pull requests, flag stale items, generate plain-English project summaries, detect tech stacks, and surface actionable engineering improvements, all from a daily GitHub Action and a fast static dashboard.

**Live dashboard:** https://sassni.github.io/gitcortex

---

## Features

| | |
|---|---|
| **Opt-in repo access** | GitCortex never scans everything. You pick repositories with an interactive picker (`npm run connect`), and a fine-grained token limits access further. |
| **Automated triage** | Lists open issues and PRs across your repos. Items with no activity for *N* days get a `stale` label and one polite reminder comment. The label comes off again when someone replies. |
| **Daily digest** | A pinned **GitCortex Triage Digest** issue is updated every day with open counts, priority items, PRs awaiting review, stale items, and repo health. |
| **Web dashboard** | Repo health grid, a unified filterable triage queue, per-repo detail pages, and an **Insights** page of prioritized fixes grouped by check. Light, dark, and system themes; responsive and accessible. |
| **Project summaries** | 2-3 sentence summaries built from each repo's description, README, and detected stack. |
| **Tech-stack detection** | Combines the Languages API with manifest inspection (`package.json`, `requirements.txt`, `pyproject.toml`, `pubspec.yaml`, `go.mod`, `Cargo.toml`, `Gemfile`, `composer.json`, `pom.xml`, `Dockerfile`, `.github/workflows`, …). |
| **Health checks** | 12 weighted checks give a 0-100 score and A-F grade, and every failing check comes with a concrete recommendation. |
| **Safe by default** | Scans are dry runs unless you pass `--apply`. Tokens come only from `.env` or GitHub Secrets. Private repos are never published to the public dashboard, digest, or logs. |

## How it works

```mermaid
flowchart LR
  A[gitcortex.config.json<br/>connected repos] --> B(Scan<br/>bot/src/scan.ts)
  B -- GraphQL: repo + issues + PRs<br/>in one query --> GH[(GitHub API)]
  B -- REST: languages, tree,<br/>README, manifests --> GH
  B --> C{--apply?}
  C -- yes --> D[REST: add/remove stale label,<br/>post reminder comment]
  B --> E[data/report.json]
  E --> F[Digest issue<br/>created/updated + pinned]
  E --> G[Next.js static dashboard<br/>→ GitHub Pages]
```

| GitHub API | Used for |
|---|---|
| **GraphQL** | Repo metadata, topics, license, open issues and PRs with labels, review state, and recent comments, all in a single paginated query per repo |
| **REST** `GET /repos/{o}/{r}/languages` | Language breakdown |
| **REST** `GET /repos/{o}/{r}/git/trees/{branch}` | File tree for health checks and stack detection |
| **REST** `GET /repos/{o}/{r}/readme`, `/contents/{path}` | README and manifest files |
| **REST** `POST/DELETE /repos/{o}/{r}/issues/{n}/labels`, `POST …/comments` | Stale labels and reminder comments (`--apply` only) |
| **REST** `GET /user/repos` | Repositories the token can access, for the `connect` picker |
| **GraphQL** `pinIssue` | Pins the digest issue |

## Quick start (local)

**Requirements:** Node.js 22.12+ (24 LTS recommended; `nvm use` reads `.nvmrc`) and a GitHub account.

### 1. Create a fine-grained token

GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**

- **Repository access:** *Only select repositories*. Pick the repos you want GitCortex to see.
- **Repository permissions:**

  | Permission | Access | Why |
  |---|---|---|
  | Metadata | Read | Required by GitHub |
  | Contents | Read | README, manifests, file tree |
  | Issues | Read & write | Read issues; add `stale` labels/comments; digest issue |
  | Pull requests | Read & write | Read PRs and review state; label stale PRs |

Never commit the token. It goes in `.env`, which is gitignored.

### 2. Install and configure

```bash
git clone https://github.com/sassni/gitcortex.git
cd gitcortex
nvm use            # optional: switches to Node 24
npm install
cp .env.example .env   # then paste your token after GITHUB_TOKEN=
```

### 3. Connect repositories, scan, and explore

```bash
npm run connect                  # interactive picker → gitcortex.config.json
npm run scan                     # DRY RUN: prints triage + health, writes data/report.json
npm run dev                      # dashboard at http://localhost:3000
```

No token yet? `npm run demo` writes a sample report with made-up repos so you can preview the dashboard.

## Commands

| Command | What it does |
|---|---|
| `npm run connect` | Pick repos interactively. `-- --repos a/b,c/d` for non-interactive use, `-- --list` to see access |
| `npm run scan` | Dry-run triage and analysis. Writes `data/report.json` |
| `npm run scan -- --apply` | Actually add or remove `stale` labels and post reminder comments |
| `npm run scan -- --stale-days 0` | Override the threshold (handy for testing: everything counts as stale) |
| `npm run scan -- --no-deps` | Skip the outdated-dependency lookups (npm registry and PyPI) |
| `npm run digest` | Print the digest markdown from the last scan |
| `npm run digest -- --apply` | Create or update (and pin) the digest issue in `digest.repo` |
| `npm run demo` | Write a sample report for previewing the dashboard |
| `npm run dev` / `npm run build` | Run the dashboard locally / build the static site into `web/out` |
| `npm run check` | Lint, typecheck, test, and build in one go |

## Configuration

`gitcortex.config.json` (created by `npm run connect`; see [`gitcortex.config.example.json`](gitcortex.config.example.json)):

| Key | Default | Description |
|---|---|---|
| `repos` | `[]` | Connected repositories (`owner/name`). Nothing else is ever scanned. |
| `staleDays` | `14` | Days without activity before an item is stale |
| `staleLabel` | `"stale"` | Label to apply. It is created if missing. |
| `exemptLabels` | `["pinned","security","keep-open"]` | Items with any of these labels are never marked stale |
| `comment` | `true` | Post a reminder comment when marking stale |
| `staleComment` | *(friendly default)* | Comment template. `{days}` and `{label}` are replaced. |
| `priorityPattern` | `"priority\|p0\|p1\|critical\|urgent"` | Regex for labels that get the **Priority** badge |
| `publishPrivate` | `false` | Include private repos in the public dashboard and digest |
| `checkOutdatedDeps` | `true` | Compare declared dependency versions with npm and PyPI |
| `digest.repo` | the workflow's repo | Where the digest issue lives |
| `digest.title` | `"GitCortex Triage Digest"` | Digest issue title |
| `digest.pin` | `true` | Pin the digest issue when it's first created |

The environment variable `GITCORTEX_REPOS=owner/a,owner/b` overrides `repos`. In Actions, store it as a secret if you'd rather not commit repo names.

## Health checks

| Category | Check | Points |
|---|---|---:|
| Docs | README with real content (≥ 300 chars) | 15 |
| Docs | Setup / usage section in README | 5 |
| Docs | LICENSE | 10 |
| Docs | CONTRIBUTING guide | 5 |
| Docs | Repository description | 5 |
| DevOps | CI/CD workflow (`.github/workflows`, GitLab CI, CircleCI) | 15 |
| DevOps | `.gitignore` | 5 |
| DevOps | Automated tests (test folders/files or a real `test` script) | 10 |
| Maintenance | `SECURITY.md` | 10 |
| Maintenance | Dependabot / Renovate config | 5 |
| Maintenance | Stale ratio ≤ 30% of open items | 10 |
| Maintenance | No dependencies a major version behind | 5 |

Grades: **A** ≥ 90 · **B** ≥ 75 · **C** ≥ 60 · **D** ≥ 40 · **F** < 40.

## Deploy (GitHub Actions + Pages)

The [`triage.yml`](.github/workflows/triage.yml) workflow runs daily at 06:17 UTC, and you can also start it manually. It scans, applies labels, updates the digest issue, builds the dashboard, and deploys it to GitHub Pages.

1. **Secrets:** repo → *Settings → Secrets and variables → Actions*, then add `GITCORTEX_TOKEN` (your fine-grained PAT, which must also include this repo for the digest issue). You can optionally add `GITCORTEX_REPOS`.
2. **Pages:** *Settings → Pages → Source: GitHub Actions*.
3. **Run it:** *Actions → GitCortex triage → Run workflow*.

`GITHUB_TOKEN` from Actions can only reach the current repo, which is why cross-repo scanning needs the fine-grained PAT.

## Security & privacy

- Tokens are read only from environment variables (`.env` locally, encrypted secrets in Actions), never from code or config.
- The CLI is a **dry run by default**. Nothing is written to GitHub without `--apply`.
- Private repositories are filtered out of public logs, the public digest issue, and the published dashboard unless you set `publishPrivate: true`.
- The outdated-dependency check sends only public package names to the npm registry and PyPI. Disable it with `--no-deps` or `checkOutdatedDeps: false`.
- See [SECURITY.md](SECURITY.md) to report a vulnerability.

## Project structure

```
bot/                 TypeScript CLI (Octokit + GraphQL)
  src/cli.ts         commands: connect · scan · digest
  src/triage.ts      GraphQL fetch, stale logic, label/comment writes
  src/analyzer.ts    languages, stack detection, health checks, scoring
  src/summarizer.ts  rules-based README → summary
  src/deps.ts        outdated dependency check (npm, PyPI)
  src/digest.ts      digest markdown + pinned tracking issue
  test/              Vitest unit tests (no network)
web/                 Next.js App Router + Tailwind static dashboard
.github/workflows/   ci.yml · triage.yml (cron → Pages)
```

## Roadmap

- Optional AI-written summaries and improvement tips (pluggable provider)
- Slack / Discord digest webhooks
- GitHub App mode (install on repos instead of using a PAT)
- Trend charts across scans

## Support

- Questions or bugs: [open an issue](https://github.com/sassni/gitcortex/issues/new/choose)
- Email: **shazni121@gmail.com**

## License

[MIT](LICENSE) © 2026 sassni. GitCortex is an independent open-source project built on the GitHub API. It is not affiliated with or endorsed by GitHub, Inc.
