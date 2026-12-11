/**
 * Ranks follow the climb: every creator and trader starts at the trailhead.
 * XP is lifetime; leaderboards use the current season's XP.
 */
export const RANKS = [
  { name: "Trailhead", minXp: 0 },
  { name: "Basecamp", minXp: 1_000 },
  { name: "Ridge", minXp: 5_000 },
  { name: "Summit", minXp: 20_000 },
  { name: "Apex", minXp: 60_000 },
] as const;

export type RankName = (typeof RANKS)[number]["name"];

export const XP_RULES = [
  { label: "Launch a token", xp: "250 XP" },
  { label: "Your token graduates", xp: "2,500 XP" },
  { label: "Volume on your tokens", xp: "10 XP per 0.1 ETH" },
  { label: "Trading", xp: "10 XP per 0.01 ETH" },
] as const;

export function creatorXp(tokensLaunched: number, graduated: number, volumeOnTokensEth: number) {
  return Math.round(tokensLaunched * 250 + graduated * 2500 + volumeOnTokensEth * 100);
}

export function traderXp(volumeEth: number) {
  return Math.round(volumeEth * 1000);
}

export function rankFor(xp: number) {
  let index = 0;
  for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].minXp) index = i;
  const current = RANKS[index];
  const next = RANKS[index + 1];
  const progress = next ? (xp - current.minXp) / (next.minXp - current.minXp) : 1;
  return {
    index,
    name: current.name as RankName,
    next: next?.name as RankName | undefined,
    nextAt: next?.minXp,
    toNext: next ? next.minXp - xp : 0,
    progress: Math.max(0, Math.min(1, progress)),
  };
}
