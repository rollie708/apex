"use client";

import { useEffect } from "react";
import { useWallet } from "@/lib/hooks/useWallet";
import { refreshMarket, useMarket, watchAddress } from "@/lib/market/store";

/** Shown only when the site can't reach Robinhood Chain. */
export function SyncNotice() {
  const state = useMarket();
  if (!state?.error) return null;
  return (
    <div className="container-page">
      <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-down/20 bg-down/[0.06] px-4 py-3 text-[14px]">
        <span className="flex items-center gap-2.5">
          <span className="size-2 rounded-full bg-down" aria-hidden />
          {state.status === "error" ? "Couldn't load data from Robinhood Chain." : "Lost connection to Robinhood Chain. Showing the last data received."}
        </span>
        <button type="button" onClick={() => void refreshMarket()} className="font-medium text-ink hover:underline">
          Try again
        </button>
      </div>
    </div>
  );
}

/** Keeps the market store reading claimable rewards for the connected wallet. */
export function WalletWatcher() {
  const { address } = useWallet();
  useEffect(() => watchAddress(address), [address]);
  return null;
}
