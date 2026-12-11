"use client";

import Link from "next/link";
import { useState } from "react";
import { XpProgress } from "@/components/arena/RankBits";
import { curveHeight, curvePath } from "@/components/token/curveGeometry";
import { Identity } from "@/components/ui/Avatars";
import { Button } from "@/components/ui/Button";
import { SplitBar } from "@/components/ui/Charts";
import { useToast } from "@/components/ui/Toast";
import { ETH_USD, PROTOCOL, explorerTxUrl } from "@/lib/config";
import { formatDate, formatEth, formatNumber, formatPct, formatTokens, formatUsd } from "@/lib/format";
import { txErrorMessage, useApexTx } from "@/lib/hooks/useApexTx";
import { useElementWidth } from "@/lib/hooks/useElementWidth";
import { useWallet } from "@/lib/hooks/useWallet";
import { GRADUATION_ETH, circulatingTokens } from "@/lib/market/curve";
import type { ProfileSummary, TokenView } from "@/lib/market/selectors";

/* ------------------------------------------------------------------ Curve */

export function CurvePanel({ token }: { token: TokenView }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(560);
  const height = 132;
  const pad = 8;
  const x0 = pad;
  const x1 = width - pad;
  const yBottom = height - pad;
  const yTop = pad + 6;
  const progress = token.progress;
  const done = curvePath({ x0, x1, yBottom, yTop, from: 0, to: Math.max(0.001, progress) });
  const rest = curvePath({ x0, x1, yBottom, yTop, from: progress, to: 1 });
  const markerX = x0 + (x1 - x0) * progress;
  const markerY = yBottom - (yBottom - yTop) * curveHeight(progress);
  const sold = Math.min(PROTOCOL.curveSupply, circulatingTokens(token.realEth));

  return (
    <section className="rounded-panel border border-line bg-surface p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h2 className="text-lg font-semibold">Bonding curve</h2>
          <p className="mt-1 max-w-md text-[15px] leading-relaxed text-graphite">
            {token.isGraduated
              ? `Graduated ${token.graduatedAt ? formatDate(token.graduatedAt) : ""}. The raised ETH and 200M tokens were paired on Uniswap, and the LP tokens are locked forever.`
              : `When ${GRADUATION_ETH.toFixed(2)} ETH has been raised, liquidity moves to Uniswap and is locked forever.`}
          </p>
        </div>
        <div className="text-right">
          <div className="wide text-figure font-semibold tabular-nums">{Math.round(progress * 100)}%</div>
          <div className="text-[13px] text-graphite">{token.isGraduated ? "Complete" : "to graduation"}</div>
        </div>
      </div>

      <div ref={ref} className="mt-8" style={{ height }}>
        <svg width={width} height={height} className="block overflow-visible" aria-hidden>
          <line x1={0} x2={width} y1={yBottom} y2={yBottom} stroke="var(--color-line)" />
          <path d={rest} fill="none" stroke="var(--color-line-strong)" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
          <path d={done} fill="none" stroke={token.isGraduated ? "var(--color-ink)" : "var(--color-accent)"} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx={x1} cy={yTop} r="4" fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth="2" />
          <circle cx={markerX} cy={markerY} r="6" fill={token.isGraduated ? "var(--color-ink)" : "var(--color-accent)"} stroke="var(--color-surface)" strokeWidth="3" />
        </svg>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-line pt-6 sm:grid-cols-3">
        <div>
          <dt className="text-[13px] text-graphite">ETH raised</dt>
          <dd className="mt-1 font-semibold tabular-nums">
            {Math.min(token.realEth, GRADUATION_ETH).toFixed(2)} <span className="font-normal text-mist">/ {GRADUATION_ETH.toFixed(2)}</span>
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-graphite">Tokens sold</dt>
          <dd className="mt-1 font-semibold tabular-nums">
            {formatTokens(sold)} <span className="font-normal text-mist">/ 800M</span>
          </dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-[13px] text-graphite">{token.isGraduated ? "Liquidity" : "Left to graduate"}</dt>
          <dd className="mt-1 font-semibold tabular-nums">
            {token.isGraduated ? "Locked on Uniswap" : `${formatEth(token.ethToGraduate)} (${formatUsd(token.ethToGraduate * ETH_USD)})`}
          </dd>
        </div>
      </dl>
    </section>
  );
}

/* ------------------------------------------------------------------ Revenue */

