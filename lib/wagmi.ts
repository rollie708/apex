import { createConfig, http } from "wagmi";
import { coinbaseWallet, metaMask, walletConnect } from "wagmi/connectors";
import { robinhoodChain } from "@/lib/chain";
import { CHAIN, SITE } from "@/lib/config";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
const siteUrl = typeof window !== "undefined" ? window.location.origin : SITE.url;

/**
 * Connectors behind the sign-in modal (components/wallet/ConnectModal.tsx).
 *
 * Browser-extension wallets are discovered automatically through EIP-6963
 * (`multiInjectedProviderDiscovery`), each with its own name and icon.
 * The connectors below cover wallets that aren't installed in this browser.
 */
const connectors = [
  metaMask({ dappMetadata: { name: SITE.name, url: siteUrl, iconUrl: `${siteUrl}/icon.svg` } }),
  coinbaseWallet({ appName: SITE.name, appLogoUrl: `${siteUrl}/icon.svg`, preference: "all" }),
  ...(projectId
    ? [
        walletConnect({
          projectId,
          showQrModal: false, // the Apex modal renders its own QR code
          metadata: {
            name: SITE.name,
            description: SITE.description,
            url: siteUrl,
            icons: [`${siteUrl}/icon.svg`],
          },
        }),
      ]
    : []),
];

if (!projectId && typeof window !== "undefined") {
  console.warn(
    "[apex] NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is not set. Extension wallets, MetaMask and Coinbase Wallet work; Rainbow, Trust Wallet and other mobile wallets need WalletConnect.",
  );
}

export const wagmiConfig = createConfig({
  chains: [robinhoodChain],
  transports: { [robinhoodChain.id]: http(CHAIN.rpcUrl) },
  connectors,
  multiInjectedProviderDiscovery: true,
  ssr: true,
});
