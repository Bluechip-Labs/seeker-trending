import { useEffect, useRef, useState } from 'react'
import { Pressable as RNPressable, type GestureResponderEvent, type PressableProps, type ViewStyle } from 'react-native'

const PRESSED: ViewStyle = { opacity: 0.6, transform: [{ scale: 0.96 }] }
// Keep the pressed look briefly after release so even quick taps give visible feedback.
const RELEASE_DELAY_MS = 140

/** Drop-in Pressable that dims and shrinks slightly while pressed. */
export function Pressable({ onPressIn, onPressOut, style, ...props }: PressableProps) {
  const [pressed, setPressed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <RNPressable
      {...props}
      onPressIn={(e: GestureResponderEvent) => {
        clearTimeout(timer.current)
        setPressed(true)
        onPressIn?.(e)
      }}
      onPressOut={(e: GestureResponderEvent) => {
        timer.current = setTimeout(() => setPressed(false), RELEASE_DELAY_MS)
        onPressOut?.(e)
      }}
      style={typeof style === 'function' ? style : [style, pressed && !props.disabled ? PRESSED : null]}
    />
  )
}
