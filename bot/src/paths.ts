import path from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root (…/gitcortex), resolved from this file so the CLI works from any cwd. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CONFIG_PATH = process.env.GITCORTEX_CONFIG ?? path.join(ROOT, "gitcortex.config.json");
export const REPORT_PATH = process.env.GITCORTEX_REPORT ?? path.join(ROOT, "data", "report.json");
export const ENV_PATH = path.join(ROOT, ".env");
