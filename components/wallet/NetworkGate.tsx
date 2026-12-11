"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useWallet } from "@/lib/hooks/useWallet";
import { cn } from "@/lib/utils";

/**
 * Renders `children` (the real action button) only when a wallet is connected
 * on Robinhood Chain. Otherwise shows the step the user needs next.
 */
export function NetworkGate({
  children,
  className,
  size = "lg",
  connectLabel = "Connect wallet",
}: {
  children: ReactNode;
  className?: string;
  size?: "md" | "lg";
  connectLabel?: string;
}) {
  const wallet = useWallet();
  const classes = cn("w-full", className);
  if (!wallet.isConnected) {
    return (
      <Button variant="dark" size={size} className={classes} onClick={wallet.connect} loading={wallet.isReconnecting}>
        {connectLabel}
      </Button>
    );
  }
  if (wallet.isWrongNetwork) {
    return (
      <Button variant="dark" size={size} className={classes} onClick={wallet.switchNetwork} loading={wallet.isSwitching}>
        Switch to Robinhood Chain
      </Button>
    );
  }
  return <>{children}</>;
}
