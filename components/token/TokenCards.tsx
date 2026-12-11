import Link from "next/link";
import { Identity, TokenAvatar } from "@/components/ui/Avatars";
import { Sparkline } from "@/components/ui/Charts";
import { Change, ProgressBar, Skeleton } from "@/components/ui/primitives";
import { GRADUATION_ETH } from "@/lib/market/curve";
import type { TokenView } from "@/lib/market/selectors";
import { formatUsd, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export function GraduatedBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-medium text-white", className)}>
      <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden>
        <path d="M1.5 10 L6 2.5 L10.5 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      Graduated
    </span>
  );
}

function CurveCaption({ token }: { token: TokenView }) {
  if (token.isGraduated) return <GraduatedBadge />;
  return (
    <span className="tabular-nums">
      {token.realEth.toFixed(2)} of {GRADUATION_ETH.toFixed(2)} ETH
    </span>
  );
}

export function TokenCard({ token, handle }: { token: TokenView; handle?: string }) {
  return (
    <Link
      href={`/token/${token.id}`}
      className="group flex flex-col rounded-card border border-line bg-surface p-5 transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-lift"
    >
      <div className="flex items-center gap-3">
        <TokenAvatar token={token} size={44} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{token.name}</div>
          <div className="text-[13px] text-graphite">{token.ticker}</div>
        </div>
      </div>
      <div className="mt-7 flex items-baseline justify-between gap-3">
        <div className="wide text-[26px] font-semibold leading-none tabular-nums tracking-tight">{formatUsd(token.mcapUsd)}</div>
        <Change value={token.change24h} className="text-sm" />
      </div>
      <div className="mt-1.5 text-[13px] text-mist">Market cap</div>
      <div className="mt-6">
        <ProgressBar value={token.progress} graduated={token.isGraduated} />
        <div className="mt-2 flex justify-between gap-2 text-[13px] text-graphite">
          <CurveCaption token={token} />
          <span className="tabular-nums">{token.isGraduated ? "LP locked" : `${Math.round(token.progress * 100)}%`}</span>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-[13px] text-graphite">
        <Identity address={token.creator} handle={handle} link={false} size={18} />
        <span className="shrink-0 tabular-nums text-mist">{timeAgo(token.createdAt)} ago</span>
      </div>
    </Link>
  );
}

export function TokenCardSkeleton() {
  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-11 rounded-[30%]" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/4" />
        </div>
      </div>
      <Skeleton className="mt-7 h-7 w-1/2" />
      <Skeleton className="mt-8 h-1.5 w-full" />
      <Skeleton className="mt-8 h-4 w-2/3" />
    </div>
  );
}

const ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 md:grid-cols-[minmax(0,2.4fr)_112px_minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,1.3fr)]";

export function TokenListHeader() {
  return (
    <div className={cn(ROW_GRID, "border-b border-line px-4 pb-3 text-[13px] text-mist")}>
      <div>Token</div>
      <div className="hidden md:block">Last 24h</div>
      <div className="text-right">Market cap</div>
      <div className="hidden text-right md:block">24h</div>
      <div className="hidden md:block">Curve</div>
    </div>
  );
}

export function TokenRow({ token, handle }: { token: TokenView; handle?: string }) {
  const dayAgo = Date.now() - 24 * 3600_000;
  const recent = token.history.filter((p) => p.t >= dayAgo);
  const spark = recent.length >= 2 ? recent : token.history.slice(-24);
  return (
    <Link
      href={`/token/${token.id}`}
      className={cn(ROW_GRID, "rounded-2xl px-4 py-4 transition-colors duration-150 hover:bg-surface")}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <TokenAvatar token={token} size={44} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{token.name}</span>
            <span className="shrink-0 text-[13px] text-graphite">{token.ticker}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-3 text-[13px] text-graphite">
            <Identity address={token.creator} handle={handle} link={false} size={16} />
            <span className="shrink-0 tabular-nums text-mist">{timeAgo(token.createdAt)}</span>
          </div>
        </div>
      </div>
      <div className="hidden md:block">
        <Sparkline points={spark} />
      </div>
      <div className="text-right">
        <div className="font-semibold tabular-nums">{formatUsd(token.mcapUsd)}</div>
        <Change value={token.change24h} className="text-[13px] md:hidden" />
      </div>
      <div className="hidden text-right text-sm md:block">
        <Change value={token.change24h} />
      </div>
      <div className="hidden md:block">
        {token.isGraduated ? (
          <GraduatedBadge />
        ) : (
          <div className="flex items-center gap-3">
            <ProgressBar value={token.progress} className="flex-1" />
            <span className="w-9 text-right text-[13px] tabular-nums text-graphite">{Math.round(token.progress * 100)}%</span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function TokenRowSkeleton() {
  return (
    <div className={cn(ROW_GRID, "px-4 py-4")}>
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-11 rounded-[30%]" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-40 max-w-full" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
      <Skeleton className="hidden h-8 w-28 md:block" />
      <Skeleton className="ml-auto h-4 w-16" />
      <Skeleton className="ml-auto hidden h-4 w-12 md:block" />
      <Skeleton className="hidden h-1.5 w-full md:block" />
    </div>
  );
}
