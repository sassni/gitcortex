import { describe, expect, it, vi } from "vitest";
import {
  STALE_MARKER,
  applyActions,
  classifyItem,
  hasActivityAfterStaleComment,
  renderStaleComment,
  triageStats,
  type TriageRules,
} from "../src/triage.js";
import type { GitHub } from "../src/github.js";
import { NOW, daysAgo, rawItem } from "./helpers.js";

const rules: TriageRules = {
  staleDays: 14,
  staleLabel: "stale",
  exemptLabels: ["pinned", "security"],
  priorityPattern: "priority|p0|critical",
};

describe("classifyItem", () => {
  it("marks items inactive for staleDays or more", () => {
    const item = classifyItem(rawItem({ updatedAt: daysAgo(20) }), "issue", "acme/app", rules, NOW);
    expect(item.daysInactive).toBe(20);
    expect(item.action).toBe("mark-stale");
    expect(item.badges).toContain("stale");
  });

  it("leaves recently active items alone", () => {
    const item = classifyItem(rawItem({ updatedAt: daysAgo(3) }), "issue", "acme/app", rules, NOW);
    expect(item.action).toBeNull();
    expect(item.badges).not.toContain("stale");
  });

  it("never marks exempt items (case-insensitive)", () => {
    const item = classifyItem(rawItem({ updatedAt: daysAgo(90), labels: ["Pinned"] }), "issue", "acme/app", rules, NOW);
    expect(item.action).toBeNull();
  });

  it("does not re-mark items that already have the stale label", () => {
    const item = classifyItem(rawItem({ updatedAt: daysAgo(90), labels: ["stale"] }), "issue", "acme/app", rules, NOW);
    expect(item.action).toBeNull();
    expect(item.badges).toContain("stale");
  });

  it("with staleDays 0 every item is stale", () => {
    const item = classifyItem(rawItem({ updatedAt: daysAgo(0) }), "issue", "acme/app", { ...rules, staleDays: 0 }, NOW);
    expect(item.action).toBe("mark-stale");
  });

  it("un-stales when someone comments after GitCortex's stale comment", () => {
    const item = classifyItem(
      rawItem({
        labels: ["stale"],
        comments: {
          nodes: [
            { body: `old reminder ${STALE_MARKER}`, createdAt: daysAgo(5), author: { login: "bot" } },
            { body: "Still relevant!", createdAt: daysAgo(1), author: { login: "human" } },
          ],
        },
      }),
      "issue",
      "acme/app",
      rules,
      NOW,
    );
    expect(item.action).toBe("unmark-stale");
    expect(item.badges).not.toContain("stale");
  });

  it("never touches anything in archived repos", () => {
    const item = classifyItem(rawItem({ updatedAt: daysAgo(400) }), "issue", "acme/app", rules, NOW, true);
    expect(item.action).toBeNull();
  });

  it("flags PRs that need review, but not drafts or approved PRs", () => {
    const needs = classifyItem(rawItem({ isDraft: false, reviewDecision: null, reviews: { totalCount: 0 } }), "pr", "a/b", rules, NOW);
    const draft = classifyItem(rawItem({ isDraft: true, reviewDecision: null, reviews: { totalCount: 0 } }), "pr", "a/b", rules, NOW);
    const approved = classifyItem(rawItem({ isDraft: false, reviewDecision: "APPROVED", reviews: { totalCount: 1 } }), "pr", "a/b", rules, NOW);
    const required = classifyItem(rawItem({ isDraft: false, reviewDecision: "REVIEW_REQUIRED", reviews: { totalCount: 2 } }), "pr", "a/b", rules, NOW);
    expect(needs.badges).toContain("needs-review");
    expect(draft.badges).toEqual(["draft"]);
    expect(approved.badges).not.toContain("needs-review");
    expect(required.badges).toContain("needs-review");
  });

  it("detects priority labels via the configured pattern", () => {
    const item = classifyItem(rawItem({ labels: ["Priority: High"] }), "issue", "a/b", rules, NOW);
    expect(item.badges).toContain("priority");
  });
});

