/**
 * Wallets shown in the sign-in modal, in display order.
 *
 * `rdns` are the EIP-6963 identifiers a wallet's browser extension (or in-app
 * browser) announces. When one is present the wallet is "installed": we
 * connect to it directly and use the icon the wallet itself provides.
 *
 * `logo` points at the official icons in public/wallets, taken from
 * RainbowKit 2.2.11's wallet definitions (src/wallets/walletConnectors).
 */
export type WalletKey = "metamask" | "coinbase" | "rainbow" | "trust";

export type WalletInfo = {
  key: WalletKey;
  name: string;
  rdns: string[];
  /** Official logo, served from public/wallets. */
  logo: string;
  downloadUrl: string;
  /** Opens the wallet's mobile app with a WalletConnect URI. */
  deepLink?: (uri: string) => string;
};

export const WALLETS: WalletInfo[] = [
  {
    key: "metamask",
    name: "MetaMask",
    rdns: ["io.metamask", "io.metamask.flask", "io.metamask.mobile"],
    logo: "/wallets/metamask.svg",
    downloadUrl: "https://metamask.io/download",
  },
  {
    key: "coinbase",
    name: "Coinbase Wallet",
    rdns: ["com.coinbase.wallet"],
    logo: "/wallets/coinbase.svg",
    downloadUrl: "https://www.coinbase.com/wallet/downloads",
  },
  {
    key: "rainbow",
    name: "Rainbow",
    rdns: ["me.rainbow"],
    logo: "/wallets/rainbow.svg",
    downloadUrl: "https://rainbow.me/download",
    deepLink: (uri) => (isIOS() ? `rainbow://wc?uri=${encodeURIComponent(uri)}` : uri),
  },
  {
    key: "trust",
    name: "Trust Wallet",
    rdns: ["com.trustwallet.app"],
    logo: "/wallets/trust.svg",
    downloadUrl: "https://trustwallet.com/download",
    deepLink: (uri) => `https://link.trustwallet.com/wc?uri=${encodeURIComponent(uri)}`,
  },
];

export const CATALOG_RDNS = new Set(WALLETS.flatMap((w) => w.rdns));

/** A row in the sign-in modal. */
export type WalletRow = {
  /** Catalog key, or the EIP-6963 rdns for other detected wallets, or "walletconnect". */
  id: string;
  key?: WalletKey;
  name: string;
  icon: string;
  installed: boolean;
  downloadUrl?: string;
};

export const WALLETCONNECT_LOGO = "/wallets/walletconnect.svg";

export const OTHER_WALLETS: WalletRow = { id: "walletconnect", name: "Other wallets", icon: WALLETCONNECT_LOGO, installed: false };

export type ConnectStage =
  | { step: "list" }
  | { step: "connecting"; wallet: WalletRow }
  | { step: "qr"; wallet: WalletRow; uri?: string }
  | { step: "network"; wallet: WalletRow; switching?: boolean; error?: string }
  | { step: "error"; wallet: WalletRow; message: string };

export type WalletOptionsApi = {
  wallets: WalletRow[];
  other: WalletRow;
  stage: ConnectStage;
  isMobile: boolean;
  select: (wallet: WalletRow) => void;
  back: () => void;
  switchNetwork: () => void;
};

export function isMobileDevice() {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function isIOS() {
  return typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** Plain-language message for a failed connection. */
export function connectErrorMessage(error: unknown, walletName: string) {
  const err = error as { code?: number; name?: string; message?: string; shortMessage?: string };
  const text = `${err?.name ?? ""} ${err?.shortMessage ?? ""} ${err?.message ?? ""}`;
  if (err?.code === 4001 || /reject|denied|declined|cancel/i.test(text)) return `You declined the request in ${walletName}.`;
  if (err?.code === -32002 || /already pending/i.test(text)) return `${walletName} already has a request open. Check the wallet window.`;
  if (/not found|not installed|provider/i.test(text)) return `${walletName} couldn't be reached. Make sure it's installed and unlocked.`;
  return `${walletName} didn't connect. Try again, or choose another wallet.`;
}
