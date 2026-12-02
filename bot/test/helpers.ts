import type { RawItem } from "../src/triage.js";

export const NOW = new Date("2026-12-01T00:00:00Z");

export function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * 86_400_000).toISOString();
}

export function rawItem(overrides: Partial<Omit<RawItem, "labels">> & { labels?: string[] | RawItem["labels"] } = {}): RawItem {
  const { labels, ...rest } = overrides;
  return {
    number: 1,
    title: "Example item",
    url: "https://github.com/acme/app/issues/1",
    createdAt: daysAgo(60),
    updatedAt: daysAgo(1),
    author: { login: "octo" },
    comments: { nodes: [] },
    ...rest,
    labels: Array.isArray(labels) ? { nodes: labels.map((name) => ({ name })) } : (labels ?? { nodes: [] }),
  };
}
