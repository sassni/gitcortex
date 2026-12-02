import type { Badge, LanguageShare, Severity, StackEntry } from "../../bot/src/types";
import { languageColor, scoreTone } from "../lib/format";

type Tone = "default" | "warn" | "info" | "danger" | "good";
const TONE_TEXT: Record<Tone, string> = {
  default: "text-fg",
  warn: "text-warn",
  info: "text-info",
  danger: "text-bad",
  good: "text-good",
};

export function StatTile({ label, value, hint, tone = "default" }: { label: string; value: string | number; hint?: string; tone?: Tone }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium tracking-wide text-muted uppercase">{label}</div>
      <div className={`mt-1 text-3xl font-semibold tracking-tight tabular-nums ${TONE_TEXT[tone]}`}>{value}</div>
      {hint ? <div className="mt-1 text-xs text-muted">{hint}</div> : null}
    </div>
  );
}

const RING_STROKE = { good: "stroke-good", ok: "stroke-warn", bad: "stroke-bad" } as const;
const RING_TEXT = { good: "text-good", ok: "text-warn", bad: "text-bad" } as const;

export function ScoreRing({ score, grade, size = 64 }: { score: number; grade?: string; size?: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const tone = scoreTone(score);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Health score ${score} out of 100${grade ? `, grade ${grade}` : ""}`}>
      <svg viewBox="0 0 64 64" width={size} height={size} className="-rotate-90">
        <circle cx="32" cy="32" r={r} strokeWidth="6" fill="none" className="stroke-line" />
        <circle cx="32" cy="32" r={r} strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (score / 100) * c} className={RING_STROKE[tone]} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`font-semibold tabular-nums ${RING_TEXT[tone]}`} style={{ fontSize: size * 0.28 }}>{score}</span>
        {grade && size >= 64 ? <span className="mt-0.5 text-[10px] font-medium text-subtle">{grade}</span> : null}
      </div>
    </div>
  );
}

const BADGE_STYLE: Record<Badge, { label: string; cls: string }> = {
  stale: { label: "Stale", cls: "chip-warn" },
  "needs-review": { label: "Needs review", cls: "chip-info" },
  priority: { label: "Priority", cls: "chip-bad" },
  draft: { label: "Draft", cls: "chip-muted" },
};

export function BadgeChip({ badge }: { badge: Badge }) {
  const s = BADGE_STYLE[badge];
  return <span className={`chip ${s.cls}`}>{s.label}</span>;
}

export const BADGE_LABELS: Record<Badge, string> = Object.fromEntries(Object.entries(BADGE_STYLE).map(([k, v]) => [k, v.label])) as Record<Badge, string>;

const SEVERITY_STYLE: Record<Severity, string> = { high: "chip-bad", medium: "chip-warn", low: "chip-muted" };

export function SeverityChip({ severity }: { severity: Severity }) {
  return <span className={`chip capitalize ${SEVERITY_STYLE[severity]}`}>{severity}</span>;
}

export function StackChips({ stack, limit }: { stack: StackEntry[]; limit?: number }) {
  const shown = limit ? stack.slice(0, limit) : stack;
  const rest = limit ? stack.length - shown.length : 0;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Tech stack">
      {shown.map((s) => (
        <li key={s.name} title={`${s.category} · detected from ${s.source}`} className="chip chip-neutral">
          {s.name}
        </li>
      ))}
      {rest > 0 ? <li className="chip text-subtle">+{rest} more</li> : null}
    </ul>
  );
}

export function LanguageBar({ languages, showLegend = true }: { languages: LanguageShare[]; showLegend?: boolean }) {
  if (languages.length === 0) return <p className="text-sm text-muted">No language data.</p>;
  return (
    <div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={languages.map((l) => `${l.name} ${l.percent}%`).join(", ")}>
        {languages.map((l, i) => (
          <span key={l.name} style={{ width: `${l.percent}%`, backgroundColor: languageColor(l.name, i) }} className="h-full min-w-[3px] first:rounded-l-full last:rounded-r-full" />
        ))}
      </div>
      {showLegend ? (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
          {languages.slice(0, 8).map((l, i) => (
            <li key={l.name} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: languageColor(l.name, i) }} />
              <span className="font-medium">{l.name}</span>
              <span className="text-subtle tabular-nums">{l.percent}%</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="text-xl font-semibold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <header>
      {eyebrow ? <p className="text-sm font-medium text-accent">{eyebrow}</p> : null}
      <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-[2.5rem] sm:leading-tight">{title}</h1>
      {children ? <div className="mt-2 max-w-3xl text-[17px] leading-relaxed text-muted">{children}</div> : null}
    </header>
  );
}

export function EmptyState() {
  return (
    <div className="card mx-auto max-w-2xl p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">No scan data yet</h1>
      <p className="mt-2 text-muted">
        GitCortex only scans repositories you explicitly connect. Connect a few repos and run a scan, and this dashboard fills in automatically.
      </p>
      <pre className="mt-6 overflow-x-auto rounded-xl bg-[#1d1d1f] p-4 text-left font-mono text-sm leading-relaxed text-zinc-100 dark:bg-zinc-950">
        <code>{`cp .env.example .env      # add your fine-grained token
npm run connect           # pick repositories
npm run scan              # dry run → data/report.json
npm run dev               # refresh this page`}</code>
      </pre>
    </div>
  );
}
