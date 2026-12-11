"use client";

import { useMemo, useState } from "react";
import { Countdown, RankBadge, RankGlyph } from "@/components/arena/RankBits";
import { Identity } from "@/components/ui/Avatars";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/Segmented";
import { ETH_USD, PROTOCOL } from "@/lib/config";
import { formatDate, formatEth, formatNumber, formatUsd } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { useWallet } from "@/lib/hooks/useWallet";
import { creatorBoard, traderBoard, type CreatorRow, type TraderRow } from "@/lib/market/selectors";
import { useMarket } from "@/lib/market/store";
import { RANKS, XP_RULES, rankFor } from "@/lib/ranks";
import { POOL_SPLIT, seasonAt } from "@/lib/season";
import { cn } from "@/lib/utils";

type Board = "creators" | "traders";
const SHOWN = 25;

export function ArenaView() {
  const state = useMarket();
  const wallet = useWallet();
  const now = useNow(30_000);
  const [board, setBoard] = useState<Board>("creators");
  const season = seasonAt(now || Date.now());

  const boards = useMemo(() => {
    if (!state) return null;
    return { creators: creatorBoard(state, wallet.address), traders: traderBoard(state, wallet.address) };
  }, [state, wallet.address]);

  const rows = boards ? boards[board] : null;
  const yourRow = rows?.find((r) => r.isYou);
  const pool = state?.season.poolEth ?? 0;

  return (
    <div className="container-page pt-14 sm:pt-20">
      <div className="max-w-2xl">
        <h1 className="wide text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-title">Arena</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-graphite">
          Every launch, graduation and trade earns XP. Each 28-day season, the top 25 creators and top 25 traders split the
          reward pool.
        </p>
      </div>

      {/* Season */}
      <section className="mt-12 grid overflow-hidden rounded-panel bg-ink text-white lg:grid-cols-[1.4fr_1fr]">
        <div className="p-8 sm:p-12">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 className="wide text-headline font-semibold">Season {season.number}</h2>
            <span className="text-[15px] text-white/60">
              {formatDate(season.start)} to {formatDate(season.end)}
            </span>
          </div>
          <div className="mt-10 text-[13px] text-white/60">Ends in</div>
          <Countdown to={season.end} className="mt-2" />
          <div className="mt-10 h-1 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, season.elapsed * 100)}%` }} />
          </div>
        </div>
        <div className="flex flex-col justify-between gap-8 border-t border-white/10 p-8 sm:p-12 lg:border-l lg:border-t-0">
          <div>
            <div className="text-[13px] text-white/60">Reward pool</div>
            <div className="wide mt-2 text-[52px] font-semibold leading-none tabular-nums tracking-[-0.03em]">
              {state ? formatEth(pool, { symbol: false }) : "–"}
              <span className="ml-2 text-xl text-white/60">ETH</span>
            </div>
            <div className="mt-2 text-[14px] text-white/60 tabular-nums">
              {pool > 0 ? `${formatUsd(pool * ETH_USD)}, growing with every trade` : "Grows with every trade this season"}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-6 border-t border-white/10 pt-6 text-[14px]">
            <div>
              <dt className="text-white/60">Creators</dt>
              <dd className="mt-1 font-semibold tabular-nums">{formatEth(pool * POOL_SPLIT.creators)}</dd>
            </div>
            <div>
              <dt className="text-white/60">Traders</dt>
              <dd className="mt-1 font-semibold tabular-nums">{formatEth(pool * POOL_SPLIT.traders)}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="mt-16 grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Leaderboard */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="wide text-headline font-semibold">Leaderboard</h2>
            <Segmented
              label="Leaderboard"
              options={[
                { value: "creators", label: "Top creators" },
                { value: "traders", label: "Top traders" },
              ]}
              value={board}
              onChange={setBoard}
            />
          </div>

          {wallet.isConnected && rows && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-card border border-accent/25 bg-accent-soft/60 px-5 py-4">
              {yourRow ? (
                <>
                  <span className="text-[15px]">
                    You&apos;re <span className="font-semibold tabular-nums">#{yourRow.position}</span> on the {board} board with{" "}
                    <span className="font-semibold tabular-nums">{formatNumber(yourRow.xp)} XP</span>.
                  </span>
                  {yourRow.position <= SHOWN ? (
                    <span className="text-[14px] font-medium text-accent">Est. reward {formatEth(yourRow.rewardEth)}</span>
                  ) : (
                    <span className="text-[14px] text-graphite tabular-nums">
                      {formatNumber(Math.max(0, rows[SHOWN - 1].xp - yourRow.xp + 1))} XP to reach the top 25
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="text-[15px]">
                    {board === "creators" ? "Launch a token to join the creators board." : "Make a trade to join the traders board."}
                  </span>
                  <Button href={board === "creators" ? "/create" : "/launches"} size="sm">
                    {board === "creators" ? "Launch a token" : "Browse launches"}
                  </Button>
                </>
              )}
            </div>
          )}

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-line text-[13px] text-mist">
                  <th className="w-14 pb-3 pl-2 font-normal">Rank</th>
                  <th className="pb-3 font-normal">{board === "creators" ? "Creator" : "Trader"}</th>
                  {board === "creators" ? (
                    <>
                      <th className="pb-3 text-right font-normal">Launched</th>
                      <th className="pb-3 text-right font-normal">Volume</th>
                    </>
                  ) : (
                    <>
                      <th className="pb-3 text-right font-normal">Trades</th>
                      <th className="pb-3 text-right font-normal">Volume</th>
                    </>
                  )}
                  <th className="pb-3 text-right font-normal">Season XP</th>
                  <th className="pb-3 pr-2 text-right font-normal">Est. reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {!rows
                  ? Array.from({ length: 10 }, (_, i) => (
                      <tr key={i}>
                        <td colSpan={6} className="py-3">
                          <Skeleton className="h-9" />
                        </td>
                      </tr>
                    ))
                  : rows.length === 0
                    ? [
                        <tr key="empty">
                          <td colSpan={6} className="py-16 text-center">
                            <div className="text-[17px] font-semibold">No one on the board yet</div>
                            <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-graphite">
                              {board === "creators"
                                ? "Creators earn XP when they launch, when their tokens trade and when they graduate."
                                : "Traders earn XP for every trade on Apex this season."}
                            </p>
                          </td>
                        </tr>,
                      ]
                    : [
                        ...rows.slice(0, SHOWN),
                        ...(yourRow && yourRow.position > SHOWN ? [yourRow] : []),
                      ].map((row) => <LeaderRow key={`${board}-${row.address}`} row={row} board={board} />)}
              </tbody>
            </table>
          </div>
        </section>

        {/* Rules */}
        <aside className="space-y-10 lg:sticky lg:top-24">
          <div>
            <h2 className="text-lg font-semibold">How XP works</h2>
            <dl className="mt-4 divide-y divide-line border-y border-line">
              {XP_RULES.map((rule) => (
                <div key={rule.label} className="flex justify-between gap-4 py-3.5 text-[14px]">
                  <dt className="text-graphite">{rule.label}</dt>
                  <dd className="text-right font-medium tabular-nums">{rule.xp}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h2 className="text-lg font-semibold">Ranks</h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-graphite">Ranks use lifetime XP and never reset.</p>
            <ol className="mt-4 space-y-2">
              {[...RANKS].reverse().map((rank, i) => (
                <li key={rank.name} className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-[14px]">
                  <span className="flex items-center gap-2.5 font-medium">
                    <RankGlyph level={RANKS.length - 1 - i} className={cn(RANKS.length - 1 - i >= 3 ? "text-accent" : "text-graphite")} />
                    {rank.name}
                  </span>
                  <span className="tabular-nums text-graphite">{formatNumber(rank.minXp)} XP</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="text-lg font-semibold">Rewards</h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-graphite">
              {PROTOCOL.seasonPoolSharePct}% of protocol fees fund the pool. On each board, 1st takes 20%, 2nd 12%, 3rd 8%,
              4th to 10th 4% each and 11th to 25th 2% each. Rewards are paid when the season closes.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function LeaderRow({ row, board }: { row: CreatorRow | TraderRow; board: Board }) {
  const rank = rankFor(row.lifetimeXp);
  const top = row.position <= 3;
  return (
    <tr className={cn("text-[15px]", row.isYou && "bg-accent-soft/50")}>
      <td className="py-4 pl-2">
        <span className={cn("wide tabular-nums", top ? "text-xl font-semibold text-ink" : "text-graphite")}>{row.position}</span>
      </td>
      <td className="py-4">
        <div className="flex min-w-0 items-center gap-3">
          <Identity address={row.address} handle={row.handle} isYou={row.isYou} size={top ? 32 : 26} className="font-medium" />
          <span className="hidden sm:block">
            <RankBadge name={rank.name} size="sm" />
          </span>
        </div>
      </td>
      {board === "creators" && "launched" in row ? (
        <>
          <td className="py-4 text-right tabular-nums text-graphite">
            {row.launched}
            {row.graduated > 0 && <span className="text-mist"> ({row.graduated} grad.)</span>}
          </td>
          <td className="py-4 text-right tabular-nums text-graphite">{formatEth(row.volumeEth)}</td>
        </>
      ) : "trades" in row ? (
        <>
          <td className="py-4 text-right tabular-nums text-graphite">{formatNumber(row.trades)}</td>
          <td className="py-4 text-right tabular-nums text-graphite">{formatEth(row.volumeEth)}</td>
        </>
      ) : null}
      <td className="py-4 text-right font-semibold tabular-nums">{formatNumber(row.xp)}</td>
      <td className="py-4 pr-2 text-right tabular-nums">{row.rewardEth > 0 ? formatEth(row.rewardEth) : <span className="text-mist">–</span>}</td>
    </tr>
  );
}
