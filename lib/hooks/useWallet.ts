"use client";

import { useAccount, useBalance, useDisconnect, useSwitchChain } from "wagmi";
import { robinhoodChain } from "@/lib/chain";
import { openConnectModal } from "@/lib/hooks/connectModal";
import type { Address } from "@/lib/market/types";

export type WalletState = {
  address?: Address;
  isConnected: boolean;
  /** Restoring a previous session on page load. */
  isReconnecting: boolean;
  isWrongNetwork: boolean;
  isSwitching: boolean;
  balanceEth?: number;
  connectorName?: string;
  /** Opens the "Sign in to Apex" modal. */
  connect: () => void;
  switchNetwork: () => void;
  disconnect: () => void;
};

/**
 * Everything the UI needs from the wallet, in one place. Components never
 * import wagmi directly, so swapping wallet libraries later only touches this
 * file and useWalletOptions.
 */
export function useWallet(): WalletState {
  const { address, isConnected, chainId, status, connector } = useAccount();
  const { switchChain, isPending } = useSwitchChain();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({
    address,
    chainId: robinhoodChain.id,
    query: { enabled: Boolean(address), refetchInterval: 15_000 },
  });

  return {
    address,
    isConnected,
    isReconnecting: status === "reconnecting" || status === "connecting",
    isWrongNetwork: isConnected && chainId !== robinhoodChain.id,
    isSwitching: isPending,
    balanceEth: balance ? Number(balance.value) / 10 ** balance.decimals : undefined,
    connectorName: connector?.name,
    connect: openConnectModal,
    switchNetwork: () => switchChain({ chainId: robinhoodChain.id }),
    disconnect: () => disconnect(),
  };
}
