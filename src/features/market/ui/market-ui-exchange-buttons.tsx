import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { ActivityIndicator, Image, Linking, Text, View } from 'react-native'

import { Pressable } from '@/features/core/ui/press-feedback'

import { type CgTicker, SOL_MINT, USDC_MINT, USDT_MINT } from '../data-access/types'
import { formatPrice, formatUsdCompact } from '../util/format'

const INITIAL = 12
const KNOWN_COINS: Record<string, string> = {
  solana: 'SOL',
  tether: 'USDT',
  'usd-coin': 'USDC',
  'wrapped-solana': 'SOL',
}
const KNOWN_MINTS: Record<string, string> = {
  [SOL_MINT.toUpperCase()]: 'SOL',
  [USDC_MINT.toUpperCase()]: 'USDC',
  [USDT_MINT.toUpperCase()]: 'USDT',
}
// CoinGecko returns DEX pair sides as (upper-cased) mint addresses.
const isAddress = (s: string) => /^[1-9A-Za-z]{32,44}$/.test(s)
const short = (s: string) => (s.length > 12 ? s.slice(0, 6) + '…' : s)

/** Show symbols instead of raw mint addresses on DEX tickers (pairs can be reversed). */
function pairLabel(ticker: CgTicker, symbol: string, cgId?: string, mint?: string) {
  const name = (side: string, coinId?: string) => {
    if ((cgId && coinId === cgId) || (mint && side.toUpperCase() === mint.toUpperCase())) return symbol
    if (coinId && KNOWN_COINS[coinId]) return KNOWN_COINS[coinId]
    if (KNOWN_MINTS[side.toUpperCase()]) return KNOWN_MINTS[side.toUpperCase()]
    if (isAddress(side)) return coinId ? coinId.toUpperCase() : short(side)
    return side
  }
  return `${short(name(ticker.base, ticker.coin_id))}/${short(name(ticker.target, ticker.target_coin_id))}`
}

/** Only open plain https links from the ticker feed (no intents, custom schemes or http). */
function isSafeTradeUrl(url: string | null): url is string {
  if (!url) return false
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

const TRUST_COLOR: Record<string, string> = { green: '#10B981', red: '#F43F5E', yellow: '#F59E0B' }

function ExchangeButton({
  cgId,
  mint,
  symbol,
  ticker,
}: {
  cgId?: string
  mint?: string
  symbol: string
  ticker: CgTicker
}) {
  return (
    <Pressable
      accessibilityHint={`Opens ${ticker.market.name} to trade ${symbol}`}
      accessibilityRole="link"
      className="w-[48.5%] gap-1.5 rounded-2xl border border-neutral-200 bg-white p-3 active:scale-95 active:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:active:bg-neutral-900"
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
        if (isSafeTradeUrl(ticker.trade_url)) void Linking.openURL(ticker.trade_url)
      }}
    >
      <View className="flex-row items-center gap-2">
        {ticker.market.logo ? (
          <Image source={{ uri: ticker.market.logo }} style={{ borderRadius: 4, height: 18, width: 18 }} />
        ) : null}
        <Text className="flex-1 text-sm font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
          {ticker.market.name}
        </Text>
        {ticker.trust_score ? (
          <View style={{ backgroundColor: TRUST_COLOR[ticker.trust_score], borderRadius: 4, height: 8, width: 8 }} />
        ) : null}
      </View>
      <Text className="text-xs text-neutral-500" numberOfLines={1}>
        {pairLabel(ticker, symbol, cgId, mint)} · {formatPrice(ticker.converted_last.usd)}
      </Text>
      <View className="flex-row items-center justify-between">
        <Text className="text-xs text-neutral-500">Vol {formatUsdCompact(ticker.converted_volume.usd)}</Text>
        <Text className="text-xs font-bold text-[#2F80ED] dark:text-[#5AA2FF]">Trade ›</Text>
      </View>
    </Pressable>
  )
}

/** "Hot buttons": one tap opens the coin's market on every exchange CoinGecko tracks. */
export function MarketUiExchangeButtons({
  error,
  isLoading,
  cgId,
  mint,
  symbol,
  tickers,
}: {
  error?: unknown
  isLoading: boolean
  cgId?: string
  mint?: string
  symbol: string
  tickers?: CgTicker[]
}) {
  const [showAll, setShowAll] = useState(false)

  if (isLoading) return <ActivityIndicator className="py-6" />
  if (error) return <Text className="text-sm text-neutral-500">Could not load exchanges.</Text>
  if (!tickers?.length) {
    return (
      <Text className="text-sm text-neutral-500">
        No exchange listings tracked yet — this coin trades on Solana DEXs only. Use Swap above.
      </Text>
    )
  }

  const visible = showAll ? tickers : tickers.slice(0, INITIAL)

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap justify-between gap-y-2">
        {visible.map((t) => (
          <ExchangeButton cgId={cgId} key={t.market.identifier} mint={mint} symbol={symbol} ticker={t} />
        ))}
      </View>
      {tickers.length > INITIAL ? (
        <Pressable className="items-center py-2" onPress={() => setShowAll((v) => !v)}>
          <Text className="text-sm font-semibold text-[#9945FF] dark:text-[#B27BFF]">
            {showAll ? 'Show fewer' : `Show all ${tickers.length} exchanges`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}
