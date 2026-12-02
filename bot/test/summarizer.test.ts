import { describe, expect, it } from "vitest";
import { firstSentences, isTemplateReadme, readmeParagraphs, summarize } from "../src/summarizer.js";

const readme = `<p align="center"><img src="logo.png"></p>

# Rocket Notes

[![CI](https://img.shields.io/badge/ci-passing-green)](https://x) ![stars](https://img.shields.io/x)

**Rocket Notes** is a [fast](https://example.com), offline-first note-taking app for teams. It syncs in real time and works on every device.

## Installation

\`\`\`bash
npm install rocket-notes
\`\`\`
`;

describe("readmeParagraphs", () => {
  it("strips badges, html, links and code to find prose", () => {
    const [first] = readmeParagraphs(readme);
    expect(first).toBe(
      "Rocket Notes is a fast, offline-first note-taking app for teams. It syncs in real time and works on every device.",
    );
  });
});

describe("firstSentences", () => {
  it("returns the requested number of sentences", () => {
    expect(firstSentences("One. Two! Three?", 2)).toBe("One. Two!");
  });
  it("does not split inside names like Next.js or abbreviations", () => {
    expect(firstSentences("This is a Next.js app, e.g. for v1.2 users. Second sentence.", 1)).toBe(
      "This is a Next.js app, e.g. for v1.2 users.",
    );
  });
});

describe("template READMEs", () => {
  const nextTemplate =
    "This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).\n\n## Getting Started\n\nOpen http://localhost:3000 with your browser to see the result and start editing.";

  it("are detected", () => {
    expect(isTemplateReadme(nextTemplate)).toBe(true);
    expect(isTemplateReadme("# My app\n\nA real description of a real project.")).toBe(false);
  });

  it("are ignored in summaries", () => {
    const s = summarize({
      name: "site",
      description: null,
      topics: [],
      readme: nextTemplate,
      languages: [{ name: "TypeScript", bytes: 1, percent: 100 }],
      stack: [{ name: "Next.js", category: "framework", source: "package.json" }],
    });
    expect(s).toBe("Built with TypeScript and Next.js.");
  });
});

describe("summarize", () => {
  const stack = [{ name: "React", category: "framework" as const, source: "package.json" }];
  const languages = [{ name: "TypeScript", bytes: 900, percent: 90 }];

  it("combines description, README lead and tech stack", () => {
    const s = summarize({ name: "rocket", description: "Team notes app", topics: [], readme, languages, stack });
    expect(s).toBe(
      "Team notes app. Rocket Notes is a fast, offline-first note-taking app for teams. Built with TypeScript and React.",
    );
  });

  it("uses two README sentences when there's no description", () => {
    const s = summarize({ name: "rocket", description: null, topics: [], readme, languages: [], stack: [] });
    expect(s).toContain("works on every device.");
  });

  it("does not repeat the description", () => {
    const s = summarize({
      name: "x",
      description: "A tiny CLI that converts CSV files to JSON",
      topics: [],
      readme: "# x\n\nA tiny CLI that converts CSV files to JSON.",
      languages: [],
      stack: [],
    });
    expect(s).toBe("A tiny CLI that converts CSV files to JSON.");
  });

  it("explains what to do when there is nothing to summarise", () => {
    expect(summarize({ name: "blank", description: null, topics: [], readme: null, languages: [], stack: [] })).toMatch(
      /no description or README/,
    );
  });
});
