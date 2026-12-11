"use client";

import { useEffect, useMemo, useState } from "react";
import { TokenCard, TokenCardSkeleton, TokenListHeader, TokenRow, TokenRowSkeleton } from "@/components/token/TokenCards";
import { Button } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/Segmented";
import { formatNumber } from "@/lib/format";
import { LAUNCH_FILTERS, listTokens, type LaunchFilter } from "@/lib/market/selectors";
import { useMarket } from "@/lib/market/store";
import { cn } from "@/lib/utils";

const PAGE = 24;

export function LaunchesView() {
  const state = useMarket();
  const [filter, setFilter] = useState<LaunchFilter>("trending");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [limit, setLimit] = useState(PAGE);

  // Pick up ?filter= from the URL (e.g. links from the homepage).
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("filter");
    if (param && LAUNCH_FILTERS.some((f) => f.value === param)) setFilter(param as LaunchFilter);
  }, []);

  useEffect(() => setLimit(PAGE), [filter, query]);

  const list = useMemo(() => (state ? listTokens(state, filter, query) : null), [state, filter, query]);
  const total = state ? Object.keys(state.tokens).length : 0;

  return (
    <div className="container-page pt-14 sm:pt-20">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="wide text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-title">Launches</h1>
          <p className="mt-4 text-[17px] text-graphite">
            {!state ? (
              <Skeleton className="inline-block h-5 w-72 align-middle" />
            ) : total === 0 ? (
              "Every token launched on Apex, updating live."
            ) : (
              `${formatNumber(total)} ${total === 1 ? "token" : "tokens"} on Robinhood Chain, updating live.`
            )}
          </p>
        </div>
        <Button href="/create" size="lg">
          Create a token
        </Button>
      </div>

      <div className="mt-12 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <Segmented label="Sort and filter" options={LAUNCH_FILTERS} value={filter} onChange={setFilter} />
        </div>
        <div className="flex items-center gap-3">
          <label className="relative flex-1 lg:w-72 lg:flex-none">
            <span className="sr-only">Search tokens</span>
            <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-mist" fill="none" aria-hidden>
              <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.7" />
              <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, ticker or creator"
              className="h-11 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-[15px] outline-none transition-colors placeholder:text-mist focus:border-line-strong focus:ring-2 focus:ring-accent/20"
            />
          </label>
          <div className="flex rounded-full bg-wash p-1" role="group" aria-label="Layout">
            {(["list", "grid"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setLayout(mode)}
                aria-pressed={layout === mode}
                aria-label={mode === "list" ? "List view" : "Grid view"}
                className={cn(
                  "grid size-9 place-items-center rounded-full transition-colors",
                  layout === mode ? "bg-surface text-ink shadow-[0_1px_2px_rgb(22_24_29/0.08)]" : "text-graphite hover:text-ink",
                )}
              >
                {mode === "list" ? (
                  <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
                    <path d="M3 4.5h10M3 8h10M3 11.5h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden>
                    <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1.2" />
                    <rect x="9" y="2.5" width="4.5" height="4.5" rx="1.2" />
                    <rect x="2.5" y="9" width="4.5" height="4.5" rx="1.2" />
                    <rect x="9" y="9" width="4.5" height="4.5" rx="1.2" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8">
        {!list ? (
          layout === "list" ? (
            <div>
              <TokenListHeader />
              {Array.from({ length: 8 }, (_, i) => (
                <TokenRowSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <TokenCardSkeleton key={i} />
              ))}
            </div>
          )
        ) : list.length === 0 ? (
          <EmptyState
            title={
              total === 0
                ? state?.status === "error"
                  ? "Couldn't load launches"
                  : "No tokens launched yet"
                : query
                  ? `No tokens match “${query}”`
                  : filter === "graduated"
                    ? "No graduated tokens yet"
                    : "No tokens close to graduating"
            }
            action={
              query && total > 0 ? (
                <Button variant="secondary" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              ) : total === 0 && state?.status !== "error" ? (
                <Button href="/create">Launch the first token</Button>
              ) : undefined
            }
          >
            {total === 0
              ? state?.status === "error"
                ? "Robinhood Chain didn't respond. The page keeps retrying."
                : "Tokens appear here as soon as they launch on Robinhood Chain."
              : query
                ? "Try a ticker, a token name, or a creator's address."
                : filter === "graduated"
                  ? "When a token raises the full amount on its curve, it moves to Uniswap and shows up here."
                  : "Tokens that are at least 40% of the way to graduation show up here."}
          </EmptyState>
        ) : layout === "list" ? (
          <div>
            <TokenListHeader />
            <div className="divide-y divide-line">
              {list.slice(0, limit).map((t) => (
                <TokenRow key={t.id} token={t} handle={state?.handles[t.creator.toLowerCase()]} />
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.slice(0, limit).map((t) => (
              <TokenCard key={t.id} token={t} handle={state?.handles[t.creator.toLowerCase()]} />
            ))}
          </div>
        )}

        {list && list.length > limit && (
          <div className="mt-10 flex justify-center">
            <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
              Show more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
