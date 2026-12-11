# Apex

A fair-launch token launchpad for **Robinhood Chain** (chain ID 4663). Users launch a token in one
transaction with a fixed 1B supply and no team allocation. Each token trades on a bonding curve that
graduates to permanently locked Uniswap liquidity. Every trade pays a 1% fee, split between the
creator, the holders and the protocol. An Arena layer adds XP, ranks and 28-day seasons with a
reward pool.

Built with Next.js 15 (App Router), TypeScript, Tailwind CSS v4, wagmi v2 and viem, with a custom
"Sign in to Apex" wallet modal.

## Quick start

```bash
npm install
cp .env.example .env.local     # add your WalletConnect project ID
npm run dev                    # http://localhost:3000
```

Node 18.18 or newer. `npm run build && npm start` for a production build, or deploy the folder
to Vercel as is.

## Data: real onchain only

There is no sample, seeded or simulated data anywhere in the app. Everything comes from Apex
contract events on Robinhood Chain:

- **Before the contracts are deployed** (no `NEXT_PUBLIC_APEX_FACTORY` / `NEXT_PUBLIC_APEX_ROUTER`)
  every page shows an empty state ("No tokens launched yet", an empty leaderboard, zeroed stats) and
  the Launch button explains that launching opens once the contracts are live.
- **After they're deployed**, `lib/market/chain.ts` reads `TokenCreated`, `Trade`, `Graduated` and
  claim events from `NEXT_PUBLIC_APEX_START_BLOCK`, `lib/market/indexer.ts` turns them into tokens,
  prices, holders, revenue, positions and season standings, and the store polls for new blocks every
  4 seconds. Claimable rewards are read from the Rewards contract for the connected wallet.

Wallet connection, network switching, ETH balance and the live block height work today either way.

Reading events over JSON-RPC from the browser is fine at launch. As volume grows, run a hosted
indexer (Ponder, a subgraph or your own service) that serves the same `ApexEvent` list and swap
`fetchEvents` for it; `MarketIndexer` and every page stay the same.

## Wallet sign-in

"Connect wallet" anywhere on the site opens `components/wallet/ConnectModal.tsx`, a centred dialog on
desktop and a bottom sheet on phones. Nothing connects automatically; each option starts the wallet's
own flow:

| Option | Installed in the browser | Not installed |
| --- | --- | --- |
| MetaMask | Extension popup | MetaMask SDK: QR for MetaMask Mobile, or opens the app on phones |
| Coinbase Wallet | Extension popup | Coinbase's connect popup (Smart Wallet or the mobile app) |
| Rainbow, Trust Wallet | Extension popup | WalletConnect QR code on desktop, opens the app on phones |
| Other wallets | Every other extension the browser announces is listed by name and icon | WalletConnect QR code, or "Open wallet app" on phones |

After connecting, if the wallet is on another network, the modal asks to switch to Robinhood Chain
and the wallet adds the network if it doesn't have it. Wallets found in the browser get a green dot.

Logos: wallets installed in the browser show the icon they announce themselves (EIP-6963). Every
option also has its official logo in `public/wallets/` (MetaMask, Coinbase Wallet, Rainbow, Trust
Wallet, WalletConnect), taken from RainbowKit 2.2.11's wallet definitions, so they load instantly
with no extra dependency.

