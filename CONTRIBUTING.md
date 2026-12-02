# Contributing to GitCortex

Thanks for helping make GitCortex better! 

## Development setup

```bash
nvm use          # Node 24 (see .nvmrc); Node 22.12+ also works
npm install
npm run demo     # sample data, no token needed
npm run dev      # dashboard at http://localhost:3000
```

To work against real repositories, copy `.env.example` to `.env`, add a fine-grained token (see the README), and run `npm run connect`. Use **test repositories** while developing, and keep scans in dry-run mode (the default) unless you're deliberately testing `--apply`.

## Before opening a pull request

```bash
npm run check    # lint + typecheck + unit tests + dashboard build
```

- Add or update tests in `bot/test/` for any change to triage, analysis, scoring, or digest logic. Tests must not hit the network: use fixtures and the mocked Octokit pattern in `triage.test.ts`.
- Keep the report schema (`bot/src/types.ts`) backwards compatible, or bump `REPORT_VERSION`.
- Never commit tokens, `.env`, or generated `data/*.json`.

## Commit and PR style

- Small, focused PRs with a clear description of *what* changed and *how it was tested*.
- Conventional-style commit subjects are welcome (`feat:`, `fix:`, `docs:` …) but not required.

## Reporting bugs and ideas

Use the [issue templates](https://github.com/sassni/gitcortex/issues/new/choose). For security issues, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

By participating you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).
