"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useElementSize } from "@/lib/hooks/useElementWidth";
import { curveHeight, curvePath } from "@/components/token/curveGeometry";
import { TokenAvatar } from "@/components/ui/Avatars";
import { GRADUATION_ETH, marketCapUsd } from "@/lib/market/curve";
import type { TokenView } from "@/lib/market/selectors";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
  The bonding curve, drawn across the page. Live tokens sit at their place on
  it and drift as they trade. Everything is laid out in percentages of the box
  so the SVG (stretched) and the HTML markers (not stretched) line up.
*/

const X0 = 2; // % where the curve starts
const X1 = 80; // % where the curve ends (graduation)
const Y_BOTTOM = 95; // %
const Y_TOP = 14; // %

function position(progress: number) {
  return {
    left: X0 + (X1 - X0) * progress,
    top: Y_BOTTOM - (Y_BOTTOM - Y_TOP) * curveHeight(progress),
  };
}

export function HeroCurve({ tokens, graduated }: { tokens: TokenView[] | null; graduated: TokenView[] }) {
  const [boxRef, { width: w, height: h }] = useElementSize<HTMLDivElement>(1200, 480);
  const px = (pct: number) => (pct / 100) * w;
  const py = (pct: number) => (pct / 100) * h;
  const line = useMemo(
    () => curvePath({ x0: (X0 / 100) * w, x1: (X1 / 100) * w, yBottom: (Y_BOTTOM / 100) * h, yTop: (Y_TOP / 100) * h }),
    [w, h],
  );
  const area = `${line} L${px(X1)} ${py(Y_BOTTOM)} L${px(X0)} ${py(Y_BOTTOM)} Z`;
  const labelled = useMemo(() => {
    if (!tokens) return new Set<string>();
    // Label a few, spaced apart so the labels don't collide.
    const picked: TokenView[] = [];
    for (const t of [...tokens].filter((t) => t.progress < 0.86).sort((a, b) => b.heat - a.heat)) {
      if (picked.every((p) => Math.abs(p.progress - t.progress) > 0.12)) picked.push(t);
      if (picked.length >= 4) break;
    }
    return new Set(picked.map((t) => t.id));
  }, [tokens]);

  const summit = position(1);

  return (
    <div className="relative">
      <div ref={boxRef} className="relative aspect-[5/4] w-full sm:aspect-[2/1] lg:aspect-[5/2]">
        <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={px(X0)} x2={w} y1={py(Y_BOTTOM - (Y_BOTTOM - Y_TOP) * f)} y2={py(Y_BOTTOM - (Y_BOTTOM - Y_TOP) * f)} stroke="var(--color-line)" strokeDasharray="3 6" />
          ))}
          <line x1={0} x2={w} y1={py(Y_BOTTOM)} y2={py(Y_BOTTOM)} stroke="var(--color-line-strong)" />
          <path d={area} fill="var(--color-accent)" fillOpacity="0.05" className="animate-rise" style={{ animationDelay: "0.9s" }} />
          {/* After graduation: the Uniswap pool. */}
          <path
            d={`M${px(X1)} ${py(summit.top)} C ${px(X1 + 6)} ${py(summit.top - 3.5)}, ${px(X1 + 12)} ${py(summit.top - 5.5)}, ${w} ${py(summit.top - 7.5)}`}
            fill="none"
            stroke="var(--color-ink)"
            strokeOpacity="0.5"
            strokeWidth="2"
            strokeDasharray="1 7"
            strokeLinecap="round"
          />
          <line x1={px(X1)} x2={px(X1)} y1={py(summit.top)} y2={py(Y_BOTTOM)} stroke="var(--color-ink)" strokeOpacity="0.18" strokeDasharray="4 5" />
          <path
            d={line}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            className="animate-draw"
          />
        </svg>

        {/* Summit marker */}
        <div className="absolute" style={{ left: `${summit.left}%`, top: `${summit.top}%` }}>
          <span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-ink" />
          <div className="absolute bottom-4 left-0 -translate-x-1/2 animate-rise whitespace-nowrap text-center" style={{ animationDelay: "1.3s" }}>
            <div className="text-[13px] font-semibold">Graduation</div>
            <div className="text-[12px] text-graphite tabular-nums">{GRADUATION_ETH.toFixed(2)} ETH raised</div>
          </div>
        </div>

        {/* Graduated tokens rest on the pool line */}
        {graduated.length > 0 && (
        <div
          className="absolute hidden -translate-y-full animate-rise items-center gap-2 pb-6 lg:flex"
          style={{ left: `${summit.left + 7.5}%`, top: `${summit.top - 3}%`, animationDelay: "1.5s" }}
        >
          <div className="flex -space-x-2">
            {graduated.slice(0, 3).map((t) => (
              <Link key={t.id} href={`/token/${t.id}`} className="rounded-[30%] ring-2 ring-paper" title={`${t.name}, ${formatUsd(t.mcapUsd)}`}>
                <TokenAvatar token={t} size={28} />
              </Link>
            ))}
          </div>
          <div className="whitespace-nowrap text-[12px] leading-tight text-graphite">
            <div className="font-medium text-ink">Uniswap pool</div>
            <div>LP locked forever</div>
          </div>
        </div>
        )}

        {/* Live tokens on the curve */}
        {tokens?.map((t, i) => {
          const pos = position(t.progress);
          const showLabel = labelled.has(t.id);
          return (
            <Link
              key={t.id}
              href={`/token/${t.id}`}
              className={cn(
                "group absolute -translate-x-1/2 -translate-y-1/2 animate-rise transition-[left,top] duration-[1200ms] ease-out hover:z-30",
                showLabel ? "z-20" : "z-10",
              )}
              style={{ left: `${pos.left}%`, top: `${pos.top}%`, animationDelay: `${1 + i * 0.05}s` }}
              aria-label={`${t.name}, ${Math.round(t.progress * 100)}% to graduation`}
            >
              <span className="block rounded-[30%] shadow-lift ring-2 ring-surface transition-transform duration-200 group-hover:scale-110">
                <TokenAvatar token={t} size={26} />
              </span>
              <span
                className={cn(
                  "pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] shadow-lift transition-opacity duration-200",
                  showLabel ? "opacity-100 max-sm:opacity-0 group-hover:opacity-100" : "opacity-0 group-hover:opacity-100",
                )}
              >
                <span className="font-semibold">{t.ticker}</span>{" "}
                <span className="tabular-nums text-graphite">{formatUsd(t.mcapUsd)}</span>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="relative mt-3 h-10 text-[12px] text-graphite">
        <div className="absolute" style={{ left: `${X0}%` }}>
          <div className="font-medium text-ink">Launch</div>
          <div className="tabular-nums">{formatUsd(marketCapUsd(0))} market cap</div>
        </div>
        <div className="absolute hidden -translate-x-1/2 text-center sm:block" style={{ left: `${(X0 + X1) / 2}%` }}>
          <div className="font-medium text-ink">Price rises with every buy</div>
          <div>800M tokens on the curve</div>
        </div>
        <div className="absolute -translate-x-1/2 text-center" style={{ left: `${X1}%` }}>
          <div className="font-medium text-ink">{formatUsd(marketCapUsd(GRADUATION_ETH))}</div>
          <div>at graduation</div>
        </div>
      </div>
    </div>
  );
}
