"use client";

import { useBlockNumber } from "wagmi";
import { robinhoodChain } from "@/lib/chain";

export type ChainStatus = {
  block?: number;
  status: "loading" | "live" | "unreachable";
};

/** Latest Robinhood Chain block, read from the RPC. */
export function useChainStatus(): ChainStatus {
  const { data, isError, isLoading } = useBlockNumber({
    chainId: robinhoodChain.id,
    watch: true,
  });
  return {
    block: data !== undefined ? Number(data) : undefined,
    status: isError ? "unreachable" : isLoading ? "loading" : "live",
  };
}
