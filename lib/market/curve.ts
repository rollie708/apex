import { ETH_USD, PROTOCOL } from "@/lib/config";

/**
 * Constant-product bonding curve on virtual reserves.
 *   x = virtualEth + realEth     (ETH side)
 *   y = K / x                    (token side)
 *   price = x / y  (ETH per token)
 *
 * The curve sells `curveSupply` tokens. At that point the raised ETH and the
 * remaining `lpSupply` tokens seed a Uniswap pool and the LP tokens are locked.
 */
export const K = PROTOCOL.virtualEth * PROTOCOL.virtualTokens;

/** ETH raised when the last curve token is sold (≈ 3.52 ETH). */
export const GRADUATION_ETH = K / (PROTOCOL.virtualTokens - PROTOCOL.curveSupply) - PROTOCOL.virtualEth;

export const FEE_RATE = PROTOCOL.feeBps / 10_000;

export function reserves(realEth: number) {
  const x = PROTOCOL.virtualEth + Math.max(0, realEth);
  return { x, y: K / x };
}

export function priceEth(realEth: number) {
  const { x, y } = reserves(realEth);
  return x / y;
}

export function priceUsd(realEth: number) {
  return priceEth(realEth) * ETH_USD;
}

export function marketCapEth(realEth: number) {
  return priceEth(realEth) * PROTOCOL.totalSupply;
}

export function marketCapUsd(realEth: number) {
  return marketCapEth(realEth) * ETH_USD;
}

/** Tokens held by traders (sold from the curve, or bought from the pool after graduation). */
export function circulatingTokens(realEth: number) {
  return PROTOCOL.virtualTokens - reserves(realEth).y;
}

/** 0–1, measured in ETH raised against the graduation target. */
export function curveProgress(realEth: number) {
  return Math.min(1, Math.max(0, realEth / GRADUATION_ETH));
}

/** Price at a given progress (0–1) along the curve, for drawing it. */
export function priceAtProgress(progress: number) {
  return priceEth(progress * GRADUATION_ETH);
}

export type BuyQuote = {
  fee: number;
  tokensOut: number;
  newRealEth: number;
  avgPriceEth: number;
  priceImpact: number;
};

export function quoteBuy(realEth: number, ethIn: number): BuyQuote {
  if (!(ethIn > 0)) return { fee: 0, tokensOut: 0, newRealEth: realEth, avgPriceEth: priceEth(realEth), priceImpact: 0 };
  const fee = ethIn * FEE_RATE;
  const net = ethIn - fee;
  const { x, y } = reserves(realEth);
  const x1 = x + net;
  const y1 = K / x1;
  const tokensOut = y - y1;
  return {
    fee,
    tokensOut,
    newRealEth: realEth + net,
    avgPriceEth: net / tokensOut,
    priceImpact: x1 / y1 / (x / y) - 1,
  };
}

export type SellQuote = {
  fee: number;
  grossEth: number;
  ethOut: number;
  newRealEth: number;
  priceImpact: number;
};

export function quoteSell(realEth: number, tokensIn: number): SellQuote {
  if (!(tokensIn > 0)) return { fee: 0, grossEth: 0, ethOut: 0, newRealEth: realEth, priceImpact: 0 };
  const { x, y } = reserves(realEth);
  const y1 = y + tokensIn;
  const x1 = K / y1;
  const grossEth = Math.min(realEth, x - x1);
  const fee = grossEth * FEE_RATE;
  return {
    fee,
    grossEth,
    ethOut: grossEth - fee,
    newRealEth: realEth - grossEth,
    priceImpact: x1 / y1 / (x / y) - 1,
  };
}

export function splitFee(fee: number, split: { creator: number; holders: number; protocol: number }) {
  return {
    creator: (fee * split.creator) / 100,
    holders: (fee * split.holders) / 100,
    protocol: (fee * split.protocol) / 100,
  };
}

export function splitFromCreatorPct(creatorPct: number) {
  const protocol = PROTOCOL.protocolSharePct;
  const creator = Math.max(0, Math.min(PROTOCOL.maxCreatorPct, Math.round(creatorPct)));
  return { creator, holders: 100 - protocol - creator, protocol };
}
