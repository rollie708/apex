import { ETH_USD } from "@/lib/config";
import { GRADUATION_ETH, curveProgress, marketCapUsd, priceEth } from "@/lib/market/curve";
import { dayKey } from "@/lib/market/engine";
import type { Address, MarketState, Token } from "@/lib/market/types";
import { creatorXp, rankFor, traderXp } from "@/lib/ranks";
import { POOL_SPLIT, rewardShare } from "@/lib/season";

const DAY = 24 * 60 * 60 * 1000;

export type TokenView = Token & {
  priceEth: number;
  priceUsd: number;
  mcapUsd: number;
  progress: number;
  change24h: number;
  isGraduated: boolean;
  ethToGraduate: number;
};

export function viewToken(token: Token, now = Date.now()): TokenView {
  const price = priceEth(token.realEth);
  const since = now - DAY;
  const history = token.history;
  let base = history[0]?.p ?? price;
  for (let i = 0; i < history.length; i++) {
    if (history[i].t >= since) {
      const prev = history[i - 1];
      if (prev && history[i].t > prev.t) {
        // Interpolate the price exactly 24h ago between the two surrounding points.
        const f = (since - prev.t) / (history[i].t - prev.t);
        base = prev.p + (history[i].p - prev.p) * f;
      } else {
        base = history[i].p;
      }
      break;
    }
  }
  return {
    ...token,
    priceEth: price,
    priceUsd: price * ETH_USD,
    mcapUsd: marketCapUsd(token.realEth),
    progress: curveProgress(token.realEth),
    change24h: base > 0 ? price / base - 1 : 0,
    isGraduated: Boolean(token.graduatedAt),
    ethToGraduate: Math.max(0, GRADUATION_ETH - token.realEth),
  };
}

export function findToken(state: MarketState, address: string) {
  return state.tokens[address.toLowerCase()];
}

export type LaunchFilter = "trending" | "newest" | "near" | "graduated" | "mcap";

export const LAUNCH_FILTERS: Array<{ value: LaunchFilter; label: string }> = [
  { value: "trending", label: "Trending" },
  { value: "newest", label: "Newest" },
  { value: "near", label: "Near graduation" },
  { value: "graduated", label: "Graduated" },
  { value: "mcap", label: "Market cap" },
];

export function trendScore(t: TokenView) {
  return Math.sqrt(t.volume24hEth) * (0.4 + t.heat) * (t.isGraduated ? 0.45 : 1) + t.createdAt / 1e15;
}

export function listTokens(state: MarketState, filter: LaunchFilter, query = ""): TokenView[] {
  const now = Date.now();
  const q = query.trim().toLowerCase();
  let list = Object.values(state.tokens).map((t) => viewToken(t, now));
  if (q) {
    list = list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.ticker.toLowerCase().includes(q) ||
        t.id.toLowerCase() === q ||
        t.creator.toLowerCase() === q ||
        (state.handles[t.creator.toLowerCase()] ?? "").includes(q),
    );
  }
  switch (filter) {
    case "newest":
      return list.sort((a, b) => b.createdAt - a.createdAt);
    case "near":
      return list.filter((t) => !t.isGraduated && t.progress >= 0.4).sort((a, b) => b.progress - a.progress);
    case "graduated":
      return list.filter((t) => t.isGraduated).sort((a, b) => b.mcapUsd - a.mcapUsd);
    case "mcap":
      return list.sort((a, b) => b.mcapUsd - a.mcapUsd);
    case "trending":
    default:
      return list.sort((a, b) => trendScore(b) - trendScore(a));
  }
}

export function marketStats(state: MarketState) {
  let volume = 0;
  let holders = 0;
  let creators = 0;
  let graduated = 0;
  let volume24h = 0;
  const tokens = Object.values(state.tokens);
  for (const t of tokens) {
    volume += t.volumeEth;
    volume24h += t.volume24hEth;
    holders += t.holdersPaidEth;
    creators += t.creatorEarnedEth;
    if (t.graduatedAt) graduated++;
  }
  return {
    launched: tokens.length,
    volumeEth: volume,
    volume24hEth: volume24h,
    paidToHoldersEth: holders,
    paidToCreatorsEth: creators,
    graduated,
  };
}

/** Lifetime creator stats per address, from every token ever launched. */
function creatorTotals(state: MarketState) {
  const totals = new Map<string, { launched: number; graduated: number; volumeEth: number }>();
  for (const t of Object.values(state.tokens)) {
    const k = t.creator.toLowerCase();
    const row = totals.get(k) ?? { launched: 0, graduated: 0, volumeEth: 0 };
    row.launched += 1;
    row.graduated += t.graduatedAt ? 1 : 0;
    row.volumeEth += t.volumeEth;
    totals.set(k, row);
  }
  return totals;
}

/** Lifetime XP (sets the rank, never resets). */
export function lifetimeXp(state: MarketState, address: string, totals = creatorTotals(state)) {
  const k = address.toLowerCase();
  const c = totals.get(k);
  const creator = c ? creatorXp(c.launched, c.graduated, c.volumeEth) : 0;
  return creator + traderXp(state.users[k]?.volumeEth ?? 0);
}

/* ---------------------------------------------------------------- Leaderboards */

export type CreatorRow = {
  position: number;
  address: Address;
  handle?: string;
  launched: number;
  graduated: number;
  volumeEth: number;
  earnedEth: number;
  xp: number;
  lifetimeXp: number;
  rewardEth: number;
  isYou: boolean;
};

