import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig, parseConfig, saveConfig } from "../src/config.js";

describe("config", () => {
  it("applies defaults", () => {
    const c = parseConfig({});
    expect(c).toMatchObject({ repos: [], staleDays: 14, staleLabel: "stale", comment: true, publishPrivate: false });
    expect(c.digest).toMatchObject({ title: "GitCortex Triage Digest", pin: true });
  });

  it("rejects malformed repo names and bad values", () => {
    expect(() => parseConfig({ repos: ["not-a-repo"] })).toThrow(ConfigError);
    expect(() => parseConfig({ staleDays: -1 })).toThrow(/staleDays/);
    expect(() => parseConfig({ priorityPattern: "(" })).toThrow(/priorityPattern/);
  });

  it("dedupes repos case-insensitively", () => {
    expect(parseConfig({ repos: ["a/b", "A/B", "c/d"] }).repos).toEqual(["a/b", "c/d"]);
  });

  it("lets GITCORTEX_REPOS override the file", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gc-"));
    const file = path.join(dir, "gitcortex.config.json");
    writeFileSync(file, JSON.stringify({ repos: ["a/b"], staleDays: 7 }));
    const c = loadConfig(file, { GITCORTEX_REPOS: " x/y , z/w " });
    expect(c.repos).toEqual(["x/y", "z/w"]);
    expect(c.staleDays).toBe(7);
  });

  it("saveConfig keeps existing keys and refuses invalid data", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gc-"));
    const file = path.join(dir, "gitcortex.config.json");
    writeFileSync(file, JSON.stringify({ staleDays: 30 }));
    saveConfig({ repos: ["me/repo"] }, file);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ staleDays: 30, repos: ["me/repo"] });
    expect(() => saveConfig({ repos: ["bad"] }, file)).toThrow(ConfigError);
  });
});
