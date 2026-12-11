import { Linking, Text } from 'react-native'

import { Pressable } from '@/features/core/ui/press-feedback'

const COINGECKO_URL = 'https://www.coingecko.com/en/api?utm_source=seeker-trending&utm_medium=referral'

/** Required attribution wherever CoinGecko data is shown. */
export function MarketUiCoingeckoAttribution({ className }: { className?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      className={className ?? 'items-center py-3'}
      onPress={() => void Linking.openURL(COINGECKO_URL)}
    >
      <Text className="text-xs text-neutral-500">
        Price & market data by <Text className="font-semibold text-[#8DC63F]">CoinGecko</Text>
      </Text>
    </Pressable>
  )
}
