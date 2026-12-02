export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(iso)) + " UTC";
}

export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
}

export function plural(n: number, word: string, pluralWord = `${word}s`): string {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

export function scoreTone(score: number): "good" | "ok" | "bad" {
  return score >= 90 ? "good" : score >= 60 ? "ok" : "bad";
}

// A small subset of well-known language colours for the language bar.
const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Java: "#b07219",
  Kotlin: "#A97BFF",
  Swift: "#F05138",
  Go: "#00ADD8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4F5D95",
  "C#": "#178600",
  "C++": "#f34b7d",
  C: "#555555",
  Dart: "#00B4AB",
  HTML: "#e34c26",
  CSS: "#663399",
  SCSS: "#c6538c",
  Shell: "#89e051",
  Dockerfile: "#384d54",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  "Jupyter Notebook": "#DA5B0B",
  MDX: "#fcb32c",
};
const FALLBACK = ["#8b5cf6", "#14b8a6", "#f59e0b", "#ec4899", "#64748b", "#84cc16"];

export function languageColor(name: string, index: number): string {
  return LANGUAGE_COLORS[name] ?? FALLBACK[index % FALLBACK.length] ?? "#64748b";
}
