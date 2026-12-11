"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Countdown, RankBadge } from "@/components/arena/RankBits";
import { HeroCurve } from "@/components/home/HeroCurve";
import { TokenCard, TokenCardSkeleton } from "@/components/token/TokenCards";
import { Identity } from "@/components/ui/Avatars";
import { Button } from "@/components/ui/Button";
import { SplitBar } from "@/components/ui/Charts";
import { EmptyState, SectionHeading, Skeleton, Stat } from "@/components/ui/primitives";
import { ETH_USD, PROTOCOL } from "@/lib/config";
import { formatEth, formatNumber, formatUsd } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { GRADUATION_ETH, splitFromCreatorPct } from "@/lib/market/curve";
import { creatorBoard, listTokens, marketStats, viewToken } from "@/lib/market/selectors";
import { useMarket } from "@/lib/market/store";
import { rankFor } from "@/lib/ranks";
import { seasonAt } from "@/lib/season";

const STEPS = [
  {
    title: "Launch",
    body: "Name your token, add an image and choose how fees are split. One transaction deploys it with a fixed supply of 1 billion, none of it set aside for the team.",
  },
  {
    title: "Trade on the curve",
    body: "A bonding curve sets the price: it rises as people buy and falls as they sell. No presale, no order book, and everyone at the same point pays the same price.",
  },
  {
    title: "Graduate",
    body: `When ${GRADUATION_ETH.toFixed(2)} ETH has been raised the curve closes. The ETH and 200M tokens seed a Uniswap pool, and the LP tokens are locked for good.`,
  },
  {
    title: "Earn",
    body: "Every trade through Apex pays a 1% fee, split between the creator, holders and the protocol. Holder rewards accrue on their own; creators claim from the dashboard.",
  },
];

