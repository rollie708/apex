import { createPublicClient, http, type PublicClient } from "viem";
import { robinhoodChain } from "@/lib/chain";
import { CHAIN, CONTRACTS, INDEXING, IPFS_GATEWAY } from "@/lib/config";
import { apexFactoryAbi, apexRewardsAbi, apexRouterAbi } from "@/lib/contracts";
import type { ApexEvent, TokenMetadata } from "@/lib/market/indexer";
import type { Address } from "@/lib/market/types";

/**
 * Reads Apex events straight from Robinhood Chain over JSON-RPC.
 *
 * Fine at launch. As volume grows, move this to a hosted indexer (Ponder,
 * a subgraph, or your own service) that serves the same ApexEvent list, and
 * keep MarketIndexer as is.
 */

let client: PublicClient | null = null;
function rpc(): PublicClient {
  client ??= createPublicClient({ chain: robinhoodChain, transport: http(CHAIN.rpcUrl) }) as PublicClient;
  return client;
}

const WEI = 1e18;
const toEth = (value: bigint) => Number(value) / WEI;

export function latestBlock() {
  return rpc().getBlockNumber();
}

let chunk = INDEXING.chunkSize;

/** All Apex events between two blocks, inclusive, in chunks the RPC accepts. */
export async function fetchEvents(from: bigint, to: bigint): Promise<ApexEvent[]> {
  const events: ApexEvent[] = [];
  let start = from;
  while (start <= to) {
    const end = start + chunk - BigInt(1) > to ? to : start + chunk - BigInt(1);
    try {
      events.push(...(await fetchRange(start, end)));
      start = end + BigInt(1);
    } catch (error) {
      // Most providers cap eth_getLogs by block range or result size.
      if (chunk <= BigInt(500)) throw error;
      chunk = chunk / BigInt(2);
    }
  }
  return events;
}

async function fetchRange(fromBlock: bigint, toBlock: bigint): Promise<ApexEvent[]> {
  const factory = CONTRACTS.factory;
  const router = CONTRACTS.router;
  const rewards = CONTRACTS.rewards;
  if (!factory || !router) return [];
  const client = rpc();
  const range = { fromBlock, toBlock, strict: true } as const;

  const [created, trades, graduated, creatorClaims, holderClaims] = await Promise.all([
    client.getContractEvents({ address: factory, abi: apexFactoryAbi, eventName: "TokenCreated", ...range }),
    client.getContractEvents({ address: router, abi: apexRouterAbi, eventName: "Trade", ...range }),
    client.getContractEvents({ address: router, abi: apexRouterAbi, eventName: "Graduated", ...range }),
    rewards ? client.getContractEvents({ address: rewards, abi: apexRewardsAbi, eventName: "CreatorFeesClaimed", ...range }) : null,
    rewards ? client.getContractEvents({ address: rewards, abi: apexRewardsAbi, eventName: "HolderRewardsClaimed", ...range }) : null,
  ]);

  const base = (log: { blockNumber: bigint | null; logIndex: number | null; transactionHash: string | null }) => ({
    block: Number(log.blockNumber ?? BigInt(0)),
    logIndex: log.logIndex ?? 0,
    txHash: log.transactionHash ?? "",
  });

  const out: ApexEvent[] = [];
  for (const log of created) {
    out.push({
      ...base(log),
      kind: "created",
      token: log.args.token,
      creator: log.args.creator,
      name: log.args.name,
      symbol: log.args.symbol,
      metadataURI: log.args.metadataURI,
      creatorBps: Number(log.args.creatorFeeShareBps),
      holderBps: Number(log.args.holderFeeShareBps),
      t: Number(log.args.timestamp),
    });
  }
  for (const log of trades) {
    out.push({
      ...base(log),
      kind: "trade",
      token: log.args.token,
      trader: log.args.trader,
      isBuy: log.args.isBuy,
      eth: toEth(log.args.ethAmount),
      tokens: toEth(log.args.tokenAmount),
      fee: toEth(log.args.fee),
      realEthAfter: toEth(log.args.realEthAfter),
      t: Number(log.args.timestamp),
    });
  }
  for (const log of graduated) {
    out.push({ ...base(log), kind: "graduated", token: log.args.token, t: Number(log.args.timestamp) });
  }
  for (const log of creatorClaims ?? []) {
    out.push({ ...base(log), kind: "claim", claim: "creator", account: log.args.creator, eth: toEth(log.args.amount), t: Number(log.args.timestamp) });
  }
  for (const log of holderClaims ?? []) {
    out.push({ ...base(log), kind: "claim", claim: "holder", account: log.args.holder, eth: toEth(log.args.amount), t: Number(log.args.timestamp) });
  }
  return out;
}

/** What the Rewards contract says this wallet can claim right now. */
export async function readClaimable(account: Address) {
  const rewards = CONTRACTS.rewards;
  if (!rewards) return { creatorEth: 0, holderEth: 0 };
  const client = rpc();
  const [creator, holder] = await Promise.all([
    client.readContract({ address: rewards, abi: apexRewardsAbi, functionName: "claimableCreatorFees", args: [account] }),
    client.readContract({ address: rewards, abi: apexRewardsAbi, functionName: "pendingHolderRewards", args: [account] }),
  ]);
  return { creatorEth: toEth(creator), holderEth: toEth(holder) };
}

/* ------------------------------------------------------------------ Metadata */

function gatewayUrl(uri: string) {
  if (uri.startsWith("ipfs://")) return `${IPFS_GATEWAY}/ipfs/${uri.slice(7).replace(/^ipfs\//, "")}`;
  return uri;
}

function safeLink(value: unknown) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function safeImage(value: unknown) {
  if (typeof value !== "string") return undefined;
  if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(value)) return value;
  return safeLink(gatewayUrl(value));
}

/** Token metadata JSON: { description, image, socials: { website, x, telegram } }. */
export async function resolveMetadata(uri: string): Promise<TokenMetadata> {
  let json: Record<string, unknown>;
  if (uri.startsWith("data:application/json")) {
    const comma = uri.indexOf(",");
    const body = uri.slice(comma + 1);
    const text = uri.slice(0, comma).includes(";base64")
      ? new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)))
      : decodeURIComponent(body);
    json = JSON.parse(text);
  } else {
    const url = safeLink(gatewayUrl(uri));
    if (!url) return {};
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return {};
    json = await res.json();
  }
  const socials = (json.socials ?? {}) as Record<string, unknown>;
  return {
    description: typeof json.description === "string" ? json.description.slice(0, 500) : undefined,
    image: safeImage(json.image),
    socials: {
      website: safeLink(socials.website ?? json.external_url),
      x: safeLink(socials.x ?? json.twitter),
      telegram: safeLink(socials.telegram ?? json.telegram),
    },
  };
}
