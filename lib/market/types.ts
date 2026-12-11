export type Address = `0x${string}`;

/** Percent of the trading fee that goes to each party. Always sums to 100. */
export type Split = { creator: number; holders: number; protocol: number };

export type PricePoint = { t: number; p: number };

export type Socials = { website?: string; x?: string; telegram?: string };

export type Token = {
  id: Address;
  name: string;
  ticker: string;
  description: string;
  /** From the token's metadata (IPFS or https). When absent, a generated mark is drawn. */
  image?: string;
  metadataURI?: string;
  hue: number;
  creator: Address;
  createdAt: number;
  /** ETH held by the curve. Drives price and progress. */
  realEth: number;
  split: Split;
  volumeEth: number;
  volume24hEth: number;
  trades: number;
  holders: number;
  creatorEarnedEth: number;
  holdersPaidEth: number;
  protocolEth: number;
  graduatedAt?: number;
  socials: Socials;
  history: PricePoint[];
  /** 0–1, from trading activity in the last hour. Used for trending. */
  heat: number;
};

export type Side = "buy" | "sell";

export type Trade = {
  id: string;
  tokenId: Address;
  side: Side;
  trader: Address;
  /** Gross ETH value of the trade. */
  eth: number;
  tokens: number;
  fee: number;
  priceEth: number;
  t: number;
  realizedPnlEth?: number;
};

export type Position = { tokens: number; costEth: number };

export type ClaimRecord = { id: string; t: number; eth: number; kind: "creator" | "holder" };

export type UserState = {
  positions: Record<string, Position>;
  claims: ClaimRecord[];
  /** Creator fee income keyed by day (YYYY-MM-DD). */
  earningsByDay: Record<string, number>;
  volumeEth: number;
  tradesCount: number;
  realizedPnlEth: number;
};

export type SeasonCreator = { launched: number; graduated: number; volumeEth: number; earnedEth: number };
export type SeasonTrader = { volumeEth: number; trades: number; pnlEth: number };

export type Season = {
  number: number;
  start: number;
  end: number;
  poolEth: number;
  creators: Record<string, SeasonCreator>;
  traders: Record<string, SeasonTrader>;
};

/**
 * loading       first sync in progress
 * ready         synced with the chain
 * error         the first sync failed (retrying)
 * not-deployed  no Apex contract addresses configured, so there is nothing to read
 */
export type MarketStatus = "loading" | "ready" | "error" | "not-deployed";

export type MarketState = {
  status: MarketStatus;
  /** Set when the last sync failed, even if earlier data is still shown. */
  error?: string;
  syncedBlock?: number;
  tokens: Record<string, Token>;
  /** Newest first. */
  trades: Trade[];
  users: Record<string, UserState>;
  /** Display names by address, for a future naming service. Empty for now. */
  handles: Record<string, string>;
  season: Season;
  /** Read from the Rewards contract for the connected wallet. */
  claimable: Record<string, { creatorEth: number; holderEth: number }>;
  updatedAt: number;
};