Rainbow, Trust Wallet and "Other wallets" without an extension need
`NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (free at cloud.reown.com). The logic lives in
`lib/hooks/useWalletOptions.ts`; connectors are configured in `lib/wagmi.ts`.

Want email and social login as well? That needs an embedded-wallet provider such as Privy (the
service behind the modal on nockpad.xyz). Swap `useWalletOptions` for Privy's hooks and keep the
same modal.

## Going live

1. **Deploy contracts** that implement `lib/contracts.ts`:
   - `ApexFactory.createToken(name, symbol, metadataURI, creatorFeeShareBps, holderFeeShareBps)`
     (payable; `msg.value` is the creator's first buy), emitting
     `TokenCreated(token, creator, name, symbol, metadataURI, creatorFeeShareBps, holderFeeShareBps, timestamp)`
   - `ApexRouter.buy(token, minTokensOut)` (payable) and `sell(token, tokensIn, minEthOut)`, emitting
     `Trade(token, trader, isBuy, ethAmount, tokenAmount, fee, realEthAfter, timestamp)` and
     `Graduated(token, pool, ethAmount, tokenAmount, timestamp)`
   - `ApexRewards.claimCreatorFees()`, `claimHolderRewards()`, the views `claimableCreatorFees(address)`
     and `pendingHolderRewards(address)`, and `CreatorFeesClaimed` / `HolderRewardsClaimed` events
2. **Set the env vars** in `.env.local`: the three addresses and `NEXT_PUBLIC_APEX_START_BLOCK`.
   Launching and trading switch on, and every action in `lib/hooks/useApexTx.ts` sends a real
   transaction, waits for the receipt and re-syncs.
3. **Uploads.** Set `PINATA_JWT` so launches pin the token image and metadata to IPFS through
   `app/api/upload`. Add rate limiting in front of that route.
4. **ETH price.** Dollar figures use `NEXT_PUBLIC_ETH_USD`. Point `ETH_USD` in `lib/config.ts` at an
   oracle or price API.

## Protocol parameters

All in `lib/config.ts` (`PROTOCOL`):

- Supply 1,000,000,000. 800M sold on the curve, 200M paired on Uniswap with the raised ETH.
- Constant-product curve on virtual reserves (1.2 ETH / 1.073B tokens). Graduation at ≈3.52 ETH
  raised (≈$55K market cap at $3,200 ETH).
- 1% fee on every trade. Protocol keeps 20%. The creator picks 0–60% at launch and holders get the
  rest. A quarter of protocol fees funds the Arena season pool.
- First buy at launch is capped at 0.1 ETH (about 8% of supply).

XP and ranks are in `lib/ranks.ts`; season timing and reward shares are in `lib/season.ts`.

## Project structure

```
app/                     routes (thin server components that render views)
  page.tsx               home
  launches/              all launches with filters, search, list and grid views
  token/[address]/       token detail: chart, curve, revenue split, rewards, trades, trade panel
  create/                three-step launch flow
  profile/               your dashboard (connected wallet)
  profile/[address]/     public creator profile
  arena/                 season, leaderboards, XP rules
components/
  views/                 one client component per page
  token/ home/ arena/    feature components
  ui/                    buttons, charts, avatars, toasts, primitives
  layout/                header, footer, shell, chain status
  wallet/                wallet button and network gate
lib/
  config.ts              chain, protocol parameters, contract addresses
  chain.ts wagmi.ts      Robinhood Chain definition and wagmi/RainbowKit config
  contracts.ts           ABIs
  hooks/                 useWallet, useApexTx, useChainStatus, …
  market/                curve maths, onchain reader, indexer, store, selectors
```

Components never import wagmi directly. Wallet state goes through `lib/hooks/useWallet.ts`, the
sign-in flow through `lib/hooks/useWalletOptions.ts` and contract writes through
`lib/hooks/useApexTx.ts`.

## Design system

Tokens are defined in `app/globals.css` (`@theme`):

- **Colors:** paper `#F4F5F7`, surface `#FFFFFF`, ink `#16181D`, graphite `#5F636B`, line `#E6E8EB`,
  and one accent, survey blue `#2F3BD6`. Revenue split colors (creator, holders, protocol) are
  checked for colour-blind separation and always shown with labels.
- **Type:** Mona Sans from Google Fonts. Headlines and figures use its wider cuts (`wide`, `wider`
  utilities); body text uses the normal width. All numbers are tabular.
- **Motion:** the hero curve draws in once on load; everything else animates only in response to
  data or user actions. `prefers-reduced-motion` turns animation off.

## Environment variables

See `.env.example`. For local development only `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` matters:
without it, extension wallets, MetaMask and Coinbase Wallet still connect, and the WalletConnect
options explain that they aren't set up. Set `NEXT_PUBLIC_SITE_URL` to your domain in production.
