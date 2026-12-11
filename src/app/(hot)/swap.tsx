import { useLocalSearchParams } from 'expo-router'
import { ActivityIndicator, Text, View } from 'react-native'

import { useCoinDetail } from '@/features/market/data-access/use-market'
import { SwapFeature } from '@/features/swap/swap-feature'

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export default function Swap() {
  // Only the mint and side come from the route (which deep links can reach). Symbol, image and
  // decimals are always loaded from CoinGecko's on-chain token data for that mint, never from the URL.
  const { mint, side } = useLocalSearchParams<{ mint?: string; side?: string }>()
  const validMint = mint && MINT_RE.test(mint) ? mint : undefined
  const { detail, error, isLoading } = useCoinDetail({ mint: validMint })

  if (!validMint || (!isLoading && (!detail || detail.decimals === undefined))) {
    return (
      <View className="flex-1 items-center justify-center gap-2 bg-white px-8 dark:bg-black">
        <Text className="text-center text-base font-semibold text-neutral-800 dark:text-neutral-200">
          {"Can't swap this token"}
        </Text>
        <Text className="text-center text-neutral-500">
          {validMint
            ? `No CoinGecko token data for ${validMint}${error ? ' (network error)' : ''}.`
            : 'The link has no valid token address.'}
        </Text>
      </View>
    )
  }

  if (!detail || detail.decimals === undefined) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-black">
        <ActivityIndicator />
      </View>
    )
  }

  return (
    <SwapFeature
      decimals={detail.decimals}
      image={detail.image}
      mint={validMint}
      side={side === 'sell' ? 'sell' : 'buy'}
      symbol={detail.symbol || 'TOKEN'}
    />
  )
}
