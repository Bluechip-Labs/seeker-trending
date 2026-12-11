import { useLocalSearchParams } from 'expo-router'
import { Text, View } from 'react-native'

import { SwapFeature } from '@/features/swap/swap-feature'

export default function Swap() {
  const { decimals, image, mint, side, symbol } = useLocalSearchParams<{
    decimals?: string
    image?: string
    mint?: string
    side?: string
    symbol?: string
  }>()

  if (!mint || decimals === undefined) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-black">
        <Text className="text-neutral-500">Missing token</Text>
      </View>
    )
  }

  return (
    <SwapFeature
      decimals={Number(decimals)}
      image={image}
      mint={mint}
      side={side === 'sell' ? 'sell' : 'buy'}
      symbol={symbol ?? 'TOKEN'}
    />
  )
}
