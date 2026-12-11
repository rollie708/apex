"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useConnect, useSwitchChain, type Connector } from "wagmi";
import { robinhoodChain } from "@/lib/chain";
import {
  CATALOG_RDNS,
  OTHER_WALLETS,
  WALLETCONNECT_LOGO,
  WALLETS,
  connectErrorMessage,
  isMobileDevice,
  type ConnectStage,
  type WalletOptionsApi,
  type WalletRow,
} from "@/lib/wallets";

/**
 * Drives the sign-in modal with real wagmi connectors.
 *
 * - Installed wallets (EIP-6963 browser extensions and in-app browsers):
 *   connect directly; the wallet's own popup asks for approval.
 * - MetaMask without the extension: MetaMask SDK (QR for the mobile app, or a
 *   deep link on phones).
 * - Coinbase Wallet without the extension: Coinbase's own connect popup.
 * - Rainbow, Trust Wallet and "Other wallets" without an extension:
 *   WalletConnect. We render the QR code ourselves; on phones we open the
 *   wallet app with a deep link.
 *
 * After connecting, if the wallet is on another network, the modal asks to
 * switch to Robinhood Chain (the wallet adds the network if it doesn't know it).
 */
export function useWalletOptions({ open, onConnected }: { open: boolean; onConnected: () => void }): WalletOptionsApi {
  const { connectors, connectAsync } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const [stage, setStage] = useState<ConnectStage>({ step: "list" });
  const [isMobile, setIsMobile] = useState(false);
  const attempt = useRef(0);

  useEffect(() => setIsMobile(isMobileDevice()), []);

  useEffect(() => {
    if (!open) {
      attempt.current++;
      setStage({ step: "list" });
    }
  }, [open]);

  const wallets = useMemo<WalletRow[]>(() => {
    const rows: WalletRow[] = WALLETS.map((w) => {
      const injected = connectors.find((c) => w.rdns.includes(c.id));
      return {
        id: w.key,
        key: w.key,
        name: w.name,
        icon: injected?.icon ?? w.logo,
        installed: Boolean(injected),
        downloadUrl: w.downloadUrl,
      };
    });
    // Any other wallet extension the browser announced (Rabby, Phantom, OKX, …).
    const extras: WalletRow[] = connectors
      .filter((c) => c.type === "injected" && c.id.includes(".") && !CATALOG_RDNS.has(c.id))
      .map((c) => ({ id: c.id, name: c.name, icon: c.icon ?? WALLETCONNECT_LOGO, installed: true }));
    return [...rows, ...extras];
  }, [connectors]);

  const finish = useCallback(
    (wallet: WalletRow, chainId: number, run: number) => {
      if (run !== attempt.current) return;
      if (chainId === robinhoodChain.id) onConnected();
      else setStage({ step: "network", wallet });
    },
    [onConnected],
  );

  const select = useCallback(
    async (wallet: WalletRow) => {
      const run = ++attempt.current;
      const live = () => run === attempt.current;
      const info = WALLETS.find((w) => w.key === wallet.key);

      let connector: Connector | undefined = connectors.find(
        (c) => c.type === "injected" && (c.id === wallet.id || Boolean(info?.rdns.includes(c.id))),
      );
      if (!connector && wallet.key === "metamask") connector = connectors.find((c) => c.id === "metaMaskSDK");
      if (!connector && wallet.key === "coinbase") connector = connectors.find((c) => c.id === "coinbaseWalletSDK");

      try {
        if (connector) {
          setStage({ step: "connecting", wallet });
          const result = await connectAsync({ connector });
          finish(wallet, result.chainId, run);
          return;
        }

        const walletConnect = connectors.find((c) => c.id === "walletConnect");
        if (!walletConnect) {
          setStage({
            step: "error",
            wallet,
            message:
              "Mobile wallets connect through WalletConnect, which isn't set up on this site yet. Use a browser extension wallet for now.",
          });
          return;
        }

        setStage({ step: "qr", wallet });
        const onMessage = ({ type, data }: { type: string; data?: unknown }) => {
          if (type !== "display_uri" || typeof data !== "string" || !live()) return;
          setStage({ step: "qr", wallet, uri: data });
          if (isMobileDevice() && info?.deepLink) window.location.href = info.deepLink(data);
        };
        walletConnect.emitter.on("message", onMessage);
        try {
          const result = await connectAsync({ connector: walletConnect });
          finish(wallet, result.chainId, run);
        } finally {
          walletConnect.emitter.off("message", onMessage);
        }
      } catch (error) {
        if (live()) setStage({ step: "error", wallet, message: connectErrorMessage(error, wallet.name) });
      }
    },
    [connectors, connectAsync, finish],
  );

  const back = useCallback(() => {
    attempt.current++;
    setStage({ step: "list" });
  }, []);

  const switchNetwork = useCallback(async () => {
    if (stage.step !== "network") return;
    const wallet = stage.wallet;
    setStage({ step: "network", wallet, switching: true });
    try {
      await switchChainAsync({ chainId: robinhoodChain.id });
      onConnected();
    } catch (error) {
      setStage({ step: "network", wallet, error: connectErrorMessage(error, wallet.name) });
    }
  }, [stage, switchChainAsync, onConnected]);

  return { wallets, other: OTHER_WALLETS, stage, isMobile, select, back, switchNetwork };
}
