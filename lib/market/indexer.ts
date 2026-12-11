import { PROTOCOL } from "@/lib/config";
import { priceEth } from "@/lib/market/curve";
import { dayKey, emptyUser } from "@/lib/market/engine";
import type {
  Address,
  MarketState,
  MarketStatus,
  Season,
  SeasonCreator,
  SeasonTrader,
  Socials,
  Token,
  Trade,
  UserState,
} from "@/lib/market/types";
import { hashString } from "@/lib/random";
import { seasonAt } from "@/lib/season";

/**
 * Builds the market view from Apex contract events. Pure and synchronous, so
 * it works the same whether events come from an RPC (lib/market/chain.ts) or a
 * hosted indexer.
 */

type Base = { block: number; logIndex: number; txHash: string };

export type ApexEvent =
  | (Base & {
      kind: "created";
      token: Address;
      creator: Address;
      name: string;
      symbol: string;
      metadataURI: string;
      creatorBps: number;
      holderBps: number;
      t: number;
    })
  | (Base & {
      kind: "trade";
      token: Address;
      trader: Address;
      isBuy: boolean;
      eth: number;
      tokens: number;
      fee: number;
      realEthAfter: number;
      t: number;
    })
  | (Base & { kind: "graduated"; token: Address; t: number })
  | (Base & { kind: "claim"; claim: "creator" | "holder"; account: Address; eth: number; t: number });

export type TokenMetadata = { description?: string; image?: string; socials?: Socials };

const HUES = [222, 160, 32, 350, 268, 190, 12, 96, 300, 44];
const MAX_HISTORY = 600;
const SNAPSHOT_TRADES = 3000;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const DUST = 1e-9;

const key = (address: string) => address.toLowerCase();

export class MarketIndexer {
  private tokens = new Map<string, Token>();
  private trades: Trade[] = []; // oldest first
  private users = new Map<string, UserState>();
  private metadata = new Map<string, TokenMetadata>();
  private seen = new Set<string>();

