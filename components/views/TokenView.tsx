"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TokenAvatar, Identity } from "@/components/ui/Avatars";
import { Button } from "@/components/ui/Button";
import { PriceChart } from "@/components/ui/Charts";
import { Change, EmptyState, Skeleton } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/Segmented";
import { GraduatedBadge } from "@/components/token/TokenCards";
import { TradeFeed, TradeFeedSkeleton } from "@/components/token/TradeFeed";
import { TradePanel } from "@/components/token/TradePanel";
import { CreatorPanel, CurvePanel, HolderRewardsPanel, RevenuePanel } from "@/components/token/TokenPanels";
import { explorerAddressUrl } from "@/lib/config";
import { formatEth, formatNumber, formatTinyUsd, formatUsd, shortAddress, timeAgo } from "@/lib/format";
import { useWallet } from "@/lib/hooks/useWallet";
import { tradesFor } from "@/lib/market/engine";
import { findToken, profileSummary, viewToken } from "@/lib/market/selectors";
import { useMarket } from "@/lib/market/store";
import type { PricePoint } from "@/lib/market/types";

type Range = "1h" | "24h" | "7d" | "all";
const RANGES: Array<{ value: Range; label: string }> = [
  { value: "1h", label: "1H" },
  { value: "24h", label: "24H" },
  { value: "7d", label: "7D" },
  { value: "all", label: "All" },
];
const RANGE_MS: Record<Range, number> = { "1h": 3600_000, "24h": 86400_000, "7d": 7 * 86400_000, all: Infinity };

function inRange(points: PricePoint[], range: Range) {
  if (range === "all") return points;
  const since = Date.now() - RANGE_MS[range];
  const idx = points.findIndex((p) => p.t >= since);
  if (idx === -1) return points.slice(-2);
  // Keep one point before the window so the line starts at the window's edge.
  return points.slice(Math.max(0, idx - 1));
}

