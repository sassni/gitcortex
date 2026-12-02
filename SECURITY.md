# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| `main` (latest) | Yes |
| older commits | No |

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

- Preferred: use GitHub's private vulnerability reporting (**Security → Report a vulnerability** on this repository).
- Or email **shazni121@gmail.com** with the subject `GitCortex security`.

Include steps to reproduce, the impact, and any suggested fix. You'll get an acknowledgement within 72 hours and a status update within 7 days.

## How GitCortex handles credentials

- GitCortex reads tokens only from environment variables (`GITHUB_TOKEN` / `GITCORTEX_TOKEN`). They come from a local, gitignored `.env` file or from encrypted GitHub Actions secrets.
- Use a **fine-grained personal access token** limited to *only the repositories you connect*, with the minimum permissions listed in the README.
- If a token is ever exposed, revoke it immediately at GitHub → Settings → Developer settings → Personal access tokens.
