# SolSeeker

**What's hot on Solana right now, and one tap to trade it anywhere.**

SolSeeker is a native Android app for the Solana Seeker. It shows the hottest Solana tokens from CoinGecko's
on-chain trending data. Every coin page gives you a **hot button for each exchange the coin trades on**, plus an
in-app **Jupiter swap** that you approve in your own wallet through Mobile Wallet Adapter.

> Built for the Long Tail hackathon: _Seeker Mobile Apps with CoinGecko Data_ track. A new project, built from scratch
> during the hackathon (first commit 2026-12-10), starting from the official `expo-kit-wallet` template.

## Download

📦 **APK:** [download solseeker-v1.0.8.apk](https://github.com/Bluechip-Labs/seeker-trending/releases/download/v1.0.8/solseeker-v1.0.8.apk) (or see the [latest release](https://github.com/Bluechip-Labs/seeker-trending/releases/latest)).

🎬 **Demo video (2:45):** [watch on YouTube](https://www.youtube.com/shorts/mnPmfkwa_Bk), or play it here:

https://github.com/user-attachments/assets/baa0c8ef-198c-4612-ab7f-5970a64142ab

## Screenshots

| Trending                                              | Coin + hot buttons                                            | Wallet verifies the app (MWA)                            | Wallet signs the swap                               |
| ----------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| <img src="docs/screenshots/trending.png" width="200"> | <img src="docs/screenshots/coin-hot-buttons.png" width="200"> | <img src="docs/screenshots/wallet-verified.png" width="200"> | <img src="docs/screenshots/signed.png" width="200"> |

## Tested on mainnet

| Test (2026-12-11, v1.0.6 / v1.0.7 on the Android emulator) | Wallet | Result |
| --- | --- | --- |
| Test sign, the judges' flow (unfunded wallet) | Fake Wallet | Wallet showed "Verification successful", signed the real Jupiter swap, and the app's mainnet simulation verified the signature. Nothing was sent. |
| Real swap: 0.01 SOL → 0.567 USDC | Phantom | Confirmed: [`3sziVv…uwcxc9`](https://solscan.io/tx/3sziVvEmMwT6qDCyRcb8B7iEvTxeC771DmwgjFq4wWZosuADtn6GZru6bEbNEo3cEFRMC6ccTK3WaCpBJKuwcxc9) |
| Real swap: SOL → 73.69 PONKE | Solflare | Confirmed: [`5JemmT…T38HXCZ`](https://solscan.io/tx/5JemmTJoNdWSfZYZWvCDLsHw1AJQ3F7dhzJvzgpyHruWVdmMG5JR3QWBTrRqXguFrR9we4HiU65j5pNMJT38HXCZ) |

To try it as a judge: install the APK and **Fake Wallet** (`fakewallet-v1-debug.apk` from the [MWA releases](https://github.com/solana-mobile/mobile-wallet-adapter/releases)),
open any coin, tap **Buy**, **Connect wallet**, then **Test sign this swap**. Because `solseeker.bc25defender.io` is
a new domain, Solflare may show an "unverified site" notice before it lets you continue.

## Features

- **🔥 Trending on Solana.** Live trending tokens from CoinGecko on-chain data. You can switch the trending window
  between 5m, 1h, 6h and 24h. Each row shows price, 24h change, volume, the DEX, and a NEW badge for pools under
  48h old.
- **Top Solana coins.** The Solana ecosystem ranked by 24h volume, each with a 7-day sparkline.
- **Coin page.** Price chart (1H, 24H, 7D), market cap, volume, DEX liquidity, top pool, and a description.
- **Hot buttons.** One button for every exchange (CEX and DEX) where CoinGecko tracks the coin. Each shows the pair,
  price, volume and trust score, and tapping it opens that market directly, with haptic feedback.
- **Buy / Sell with Jupiter.** A live quote (refreshed every 15s) with price impact, minimum received and route.
  Your wallet signs and sends the swap over Mobile Wallet Adapter, and the app shows a Solscan link once it confirms.
- **Phone-native touches.** Haptics, pull-to-refresh, the Android share sheet, and a "Seeker verified" badge plus
  `.skr` domain for Seeker Genesis Token holders.

## How CoinGecko API is used

All CoinGecko calls go through a small proxy in [`server/`](server) (a Cloudflare Worker), so **the API key is never
in the APK or the repo**. The proxy only allows a fixed list of read-only paths and caches responses for 60s.

| Feature                   | Endpoint                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Trending on Solana        | `GET /onchain/networks/solana/trending_pools?duration=…&include=base_token,quote_token,dex`                      |
| Top Solana coins          | `GET /coins/markets?category=solana-ecosystem&order=volume_desc&sparkline=true&price_change_percentage=1h,24h`   |
| Coin page (on-chain view) | `GET /onchain/networks/solana/tokens/{mint}?include=top_pools`                                                   |
| Coin page (coin view)     | `GET /coins/{id}` (mint address via `platforms.solana`, decimals, description)                                   |
| **Hot buttons**           | `GET /coins/{id}/tickers?include_exchange_logo=true&order=volume_desc` (`trade_url`, `trust_score`)              |
| Price chart               | `GET /onchain/networks/solana/pools/{pool}/ohlcv/{minute\|hour}`, falling back to `GET /coins/{id}/market_chart` |

The app links the on-chain and coin views both ways. A trending token's mint resolves to its CoinGecko id (from
`coingecko_coin_id`) to get exchange tickers. A coin id resolves to its Solana mint (from `platforms.solana`) to get
pools, charts and swaps. CoinGecko is credited on every screen that shows its data.

## How Solana Mobile is used

- Scaffolded from the official **`expo-kit-wallet`** template (`npx solana-mobile@latest create`). It uses Expo,
  React Native, `@solana/kit` and `@wallet-ui/react-native-kit`.
- **Mobile Wallet Adapter.** Connect, sign-in and **real Jupiter swaps**
  ([`src/features/swap/data-access/use-swap.ts`](src/features/swap/data-access/use-swap.ts)). The proxy builds the
  swap transaction; the app decodes it with `@solana/kit` and the wallet signs it over MWA, so keys never leave the
  wallet. The app then sends it itself (preflight simulation first, re-broadcast until confirmed), so a swap doesn't
  depend on the wallet's own servers. Wallets that can't sign without sending fall back to `signAndSendTransactions`.
  Tested on mainnet with Phantom and Solflare.
- **App identity.** Wallets see the app as **SolSeeker** at `solseeker.bc25defender.io` (the proxy's custom domain),
  which serves the flame icon and `/.well-known/assetlinks.json` with the release key's fingerprint, so wallets
  show "Verification successful".
- **Test-sign mode for judges and unfunded wallets.** If the wallet can't afford the swap (for example Fake
  Wallet on an emulator), **Test sign this swap** still builds the real Jupiter transaction and has the wallet sign it
  over MWA. The app then runs `simulateTransaction` and shows the result. Nothing is broadcast.
- Reads wallet SOL and SPL/Token-2022 balances to fill in "Max" amounts and block swaps the wallet can't afford.
- **Seeker features.** Seeker Genesis Token check ("Seeker verified") and `.skr` domain lookup on the Wallet tab.
- Defaults to **mainnet** (Jupiter routes are mainnet only). Devnet and testnet can be selected in Settings, and the
  swap screen offers a one-tap switch back to mainnet.

## Setup

Requirements: Node 20+, Android Studio (SDK + emulator), and a CoinGecko API key.

### 1. API proxy

```bash
cd server
npm install
cp .dev.vars.example .dev.vars   # put your COINGECKO_API_KEY in it; COINGECKO_PLAN=pro or demo
npm run dev                      # http://localhost:8787
```

Deploy with `npx wrangler secret put COINGECKO_API_KEY` and then `npm run deploy`. The proxy also forwards mainnet
JSON-RPC (`/api/rpc`, allowlisted read methods plus `sendTransaction` for wallet-signed swaps) to `SOLANA_RPC_URL`, which defaults to keyless PublicNode, because
`api.mainnet-beta` blocks Cloudflare.

### 2. App

```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL=http://10.0.2.2:8787 for the emulator, or your deployed worker URL
npm run android        # builds the dev client and installs it on the emulator/device
```

On Windows, keep the project in a short path with no spaces, outside OneDrive (e.g. `C:\dev\seeker-trending`).
Enable long paths (`LongPathsEnabled=1`) and set `cmake.dir` to CMake 3.31+ in `android/local.properties`, because
CMake 3.22's ninja can't handle the long native paths. On Android 16+, the dev build needs the local-network
permission to reach Metro and the proxy.

To test the wallet flow on an emulator, install **Fake Wallet** (`fakewallet-v1-debug.apk` from the
[MWA releases](https://github.com/solana-mobile/mobile-wallet-adapter/releases)).

### Release APK

```bash
npx expo prebuild -p android
cd android && ./gradlew assembleRelease   # android/app/build/outputs/apk/release/app-release.apk
```

Release builds are signed with a private upload key when `SEEKER_UPLOAD_STORE_FILE`, `SEEKER_UPLOAD_KEY_ALIAS`,
`SEEKER_UPLOAD_STORE_PASSWORD` and `SEEKER_UPLOAD_KEY_PASSWORD` are set in `~/.gradle/gradle.properties`
(see [`plugins/with-release-signing.js`](plugins/with-release-signing.js)); otherwise they fall back to the template
debug key. The key's SHA-256 goes in `ANDROID_CERT_SHA256` in `server/wrangler.toml`, which the proxy serves at
`/.well-known/assetlinks.json` so wallets can verify the app's identity.

## Project layout

```
src/app/(hot)/          Trending list, coin page, swap screen (expo-router)
src/app/wallet/         Wallet, balance, activity, Seeker badge
src/features/market/    CoinGecko data hooks + UI (rows, sparkline, hot buttons, attribution)
src/features/swap/      Jupiter quote/swap + Mobile Wallet Adapter signing
server/                 Cloudflare Worker proxy (CoinGecko + Jupiter), keeps keys server-side
```

## Built during the hackathon

The whole app was built from 1 Dec 2026 onward, starting from the official Solana Mobile template.

## Disclaimer

Not financial advice. Trending tokens, especially new ones, are highly volatile and can be scams. Always check what
you're buying.

## License

Apache 2.0 (from the Solana Mobile template). See [LICENSE](LICENSE).
