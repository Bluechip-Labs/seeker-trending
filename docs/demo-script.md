# SolSeeker: demo video script (target 2:50, hard limit 3:00)

Recorded on the Android emulator running the **v1.0.4 release APK**, with **Fake Wallet** as the
Mobile Wallet Adapter wallet. Read the **VO** lines aloud, or add them as captions. **DO** is what to tap.

---

## Before you record (5 minutes)

1. Start the emulator: Android Studio → Device Manager → **Medium Phone API 37** → ▶.
2. Reset the app so the wallet connect flow shows from scratch (PowerShell):
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" shell pm clear com.anonymous.seeker_trending
   ```
3. Open SolSeeker once, wait for the list to load, then close it. This warms the proxy cache.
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
     & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" pull /sdcard/demo.mp4 "$HOME\Desktop\solseeker-demo.mp4"
     ```

Tip: do one practice run without recording. Coins in the trending list change all the time, so pick
whichever coin looks good on the day. A coin with several exchange listings shows the hot buttons best.

---

## Shot list

Timings match the recorded cut (2:45). The VO is paced so no silence runs past about 4 seconds.
Say **DEX** as one word ("decks") and **Cloudflare** as "cloud flare".

### 1. Hook (0:00 to 0:08)
**DO:** App already open on the **🔥 Trending on Solana** list. Slowly scroll a little.
**VO:** "This is SolSeeker: the hottest coins on Solana right now, with one tap to trade them anywhere."

### 2. Trending list (0:08 to 0:36)
**DO:**
- Tap the time chips **5m → 6h → 24h → 1h**, pausing a beat on each.
- Point out a coin with the orange **NEW** badge.
- Pull down to refresh.
- Scroll to the bottom to show **"Price & market data by CoinGecko"**.

**VO:** "Trending pools come live from CoinGecko's on-chain API. Pick the window, from 5 minutes to 24
hours. Each row shows price, change, the DEX and the pool's age, and brand-new pools get a NEW badge.
Pull down to refresh, and the list also updates every minute. All the data is from CoinGecko, credited
on every screen."

### 3. Coin page and hot buttons (0:36 to 1:13)
**DO:**
- Scroll back up and tap a coin with exchange listings.
- Tap the chart ranges **1H → 24H → 7D**.
- Scroll past the stats to **🔥 Trade on exchanges**.
- Tap one hot button. The exchange's trading page opens in the browser. Hold a few seconds, then press back.

**VO:** "Every coin gets a CoinGecko chart you can switch from one hour to seven days, plus market cap,
volume and liquidity. And here are the hot buttons: every exchange that lists this coin, centralized or
DEX, ranked by volume. One tap opens that exchange's trading page for this exact pair. Here that's MEXC,
with the live chart and order book for TWO. Then just head back to the app."

### 4. Top Solana coins (1:13 to 1:27)
**DO:** Go back to the list, tap **Top Solana coins**, then scroll a little.
**VO:** "There's also a Top Solana coins view, ranked by volume, with 7-day sparklines from CoinGecko.
It covers stablecoins, liquid staking tokens and the biggest names on Solana."

### 5. Light and dark mode (1:27 to 1:50)
**DO:** Tap **Settings** → **Appearance** → **Dark**. Tap **Hot** and scroll the list in dark mode. Go back to
**Settings** → **Light**, then tap **Hot**.
**VO:** "SolSeeker follows your phone's theme, or you can pick light or dark under Appearance. Here's
dark mode, easy on the eyes at night. The choice is saved, so it opens the way you left it."

### 6. Swap with Mobile Wallet Adapter (1:50 to 2:20)
**DO:**
1. Open a coin and tap **Buy**. The **0.1 SOL** quote loads with its **Route** and **Minimum received**.
2. Tap **Connect wallet**. Fake Wallet opens and shows **Verification successful**; tap **Authorize**.
3. Back in the app, the button reads **Add SOL to swap** (the test wallet is empty).
4. Tap **Test sign this swap**. Fake Wallet shows the transaction; tap **Authorize**.
5. Hold on the **"Signed by your wallet ✍️"** panel so it's readable.

**VO:** "Or swap right here. Jupiter quotes refresh every 15 seconds, and you connect with Solana
Mobile's Wallet Adapter, which verifies this app's identity. This test wallet has no SOL, so I'll test-
sign: the wallet really signs the swap, and the app checks it on mainnet without sending anything. With
SOL in the wallet, that same button sends the real swap, then links you straight to Solscan."

### 7. Under the hood (2:20 to 2:41)
**DO:** Cut to the GitHub repo README in a browser:
https://github.com/Bluechip-Labs/seeker-trending. Scroll through the **"How CoinGecko API is used"** table,
then to **"How Solana Mobile is used"**.

**VO:** "It's a native app built from the official Solana Mobile template. The CoinGecko key never ships
in the APK: a small Cloudflare Worker adds it, allows only the endpoints the app needs, and caches
responses. The README lists every CoinGecko endpoint it calls."

### 8. Close (2:41 to 2:46)
**DO:** Back to the emulator on the trending list.
**VO:** "SolSeeker: track what's hot on Solana, and trade it in one tap."

---

## After recording

- Check the video is **3:00 or less** and that the signature panel and CoinGecko credit are readable.
- Upload it (YouTube unlisted or Loom both work) and put the link in your Superteam Earn submission.
  Optionally add it near the top of the README.
- Submission links: repo https://github.com/Bluechip-Labs/seeker-trending, APK on the
  [v1.0.4 release](https://github.com/Bluechip-Labs/seeker-trending/releases/tag/v1.0.4).
