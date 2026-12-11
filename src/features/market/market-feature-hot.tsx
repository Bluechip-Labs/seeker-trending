import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { type ReactNode, useState } from 'react'
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native'

import { SolanaMark } from '@/features/core/ui/brand'
import { Pressable } from '@/features/core/ui/press-feedback'

import { formatError } from '@/features/wallet/util/format-error'

import type { HotCoin } from './data-access/types'
import { type TrendingWindow, useTopSolana, useTrendingSolana } from './data-access/use-market'
import { MarketUiCoinRow } from './ui/market-ui-coin-row'
import { MarketUiCoingeckoAttribution } from './ui/market-ui-coingecko-attribution'

type Mode = 'trending' | 'top'
const WINDOWS: TrendingWindow[] = ['5m', '1h', '6h', '24h']

function Segment<T extends string>({
  onChange,
  options,
  value,
}: {
  onChange: (v: T) => void
  options: { icon?: ReactNode; label: string; value: T }[]
  value: T
}) {
  return (
    <View className="flex-row rounded-xl bg-neutral-100 p-1 dark:bg-neutral-900">
      {options.map((o) => {
        const active = o.value === value
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-lg py-2 ${active ? 'bg-white dark:bg-neutral-700' : ''}`}
            key={o.value}
            onPress={() => {
              if (!active) void Haptics.selectionAsync()
              onChange(o.value)
            }}
          >
            {o.icon}
            <Text
              className={`text-sm font-semibold ${active ? 'text-neutral-900 dark:text-white' : 'text-neutral-500'}`}
            >
              {o.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function MarketFeatureHot() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('trending')
  const [timeframe, setTimeframe] = useState<TrendingWindow>('1h')
  const trending = useTrendingSolana(timeframe)
  const top = useTopSolana()
  const query = mode === 'trending' ? trending : top
  const coins = query.data ?? []

  function openCoin(coin: HotCoin) {
    const params = new URLSearchParams()
    if (coin.mint) params.set('mint', coin.mint)
    if (coin.cgId) params.set('id', coin.cgId)
    params.set('symbol', coin.symbol)
    router.push(`/coin?${params.toString()}` as never)
  }

  return (
    <FlatList
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="px-2 pb-6"
      contentInsetAdjustmentBehavior="automatic"
      data={coins}
      keyExtractor={(c) => c.key}
      ListEmptyComponent={
        query.isLoading ? (
          <View className="items-center py-16">
            <ActivityIndicator />
          </View>
        ) : query.error ? (
          <View className="items-center gap-3 px-6 py-16">
            <Text className="text-center text-base font-semibold text-neutral-900 dark:text-white">
              Could not load market data
            </Text>
            <Text className="text-center text-sm text-neutral-500">{formatError(query.error)}</Text>
            <Pressable className="rounded-xl bg-[#9945FF] px-4 py-2" onPress={() => void query.refetch()}>
              <Text className="font-semibold text-white">Retry</Text>
            </Pressable>
          </View>
        ) : (
          <Text className="py-16 text-center text-neutral-500">No coins right now.</Text>
        )
      }
      ListFooterComponent={coins.length ? <MarketUiCoingeckoAttribution /> : undefined}
      ListHeaderComponent={
        <View className="gap-3 px-2 pb-2 pt-1">
          <Segment
            onChange={setMode}
            options={[
              { label: '🔥 Trending on Solana', value: 'trending' },
              { icon: <SolanaMark size={15} />, label: 'Top Solana coins', value: 'top' },
            ]}
            value={mode}
          />
          {mode === 'trending' ? (
            <View className="flex-row items-center gap-2">
              <Text className="text-xs text-neutral-500">Hot over</Text>
              {WINDOWS.map((w) => (
                <Pressable
                  className={`rounded-full px-3 py-1 ${w === timeframe ? 'bg-[#9945FF]' : 'bg-neutral-100 dark:bg-neutral-900'}`}
                  key={w}
                  onPress={() => {
                    void Haptics.selectionAsync()
                    setTimeframe(w)
                  }}
                >
                  <Text className={`text-xs font-semibold ${w === timeframe ? 'text-white' : 'text-neutral-500'}`}>
                    {w}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text className="text-xs text-neutral-500">Solana ecosystem, ranked by 24h volume · 7d trend</Text>
          )}
        </View>
      }
      refreshControl={
        <RefreshControl
          onRefresh={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
            void query.refetch()
          }}
          refreshing={query.isRefetching}
        />
      }
      renderItem={({ index, item }) => <MarketUiCoinRow coin={item} onPress={() => openCoin(item)} rank={index + 1} />}
    />
  )
}
