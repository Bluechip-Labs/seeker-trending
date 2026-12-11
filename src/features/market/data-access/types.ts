export const SOL_MINT = 'So11111111111111111111111111111111111111112'
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'

/** A coin as shown in the Hot lists. Either `mint` (onchain) or `cgId` (CoinGecko coin) is set, often both. */
export interface HotCoin {
  key: string
  mint?: string
  cgId?: string
  name: string
  symbol: string
  image?: string
  priceUsd?: number
  change1h?: number
  change24h?: number
  volume24h?: number
  marketCap?: number
  dex?: string
  buys24h?: number
  sells24h?: number
  poolCreatedAt?: string
  sparkline?: number[]
}

// ---- CoinGecko onchain (JSON:API style) ----

export interface OnchainResource<A> {
  id: string
  type: string
  attributes: A
  relationships?: Record<string, { data: { id: string; type: string } | { id: string; type: string }[] | null }>
}

export interface OnchainPoolAttributes {
  address: string
  name: string
  base_token_price_usd: string | null
  fdv_usd: string | null
  market_cap_usd: string | null
  pool_created_at: string | null
  reserve_in_usd: string | null
  price_change_percentage: Partial<Record<'m5' | 'm15' | 'm30' | 'h1' | 'h6' | 'h24', string>>
  transactions: Partial<Record<'h1' | 'h24', { buys: number; sells: number }>>
  volume_usd: Partial<Record<'h1' | 'h6' | 'h24', string>>
}

export interface OnchainTokenAttributes {
  address: string
  name: string
  symbol: string
  decimals: number
  image_url: string | null
  coingecko_coin_id: string | null
  price_usd?: string | null
  fdv_usd?: string | null
  market_cap_usd?: string | null
  total_reserve_in_usd?: string | null
  volume_usd?: { h24?: string | null }
}

export interface OnchainDexAttributes {
  name: string
}

export interface OnchainList<A> {
  data: OnchainResource<A>[]
  included?: OnchainResource<OnchainTokenAttributes | OnchainDexAttributes | OnchainPoolAttributes>[]
}

export interface OnchainOne<A> {
  data: OnchainResource<A>
  included?: OnchainResource<OnchainPoolAttributes | OnchainTokenAttributes | OnchainDexAttributes>[]
}

export interface OnchainOhlcv {
  data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } }
}

// ---- CoinGecko coins ----

export interface CgMarketCoin {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number | null
  market_cap: number | null
  total_volume: number | null
  price_change_percentage_24h: number | null
  price_change_percentage_1h_in_currency?: number | null
  price_change_percentage_24h_in_currency?: number | null
  sparkline_in_7d?: { price: number[] }
}

export interface CgCoin {
  id: string
  symbol: string
  name: string
  image?: { large?: string; small?: string }
  platforms?: Record<string, string>
  detail_platforms?: Record<string, { decimal_place: number | null; contract_address: string }>
  description?: { en?: string }
  market_data?: {
    current_price?: { usd?: number }
    market_cap?: { usd?: number }
    total_volume?: { usd?: number }
    price_change_percentage_24h?: number | null
    price_change_percentage_1h_in_currency?: { usd?: number }
  }
}

export interface CgTicker {
  base: string
  target: string
  market: { name: string; identifier: string; logo?: string }
  last: number
  converted_last: { usd: number }
  converted_volume: { usd: number }
  trust_score: 'green' | 'yellow' | 'red' | null
  trade_url: string | null
  coin_id?: string
  target_coin_id?: string
  is_anomaly: boolean
  is_stale: boolean
}

export interface CgTickers {
  name: string
  tickers: CgTicker[]
}

export interface CgMarketChart {
  prices: [number, number][]
}

// ---- Jupiter ----

export interface JupQuote {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  otherAmountThreshold: string
  priceImpactPct: string
  slippageBps: number
  routePlan: { swapInfo: { label?: string } }[]
}

export interface JupSwapResponse {
  swapTransaction: string
  lastValidBlockHeight: number
}
