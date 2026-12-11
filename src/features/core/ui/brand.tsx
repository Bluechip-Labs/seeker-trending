import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

// SolSeeker brand colors, taken from Solana's purple-to-blue palette.
export const BRAND_PURPLE = '#9945FF'
export const BRAND_PURPLE_SOFT = '#B27BFF' // purple text on dark backgrounds
export const BRAND_BLUE = '#2F80ED'
export const BRAND_BLUE_SOFT = '#5AA2FF' // blue text on dark backgrounds
export const BRAND_TEAL = '#14F195'

/** Flame with a purple-to-blue gradient, used next to the app name and on the Trending tab. */
export function BrandFlame({ size = 22 }: { size?: number }) {
  return (
    <Svg height={size} viewBox="0 0 24 24" width={size}>
      <Defs>
        <LinearGradient id="brandFlame" x1="0.2" x2="0.8" y1="1" y2="0">
          <Stop offset="0" stopColor={BRAND_PURPLE} />
          <Stop offset="1" stopColor={BRAND_BLUE} />
        </LinearGradient>
      </Defs>
      <Path
        d="M12.6 1.8c.6 3.3-1.1 5.2-2.7 7C8.3 10.6 6.5 12.4 6.5 15.4c0 3.7 2.6 6.8 5.9 6.8s6.1-2.9 6.1-6.7c0-2.6-1.2-4.6-2.6-6.2-.2 1.5-.9 2.6-2 3.1.5-3.8-.1-7.5-1.3-10.6z"
        fill="url(#brandFlame)"
      />
    </Svg>
  )
}

/** The three-bar Solana mark with Solana's gradient, used on the Top Solana coins tab. */
export function SolanaMark({ size = 16 }: { size?: number }) {
  return (
    <Svg height={size * 0.84} viewBox="0 0 24 20" width={size}>
      <Defs>
        <LinearGradient id="solanaMark" x1="0" x2="1" y1="1" y2="0">
          <Stop offset="0" stopColor={BRAND_PURPLE} />
          <Stop offset="0.55" stopColor={BRAND_BLUE} />
          <Stop offset="1" stopColor={BRAND_TEAL} />
        </LinearGradient>
      </Defs>
      <Path d="M4.2 0H24l-4.2 4.4H0z" fill="url(#solanaMark)" />
      <Path d="M0 7.8h19.8l4.2 4.4H4.2z" fill="url(#solanaMark)" />
      <Path d="M4.2 15.6H24L19.8 20H0z" fill="url(#solanaMark)" />
    </Svg>
  )
}
