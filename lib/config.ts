import type { Address } from "@/lib/market/types";

/** Robinhood Chain mainnet. Gas is paid in ETH. */
export const CHAIN = {
  id: 4663,
  name: "Robinhood Chain",
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || "https://rpc.mainnet.chain.robinhood.com",
  explorerUrl: "https://robinhoodchain.blockscout.com",
} as const;

/** Protocol parameters shared by the UI and trade quotes. Must match the deployed contracts. */
export const PROTOCOL = {
  totalSupply: 1_000_000_000,
  /** Tokens sold on the bonding curve before graduation. */
  curveSupply: 800_000_000,
  /** Tokens paired with the raised ETH in the Uniswap pool. LP is locked forever. */
  lpSupply: 200_000_000,
  /** Virtual reserves that set the curve's starting price. */
  virtualEth: 1.2,
  virtualTokens: 1_073_000_000,
  /** Trading fee on every buy and sell, in basis points. */
  feeBps: 100,
  /** Share of the fee kept by the protocol, in percent. Fixed. */
  protocolSharePct: 20,
  /** The creator can take between 0% and this share of the fee; holders get the rest. */
  maxCreatorPct: 60,
  defaultCreatorPct: 50,
  /** Share of protocol fees that funds the Arena season reward pool. */
  seasonPoolSharePct: 25,
} as const;

export const ETH_USD = Number(process.env.NEXT_PUBLIC_ETH_USD || 3200);

function envAddress(value: string | undefined): Address | undefined {
  return value && /^0x[0-9a-fA-F]{40}$/.test(value) ? (value as Address) : undefined;
}

export const CONTRACTS = {
  factory: envAddress(process.env.NEXT_PUBLIC_APEX_FACTORY),
  router: envAddress(process.env.NEXT_PUBLIC_APEX_ROUTER),
  rewards: envAddress(process.env.NEXT_PUBLIC_APEX_REWARDS),
};

/**
 * True when the Apex factory and router addresses are configured. Until then
 * there is nothing onchain to read: the site shows empty states and launching
 * and trading are turned off.
 */
export const IS_LIVE = Boolean(CONTRACTS.factory && CONTRACTS.router);

/** How the site reads Apex events from Robinhood Chain (lib/market/chain.ts). */
export const INDEXING = {
  /** Block the factory was deployed at. Reading starts here. */
  startBlock: BigInt(process.env.NEXT_PUBLIC_APEX_START_BLOCK || "0"),
  /** Blocks per eth_getLogs request. Halved automatically if the RPC refuses a range. */
  chunkSize: BigInt(process.env.NEXT_PUBLIC_LOG_CHUNK_SIZE || "20000"),
  pollMs: 4000,
};

export const IPFS_GATEWAY = (process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io").replace(/\/$/, "");

export const SITE = {
  name: "Apex",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  description:
    "Launch a token on Robinhood Chain in one transaction. Fixed supply, no team allocation, and a bonding curve that graduates to permanently locked Uniswap liquidity.",
  links: {
    docs: "#",
    x: "https://x.com",
    telegram: "#",
    explorer: CHAIN.explorerUrl,
    uniswap: "https://app.uniswap.org",
  },
} as const;

export function explorerAddressUrl(address: string) {
  return `${CHAIN.explorerUrl}/address/${address}`;
}
export function explorerTxUrl(hash: string) {
  return `${CHAIN.explorerUrl}/tx/${hash}`;
}
