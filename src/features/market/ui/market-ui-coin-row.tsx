import { Text, View } from 'react-native'

import { Pressable } from '@/features/core/ui/press-feedback'

import type { HotCoin } from '../data-access/types'
import { formatPct, formatPrice, formatUsdCompact, pctClass, timeAgo } from '../util/format'
import { MarketUiCoinAvatar } from './market-ui-coin-avatar'
import { MarketUiSparkline } from './market-ui-sparkline'

export function MarketUiCoinRow({ coin, onPress, rank }: { coin: HotCoin; onPress: () => void; rank: number }) {
  const age = timeAgo(coin.poolCreatedAt)
  const isNew = /^\d+[mh] old$/.test(age) && parseInt(age, 10) < (age.endsWith('m old') ? 60 * 48 : 48)

  return (
    <Pressable
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl px-3 py-3 active:bg-neutral-100 dark:active:bg-neutral-900"
      onPress={onPress}
    >
      <Text className="w-6 text-center text-xs font-semibold text-neutral-400">{rank}</Text>
      <MarketUiCoinAvatar image={coin.image} symbol={coin.symbol} />
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-base font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
            {coin.symbol}
          </Text>
          {isNew ? (
            <View className="rounded bg-amber-500/15 px-1.5 py-0.5">
              <Text className="text-[10px] font-bold text-amber-500">NEW</Text>
            </View>
          ) : null}
        </View>
        <Text className="text-xs text-neutral-500" numberOfLines={1}>
          {[coin.name, coin.dex, age, coin.volume24h !== undefined ? `Vol ${formatUsdCompact(coin.volume24h)}` : '']
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      {coin.sparkline?.length ? <MarketUiSparkline data={coin.sparkline} height={28} width={56} /> : null}
      <View className="min-w-20 items-end gap-0.5">
        <Text className="text-sm font-semibold text-neutral-900 dark:text-white">{formatPrice(coin.priceUsd)}</Text>
        <Text className={`text-xs font-semibold ${pctClass(coin.change24h)}`}>{formatPct(coin.change24h)}</Text>
      </View>
    </Pressable>
  )
}