  ingest(events: ApexEvent[]) {
    const sorted = [...events].sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);
    for (const event of sorted) {
      const id = `${event.txHash}:${event.logIndex}`;
      if (this.seen.has(id)) continue; // re-delivered log
      this.seen.add(id);
      if (event.kind === "created") this.created(event);
      else if (event.kind === "trade") this.trade(event, id);
      else if (event.kind === "graduated") this.graduated(event);
      else this.claim(event, id);
    }
  }

  /** Tokens whose metadata hasn't been fetched yet. */
  pendingMetadata(): Array<{ id: string; uri: string }> {
    const out: Array<{ id: string; uri: string }> = [];
    for (const [id, token] of this.tokens) if (token.metadataURI && !this.metadata.has(id)) out.push({ id, uri: token.metadataURI });
    return out;
  }

  setMetadata(tokenId: string, meta: TokenMetadata) {
    this.metadata.set(key(tokenId), meta);
  }

  private user(address: string) {
    const k = key(address);
    const existing = this.users.get(k);
    if (existing) return existing;
    const fresh = emptyUser();
    this.users.set(k, fresh);
    return fresh;
  }

  private created(e: Extract<ApexEvent, { kind: "created" }>) {
    const creatorPct = e.creatorBps / 100;
    const holdersPct = e.holderBps / 100;
    const t = e.t * 1000;
    this.tokens.set(key(e.token), {
      id: e.token,
      name: e.name,
      ticker: e.symbol,
      description: "",
      metadataURI: e.metadataURI || undefined,
      hue: HUES[hashString(key(e.token)) % HUES.length],
      creator: e.creator,
      createdAt: t,
      realEth: 0,
      split: { creator: creatorPct, holders: holdersPct, protocol: Math.max(0, 100 - creatorPct - holdersPct) },
      volumeEth: 0,
      volume24hEth: 0,
      trades: 0,
      holders: 0,
      creatorEarnedEth: 0,
      holdersPaidEth: 0,
      protocolEth: 0,
      socials: {},
      history: [{ t, p: priceEth(0) }],
      heat: 0,
    });
    this.user(e.creator);
  }

  private trade(e: Extract<ApexEvent, { kind: "trade" }>, id: string) {
    const tokenKey = key(e.token);
    const token = this.tokens.get(tokenKey);
    if (!token) return; // not an Apex token
    const t = e.t * 1000;
    const creatorFee = (e.fee * token.split.creator) / 100;
    const holdersFee = (e.fee * token.split.holders) / 100;
    const protocolFee = (e.fee * token.split.protocol) / 100;

    const history = token.history.concat({ t, p: priceEth(e.realEthAfter) });
    if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);

    this.tokens.set(tokenKey, {
      ...token,
      realEth: e.realEthAfter,
      volumeEth: token.volumeEth + e.eth,
      trades: token.trades + 1,
      creatorEarnedEth: token.creatorEarnedEth + creatorFee,
      holdersPaidEth: token.holdersPaidEth + holdersFee,
      protocolEth: token.protocolEth + protocolFee,
      history,
    });

    // Trader position, at average cost. Tokens moved by plain transfers aren't
    // seen here, so balances are clamped at zero.
    const user = this.user(e.trader);
    const position = user.positions[tokenKey] ?? { tokens: 0, costEth: 0 };
    let realized: number | undefined;
    if (e.isBuy) {
      user.positions[tokenKey] = { tokens: position.tokens + e.tokens, costEth: position.costEth + e.eth };
    } else {
      const sold = Math.min(e.tokens, position.tokens);
      const costPart = position.tokens > 0 ? (position.costEth * sold) / position.tokens : 0;
      realized = e.eth - e.fee - costPart;
      user.positions[tokenKey] = { tokens: Math.max(0, position.tokens - sold), costEth: Math.max(0, position.costEth - costPart) };
      user.realizedPnlEth += realized;
    }
    user.volumeEth += e.eth;
    user.tradesCount += 1;

    const creator = this.user(token.creator);
    const day = dayKey(t);
    creator.earningsByDay[day] = (creator.earningsByDay[day] ?? 0) + creatorFee;

    this.trades.push({
      id,
      tokenId: token.id,
      side: e.isBuy ? "buy" : "sell",
      trader: e.trader,
      eth: e.eth,
      tokens: e.tokens,
      fee: e.fee,
      priceEth: e.tokens > 0 ? e.eth / e.tokens : priceEth(e.realEthAfter),
      t,
      realizedPnlEth: realized,
    });
  }

  private graduated(e: Extract<ApexEvent, { kind: "graduated" }>) {
    const token = this.tokens.get(key(e.token));
    if (token && !token.graduatedAt) this.tokens.set(key(e.token), { ...token, graduatedAt: e.t * 1000 });
  }

  private claim(e: Extract<ApexEvent, { kind: "claim" }>, id: string) {
    this.user(e.account).claims.push({ id, t: e.t * 1000, eth: e.eth, kind: e.claim });
  }

  snapshot(
    now: number,
    extras: { status: MarketStatus; error?: string; syncedBlock?: number; claimable: MarketState["claimable"] },
  ): MarketState {
    const dayAgo = now - DAY;
    const hourAgo = now - HOUR;
    const season = seasonAt(now);

    const volume24h = new Map<string, number>();
    const tradesLastHour = new Map<string, number>();
    const seasonCreators: Record<string, SeasonCreator> = {};
    const seasonTraders: Record<string, SeasonTrader> = {};
    let poolEth = 0;

    for (let i = this.trades.length - 1; i >= 0; i--) {
      const trade = this.trades[i];
      if (trade.t < Math.min(dayAgo, season.start)) break;
      const tk = key(trade.tokenId);
      if (trade.t >= dayAgo) volume24h.set(tk, (volume24h.get(tk) ?? 0) + trade.eth);
      if (trade.t >= hourAgo) tradesLastHour.set(tk, (tradesLastHour.get(tk) ?? 0) + 1);
      if (trade.t >= season.start) {
        const token = this.tokens.get(tk);
        if (!token) continue;
        const c = (seasonCreators[key(token.creator)] ??= { launched: 0, graduated: 0, volumeEth: 0, earnedEth: 0 });
        c.volumeEth += trade.eth;
        c.earnedEth += (trade.fee * token.split.creator) / 100;
        const tr = (seasonTraders[key(trade.trader)] ??= { volumeEth: 0, trades: 0, pnlEth: 0 });
        tr.volumeEth += trade.eth;
        tr.trades += 1;
        tr.pnlEth += trade.realizedPnlEth ?? 0;
        poolEth += ((trade.fee * token.split.protocol) / 100) * (PROTOCOL.seasonPoolSharePct / 100);
      }
    }

    // Holders: wallets with a balance bought through Apex.
    const holders = new Map<string, number>();
    for (const user of this.users.values()) {
      for (const [tk, position] of Object.entries(user.positions)) {
        if (position.tokens > DUST) holders.set(tk, (holders.get(tk) ?? 0) + 1);
      }
    }

    const tokens: Record<string, Token> = {};
    for (const [tk, token] of this.tokens) {
      const meta = this.metadata.get(tk);
      if (token.createdAt >= season.start) {
        const c = (seasonCreators[key(token.creator)] ??= { launched: 0, graduated: 0, volumeEth: 0, earnedEth: 0 });
        c.launched += 1;
      }
      if (token.graduatedAt && token.graduatedAt >= season.start) {
        const c = (seasonCreators[key(token.creator)] ??= { launched: 0, graduated: 0, volumeEth: 0, earnedEth: 0 });
        c.graduated += 1;
      }
      tokens[tk] = {
        ...token,
        description: meta?.description ?? token.description,
        image: meta?.image ?? token.image,
        socials: meta?.socials ?? token.socials,
        volume24hEth: volume24h.get(tk) ?? 0,
        heat: Math.min(1, (tradesLastHour.get(tk) ?? 0) / 20),
        holders: holders.get(tk) ?? 0,
      };
    }

    const users: Record<string, UserState> = {};
    for (const [k, user] of this.users) {
      users[k] = { ...user, positions: { ...user.positions }, claims: [...user.claims], earningsByDay: { ...user.earningsByDay } };
    }

    const seasonState: Season = {
      number: season.number,
      start: season.start,
      end: season.end,
      poolEth,
      creators: seasonCreators,
      traders: seasonTraders,
    };

    return {
      status: extras.status,
      error: extras.error,
      syncedBlock: extras.syncedBlock,
      tokens,
      trades: this.trades.slice(-SNAPSHOT_TRADES).reverse(),
      users,
      handles: {},
      season: seasonState,
      claimable: extras.claimable,
      updatedAt: now,
    };
  }
}
