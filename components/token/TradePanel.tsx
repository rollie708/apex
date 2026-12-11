"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { NetworkGate } from "@/components/wallet/NetworkGate";
import { ETH_USD, explorerTxUrl } from "@/lib/config";
import { formatEth, formatPct, formatTokens, formatUsd } from "@/lib/format";
import { txErrorMessage, useApexTx } from "@/lib/hooks/useApexTx";
import { useWallet } from "@/lib/hooks/useWallet";
import { GRADUATION_ETH, quoteBuy, quoteSell } from "@/lib/market/curve";
import type { TokenView } from "@/lib/market/selectors";
import type { Side } from "@/lib/market/types";
import { cn } from "@/lib/utils";

const BUY_PRESETS = [0.01, 0.05, 0.1, 0.5];
const SELL_PRESETS = [0.25, 0.5, 0.75, 1];
const SLIPPAGE_OPTIONS = [0.5, 1, 3];

export function TradePanel({ token, heldTokens }: { token: TokenView; heldTokens: number }) {
  const wallet = useWallet();
  const tx = useApexTx();
  const toast = useToast();
  const [side, setSide] = useState<Side>("buy");
  const [amount, setAmount] = useState("");
  const [slippage, setSlippage] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const value = Number.parseFloat(amount);
  const valid = Number.isFinite(value) && value > 0;

  const quote = useMemo(() => {
    if (!valid) return null;
    if (side === "buy") {
      const q = quoteBuy(token.realEth, value);
      return {
        receive: q.tokensOut,
        receiveLabel: `${formatTokens(q.tokensOut)} ${token.ticker}`,
        minReceiveLabel: `${formatTokens(q.tokensOut * (1 - slippage / 100))} ${token.ticker}`,
        fee: q.fee,
        impact: q.priceImpact,
        graduates: !token.isGraduated && q.newRealEth >= GRADUATION_ETH,
      };
    }
    const q = quoteSell(token.realEth, value);
    return {
      receive: q.ethOut,
      receiveLabel: formatEth(q.ethOut),
      minReceiveLabel: formatEth(q.ethOut * (1 - slippage / 100)),
      fee: q.fee,
      impact: q.priceImpact,
      graduates: false,
    };
  }, [valid, side, value, token.realEth, token.ticker, token.isGraduated, slippage]);

  const insufficient =
    valid &&
    (side === "sell"
      ? value > heldTokens * 1.000001
      : wallet.balanceEth !== undefined && value > wallet.balanceEth);

  const switchSide = (next: Side) => {
    setSide(next);
    setAmount("");
  };

  async function submit() {
    if (!valid || !quote || !wallet.address) return;
    setSubmitting(true);
    const id = toast.push({
      tone: "pending",
      title: side === "sell" ? "Confirm in your wallet (approve, then sell)" : "Confirm in your wallet",
      description: side === "buy" ? `${formatEth(value)} for about ${quote.receiveLabel}` : `${formatTokens(value)} ${token.ticker} for about ${quote.receiveLabel}`,
    });
    try {
      const result =
        side === "buy"
          ? await tx.buy({ token: token.id, ethIn: value, minTokensOut: quote.receive * (1 - slippage / 100) })
          : await tx.sell({ token: token.id, tokensIn: value, minEthOut: quote.receive * (1 - slippage / 100) });
      toast.update(id, {
        tone: "success",
        title: side === "buy" ? `Bought about ${quote.receiveLabel}` : `Sold ${formatTokens(value)} ${token.ticker}`,
        description:
          side === "buy" ? `Paid ${formatEth(value)}. Holder rewards start accruing now.` : `Received about ${quote.receiveLabel}.`,
        href: explorerTxUrl(result.hash),
      });
      setAmount("");
    } catch (error) {
      toast.update(id, { tone: "error", title: `${side === "buy" ? "Buy" : "Sell"} failed`, description: txErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  }

  const balanceLine =
    side === "buy"
      ? wallet.balanceEth !== undefined
        ? `Balance ${formatEth(wallet.balanceEth)}`
        : null
      : `Balance ${formatTokens(heldTokens)} ${token.ticker}`;

  return (
    <div className="rounded-panel border border-line bg-surface p-5 sm:p-6">
      <Segmented
        label="Trade side"
        options={[
          { value: "buy", label: "Buy" },
          { value: "sell", label: "Sell" },
        ]}
        value={side}
        onChange={switchSide}
        stretch
      />

      <label className="mt-5 block rounded-field bg-paper p-4 focus-within:ring-2 focus-within:ring-accent/30">
        <span className="flex justify-between text-[13px] text-graphite">
          <span>{side === "buy" ? "You pay" : "You sell"}</span>
          {balanceLine && <span className="tabular-nums">{balanceLine}</span>}
        </span>
        <span className="mt-2 flex items-center gap-3">
          <input
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => {
              const next = e.target.value.replace(",", ".");
              if (/^\d*\.?\d*$/.test(next)) setAmount(next);
            }}
            className="wide min-w-0 flex-1 bg-transparent text-[32px] font-semibold tabular-nums tracking-tight outline-none placeholder:text-line-strong"
            aria-label={side === "buy" ? "Amount of ETH to pay" : `Amount of ${token.ticker} to sell`}
          />
          <span className="shrink-0 text-lg font-semibold">{side === "buy" ? "ETH" : token.ticker}</span>
        </span>
        {side === "buy" && valid && <span className="mt-1 block text-[13px] text-mist tabular-nums">{formatUsd(value * ETH_USD)}</span>}
      </label>

      <div className="mt-3 grid grid-cols-4 gap-2">
        {side === "buy"
          ? BUY_PRESETS.map((p) => (
              <PresetButton key={p} active={amount === String(p)} onClick={() => setAmount(String(p))}>
                {p} ETH
              </PresetButton>
            ))
          : SELL_PRESETS.map((p) => (
              <PresetButton
                key={p}
                disabled={heldTokens <= 0}
                onClick={() => setAmount(String(Math.floor(heldTokens * p * 100) / 100))}
              >
                {p === 1 ? "Max" : `${p * 100}%`}
              </PresetButton>
            ))}
      </div>

      <div className="mt-5 flex items-end justify-between gap-4 border-t border-line pt-5">
        <div>
          <div className="text-[13px] text-graphite">You receive about</div>
          <div className="wide mt-1 text-xl font-semibold tabular-nums">{quote ? quote.receiveLabel : `0 ${side === "buy" ? token.ticker : "ETH"}`}</div>
        </div>
      </div>

      {quote && (
        <dl className="mt-4 space-y-2 text-[13px]">
          <Row label="Price impact">
            <span className={cn(quote.impact > 0.05 && "text-down")}>{formatPct(Math.abs(quote.impact), { sign: false, digits: 2 })}</span>
          </Row>
          <Row label="Trading fee (1%)">{formatEth(quote.fee)}</Row>
          <Row label="Minimum after slippage">{quote.minReceiveLabel}</Row>
        </dl>
      )}

      <div className="mt-4 flex items-center justify-between text-[13px]">
        <span className="text-graphite">Slippage</span>
        <div className="flex gap-1">
          {SLIPPAGE_OPTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSlippage(s)}
              className={cn(
                "rounded-full px-2.5 py-1 tabular-nums transition-colors",
                slippage === s ? "bg-ink text-white" : "text-graphite hover:bg-wash",
              )}
            >
              {s}%
            </button>
          ))}
        </div>
      </div>

      {quote?.graduates && (
        <p className="mt-4 rounded-xl bg-accent-soft px-3.5 py-3 text-[13px] leading-snug text-accent-strong">
          This buy completes the curve. Liquidity moves to Uniswap and the LP tokens are locked for good.
        </p>
      )}

      <div className="mt-5">
        <NetworkGate>
          <Button
            size="lg"
            className="w-full"
            variant={side === "buy" ? "primary" : "dark"}
            onClick={submit}
            loading={submitting}
            disabled={!valid || insufficient || submitting}
          >
            {insufficient
              ? side === "buy"
                ? "Not enough ETH"
                : `Not enough ${token.ticker}`
              : !valid
                ? "Enter an amount"
                : side === "buy"
                  ? `Buy ${token.ticker}`
                  : `Sell ${token.ticker}`}
          </Button>
        </NetworkGate>
      </div>

      <p className="mt-3 text-center text-[12px] leading-snug text-mist">
        {token.isGraduated ? "Trades route through the locked Uniswap pool." : "Trades settle on the bonding curve."}
      </p>
    </div>
  );
}

function PresetButton({
  children,
  onClick,
  active,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "h-9 rounded-full border text-[13px] font-medium tabular-nums transition-colors disabled:opacity-40",
        active ? "border-ink bg-ink text-white" : "border-line text-graphite hover:border-line-strong hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-graphite">{label}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}
