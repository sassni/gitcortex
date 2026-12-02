import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export const IssueIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
  </svg>
);
export const PullIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M6 8.5v7M18 15.5V9a3 3 0 0 0-3-3h-4m0 0 2.5-2.5M11 6l2.5 2.5" />
  </svg>
);
export const CheckIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const CrossIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M7 7l10 10M17 7 7 17" />
  </svg>
);
export const ExternalIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M14 5h5v5M19 5l-8 8M12 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />
  </svg>
);
export const SunIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
export const MoonIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </svg>
);
export const MonitorIcon = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
);
export const LockIcon = (p: P) => (
  <svg {...base} {...p}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
export const ArrowIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5 12h14m-5-5 5 5-5 5" />
  </svg>
);
export const ChevronDownIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);
export const SearchIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
export const GridIcon = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
  </svg>
);
export const InboxIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 13h5l1.5 3h5L16 13h5" />
    <path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z" />
  </svg>
);
export const BulbIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3Z" />
  </svg>
);

/** Official GitHub mark (from GitHub's MIT-licensed Octicons). Used only to link to the GitHub repo. */
export const GitHubMark = (p: P) => (
  <svg width={16} height={16} viewBox="0 0 16 16" fill="currentColor" aria-hidden {...p}>
    <path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656" />
  </svg>
);

/**
 * GitCortex mark (original artwork): a cat head split down the middle - one half organic,
 * one half AI circuitry with a neural-node eye - on a round GitHub-dark badge.
 */
const HEAD =
  "M32 51 C22 51 13.5 45.5 13.5 36 L13.5 27.5 C13.5 24.5 14.3 21.8 15.6 19.6 L17.5 11.5 L26 18.8 C28 18.3 30 18 32 18 C34 18 36 18.3 38 18.8 L46.5 11.5 L48.4 19.6 C49.7 21.8 50.5 24.5 50.5 27.5 L50.5 36 C50.5 45.5 42 51 32 51 Z";

export const Logo = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
    <defs>
      <linearGradient id="gcx-tile" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2d333b" />
        <stop offset="1" stopColor="#0d1117" />
      </linearGradient>
      <linearGradient id="gcx-ai" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#a78bfa" />
        <stop offset="1" stopColor="#2dd4bf" />
      </linearGradient>
      <clipPath id="gcx-left">
        <rect x="0" y="0" width="32" height="64" />
      </clipPath>
      <clipPath id="gcx-right">
        <rect x="32" y="0" width="32" height="64" />
      </clipPath>
    </defs>
    <circle cx="32" cy="32" r="31" fill="url(#gcx-tile)" stroke="rgb(255 255 255 / 0.12)" strokeWidth="2" />
    {/* organic half */}
    <path d={HEAD} fill="#fff" clipPath="url(#gcx-left)" />
    <ellipse cx="24.5" cy="32.5" rx="2.4" ry="3.3" fill="#0d1117" />
    <path d="M29.6 40.2 L32 42 V40.4 Z" fill="#0d1117" />
    {/* AI half */}
    <path d={HEAD} fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" clipPath="url(#gcx-right)" />
    <g fill="none" stroke="url(#gcx-ai)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M32 25 H37 L40 22" />
      <path d="M32 46 H37.5 L41 42.5" />
      <path d="M43.4 33 H46.5" />
    </g>
    <g fill="url(#gcx-ai)">
      <circle cx="40.6" cy="21.4" r="1.6" />
      <circle cx="41.6" cy="41.9" r="1.6" />
      <circle cx="47.5" cy="33" r="1.3" />
    </g>
    <circle cx="39.5" cy="32.5" r="5.2" fill="url(#gcx-ai)" opacity="0.28" />
    <circle cx="39.5" cy="32.5" r="3.1" fill="url(#gcx-ai)" />
    <circle cx="39.5" cy="32.5" r="1" fill="#fff" />
    <path d="M34.4 40.2 L32 42 V40.4 Z" fill="url(#gcx-ai)" />
  </svg>
);