export function HomeView() {
  const state = useMarket();
  const now = useNow(60_000);

  const data = useMemo(() => {
    if (!state) return null;
    const all = Object.values(state.tokens).map((t) => viewToken(t));
    const onCurve = all
      .filter((t) => !t.isGraduated)
      .sort((a, b) => b.heat - a.heat || b.createdAt - a.createdAt)
      .slice(0, 16);
    return {
      trending: listTokens(state, "trending").slice(0, 8),
      onCurve,
      graduated: listTokens(state, "graduated"),
      stats: marketStats(state),
      creators: creatorBoard(state).slice(0, 5),
      pool: state.season.poolEth,
    };
  }, [state]);

  const season = seasonAt(now || Date.now());

  return (
    <>
      {/* Hero */}
      <section className="container-page pt-14 sm:pt-24">
        <h1 className="wide animate-rise text-[44px] font-semibold leading-[0.98] tracking-[-0.035em] sm:text-[68px] lg:text-display">
          Launch a token.
          <br />
          Earn on every trade.
        </h1>
        <div className="mt-8 flex flex-col gap-8 lg:mt-10 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-xl animate-rise text-lg leading-relaxed text-graphite [animation-delay:120ms] sm:text-[19px]">
            One transaction puts your token on Robinhood Chain: fixed supply, no team allocation, and a bonding curve that
            graduates to Uniswap with liquidity locked forever. Creators and holders share the fees from the first trade.
          </p>
          <div className="flex animate-rise flex-wrap gap-3 [animation-delay:200ms]">
            <Button href="/create" size="lg">
              Launch a token
            </Button>
            <Button href="/launches" variant="secondary" size="lg">
              Browse launches
            </Button>
          </div>
        </div>
        <div className="mt-16 sm:mt-24">
          <HeroCurve tokens={data?.onCurve ?? null} graduated={data?.graduated ?? []} />
        </div>
      </section>

      {/* Live stats */}
      <section className="container-page mt-20" aria-label="Apex in numbers">
        <div className="grid grid-cols-2 gap-y-10 border-y border-line py-10 md:grid-cols-4">
          {data ? (
            <>
              <Stat size="lg" label="Tokens launched" value={formatNumber(data.stats.launched)} className="md:pr-8" />
              <Stat
                size="lg"
                label="Volume"
                value={formatUsd(data.stats.volumeEth * ETH_USD)}
                hint={formatEth(data.stats.volumeEth)}
                className="md:border-l md:border-line md:px-8"
              />
              <Stat
                size="lg"
                label="Paid to holders"
                value={formatUsd(data.stats.paidToHoldersEth * ETH_USD)}
                hint={formatEth(data.stats.paidToHoldersEth)}
                className="md:border-l md:border-line md:px-8"
              />
              <Stat
                size="lg"
                label="Graduated to Uniswap"
                value={formatNumber(data.stats.graduated)}
                hint="Liquidity locked"
                className="md:border-l md:border-line md:pl-8"
              />
            </>
          ) : (
            Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="space-y-3 md:px-8 md:first:pl-0">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-10 w-32" />
              </div>
            ))
          )}
        </div>
      </section>

      {/* Trending */}
      <section className="container-page mt-28 sm:mt-36">
        <SectionHeading
          title="Trending now"
          description="The most traded launches over the last 24 hours."
          action={
            data && data.trending.length === 0 ? undefined : (
              <Button href="/launches" variant="secondary">
                View all launches
              </Button>
            )
          }
        />
        {data && data.trending.length === 0 ? (
          <EmptyState
            className="mt-10"
            title="No tokens launched yet"
            action={<Button href="/create">Launch the first token</Button>}
          >
            Launches on Apex show up here the moment they&apos;re live on Robinhood Chain.
          </EmptyState>
        ) : (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {data
              ? data.trending.map((t) => <TokenCard key={t.id} token={t} handle={state?.handles[t.creator.toLowerCase()]} />)
              : Array.from({ length: 8 }, (_, i) => <TokenCardSkeleton key={i} />)}
          </div>
        )}
      </section>

      {/* How it works */}
      <section id="how-it-works" className="container-page mt-28 scroll-mt-24 sm:mt-40">
        <SectionHeading title="How Apex works" description="Four steps, the same for every token. The rules are in the contracts, not in a promise." />
        <ol className="mt-14 grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t border-ink pt-6">
              <span className="wide text-[15px] font-semibold tabular-nums text-mist">{i + 1}</span>
              <h3 className="mt-6 text-xl font-semibold">{step.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-graphite">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Revenue engine */}
      <section className="container-page mt-28 sm:mt-40">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <div>
            <h2 className="wide text-headline font-semibold">Fees go to the people who make a token work.</h2>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-graphite">
              Creators choose their split at launch, anywhere from 0% to {PROTOCOL.maxCreatorPct}% of the fee. Holders get
              the rest after the protocol&apos;s {PROTOCOL.protocolSharePct}%. Every payout is tracked live.
            </p>
            <ul className="mt-8 space-y-4 text-[15px] leading-relaxed">
              <li className="flex gap-3">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-creator" aria-hidden />
                <span>
                  <span className="font-medium">Creators</span>{" "}
                  <span className="text-graphite">claim their earnings any time from the dashboard.</span>
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-holders" aria-hidden />
                <span>
                  <span className="font-medium">Holders</span>{" "}
                  <span className="text-graphite">earn in proportion to their balance, with no staking step.</span>
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-protocol" aria-hidden />
                <span>
                  <span className="font-medium">The protocol</span>{" "}
                  <span className="text-graphite">keeps {PROTOCOL.protocolSharePct}%, and a quarter of that funds Arena season rewards.</span>
                </span>
              </li>
            </ul>
          </div>
          <div className="rounded-panel border border-line bg-surface p-6 sm:p-10">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-[15px] font-medium">Default split</h3>
              <span className="text-[13px] text-graphite">of the 1% trading fee</span>
            </div>
            <div className="mt-6">
              <SplitBar split={splitFromCreatorPct(PROTOCOL.defaultCreatorPct)} />
            </div>
            <div className="mt-10 grid grid-cols-2 gap-6 border-t border-line pt-8">
              {data ? (
                <>
                  <Stat label="Paid to creators" value={formatEth(data.stats.paidToCreatorsEth)} hint={formatUsd(data.stats.paidToCreatorsEth * ETH_USD)} />
                  <Stat label="Paid to holders" value={formatEth(data.stats.paidToHoldersEth)} hint={formatUsd(data.stats.paidToHoldersEth * ETH_USD)} />
                </>
              ) : (
                <>
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Arena */}
      <section className="container-page mt-28 sm:mt-40">
        <div className="grid overflow-hidden rounded-panel border border-line bg-surface lg:grid-cols-[1fr_1.2fr]">
          <div className="flex flex-col justify-between gap-10 bg-ink p-8 text-white sm:p-12">
            <div>
              <p className="text-[15px] text-white/60">Arena</p>
              <h2 className="wide mt-3 text-headline font-semibold">Season {season.number}</h2>
              <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/70">
                Earn XP for launching, graduating and trading. The top 25 creators and traders split the season pool.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <div className="text-[13px] text-white/60">Reward pool</div>
                <div className="wide mt-1.5 text-figure font-semibold tabular-nums">
                  {data ? formatEth(data.pool, { symbol: false }) : "–"}
                  <span className="ml-1.5 text-lg text-white/60">ETH</span>
                </div>
              </div>
              <div>
                <div className="text-[13px] text-white/60">Ends in</div>
                <div className="wide mt-1.5 text-2xl font-semibold leading-[2.75rem]">
                  <Countdown to={season.end} compact />
                </div>
              </div>
            </div>
            <Button href="/arena" variant="secondary" className="self-start border-transparent">
              Open the Arena
            </Button>
          </div>
          <div className="p-6 sm:p-10">
            <div className="flex items-baseline justify-between">
              <h3 className="text-[15px] font-medium">Top creators</h3>
              <span className="text-[13px] text-graphite">Season XP</span>
            </div>
            {data && data.creators.length === 0 && (
              <p className="mt-8 rounded-card bg-paper px-5 py-8 text-center text-[15px] leading-relaxed text-graphite">
                No one is on the board yet this season. Launch or trade a token to earn the first XP.
              </p>
            )}
            <ol className="mt-4 divide-y divide-line">
              {data
                ? data.creators.map((row) => (
                    <li key={row.address} className="flex items-center gap-4 py-4">
                      <span className="wide w-6 text-lg font-semibold tabular-nums text-mist">{row.position}</span>
                      <Identity address={row.address} handle={row.handle} size={28} className="min-w-0 flex-1 font-medium" />
                      <span className="hidden sm:block">
                        <RankBadge name={rankFor(row.lifetimeXp).name} size="sm" />
                      </span>
                      <span className="w-24 text-right font-semibold tabular-nums">{formatNumber(row.xp)}</span>
                    </li>
                  ))
                : Array.from({ length: 5 }, (_, i) => (
                    <li key={i} className="py-4">
                      <Skeleton className="h-7" />
                    </li>
                  ))}
            </ol>
            {data && data.creators.length > 0 && (
              <Link href="/arena" className="mt-4 inline-block text-[14px] font-medium text-accent hover:underline">
                See the full leaderboard
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="container-page mt-28 sm:mt-40">
        <div className="flex flex-col items-start gap-8 border-t border-line pt-16 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="wide max-w-[18ch] text-[36px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-title">Your token on the curve in one transaction.</h2>
          <Button href="/create" size="lg">
            Launch a token
          </Button>
        </div>
      </section>
    </>
  );
}
