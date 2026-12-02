"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BulbIcon, GridIcon, InboxIcon } from "./icons";

export function Nav({ triageCount, insightCount }: { triageCount?: number; insightCount?: number }) {
  const pathname = usePathname();
  const links = [
    { href: "/", label: "Overview", icon: GridIcon },
    { href: "/triage/", label: "Triage", icon: InboxIcon, count: triageCount },
    { href: "/insights/", label: "Insights", icon: BulbIcon, count: insightCount },
  ];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, "")));

  return (
    <nav aria-label="Main" className="flex items-center gap-0.5 rounded-full bg-track p-1">
      {links.map(({ href, label, icon: Icon, count }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-label={label}
            className={`group inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-all duration-200 ${
              active
                ? "bg-raised text-fg shadow-[0_1px_2px_rgba(0,0,0,0.08),0_2px_8px_rgba(0,0,0,0.06)] dark:bg-zinc-700 dark:text-white dark:shadow-none"
                : "text-muted hover:text-fg"
            }`}
          >
            <Icon width={15} height={15} className={active ? "text-accent" : ""} />
            <span className="hidden sm:inline">{label}</span>
            {count ? (
              <span
                className={`hidden min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 tabular-nums md:inline ${
                  active ? "bg-accent-soft text-accent" : "bg-track text-muted"
                }`}
              >
                {count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