export function RevenuePanel({ token }: { token: TokenView }) {
  const totalFees = token.creatorEarnedEth + token.holdersPaidEth + token.protocolEth;
  return (
    <section className="rounded-panel border border-line bg-surface p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h2 className="text-lg font-semibold">Revenue split</h2>
          <p className="mt-1 max-w-md text-[15px] leading-relaxed text-graphite">
            Every buy and sell pays a 1% fee. The creator set this split at launch and it can&apos;t be changed.
          </p>
        </div>
        <div className="text-right">
          <div className="wide text-figure font-semibold tabular-nums">{formatEth(totalFees, { symbol: false })}</div>
          <div className="text-[13px] text-graphite">ETH in fees, {formatUsd(totalFees * ETH_USD)}</div>
        </div>
      </div>
      <div className="mt-8">
        <SplitBar
          split={token.split}
          amounts={{ creator: token.creatorEarnedEth, holders: token.holdersPaidEth, protocol: token.protocolEth }}
        />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Holder rewards */

export function HolderRewardsPanel({
  token,
  heldTokens,
  pendingEth,
}: {
  token: TokenView;
  heldTokens: number;
  pendingEth: number;
}) {
  const wallet = useWallet();
  const tx = useApexTx();
  const toast = useToast();
  const [claiming, setClaiming] = useState(false);
  const circulating = Math.max(1, circulatingTokens(token.realEth));
  const share = heldTokens / circulating;
  const perPercent = (token.holdersPaidEth / circulating) * (PROTOCOL.totalSupply / 100);

  async function claim() {
    if (!wallet.address) return;
    setClaiming(true);
    const id = toast.push({ tone: "pending", title: "Confirm in your wallet" });
    try {
      const result = await tx.claim("holder");
      toast.update(id, {
        tone: "success",
        title: `Claimed ${formatEth(pendingEth)}`,
        description: "Holder rewards from all your tokens.",
        href: explorerTxUrl(result.hash),
      });
    } catch (error) {
      toast.update(id, { tone: "error", title: "Claim failed", description: txErrorMessage(error) });
    } finally {
      setClaiming(false);
    }
  }

  return (
    <section className="rounded-panel border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-lg font-semibold">Holder rewards</h2>
      <p className="mt-1 text-[15px] leading-relaxed text-graphite">
        {token.split.holders}% of every fee is shared among holders in proportion to their balance. Rewards accrue
        automatically; claim them whenever you like.
      </p>
      <dl className="mt-6 grid grid-cols-2 gap-6">
        <div>
          <dt className="text-[13px] text-graphite">Paid to holders</dt>
          <dd className="wide mt-1 text-xl font-semibold tabular-nums">{formatEth(token.holdersPaidEth)}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-graphite">Earned by 1% of supply</dt>
          <dd className="wide mt-1 text-xl font-semibold tabular-nums">{formatEth(perPercent)}</dd>
        </div>
      </dl>

      {wallet.isConnected && (heldTokens > 0 || pendingEth > 0) ? (
        <div className="mt-6 rounded-card bg-paper p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13px] text-graphite">Your holder rewards, all tokens</div>
              <div className="wide mt-1 text-2xl font-semibold tabular-nums">{formatEth(pendingEth)}</div>
              <div className="mt-1 text-[13px] text-mist tabular-nums">
                {formatTokens(heldTokens)} {token.ticker}, {formatPct(share, { sign: false, digits: share < 0.001 ? 3 : 2 })} of supply held
              </div>
            </div>
            <Button size="md" onClick={claim} loading={claiming} disabled={pendingEth <= 0 || claiming}>
              Claim
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-6 rounded-card bg-paper px-5 py-4 text-[14px] text-graphite">
          Buy {token.ticker} to start earning a share of every trade.
        </p>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ Creator */

export function CreatorPanel({ token, profile }: { token: TokenView; profile: ProfileSummary }) {
  return (
    <section className="rounded-panel border border-line bg-surface p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[13px] text-graphite">Creator</h2>
        {profile.creatorPosition && (
          <span className="text-[13px] text-graphite tabular-nums">#{profile.creatorPosition} this season</span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <Identity address={token.creator} handle={profile.handle} size={32} className="text-[17px] font-semibold" />
      </div>
      <XpProgress xp={profile.xp} className="mt-6" />
      <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5">
        <div>
          <dt className="text-[12px] text-graphite">Launched</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatNumber(profile.launched.length)}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-graphite">Graduated</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatNumber(profile.graduated)}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-graphite">Earned</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatEth(profile.creatorEarnedEth)}</dd>
        </div>
      </dl>
      <Link href={`/profile/${token.creator}`} className="mt-5 inline-block text-[14px] font-medium text-accent hover:underline">
        View profile
      </Link>
    </section>
  );
}
