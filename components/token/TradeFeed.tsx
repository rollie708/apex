import Link from "next/link";
import { Identity, TokenAvatar } from "@/components/ui/Avatars";
import { Skeleton } from "@/components/ui/primitives";
import { ETH_USD } from "@/lib/config";
import { formatEth, formatTokens, formatUsd, timeAgo } from "@/lib/format";
import type { MarketState, Trade } from "@/lib/market/types";
import { cn } from "@/lib/utils";

/**
 * Trades, newest first. New rows slide in as they arrive (keyed by trade id,
 * so only genuinely new rows animate).
 */
export function TradeFeed({
  trades,
  state,
  showToken = false,
  you,
  emptyText = "No trades yet. The first buy starts the chart.",
}: {
  trades: Trade[];
  state: MarketState;
  showToken?: boolean;
  you?: string;
  emptyText?: string;
}) {
  if (trades.length === 0) {
    return <p className="py-10 text-center text-sm text-mist">{emptyText}</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {trades.map((trade) => {
        const token = state.tokens[trade.tokenId];
        const isYou = Boolean(you && trade.trader.toLowerCase() === you.toLowerCase());
        return (
          <li key={trade.id} className="flex animate-row-in items-center gap-4 py-3.5">
            {showToken && token && (
              <Link href={`/token/${token.id}`} className="shrink-0" aria-label={token.name}>
                <TokenAvatar token={token} size={32} />
              </Link>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2 text-[14px]">
                <Identity
                  address={trade.trader}
                  handle={state.handles[trade.trader.toLowerCase()]}
                  isYou={isYou}
                  size={18}
                  className="text-ink"
                />
                <span className={cn("shrink-0", trade.side === "buy" ? "text-up" : "text-down")}>
                  {trade.side === "buy" ? "bought" : "sold"}
                </span>
                {showToken && token && (
                  <Link href={`/token/${token.id}`} className="truncate font-medium hover:underline">
                    {token.ticker}
                  </Link>
                )}
              </div>
              <div className="mt-0.5 text-[13px] text-mist tabular-nums">
                {formatTokens(trade.tokens)} {token?.ticker ?? "tokens"}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[14px] font-medium tabular-nums">{formatEth(trade.eth)}</div>
              <div className="text-[13px] text-mist tabular-nums">
                {formatUsd(trade.eth * ETH_USD)}, {timeAgo(trade.t)}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function TradeFeedSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 py-3.5">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
