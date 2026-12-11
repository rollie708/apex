import type { MarketState, Trade, UserState } from "@/lib/market/types";

export function emptyUser(): UserState {
  return { positions: {}, claims: [], earningsByDay: {}, volumeEth: 0, tradesCount: 0, realizedPnlEth: 0 };
}

export function dayKey(t: number) {
  return new Date(t).toISOString().slice(0, 10);
}

/** Recent trades for one token, newest first. */
export function tradesFor(s: MarketState, tokenId: string, limit = 40) {
  const out: Trade[] = [];
  const id = tokenId.toLowerCase();
  for (const trade of s.trades) {
    if (trade.tokenId.toLowerCase() === id) out.push(trade);
    if (out.length >= limit) break;
  }
  return out;
}
