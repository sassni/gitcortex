import { Octokit } from "octokit";

export type GitHub = Octokit;

interface ThrottledRequest {
  method: string;
  url: string;
}

export class MissingTokenError extends Error {
  constructor() {
    super(
      "GITHUB_TOKEN is not set. Create a fine-grained Personal Access Token scoped to your test repos, " +
        "then put it in .env (locally) or the GITCORTEX_TOKEN secret (GitHub Actions).",
    );
  }
}

/**
 * Create an authenticated Octokit client. The `octokit` package bundles REST, GraphQL,
 * pagination, and the retry + throttling plugins, so rate limits are handled for us.
 * The token is read from the environment only - never from config files or code.
 */
export function createClient(token = process.env.GITCORTEX_TOKEN || process.env.GITHUB_TOKEN): GitHub {
  if (!token) throw new MissingTokenError();
  return new Octokit({
    auth: token,
    userAgent: "gitcortex/0.1.0",
    throttle: {
      onRateLimit: (retryAfter: number, options: ThrottledRequest, _octokit: unknown, retryCount: number) => {
        console.warn(`Rate limit hit for ${options.method} ${options.url}; retrying in ${retryAfter}s`);
        return retryCount < 2;
      },
      onSecondaryRateLimit: (retryAfter: number, options: ThrottledRequest, _octokit: unknown, retryCount: number) => {
        console.warn(`Secondary rate limit for ${options.method} ${options.url}; retrying in ${retryAfter}s`);
        return retryCount < 1;
      },
    },
  });
}

export function splitRepo(fullName: string): { owner: string; repo: string } {
  const [owner, repo] = fullName.split("/");
  if (!owner || !repo) throw new Error(`Invalid repository name: ${fullName}`);
  return { owner, repo };
}

export function isNotFound(err: unknown): boolean {
  return typeof err === "object" && err !== null && "status" in err && (err as { status: number }).status === 404;
}

export function errorMessage(err: unknown): string {
  if (typeof err === "object" && err !== null) {
    const e = err as { status?: number; message?: string };
    if (e.status === 401) return "401 Unauthorized - the token is invalid or expired";
    if (e.status === 403) return `403 Forbidden - the token lacks permission (${e.message ?? ""})`.trim();
    if (e.status === 404) return "404 Not Found - the repo doesn't exist or the token can't access it";
    if (e.message) return e.message;
  }
  return String(err);
}
