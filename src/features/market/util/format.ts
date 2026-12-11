export function num(value: string | number | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : undefined
}

/** $1,234.56 for normal prices, $0.00001234 for tiny ones. */
export function formatPrice(value?: number) {
  if (value === undefined) return '—'
  if (value === 0) return '$0'
  const abs = Math.abs(value)
  if (abs >= 1) return '$' + value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
  if (abs >= 0.01) return '$' + value.toFixed(4)
  // Keep 4 significant digits without scientific notation.
  const digits = Math.min(18, Math.ceil(-Math.log10(abs)) + 3)
  return '$' + value.toFixed(digits).replace(/0+$/, '')
}

/** $1.2B, $34.5M, $12.3K */
export function formatUsdCompact(value?: number) {
  if (value === undefined) return '—'
  const abs = Math.abs(value)
  if (abs >= 1e12) return `$${(value / 1e12).toFixed(2)}T`
  if (abs >= 1e9) return `$${(value / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `$${(value / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `$${(value / 1e3).toFixed(1)}K`
  return `$${value.toFixed(2)}`
}

export function formatPct(value?: number) {
  if (value === undefined) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(Math.abs(value) >= 100 ? 0 : 1)}%`
}

export function pctClass(value?: number) {
  if (value === undefined || value === 0) return 'text-neutral-500'
  return value > 0 ? 'text-emerald-500' : 'text-rose-500'
}

export function formatAmount(value: number, maxDecimals = 6) {
  if (!Number.isFinite(value)) return '—'
  if (value !== 0 && Math.abs(value) < 10 ** -maxDecimals) return value.toPrecision(3)
  return value.toLocaleString('en-US', { maximumFractionDigits: maxDecimals })
}

export function timeAgo(iso?: string) {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return ''
  const m = Math.floor(ms / 60000)
  if (m < 60) return `${m}m old`
  const h = Math.floor(m / 60)
  if (h < 48) return `${h}h old`
  return `${Math.floor(h / 24)}d old`
}

/** Convert a decimal string like "1.5" into base units as a string, without floating point error. */
export function toBaseUnits(amount: string, decimals: number): string | null {
  const clean = amount.trim().replace(',', '.')
  if (!/^\d*\.?\d*$/.test(clean) || clean === '' || clean === '.') return null
  const [whole = '0', frac = ''] = clean.split('.')
  const units = (whole || '0') + frac.padEnd(decimals, '0').slice(0, decimals)
  const normalized = units.replace(/^0+/, '')
  return normalized === '' ? null : normalized
}

export function fromBaseUnits(units: string | bigint, decimals: number): number {
  const s = units.toString().padStart(decimals + 1, '0')
  return Number(`${s.slice(0, s.length - decimals)}.${s.slice(s.length - decimals)}`)
}
