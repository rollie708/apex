"use client";

import { formatDuration, formatNumber, pad2 } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { RANKS, rankFor, type RankName } from "@/lib/ranks";
import { cn } from "@/lib/utils";

/** A peak that fills as the rank climbs. */
export function RankGlyph({ level, className }: { level: number; className?: string }) {
  const fill = (level + 1) / RANKS.length;
  const id = `rank-clip-${level}`;
  return (
    <svg viewBox="0 0 16 14" className={cn("size-3.5", className)} aria-hidden>
      <defs>
        <clipPath id={id}>
          <rect x="0" y={14 - 14 * fill} width="16" height={14 * fill} />
        </clipPath>
      </defs>
      <path d="M1 13 L8 1.5 L15 13 Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M1 13 L8 1.5 L15 13 Z" fill="currentColor" clipPath={`url(#${id})`} />
    </svg>
  );
}

export function RankBadge({ name, className, size = "md" }: { name: RankName; className?: string; size?: "sm" | "md" }) {
  const level = RANKS.findIndex((r) => r.name === name);
  const top = level >= 3;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium",
        size === "md" ? "px-2.5 py-1 text-[13px]" : "px-2 py-0.5 text-[12px]",
        top ? "bg-accent-soft text-accent" : "bg-wash text-graphite",
        className,
      )}
    >
      <RankGlyph level={level} />
      {name}
    </span>
  );
}

export function XpProgress({ xp, className }: { xp: number; className?: string }) {
  const rank = rankFor(xp);
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <span className="wide text-2xl font-semibold tabular-nums">{formatNumber(xp)} XP</span>
        <RankBadge name={rank.name} />
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-wash">
        <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${rank.progress * 100}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[13px] text-graphite">
        <span>{rank.name}</span>
        <span className="tabular-nums">{rank.next ? `${formatNumber(rank.toNext)} XP to ${rank.next}` : "Highest rank"}</span>
      </div>
    </div>
  );
}

export function Countdown({ to, className, compact }: { to: number; className?: string; compact?: boolean }) {
  const now = useNow(1000);
  const { d, h, m, s } = formatDuration(now ? to - now : 0);
  if (compact) {
    return (
      <span className={cn("tabular-nums", className)}>
        {now ? `${d}d ${pad2(h)}h ${pad2(m)}m` : "–"}
      </span>
    );
  }
  const parts = [
    { v: d, l: "days" },
    { v: h, l: "hours" },
    { v: m, l: "min" },
    { v: s, l: "sec" },
  ];
  return (
    <div className={cn("flex gap-6 sm:gap-8", className)} role="timer" aria-live="off">
      {parts.map((p) => (
        <div key={p.l}>
          <div className="wide text-figure font-semibold tabular-nums">{now ? pad2(p.v) : "––"}</div>
          <div className="mt-1 text-[13px] opacity-60">{p.l}</div>
        </div>
      ))}
    </div>
  );
}
