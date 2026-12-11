import { useLocalSearchParams } from 'expo-router'

import { MarketFeatureCoin } from '@/features/market/market-feature-coin'

export default function Coin() {
  const { id, mint, symbol } = useLocalSearchParams<{ id?: string; mint?: string; symbol?: string }>()
  return <MarketFeatureCoin id={id} key={`${mint}-${id}`} mint={mint} symbol={symbol} />
}
