"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { RankBadge, XpProgress } from "@/components/arena/RankBits";
import { TokenListHeader, TokenRow } from "@/components/token/TokenCards";
import { AddressAvatar, TokenAvatar } from "@/components/ui/Avatars";
import { Button } from "@/components/ui/Button";
import { EarningsBars } from "@/components/ui/Charts";
import { EmptyState, Skeleton, Stat } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { ETH_USD, explorerAddressUrl, explorerTxUrl } from "@/lib/config";
import { formatDate, formatEth, formatPct, formatTokens, formatUsd, shortAddress } from "@/lib/format";
import { txErrorMessage, useApexTx } from "@/lib/hooks/useApexTx";
import { useWallet } from "@/lib/hooks/useWallet";
import { profileSummary } from "@/lib/market/selectors";
import { useMarket } from "@/lib/market/store";
import type { Address } from "@/lib/market/types";
import { cn, sameAddress } from "@/lib/utils";

export function ProfileView({ address: addressProp }: { address?: string }) {
  const state = useMarket();
  const wallet = useWallet();
  const tx = useApexTx();
  const toast = useToast();
  const [claiming, setClaiming] = useState<"creator" | "holder" | null>(null);

  const address = (addressProp ?? wallet.address) as Address | undefined;
  const isOwn = Boolean(address && wallet.address && sameAddress(address, wallet.address));
  const validAddress = !address || /^0x[0-9a-fA-F]{40}$/.test(address);

  const summary = useMemo(
    () => (state && address && validAddress ? profileSummary(state, address) : null),
    [state, address, validAddress],
  );

  // Your own dashboard needs a connected wallet.
  if (!addressProp && !wallet.isConnected) {
    return (
      <div className="container-page pt-14 sm:pt-20">
        <h1 className="wide text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-title">Dashboard</h1>
        <EmptyState
          className="mt-12"
          title="Connect your wallet to see your dashboard"
          action={
            <Button variant="dark" size="lg" onClick={wallet.connect} loading={wallet.isReconnecting}>
              Connect wallet
            </Button>
          }
        >
          Your earnings, claimable rewards, rank and launches, all in one place.
        </EmptyState>
      </div>
    );
  }

  if (!validAddress) {
    return (
      <div className="container-page py-24">
        <EmptyState title="That isn't a valid address" action={<Button href="/arena">Browse the leaderboard</Button>}>
          Profile links look like /profile/0x followed by 40 characters.
        </EmptyState>
      </div>
    );
  }

  if (!summary || !address) return <ProfileSkeleton />;

  const claimable = summary.creatorClaimableEth + summary.holderPendingEth;

  async function claim(kind: "creator" | "holder") {
    if (!wallet.address) return;
    setClaiming(kind);
    const amount = kind === "creator" ? summary?.creatorClaimableEth ?? 0 : summary?.holderPendingEth ?? 0;
    const id = toast.push({ tone: "pending", title: "Confirm in your wallet" });
    try {
      const result = await tx.claim(kind);
      toast.update(id, {
        tone: "success",
        title: `Claimed ${formatEth(amount)}`,
        description: kind === "creator" ? "Creator fees from all your tokens." : "Holder rewards from all your tokens.",
        href: explorerTxUrl(result.hash),
      });
    } catch (error) {
      toast.update(id, { tone: "error", title: "Claim failed", description: txErrorMessage(error) });
    } finally {
      setClaiming(null);
    }
  }

  const name = summary.handle ?? shortAddress(address);

  return (
    <div className="container-page pt-14 sm:pt-20">
      {/* Header */}
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div className="flex items-center gap-5">
          <AddressAvatar address={address} size={72} />
          <div>
            <p className="text-[15px] text-graphite">{isOwn ? "Your dashboard" : "Creator profile"}</p>
            <h1 className="wide mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em] sm:text-[44px]">{name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[14px] text-graphite">
              <RankBadge name={summary.rank.name} />
              {summary.creatorPosition && summary.launched.length > 0 && (
                <span className="tabular-nums">#{summary.creatorPosition} among creators this season</span>
              )}
              <a href={explorerAddressUrl(address)} target="_blank" rel="noreferrer" className="tabular-nums hover:text-ink">
                {summary.handle ? shortAddress(address) : "View on explorer"}
              </a>
            </div>
          </div>
        </div>
        {isOwn && (
          <Button href="/create" size="lg">
            Launch a token
          </Button>
        )}
      </div>

      {/* Revenue overview */}
      <section className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="rounded-panel border border-line bg-surface p-6 sm:p-8">
          <div className="grid grid-cols-2 gap-8">
            <Stat size="lg" label={isOwn ? "Total earned" : "Earned as creator"} value={formatEth(isOwn ? summary.totalEarnedEth : summary.creatorEarnedEth)} hint={formatUsd((isOwn ? summary.totalEarnedEth : summary.creatorEarnedEth) * ETH_USD)} />
            <Stat size="lg" label={isOwn ? "Volume on your tokens" : "Volume on their tokens"} value={formatEth(summary.volumeOnTokensEth)} hint={`${summary.launched.length} launched, ${summary.graduated} graduated`} />
          </div>
          <div className="mt-10 border-t border-line pt-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[15px] font-medium">Creator earnings, last 30 days</h2>
            </div>
            <div className="mt-5">
              <EarningsBars series={summary.earningsSeries} height={isOwn ? 300 : 220} />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          {isOwn && (
            <div className="rounded-panel bg-ink p-6 text-white sm:p-8">
              <div className="text-[13px] text-white/60">Claimable now</div>
              <div className="wide mt-1.5 text-figure font-semibold tabular-nums">{formatEth(claimable)}</div>
              <div className="mt-1 text-[13px] text-white/60 tabular-nums">{formatUsd(claimable * ETH_USD)}</div>
              <div className="mt-6 space-y-3">
                <ClaimRow
                  label="Creator fees"
                  amount={summary.creatorClaimableEth}
                  loading={claiming === "creator"}
                  onClaim={() => claim("creator")}
                />
                <ClaimRow
                  label="Holder rewards"
                  amount={summary.holderPendingEth}
                  loading={claiming === "holder"}
                  onClaim={() => claim("holder")}
                />
              </div>
            </div>
          )}
          <div className="flex-1 rounded-panel border border-line bg-surface p-6 sm:p-8">
            <h2 className="text-[15px] font-medium">Rank</h2>
            <XpProgress xp={summary.xp} className="mt-5" />
            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5">
              <div>
                <dt className="text-[13px] text-graphite">Creators board</dt>
                <dd className="wide mt-1 text-lg font-semibold tabular-nums">
                  {summary.launched.length > 0 && summary.creatorPosition ? `#${summary.creatorPosition}` : "Unranked"}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-graphite">Traders board</dt>
                <dd className="wide mt-1 text-lg font-semibold tabular-nums">{summary.traderPosition ? `#${summary.traderPosition}` : "Unranked"}</dd>
              </div>
            </dl>
            <Link href="/arena" className="mt-5 inline-block text-[14px] font-medium text-accent hover:underline">
              Open the Arena
            </Link>
          </div>
        </div>
      </section>

      {/* Launched tokens */}
      <section className="mt-20">
        <h2 className="wide text-headline font-semibold">{isOwn ? "Your launches" : "Launches"}</h2>
        <div className="mt-8">
          {summary.launched.length > 0 ? (
            <>
              <TokenListHeader />
              <div className="divide-y divide-line">
                {summary.launched.map((t) => (
                  <TokenRow key={t.id} token={t} handle={summary.handle} />
                ))}
              </div>
            </>
          ) : isOwn ? (
            <EmptyState
              title="You haven't launched a token yet"
              action={<Button href="/create">Launch a token</Button>}
            >
              Launch one and its revenue, holders and progress show up here.
            </EmptyState>
          ) : (
            <EmptyState title="No launches yet">This wallet hasn&apos;t launched a token on Apex.</EmptyState>
          )}
        </div>
      </section>

      {/* Holdings */}
      {isOwn && (
        <section className="mt-20">
          <h2 className="wide text-headline font-semibold">Holdings</h2>
          {summary.holdings.length > 0 ? (
            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left">
                <thead>
                  <tr className="border-b border-line text-[13px] text-mist">
                    <th className="pb-3 pl-4 font-normal">Token</th>
                    <th className="pb-3 text-right font-normal">Balance</th>
                    <th className="pb-3 text-right font-normal">Value</th>
                    <th className="pb-3 text-right font-normal">Profit and loss</th>
                    <th className="pb-3 pr-4 text-right font-normal">Share of supply</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {summary.holdings.map((h) => {
                    const pnl = h.valueEth - h.costEth;
                    return (
                      <tr key={h.token.id} className="text-[15px]">
                        <td className="py-4 pl-4">
                          <Link href={`/token/${h.token.id}`} className="flex items-center gap-3 hover:underline">
                            <TokenAvatar token={h.token} size={36} />
                            <span className="font-medium">{h.token.name}</span>
                            <span className="text-[13px] text-graphite">{h.token.ticker}</span>
                          </Link>
                        </td>
                        <td className="py-4 text-right tabular-nums">{formatTokens(h.tokens)}</td>
                        <td className="py-4 text-right tabular-nums">{formatEth(h.valueEth)}</td>
                        <td className={cn("py-4 text-right tabular-nums", pnl >= 0 ? "text-up" : "text-down")}>
                          {pnl >= 0 ? "+" : "−"}
                          {formatEth(Math.abs(pnl))}
                        </td>
                        <td className="py-4 pr-4 text-right tabular-nums text-graphite">
                          {formatPct(h.shareOfSupply, { sign: false, digits: h.shareOfSupply < 0.001 ? 3 : 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState className="mt-8" title="No holdings yet" action={<Button href="/launches" variant="secondary">Browse launches</Button>}>
              Tokens you buy appear here with their value and the holder rewards they&apos;ve earned you.
            </EmptyState>
          )}
        </section>
      )}

      {/* Claim history */}
      {isOwn && summary.claims.length > 0 && (
        <section className="mt-20">
          <h2 className="wide text-headline font-semibold">Claim history</h2>
          <ul className="mt-8 divide-y divide-line">
            {summary.claims.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-4 py-4 text-[15px]">
                <div>
                  <div className="font-medium">{c.kind === "creator" ? "Creator fees" : "Holder rewards"}</div>
                  <div className="text-[13px] text-mist">{formatDate(c.t)}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{formatEth(c.eth)}</div>
                  <div className="text-[13px] text-mist tabular-nums">{formatUsd(c.eth * ETH_USD)}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ClaimRow({ label, amount, loading, onClaim }: { label: string; amount: number; loading: boolean; onClaim: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/[0.07] px-4 py-3">
      <div>
        <div className="text-[13px] text-white/60">{label}</div>
        <div className="font-semibold tabular-nums">{formatEth(amount)}</div>
      </div>
      <Button size="sm" variant="secondary" className="border-transparent" onClick={onClaim} loading={loading} disabled={amount <= 0 || loading}>
        Claim
      </Button>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="container-page pt-14 sm:pt-20" aria-busy>
      <div className="flex items-center gap-5">
        <Skeleton className="size-[72px] rounded-full" />
        <div className="space-y-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-64" />
        </div>
      </div>
      <div className="mt-14 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Skeleton className="h-[420px] rounded-panel" />
        <Skeleton className="h-[420px] rounded-panel" />
      </div>
    </div>
  );
}
