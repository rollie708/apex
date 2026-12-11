"use client";

import { useId, useMemo, useState, type PointerEvent } from "react";
import { ETH_USD } from "@/lib/config";
import { formatDate, formatEth, formatTinyUsd, formatUsd } from "@/lib/format";
import { useElementWidth } from "@/lib/hooks/useElementWidth";
import type { PricePoint } from "@/lib/market/types";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ Sparkline */

export function Sparkline({
  points,
  width = 112,
  height = 36,
  className,
}: {
  points: PricePoint[];
  width?: number;
  height?: number;
  className?: string;
}) {
  const path = useMemo(() => {
    const sample = points.length > 48 ? points.filter((_, i) => i % Math.ceil(points.length / 48) === 0 || i === points.length - 1) : points;
    if (sample.length < 2) return "";
    let min = Infinity;
    let max = -Infinity;
    for (const p of sample) {
      min = Math.min(min, p.p);
      max = Math.max(max, p.p);
    }
    const span = max - min || max || 1;
    const t0 = sample[0].t;
    const t1 = sample[sample.length - 1].t;
    // Brand-new tokens have trades milliseconds apart; space those evenly.
    const byIndex = t1 - t0 < 60_000;
    return sample
      .map((p, i) => {
        const f = byIndex ? i / (sample.length - 1) : (p.t - t0) / (t1 - t0 || 1);
        const x = f * (width - 2) + 1;
        const y = height - 3 - ((p.p - min) / span) * (height - 6);
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  }, [points, width, height]);

  const up = points.length > 1 && points[points.length - 1].p >= points[0].p;
  if (!path) return <div style={{ width, height }} className={className} />;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden>
      <path d={path} fill="none" stroke={up ? "var(--color-up)" : "var(--color-down)"} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ Price chart */

function niceTicks(min: number, max: number, count = 4) {
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) ticks.push(min + ((max - min) * i) / count);
  return ticks;
}

export function PriceChart({ points, height = 320, className }: { points: PricePoint[]; height?: number; className?: string }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(720);
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();
  const padRight = 76;
  const padBottom = 28;
  const padTop = 12;
  const plotW = Math.max(10, width - padRight);
  const plotH = height - padBottom - padTop;

  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    let min = Infinity;
    let max = -Infinity;
    for (const p of points) {
      min = Math.min(min, p.p);
      max = Math.max(max, p.p);
    }
    const pad = (max - min) * 0.12 || max * 0.05;
    const lo = Math.max(0, min - pad);
    const hi = max + pad;
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * plotW;
    const y = (p: number) => padTop + plotH - ((p - lo) / (hi - lo || 1)) * plotH;
    const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)} ${y(p.p).toFixed(1)}`).join(" ");
    const area = `${line} L${x(t1).toFixed(1)} ${padTop + plotH} L0 ${padTop + plotH} Z`;
    return { lo, hi, t0, t1, x, y, line, area };
  }, [points, plotW, plotH]);

  if (!geometry) {
    return (
      <div ref={ref} style={{ height }} className={cn("grid place-items-center text-sm text-mist", className)}>
        The chart starts after the first trade.
      </div>
    );
  }

  const { lo, hi, t0, t1, x, y, line, area } = geometry;
  const ticks = niceTicks(lo, hi, 4);
  const span = t1 - t0;
  const timeLabel = (t: number) =>
    span < 36 * 3600_000
      ? new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      : formatDate(t);

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const target = t0 + (px / plotW) * span;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = Math.abs(points[i].t - target);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    setHover(best);
  };

  const hp = hover !== null ? points[hover] : null;
  const last = points[points.length - 1];

  return (
    <div ref={ref} className={cn("relative", className)} style={{ height }}>
      <svg width={width} height={height} className="block overflow-visible" role="img" aria-label="Price chart">
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick, i) => (
          <g key={i}>
            <line x1={0} x2={plotW} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeDasharray={i === 0 ? undefined : "2 4"} />
            <text x={plotW + 12} y={y(tick) + 4} className="fill-mist text-[11px] tabular-nums">
              {formatTinyUsd(tick * ETH_USD)}
            </text>
          </g>
        ))}
        {[0.08, 0.5, 0.92].map((f) => (
          <text key={f} x={plotW * f} y={height - 6} textAnchor="middle" className="fill-mist text-[11px]">
            {timeLabel(t0 + span * f)}
          </text>
        ))}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(last.t)} cy={y(last.p)} r="4" fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth="2" />
        {hp && (
          <g pointerEvents="none">
            <line x1={x(hp.t)} x2={x(hp.t)} y1={padTop} y2={padTop + plotH} stroke="var(--color-ink)" strokeOpacity="0.25" />
            <circle cx={x(hp.t)} cy={y(hp.p)} r="5" fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth="2" />
          </g>
        )}
        <rect
          x={0}
          y={0}
          width={plotW}
          height={height - padBottom}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hp && (
        <div
          className="pointer-events-none absolute top-2 rounded-xl border border-line bg-surface px-3 py-2 text-[13px] shadow-lift"
          style={{ left: Math.min(Math.max(0, x(hp.t) - 70), plotW - 140) }}
        >
          <div className="font-semibold tabular-nums">{formatTinyUsd(hp.p * ETH_USD)}</div>
          <div className="text-mist">
            {new Date(hp.t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Bar chart */

export function EarningsBars({
  series,
  height = 180,
}: {
  series: Array<{ day: string; t: number; eth: number }>;
  height?: number;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>(600);
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...series.map((s) => s.eth), 0);
  const padBottom = 26;
  const plotH = height - padBottom;
  const gap = 2;
  const barW = Math.max(2, (width - gap * (series.length - 1)) / series.length);

  if (max <= 0) {
    return (
      <div ref={ref} style={{ height }} className="grid place-items-center rounded-card bg-paper text-sm text-mist">
        Daily earnings appear here once your tokens trade.
      </div>
    );
  }

  const hs = hover !== null ? series[hover] : null;

  return (
    <div ref={ref} className="relative" style={{ height }}>
      <svg width={width} height={height} className="block" role="img" aria-label="Daily creator earnings, last 30 days">
        <line x1={0} x2={width} y1={plotH} y2={plotH} stroke="var(--color-line)" />
        {series.map((s, i) => {
          const h = s.eth > 0 ? Math.max(3, (s.eth / max) * (plotH - 8)) : 0;
          const x = i * (barW + gap);
          return (
            <g key={s.day}>
              <path
                d={roundedTopBar(x, plotH - h, barW, h, Math.min(4, barW / 2))}
                fill="var(--color-accent)"
                opacity={hover === null || hover === i ? 1 : 0.35}
              />
              <rect
                x={x - gap / 2}
                y={0}
                width={barW + gap}
                height={plotH}
                fill="transparent"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
              />
            </g>
          );
        })}
        {[0, Math.floor(series.length / 2), series.length - 1].map((i) => (
          <text
            key={i}
            x={i * (barW + gap) + barW / 2}
            y={height - 6}
            textAnchor={i === 0 ? "start" : i === series.length - 1 ? "end" : "middle"}
            className="fill-mist text-[11px]"
          >
            {formatDate(series[i].t)}
          </text>
        ))}
      </svg>
      {hs && hover !== null && (
        <div
          className="pointer-events-none absolute -top-2 rounded-xl border border-line bg-surface px-3 py-2 text-[13px] shadow-lift"
          style={{ left: Math.min(Math.max(0, hover * (barW + gap) - 50), width - 130) }}
        >
          <div className="font-semibold tabular-nums">
            {formatEth(hs.eth)} <span className="font-normal text-mist">({formatUsd(hs.eth * ETH_USD)})</span>
          </div>
          <div className="text-mist">{formatDate(hs.t)}</div>
        </div>
      )}
    </div>
  );
}

function roundedTopBar(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return "";
  const rr = Math.min(r, h);
  return `M${x} ${y + h} L${x} ${y + rr} Q${x} ${y} ${x + rr} ${y} L${x + w - rr} ${y} Q${x + w} ${y} ${x + w} ${y + rr} L${x + w} ${y + h} Z`;
}

/* ------------------------------------------------------------------ Revenue split */

const SPLIT_PARTS = [
  { key: "creator", label: "Creator", color: "var(--color-creator)" },
  { key: "holders", label: "Holders", color: "var(--color-holders)" },
  { key: "protocol", label: "Protocol", color: "var(--color-protocol)" },
] as const;

export function SplitBar({
  split,
  amounts,
  size = "md",
}: {
  split: { creator: number; holders: number; protocol: number };
  amounts?: { creator: number; holders: number; protocol: number };
  size?: "sm" | "md";
}) {
  return (
    <div>
      <div className={cn("flex w-full gap-0.5 overflow-hidden rounded-full", size === "md" ? "h-3" : "h-2")}>
        {SPLIT_PARTS.map((part) =>
          split[part.key] > 0 ? (
            <div
              key={part.key}
              className="h-full transition-[flex-grow] duration-500 first:rounded-l-full last:rounded-r-full"
              style={{ flexGrow: split[part.key], flexBasis: 0, background: part.color }}
            />
          ) : null,
        )}
      </div>
      <dl className={cn("grid grid-cols-3 gap-4", size === "md" ? "mt-5" : "mt-3")}>
        {SPLIT_PARTS.map((part) => (
          <div key={part.key} className="min-w-0">
            <dt className="flex items-center gap-2 text-[13px] text-graphite">
              <span className="size-2 shrink-0 rounded-full" style={{ background: part.color }} />
              {part.label}
            </dt>
            <dd className={cn("wide mt-1 font-semibold tabular-nums", size === "md" ? "text-xl" : "text-base")}>
              {split[part.key]}%
            </dd>
            {amounts && <dd className="mt-0.5 text-[13px] text-mist tabular-nums">{formatEth(amounts[part.key])} paid</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}