describe("hasActivityAfterStaleComment", () => {
  it("ignores stale labels added by humans (no marker)", () => {
    expect(hasActivityAfterStaleComment([{ body: "hi", createdAt: daysAgo(1), author: null }])).toBe(false);
  });
  it("is false when GitCortex's comment is the latest", () => {
    expect(hasActivityAfterStaleComment([{ body: `x ${STALE_MARKER}`, createdAt: daysAgo(1), author: null }])).toBe(false);
  });
});

describe("renderStaleComment", () => {
  it("fills placeholders and appends the hidden marker", () => {
    const body = renderStaleComment("Idle {days} days, labelled {label}", 21, "stale");
    expect(body).toContain("Idle 21 days, labelled stale");
    expect(body).toContain(STALE_MARKER);
  });
});

describe("triageStats", () => {
  it("counts issues, PRs and badges", () => {
    const items = [
      classifyItem(rawItem({ updatedAt: daysAgo(30) }), "issue", "a/b", rules, NOW),
      classifyItem(rawItem({ isDraft: false, reviews: { totalCount: 0 } }), "pr", "a/b", rules, NOW),
    ];
    expect(triageStats(items)).toEqual({ openIssues: 1, openPRs: 1, stale: 1, needsReview: 1, priority: 0 });
  });
});

describe("applyActions", () => {
  function fakeGitHub() {
    const notFound = Object.assign(new Error("Not Found"), { status: 404 });
    const rest = {
      issues: {
        getLabel: vi.fn().mockRejectedValue(notFound),
        createLabel: vi.fn().mockResolvedValue({}),
        addLabels: vi.fn().mockResolvedValue({}),
        createComment: vi.fn().mockResolvedValue({}),
        removeLabel: vi.fn().mockResolvedValue({}),
      },
    };
    return { gh: { rest } as unknown as GitHub, rest };
  }
  const cfg = { staleLabel: "stale", staleDays: 14, comment: true, staleComment: "Idle {days}d" };

  it("creates the label once, labels and comments stale items, removes label on un-stale", async () => {
    const { gh, rest } = fakeGitHub();
    const stale1 = classifyItem(rawItem({ number: 1, updatedAt: daysAgo(30) }), "issue", "acme/apply-test", rules, NOW);
    const stale2 = classifyItem(rawItem({ number: 2, updatedAt: daysAgo(40) }), "pr", "acme/apply-test", rules, NOW);
    const fresh = classifyItem(rawItem({ number: 3 }), "issue", "acme/apply-test", rules, NOW);
    const unstale = { ...fresh, number: 4, action: "unmark-stale" as const };

    const res = await applyActions(gh, [stale1, stale2, fresh, unstale], cfg);

    expect(rest.issues.createLabel).toHaveBeenCalledTimes(1);
    expect(rest.issues.addLabels).toHaveBeenCalledTimes(2);
    expect(rest.issues.createComment).toHaveBeenCalledTimes(2);
    expect(rest.issues.createComment.mock.calls[0]?.[0].body).toContain("Idle 30d");
    expect(rest.issues.removeLabel).toHaveBeenCalledWith({ owner: "acme", repo: "apply-test", issue_number: 4, name: "stale" });
    expect(res.marked).toHaveLength(2);
    expect(res.unmarked).toHaveLength(1);
    expect(res.failed).toHaveLength(0);
  });

  it("skips comments when comment=false and records failures without throwing", async () => {
    const { gh, rest } = fakeGitHub();
    rest.issues.addLabels.mockRejectedValueOnce(new Error("403 Forbidden"));
    const a = classifyItem(rawItem({ number: 1, updatedAt: daysAgo(30) }), "issue", "acme/other", rules, NOW);
    const b = classifyItem(rawItem({ number: 2, updatedAt: daysAgo(30) }), "issue", "acme/other", rules, NOW);
    const res = await applyActions(gh, [a, b], { ...cfg, comment: false });
    expect(rest.issues.createComment).not.toHaveBeenCalled();
    expect(res.failed).toHaveLength(1);
    expect(res.marked).toHaveLength(1);
  });
});
