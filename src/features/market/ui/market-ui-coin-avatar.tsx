import { useState } from 'react'
import { Image, Text, View } from 'react-native'

export function MarketUiCoinAvatar({ image, size = 40, symbol }: { image?: string; size?: number; symbol: string }) {
  const [failed, setFailed] = useState(false)
  const style = { borderRadius: size / 2, height: size, width: size }

  if (image && !failed) {
    return <Image onError={() => setFailed(true)} source={{ uri: image }} style={style} />
  }

  return (
    <View className="items-center justify-center bg-neutral-200 dark:bg-neutral-800" style={style}>
      <Text className="font-bold text-neutral-600 dark:text-neutral-300" style={{ fontSize: size * 0.32 }}>
        {symbol.slice(0, 3).toUpperCase()}
      </Text>
    </View>
  )
}
