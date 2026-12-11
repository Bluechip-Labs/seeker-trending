import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { useNavigation, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'

import { formatError } from '@/features/wallet/util/format-error'
import { ellipsify } from '@/features/wallet/util/ellipsify'

import { type ChartRange, useCoinDetail, useExchangeTickers, usePriceSeries } from './data-access/use-market'
import { formatPct, formatPrice, formatUsdCompact, pctClass } from './util/format'
import { MarketUiCoinAvatar } from './ui/market-ui-coin-avatar'
import { MarketUiCoingeckoAttribution } from './ui/market-ui-coingecko-attribution'
import { MarketUiExchangeButtons } from './ui/market-ui-exchange-buttons'
import { MarketUiSparkline } from './ui/market-ui-sparkline'

const RANGES: ChartRange[] = ['1H', '24H', '7D']

function Stat({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <View className="w-[48.5%] gap-0.5 rounded-xl bg-neutral-100 px-3 py-2 dark:bg-neutral-900">
      <Text className="text-xs text-neutral-500">{label}</Text>
      <Text className={`text-sm font-semibold ${valueClass ?? 'text-neutral-900 dark:text-white'}`}>{value}</Text>
    </View>
  )
}

export function MarketFeatureCoin({ id, mint, symbol }: { id?: string; mint?: string; symbol?: string }) {
  const router = useRouter()
  const navigation = useNavigation()
  const { width } = useWindowDimensions()
  const [range, setRange] = useState<ChartRange>('24H')
  const { detail, error, isLoading, refetch } = useCoinDetail({ id, mint })
  const tickers = useExchangeTickers(detail?.cgId)
  const series = usePriceSeries({ cgId: detail?.cgId, pool: detail?.topPool, range })
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    navigation.setOptions({ title: detail?.symbol || symbol || 'Coin' })
  }, [detail?.symbol, navigation, symbol])

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-black">
        <ActivityIndicator />
      </View>
    )
  }

  if (!detail) {
    return (
      <View className="flex-1 items-center justify-center gap-2 bg-white px-6 dark:bg-black">
        <Text className="text-base font-semibold text-neutral-900 dark:text-white">Could not load this coin</Text>
        <Text className="text-center text-sm text-neutral-500">{error ? formatError(error) : 'Not found'}</Text>
      </View>
    )
  }

  const seriesChange =
    series.data && series.data.length > 1
      ? ((series.data[series.data.length - 1] - series.data[0]) / series.data[0]) * 100
      : undefined
  const canSwap = !!detail.mint && detail.decimals !== undefined

  function openSwap(side: 'buy' | 'sell') {
    if (!detail?.mint) return
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    const params = new URLSearchParams({
      decimals: String(detail.decimals ?? 0),
      mint: detail.mint,
      side,
      symbol: detail.symbol,
    })
    if (detail.image) params.set('image', detail.image)
    router.push(`/swap?${params.toString()}` as never)
  }

  async function share() {
    if (!detail) return
    const link = detail.cgId
      ? `https://www.coingecko.com/en/coins/${detail.cgId}`
      : `https://www.geckoterminal.com/solana/tokens/${detail.mint}`
    await Share.share({
      message: `🔥 ${detail.name} ($${detail.symbol}) is ${formatPrice(detail.priceUsd)} (${formatPct(detail.change24h)} 24h) — spotted on Seeker Trending\n${link}`,
    })
  }

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-5 px-4 pb-8 pt-2"
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={
        <RefreshControl
          onRefresh={async () => {
            setRefreshing(true)
            await Promise.all([refetch(), tickers.refetch(), series.refetch()])
            setRefreshing(false)
          }}
          refreshing={refreshing}
        />
      }
    >
      {/* Header */}
      <View className="flex-row items-center gap-3">
        <MarketUiCoinAvatar image={detail.image} size={52} symbol={detail.symbol} />
        <View className="flex-1">
          <Text className="text-xl font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
            {detail.name}
          </Text>
          <Text className="text-sm text-neutral-500">
            {detail.symbol}
            {detail.mint ? ` · ${ellipsify(detail.mint)}` : ''}
          </Text>
        </View>
        <Pressable accessibilityLabel="Share coin" className="p-2" hitSlop={8} onPress={() => void share()}>
          <Ionicons color="#208AEF" name="share-social-outline" size={22} />
        </Pressable>
      </View>

      {/* Price + chart */}
      <View className="gap-2">
        <View className="flex-row items-end gap-2">
          <Text className="text-3xl font-bold text-neutral-900 dark:text-white">{formatPrice(detail.priceUsd)}</Text>
          <Text className={`pb-1 text-base font-semibold ${pctClass(seriesChange ?? detail.change24h)}`}>
            {formatPct(seriesChange ?? detail.change24h)} <Text className="text-neutral-500">{range}</Text>
          </Text>
        </View>
        <View className="h-44 items-center justify-center">
          {series.isLoading ? (
            <ActivityIndicator />
          ) : series.data?.length ? (
            <MarketUiSparkline data={series.data} fill height={176} width={width - 32} />
          ) : (
            <Text className="text-sm text-neutral-500">No chart data</Text>
          )}
        </View>
        <View className="flex-row justify-center gap-2">
          {RANGES.map((r) => (
            <Pressable
              className={`rounded-full px-4 py-1.5 ${r === range ? 'bg-[#208AEF]' : 'bg-neutral-100 dark:bg-neutral-900'}`}
              key={r}
              onPress={() => {
                void Haptics.selectionAsync()
                setRange(r)
              }}
            >
              <Text className={`text-xs font-semibold ${r === range ? 'text-white' : 'text-neutral-500'}`}>{r}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Swap */}
      {canSwap ? (
        <View className="flex-row gap-3">
          <Pressable
            accessibilityRole="button"
            className="flex-1 items-center rounded-2xl bg-emerald-500 py-4 active:opacity-80"
            onPress={() => openSwap('buy')}
          >
            <Text className="text-base font-bold text-white">Buy {detail.symbol}</Text>
            <Text className="text-xs text-white/80">Swap with Jupiter</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="flex-1 items-center rounded-2xl bg-rose-500 py-4 active:opacity-80"
            onPress={() => openSwap('sell')}
          >
            <Text className="text-base font-bold text-white">Sell {detail.symbol}</Text>
            <Text className="text-xs text-white/80">Swap with Jupiter</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Stats */}
      <View className="flex-row flex-wrap justify-between gap-y-2">
        <Stat label="Market cap" value={formatUsdCompact(detail.marketCap)} />
        <Stat label="24h volume" value={formatUsdCompact(detail.volume24h)} />
        <Stat label="1h change" value={formatPct(detail.change1h)} valueClass={pctClass(detail.change1h)} />
        <Stat label="24h change" value={formatPct(detail.change24h)} valueClass={pctClass(detail.change24h)} />
        {detail.liquidityUsd !== undefined ? (
          <Stat label="DEX liquidity" value={formatUsdCompact(detail.liquidityUsd)} />
        ) : null}
        {detail.topPoolDex ? <Stat label="Top pool" value={detail.topPoolDex} /> : null}
      </View>

      {/* Hot buttons */}
      <View className="gap-3">
        <View className="flex-row items-center gap-2">
          <Ionicons color="#F59E0B" name="flame" size={18} />
          <Text className="text-lg font-bold text-neutral-900 dark:text-white">Trade on exchanges</Text>
          {tickers.data?.length ? <Text className="text-sm text-neutral-500">({tickers.data.length})</Text> : null}
        </View>
        <MarketUiExchangeButtons
          error={tickers.error}
          cgId={detail.cgId}
          mint={detail.mint}
          symbol={detail.symbol}
          isLoading={!!detail.cgId && tickers.isLoading}
          tickers={detail.cgId ? tickers.data : []}
        />
      </View>

      {detail.description ? (
        <View className="gap-1">
          <Text className="text-lg font-bold text-neutral-900 dark:text-white">About</Text>
          <Text className="text-sm leading-5 text-neutral-600 dark:text-neutral-300">{detail.description}</Text>
        </View>
      ) : null}

      <MarketUiCoingeckoAttribution />
    </ScrollView>
  )
}
