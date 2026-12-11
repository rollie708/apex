"use client";

import { parseEther, parseEventLogs, parseUnits } from "viem";
import { useConfig } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { robinhoodChain } from "@/lib/chain";
import { CONTRACTS, IS_LIVE } from "@/lib/config";
import { apexFactoryAbi, apexRewardsAbi, apexRouterAbi, erc20ApproveAbi } from "@/lib/contracts";
import { refreshMarket } from "@/lib/market/store";
import type { Address, Socials } from "@/lib/market/types";

export type TxResult = { hash: `0x${string}`; token?: Address };

export class NotDeployedError extends Error {
  constructor() {
    super("Apex contracts aren't deployed yet.");
  }
}

/** Decimal string with at most 18 places, safe for parseEther/parseUnits. */
function toDecimalString(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return value.toFixed(18).replace(/\.?0+$/, "") || "0";
}

function dataUriJson(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:application/json;base64,${btoa(binary)}`;
}

export type LaunchMetadata = { name: string; description: string; image?: string; socials: Socials };

/**
 * Pins the image and metadata JSON to IPFS through /api/upload. If uploads
 * aren't configured, falls back to inline JSON without the image.
 */
async function uploadMetadata(meta: LaunchMetadata): Promise<{ uri: string; imageSaved: boolean }> {
  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(meta),
    });
    if (res.ok) {
      const body = (await res.json()) as { uri?: string };
      if (body.uri) return { uri: body.uri, imageSaved: Boolean(meta.image) };
    }
  } catch {
    /* fall through */
  }
  return { uri: dataUriJson({ ...meta, image: undefined }), imageSaved: false };
}

/**
 * Contract writes. Each sends a real transaction to Robinhood Chain, waits for
 * the receipt and then re-syncs the market so the change shows immediately.
 */
export function useApexTx() {
  const config = useConfig();

  async function confirm(hash: `0x${string}`) {
    const receipt = await waitForTransactionReceipt(config, { hash, chainId: robinhoodChain.id });
    if (receipt.status !== "success") throw new Error("Transaction reverted");
    await refreshMarket();
    return receipt;
  }

  async function buy(args: { token: Address; ethIn: number; minTokensOut: number }): Promise<TxResult> {
    if (!IS_LIVE || !CONTRACTS.router) throw new NotDeployedError();
    const hash = await writeContract(config, {
      chainId: robinhoodChain.id,
      address: CONTRACTS.router,
      abi: apexRouterAbi,
      functionName: "buy",
      args: [args.token, parseUnits(toDecimalString(args.minTokensOut), 18)],
      value: parseEther(toDecimalString(args.ethIn)),
    });
    await confirm(hash);
    return { hash };
  }

  async function sell(args: { token: Address; tokensIn: number; minEthOut: number }): Promise<TxResult> {
    if (!IS_LIVE || !CONTRACTS.router) throw new NotDeployedError();
    const amount = parseUnits(toDecimalString(args.tokensIn), 18);
    const approval = await writeContract(config, {
      chainId: robinhoodChain.id,
      address: args.token,
      abi: erc20ApproveAbi,
      functionName: "approve",
      args: [CONTRACTS.router, amount],
    });
    await waitForTransactionReceipt(config, { hash: approval, chainId: robinhoodChain.id });
    const hash = await writeContract(config, {
      chainId: robinhoodChain.id,
      address: CONTRACTS.router,
      abi: apexRouterAbi,
      functionName: "sell",
      args: [args.token, amount, parseEther(toDecimalString(args.minEthOut))],
    });
    await confirm(hash);
    return { hash };
  }

  async function launch(args: {
    name: string;
    symbol: string;
    metadata: LaunchMetadata;
    creatorPct: number;
    holderPct: number;
    initialBuyEth: number;
  }): Promise<TxResult & { imageSaved: boolean }> {
    if (!IS_LIVE || !CONTRACTS.factory) throw new NotDeployedError();
    const { uri, imageSaved } = await uploadMetadata(args.metadata);
    const hash = await writeContract(config, {
      chainId: robinhoodChain.id,
      address: CONTRACTS.factory,
      abi: apexFactoryAbi,
      functionName: "createToken",
      args: [args.name, args.symbol, uri, Math.round(args.creatorPct * 100), Math.round(args.holderPct * 100)],
      value: parseEther(toDecimalString(args.initialBuyEth)),
    });
    const receipt = await confirm(hash);
    const [created] = parseEventLogs({ abi: apexFactoryAbi, logs: receipt.logs, eventName: "TokenCreated" });
    return { hash, token: created?.args.token, imageSaved };
  }

  async function claim(kind: "creator" | "holder"): Promise<TxResult> {
    if (!IS_LIVE || !CONTRACTS.rewards) throw new NotDeployedError();
    const hash = await writeContract(config, {
      chainId: robinhoodChain.id,
      address: CONTRACTS.rewards,
      abi: apexRewardsAbi,
      functionName: kind === "creator" ? "claimCreatorFees" : "claimHolderRewards",
    });
    await confirm(hash);
    return { hash };
  }

  return { buy, sell, launch, claim };
}

/** User-facing message for a wallet or contract error. */
export function txErrorMessage(error: unknown) {
  if (error instanceof NotDeployedError) return "Apex contracts aren't deployed on Robinhood Chain yet.";
  const message = error instanceof Error ? error.message : String(error);
  if (/user rejected|denied|rejected the request/i.test(message)) return "You rejected the request in your wallet.";
  if (/insufficient funds/i.test(message)) return "Not enough ETH on Robinhood Chain to cover this and gas.";
  if (/chain/i.test(message) && /mismatch|switch/i.test(message)) return "Switch your wallet to Robinhood Chain and try again.";
  if (/revert/i.test(message)) return "The transaction reverted. The price may have moved past your slippage; try again.";
  return "The transaction didn't go through. Check your wallet and try again.";
}
