import { defineChain } from "viem";
import { CHAIN } from "@/lib/config";

export const robinhoodChain = defineChain({
  id: CHAIN.id,
  name: CHAIN.name,
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [CHAIN.rpcUrl] },
  },
  blockExplorers: {
    default: { name: "Blockscout", url: CHAIN.explorerUrl },
  },
});