export type TraderRow = {
  position: number;
  address: Address;
  handle?: string;
  volumeEth: number;
  trades: number;
  pnlEth: number;
  xp: number;
  lifetimeXp: number;
  rewardEth: number;
  isYou: boolean;
};

export function creatorBoard(state: MarketState, you?: string): CreatorRow[] {
  const totals = creatorTotals(state);
  const pool = state.season.poolEth * POOL_SPLIT.creators;
  return Object.entries(state.season.creators)
    .map(([k, c]) => ({
      address: (Object.values(state.tokens).find((t) => t.creator.toLowerCase() === k)?.creator ?? k) as Address,
      handle: state.handles[k],
      launched: c.launched,
      graduated: c.graduated,
      volumeEth: c.volumeEth,
      earnedEth: c.earnedEth,
      xp: creatorXp(c.launched, c.graduated, c.volumeEth),
      lifetimeXp: lifetimeXp(state, k, totals),
      isYou: Boolean(you && k === you.toLowerCase()),
    }))
    .filter((row) => row.xp > 0)
    .sort((a, b) => b.xp - a.xp)
    .map((row, i) => ({ ...row, position: i + 1, rewardEth: pool * rewardShare(i + 1) }));
}

export function traderBoard(state: MarketState, you?: string): TraderRow[] {
  const totals = creatorTotals(state);
  const pool = state.season.poolEth * POOL_SPLIT.traders;
  const display = new Map<string, Address>();
  for (const trade of state.trades) display.set(trade.trader.toLowerCase(), trade.trader);
  return Object.entries(state.season.traders)
    .map(([k, t]) => ({
      address: display.get(k) ?? (k as Address),
      handle: state.handles[k],
      volumeEth: t.volumeEth,
      trades: t.trades,
      pnlEth: t.pnlEth,
      xp: traderXp(t.volumeEth),
      lifetimeXp: lifetimeXp(state, k, totals),
      isYou: Boolean(you && k === you.toLowerCase()),
    }))
    .filter((row) => row.xp > 0)
    .sort((a, b) => b.xp - a.xp)
    .map((row, i) => ({ ...row, position: i + 1, rewardEth: pool * rewardShare(i + 1) }));
}

/* ---------------------------------------------------------------- Profiles */

export type Holding = {
  token: TokenView;
  tokens: number;
  valueEth: number;
  costEth: number;
  shareOfSupply: number;
};

export type ProfileSummary = {
  address: Address;
  handle?: string;
  launched: TokenView[];
  holdings: Holding[];
  creatorEarnedEth: number;
  creatorClaimableEth: number;
  holderPendingEth: number;
  holderClaimedEth: number;
  totalEarnedEth: number;
  volumeOnTokensEth: number;
  graduated: number;
  xp: number;
  rank: ReturnType<typeof rankFor>;
  creatorPosition?: number;
  traderPosition?: number;
  earningsSeries: Array<{ day: string; t: number; eth: number }>;
  claims: Array<{ id: string; t: number; eth: number; kind: "creator" | "holder" }>;
};

export function profileSummary(state: MarketState, address: Address): ProfileSummary {
  const k = address.toLowerCase();
  const now = Date.now();
  const user = state.users[k];
  const launched = Object.values(state.tokens)
    .filter((t) => t.creator.toLowerCase() === k)
    .map((t) => viewToken(t, now))
    .sort((a, b) => b.createdAt - a.createdAt);

  let creatorEarnedEth = 0;
  let volumeOnTokensEth = 0;
  let graduated = 0;
  for (const t of launched) {
    creatorEarnedEth += t.creatorEarnedEth;
    volumeOnTokensEth += t.volumeEth;
    if (t.isGraduated) graduated++;
  }

  const holdings: Holding[] = [];
  for (const [tokenKey, position] of Object.entries(user?.positions ?? {})) {
    const token = state.tokens[tokenKey];
    if (!token || position.tokens <= 1e-9) continue;
    holdings.push({
      token: viewToken(token, now),
      tokens: position.tokens,
      valueEth: position.tokens * priceEth(token.realEth),
      costEth: position.costEth,
      shareOfSupply: position.tokens / 1_000_000_000,
    });
  }
  holdings.sort((a, b) => b.valueEth - a.valueEth);

  const claimable = state.claimable[k];
  const holderClaimedEth = (user?.claims ?? []).filter((c) => c.kind === "holder").reduce((sum, c) => sum + c.eth, 0);
  const holderPendingEth = claimable?.holderEth ?? 0;
  const xp = lifetimeXp(state, k);

  const series: Array<{ day: string; t: number; eth: number }> = [];
  for (let i = 29; i >= 0; i--) {
    const t = now - i * DAY;
    const day = dayKey(t);
    series.push({ day, t, eth: user?.earningsByDay[day] ?? 0 });
  }

  return {
    address,
    handle: state.handles[k],
    launched,
    holdings,
    creatorEarnedEth,
    creatorClaimableEth: claimable?.creatorEth ?? 0,
    holderPendingEth,
    holderClaimedEth,
    totalEarnedEth: creatorEarnedEth + holderClaimedEth + holderPendingEth,
    volumeOnTokensEth,
    graduated,
    xp,
    rank: rankFor(xp),
    creatorPosition: creatorBoard(state, address).find((r) => r.address.toLowerCase() === k)?.position,
    traderPosition: traderBoard(state, address).find((r) => r.address.toLowerCase() === k)?.position,
    earningsSeries: series,
    claims: (user?.claims ?? []).slice().sort((a, b) => b.t - a.t),
  };
}
