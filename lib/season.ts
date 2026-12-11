import { PROTOCOL } from "@/lib/config";

/** Seasons run in 28-day cycles from this date. */
const EPOCH = Date.UTC(2026, 6, 6); // July 6, 2026, the Monday after Robinhood Chain mainnet
const LENGTH = 28 * 24 * 60 * 60 * 1000;

export function seasonAt(now: number) {
  const index = Math.max(0, Math.floor((now - EPOCH) / LENGTH));
  const start = EPOCH + index * LENGTH;
  const end = start + LENGTH;
  return {
    number: index + 1,
    start,
    end,
    msLeft: end - now,
    elapsed: (now - start) / LENGTH,
  };
}

/**
 * Share of a leaderboard's pool by finishing position.
 * 1st 20%, 2nd 12%, 3rd 8%, 4th–10th 4% each, 11th–25th 2% each.
 * The last 2% rolls into next season.
 */
export function rewardShare(position: number) {
  if (position === 1) return 0.2;
  if (position === 2) return 0.12;
  if (position === 3) return 0.08;
  if (position <= 10) return 0.04;
  if (position <= 25) return 0.02;
  return 0;
}

/** Pool split between the two leaderboards. */
export const POOL_SPLIT = { creators: 0.6, traders: 0.4 } as const;

export const SEASON_FUNDING_NOTE = `${PROTOCOL.seasonPoolSharePct}% of protocol fees fund the season pool.`;