export function TokenView({ address }: { address: string }) {
  const state = useMarket();
  const wallet = useWallet();
  const [range, setRange] = useState<Range>("all");
  const [copied, setCopied] = useState(false);

  const raw = useMemo(() => {
    if (!state) return undefined;
    return findToken(state, address) ?? null;
  }, [state, address]);

  if (!state || raw === undefined) return <TokenSkeleton />;
  if (raw === null) {
    return (
      <div className="container-page py-24">
        <EmptyState
          title={state.status === "error" ? "Couldn't load this token" : "We couldn't find that token"}
          action={<Button href="/launches">Browse launches</Button>}
        >
          {state.status === "error"
            ? "Robinhood Chain didn't respond. The page retries on its own."
            : `No token launched on Apex has the address ${shortAddress(address) || address}. Check the link, or search on the launches page.`}
        </EmptyState>
      </div>
    );
  }

  const token = viewToken(raw);
  const trades = tradesFor(state, token.id, 30);
  const creator = profileSummary(state, token.creator);
  const you = wallet.address?.toLowerCase();
  const held = you ? (state.users[you]?.positions[token.id.toLowerCase()]?.tokens ?? 0) : 0;
  const pending = you ? (state.claimable[you]?.holderEth ?? 0) : 0;
  const points = inRange(token.history, range);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="container-page pt-8 sm:pt-12">
      <Link href="/launches" className="inline-flex items-center gap-1.5 text-[14px] text-graphite hover:text-ink">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
          <path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Launches
      </Link>

      <header className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 items-center gap-5">
          <TokenAvatar token={token} size={76} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="wide truncate text-[34px] font-semibold leading-none tracking-[-0.03em] sm:text-[46px]">{token.name}</h1>
              <span className="text-xl text-graphite">{token.ticker}</span>
              {token.isGraduated && <GraduatedBadge className="self-center" />}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-graphite">
              <span className="inline-flex items-center gap-1.5">
                by <Identity address={token.creator} handle={creator.handle} size={18} className="font-medium text-ink" />
              </span>
              <span>Launched {timeAgo(token.createdAt)} ago</span>
              <button type="button" onClick={copy} className="tabular-nums hover:text-ink" title="Copy token address">
                {copied ? "Copied" : shortAddress(token.id)}
              </button>
              <a href={explorerAddressUrl(token.id)} target="_blank" rel="noreferrer" className="hover:text-ink">
                Explorer
              </a>
              {token.socials.website && (
                <a href={token.socials.website} target="_blank" rel="noreferrer" className="hover:text-ink">
                  Website
                </a>
              )}
              {token.socials.x && (
                <a href={token.socials.x} target="_blank" rel="noreferrer" className="hover:text-ink">
                  X
                </a>
              )}
              {token.socials.telegram && (
                <a href={token.socials.telegram} target="_blank" rel="noreferrer" className="hover:text-ink">
                  Telegram
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="shrink-0 lg:text-right">
          <div className="text-[13px] text-graphite">Market cap</div>
          <div className="wide mt-1 text-[44px] font-semibold leading-none tabular-nums tracking-[-0.03em] sm:text-[54px]">
            {formatUsd(token.mcapUsd)}
          </div>
          <div className="mt-2 text-[14px] tabular-nums">
            <span className="text-graphite">{formatTinyUsd(token.priceUsd)}</span> <Change value={token.change24h} /> <span className="text-mist">24h</span>
          </div>
        </div>
      </header>

      {token.description && <p className="mt-8 max-w-2xl text-[17px] leading-relaxed text-graphite">{token.description}</p>}

      <div className="mt-12 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        {/* Chart and key numbers */}
        <section className="min-w-0 rounded-panel border border-line bg-surface p-6 sm:p-8 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Price</h2>
            <Segmented label="Chart range" size="sm" options={RANGES} value={range} onChange={setRange} />
          </div>
          <PriceChart points={points} className="mt-6" />
          <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-line pt-6 sm:grid-cols-4">
            <div>
              <dt className="text-[13px] text-graphite">Holders</dt>
              <dd className="wide mt-1 text-xl font-semibold tabular-nums">{formatNumber(token.holders)}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-graphite">24h volume</dt>
              <dd className="wide mt-1 text-xl font-semibold tabular-nums">{formatEth(token.volume24hEth)}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-graphite">Trades</dt>
              <dd className="wide mt-1 text-xl font-semibold tabular-nums">{formatNumber(token.trades)}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-graphite">Creator earned</dt>
              <dd className="wide mt-1 text-xl font-semibold tabular-nums">{formatEth(token.creatorEarnedEth)}</dd>
            </div>
          </dl>
        </section>

        {/* Trade panel: second on mobile, sticky in the right column on desktop */}
        <aside className="lg:col-start-2 lg:row-span-5 lg:row-start-1 lg:self-stretch">
          <div className="lg:sticky lg:top-24">
            <TradePanel token={token} heldTokens={held} />
          </div>
        </aside>

        <div className="lg:col-start-1">
          <CurvePanel token={token} />
        </div>
        <div className="lg:col-start-1">
          <RevenuePanel token={token} />
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:col-start-1">
          <HolderRewardsPanel token={token} heldTokens={held} pendingEth={pending} />
          <CreatorPanel token={token} profile={creator} />
        </div>
        <section className="rounded-panel border border-line bg-surface p-6 sm:p-8 lg:col-start-1">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Trades</h2>
            <span className="inline-flex items-center gap-2 text-[13px] text-graphite">
              <span className="size-2 animate-pulse-dot rounded-full bg-up" aria-hidden />
              Live
            </span>
          </div>
          <div className="mt-2">
            <TradeFeed trades={trades} state={state} you={wallet.address} />
          </div>
        </section>
      </div>
    </div>
  );
}

function TokenSkeleton() {
  return (
    <div className="container-page pt-8 sm:pt-12" aria-busy>
      <Skeleton className="h-4 w-20" />
      <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-5">
          <Skeleton className="size-[76px] rounded-[30%]" />
          <div className="space-y-3">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-14 w-48" />
      </div>
      <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-8">
          <div className="rounded-panel border border-line bg-surface p-8">
            <Skeleton className="h-[320px] w-full" />
          </div>
          <div className="rounded-panel border border-line bg-surface p-8">
            <TradeFeedSkeleton />
          </div>
        </div>
        <div className="rounded-panel border border-line bg-surface p-6">
          <Skeleton className="h-10 w-full rounded-full" />
          <Skeleton className="mt-5 h-24 w-full" />
          <Skeleton className="mt-5 h-12 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
