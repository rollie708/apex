"use client";

import { CHAIN } from "@/lib/config";
import { useChainStatus } from "@/lib/hooks/useChainStatus";
import { cn } from "@/lib/utils";

/** Live block height from Robinhood Chain's RPC. */
export function ChainStatus({ className, showName = true }: { className?: string; showName?: boolean }) {
  const { block, status } = useChainStatus();
  const label =
    status === "live" ? `Connected to ${CHAIN.name}, block ${block?.toLocaleString("en-US")}` : status === "loading" ? "Connecting to RPC" : "RPC unreachable";
  return (
    <a
      href={block ? `${CHAIN.explorerUrl}/block/${block}` : CHAIN.explorerUrl}
      target="_blank"
      rel="noreferrer"
      title={label}
      className={cn("inline-flex items-center gap-2 text-[13px] text-graphite transition-colors hover:text-ink", className)}
    >
      <span
        className={cn(
          "size-2 rounded-full",
          status === "live" && "animate-pulse-dot bg-up",
          status === "loading" && "bg-mist",
          status === "unreachable" && "bg-down",
        )}
      />
      {showName && <span>{CHAIN.name}</span>}
      <span className="tabular-nums text-mist">
        {status === "live" && block ? `#${block.toLocaleString("en-US")}` : status === "loading" ? "Connecting" : "Offline"}
      </span>
    </a>
  );
}
