"use client";

import { useSyncExternalStore } from "react";
import { INDEXING, IS_LIVE } from "@/lib/config";
import { fetchEvents, latestBlock, readClaimable, resolveMetadata } from "@/lib/market/chain";
import { MarketIndexer } from "@/lib/market/indexer";
import type { Address, MarketState, MarketStatus } from "@/lib/market/types";

/**
 * Client-side market store. Everything shown on the site comes from Apex
 * contract events on Robinhood Chain; there is no sample or simulated data.
 *
 * - No contract addresses configured: status "not-deployed", empty market.
 * - Otherwise: reads all events from the factory's deploy block, then polls
 *   for new blocks every few seconds while a page is open.
 */

const indexer = new MarketIndexer();
const listeners = new Set<() => void>();

let status: MarketStatus = IS_LIVE ? "loading" : "not-deployed";
let error: string | undefined;
let syncedBlock: bigint | undefined;
let claimable: MarketState["claimable"] = {};
let watched: Address | undefined;
let syncing: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const metadataRequested = new Set<string>();

let state: MarketState | null = IS_LIVE ? null : indexer.snapshot(Date.now(), { status, claimable });

function publish() {
  state = indexer.snapshot(Date.now(), {
    status,
    error,
    syncedBlock: syncedBlock !== undefined ? Number(syncedBlock) : undefined,
    claimable,
  });
  for (const listener of listeners) listener();
}

function loadMetadata() {
  for (const { id, uri } of indexer.pendingMetadata()) {
    if (metadataRequested.has(id)) continue;
    metadataRequested.add(id);
    resolveMetadata(uri)
      .then((meta) => {
        indexer.setMetadata(id, meta);
        publish();
      })
      .catch(() => indexer.setMetadata(id, {}));
  }
}

async function runSync() {
  try {
    const head = await latestBlock();
    if (syncedBlock === undefined) {
      if (INDEXING.startBlock === BigInt(0)) {
        console.warn("[apex] NEXT_PUBLIC_APEX_START_BLOCK is not set; reading only the last 200,000 blocks.");
      }
      const start = INDEXING.startBlock > BigInt(0) ? INDEXING.startBlock : head > BigInt(200_000) ? head - BigInt(200_000) : BigInt(0);
      syncedBlock = start - BigInt(1);
    }
    if (head > syncedBlock) {
      indexer.ingest(await fetchEvents(syncedBlock + BigInt(1), head));
      syncedBlock = head;
      loadMetadata();
    }
    if (watched) {
      claimable = { ...claimable, [watched.toLowerCase()]: await readClaimable(watched) };
    }
    status = "ready";
    error = undefined;
  } catch (e) {
    console.error("[apex] sync failed", e);
    if (status !== "ready") status = "error";
    error = "Couldn't reach Robinhood Chain. Retrying.";
  }
  publish();
}

/** Sync now (for example right after a transaction confirms). */
export function refreshMarket(): Promise<void> {
  if (!IS_LIVE) return Promise.resolve();
  syncing ??= runSync().finally(() => {
    syncing = null;
  });
  return syncing;
}

/** Track the connected wallet so its claimable rewards are read each sync. */
export function watchAddress(address?: Address) {
  if (address?.toLowerCase() === watched?.toLowerCase()) return;
  watched = address;
  if (address) void refreshMarket();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (IS_LIVE && !timer && typeof window !== "undefined") {
    void refreshMarket();
    timer = setInterval(() => void refreshMarket(), INDEXING.pollMs);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => state;
const getServerSnapshot = () => null;

/** The market, or null until the first sync completes. */
export function useMarket(): MarketState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
