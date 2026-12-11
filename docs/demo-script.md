# Seeker Trending: demo video script (target 2:50, hard limit 3:00)

Recorded on the Android emulator running the **v1.0.1 release APK**, with **Fake Wallet** as the
Mobile Wallet Adapter wallet. Read the **VO** lines aloud, or add them as captions. **DO** is what to tap.

---

## Before you record (5 minutes)

1. Start the emulator: Android Studio → Device Manager → **Medium Phone API 37** → ▶.
2. Reset the app so the wallet connect flow shows from scratch (PowerShell):
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" shell pm clear com.anonymous.seeker_trending
   ```
3. Open Seeker Trending once, wait for the list to load, then close it. This warms the proxy cache.
4. Make sure **Fake Wallet** is still installed (it is, unless the emulator was wiped).
5. Turn off notifications on your PC, and set the emulator window to a comfortable size.
6. Start recording. Either:
   - **Emulator built-in:** the emulator's `⋯` (Extended controls) → **Record and playback** → Start recording, or
   - **adb** (max 3 minutes, which is exactly the limit):
     ```powershell
     & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" shell screenrecord --time-limit 180 /sdcard/demo.mp4
     ```
     When it stops, copy it off the emulator:
     ```powershell
     & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" pull /sdcard/demo.mp4 "$HOME\Desktop\seeker-trending-demo.mp4"
     ```

Tip: do one practice run without recording. Coins in the trending list change all the time, so pick
whichever coin looks good on the day. A coin with several exchange listings shows the hot buttons best.

---

## Shot list

### 1. Hook (0:00 to 0:12)
**DO:** App already open on the **🔥 Trending on Solana** list. Slowly scroll a little.
**VO:** "This is Seeker Trending: the hottest coins on Solana right now, with one-tap buttons to trade
them on any exchange, or swap right here with your Seeker wallet."

### 2. Trending list (0:12 to 0:40)
**DO:**
- Tap the time chips **5m → 1h → 6h → 24h**, pausing a beat on each.
- Point out a coin with the orange **NEW** badge.
- Pull down to refresh.
- Scroll to the bottom to show **"Price & market data by CoinGecko"**.

**VO:** "Trending pools come live from CoinGecko's on-chain API. Pick the window, 5 minutes up to 24 hours.
Each row shows price, change, the DEX and how old the pool is, and brand-new pools get a NEW badge.
All the data is from CoinGecko, credited on every screen."

### 3. Coin page and hot buttons (0:40 to 1:15)
**DO:**
- Scroll back up and tap a coin with exchange listings.
- Tap the chart ranges **1H → 24H → 7D**.
- Scroll past the stats to **🔥 Trade on exchanges**.
- Tap one hot button. The exchange's trading page opens in the browser. Hold 2 seconds, then press back.

**VO:** "Every coin gets a chart from CoinGecko's on-chain OHLCV data, plus market cap, volume and
liquidity. And here are the hot buttons: every exchange that lists this coin, centralized or DEX,
ranked by volume. One tap takes you straight to that exchange's trading page for this pair."

### 4. Top Solana coins (1:15 to 1:28)
**DO:** Go back to the list, tap **Top Solana coins**, then scroll a little.
**VO:** "There's also a Top Solana coins view, with 7-day sparklines from CoinGecko's markets data."

### 5. Swap with Mobile Wallet Adapter (1:28 to 2:25)
**DO:**
1. Open a coin and tap **Buy**.
2. Tap the **0.1 SOL** preset. Let the quote load, and point at **Route** and **Minimum received**.
3. Tap **Connect wallet**. Fake Wallet opens; tap **Authorize**.
4. Back in the app, the button reads **Add SOL to swap** (the test wallet is empty).
5. Tap **Test sign this swap**. Fake Wallet shows the transaction; tap **Sign**.
6. Hold on the **"Signed by your wallet ✍️"** panel so the signature and simulation result are readable.

**VO:** "Or swap without leaving the app. Quotes come from Jupiter and refresh every 15 seconds.
Connecting uses Solana Mobile's Mobile Wallet Adapter, the same flow as the Seeker's built-in wallet.
This test wallet has no SOL, so instead of a real trade I'll use test-sign mode. The wallet really signs
the swap transaction, then the app simulates it on Solana mainnet without sending anything. The
simulation only fails because there's no SOL to pay the fee. With a funded wallet, the same button
sends the swap and links you to Solscan."

### 6. Under the hood (2:25 to 2:48)
**DO:** Cut to the GitHub repo README in a browser:
https://github.com/Bluechip-Labs/seeker-trending. Scroll to the **"How CoinGecko API is used"** table,
then to **"How Solana Mobile is used"**.

**VO:** "It's a native Expo app built from the official Solana Mobile template. The CoinGecko key never
ships in the APK: the app talks to a small Cloudflare Worker that adds the key, allows only the
endpoints the app needs, and caches responses. The repo lists every CoinGecko endpoint used, and the
APK is on the releases page."

### 7. Close (2:48 to 2:58)
**DO:** Back to the emulator on the trending list.
**VO:** "Seeker Trending: find what's hot on Solana, then trade it in one tap. Thanks for watching."

---

## After recording

- Check the video is **3:00 or less** and that the signature panel and CoinGecko credit are readable.
- Upload it (YouTube unlisted or Loom both work) and put the link in your Superteam Earn submission.
  Optionally add it near the top of the README.
- Submission links: repo https://github.com/Bluechip-Labs/seeker-trending, APK on the
  [v1.0.1 release](https://github.com/Bluechip-Labs/seeker-trending/releases/tag/v1.0.1).
