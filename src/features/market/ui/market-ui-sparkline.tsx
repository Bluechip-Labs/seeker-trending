import { useMemo } from 'react'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

export function MarketUiSparkline({
  data,
  fill = false,
  height,
  width,
}: {
  data: number[]
  fill?: boolean
  height: number
  width: number
}) {
  const { area, color, line } = useMemo(() => {
    const points = data.filter((v) => Number.isFinite(v))
    if (points.length < 2) return { area: '', color: '#737373', line: '' }
    const min = Math.min(...points)
    const max = Math.max(...points)
    const span = max - min || 1
    const pad = 2
    const step = (width - pad * 2) / (points.length - 1)
    const xy = points.map((v, i) => [pad + i * step, pad + (height - pad * 2) * (1 - (v - min) / span)] as const)
    const l = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
    const a = `${l} L${xy[xy.length - 1][0].toFixed(1)},${height} L${xy[0][0].toFixed(1)},${height} Z`
    return { area: a, color: points[points.length - 1] >= points[0] ? '#10B981' : '#F43F5E', line: l }
  }, [data, height, width])

  if (!line) return null

  return (
    <Svg height={height} width={width}>
      {fill ? (
        <>
          <Defs>
            <LinearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.3} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill="url(#spark-fill)" />
        </>
      ) : null}
      <Path d={line} fill="none" stroke={color} strokeLinejoin="round" strokeWidth={fill ? 2 : 1.5} />
    </Svg>
  )
}
