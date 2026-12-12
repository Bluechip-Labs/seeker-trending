import { useQuery } from '@tanstack/react-query'

import { cgGet } from './api'
import {
  type CgCoin,
  type CgMarketChart,
  type CgMarketCoin,
  type CgTicker,
  type CgTickers,
  type HotCoin,
  type OnchainDexAttributes,
  type OnchainList,
  type OnchainOhlcv,
  type OnchainOne,
  type OnchainPoolAttributes,
  type OnchainTokenAttributes,
  SOL_MINT,
  USDC_MINT,
  USDT_MINT,
} from './types'
import { num } from '../util/format'

const QUOTE_MINTS = new Set([SOL_MINT, USDC_MINT, USDT_MINT])
const stripNetwork = (id: string) => id.replace(/^solana_/, '')
const relId = (r: OnchainOne<unknown>['data']['relationships'], key: string) => {
  const d = r?.[key]?.data
  return d && !Array.isArray(d) ? d.id : undefined
}

export type TrendingWindow = '5m' | '1h' | '6h' | '24h'

/** Hottest Solana tokens right now, from CoinGecko onchain trending pools (one row per token). */
export function useTrendingSolana(timeframe: TrendingWindow) {
  return useQuery({
    queryKey: ['trending-solana', timeframe],
    refetchInterval: 60_000,
    queryFn: async (): Promise<HotCoin[]> => {
      const pages = await Promise.all(
        [1, 2].map((page) =>
          cgGet<OnchainList<OnchainPoolAttributes>>('onchain/networks/solana/trending_pools', {
            duration: timeframe,
            include: 'base_token,quote_token,dex',
            page,
          }),
        ),
      )
      const included = new Map<string, OnchainTokenAttributes | OnchainDexAttributes>()
      for (const p of pages) for (const inc of p.included ?? []) included.set(inc.id, inc.attributes as never)

      const seen = new Set<string>()
      const coins: HotCoin[] = []
      for (const pool of pages.flatMap((p) => p.data)) {
        const baseId = relId(pool.relationships, 'base_token')
        const quoteId = relId(pool.relationships, 'quote_token')
        // Pools are sometimes listed "backwards" (SOL/XYZ); always show the non-quote side.
        let tokenId = baseId
        let inverted = false
        if (baseId && QUOTE_MINTS.has(stripNetwork(baseId)) && quoteId && !QUOTE_MINTS.has(stripNetwork(quoteId))) {
          tokenId = quoteId
          inverted = true
        }
        if (!tokenId) continue
        const mint = stripNetwork(tokenId)
        if (QUOTE_MINTS.has(mint) || seen.has(mint)) continue
        seen.add(mint)

        const token = included.get(tokenId) as OnchainTokenAttributes | undefined
        const dex = included.get(relId(pool.relationships, 'dex') ?? '') as OnchainDexAttributes | undefined
        const a = pool.attributes
        coins.push({
          buys24h: a.transactions.h24?.buys,
          cgId: token?.coingecko_coin_id ?? undefined,
          change1h: inverted ? undefined : num(a.price_change_percentage.h1),
          change24h: inverted ? undefined : num(a.price_change_percentage.h24),
          dex: dex?.name,
          image: token?.image_url && !token.image_url.includes('missing') ? token.image_url : undefined,
          key: mint,
          marketCap: num(a.market_cap_usd) ?? num(a.fdv_usd),
          mint,
          name: token?.name ?? a.name,
          poolCreatedAt: a.pool_created_at ?? undefined,
          priceUsd: inverted ? undefined : num(a.base_token_price_usd),
          sells24h: a.transactions.h24?.sells,
          symbol: token?.symbol ?? a.name.split('/')[0].trim(),
          volume24h: num(a.volume_usd.h24),
        })
      }
      return coins
    },
  })
}

/** Biggest Solana-ecosystem coins by 24h volume, from CoinGecko /coins/markets. */
export function useTopSolana() {
  return useQuery({
    queryKey: ['top-solana'],
    refetchInterval: 120_000,
    queryFn: async (): Promise<HotCoin[]> => {
      const list = await cgGet<CgMarketCoin[]>('coins/markets', {
        category: 'solana-ecosystem',
        order: 'volume_desc',
        page: 1,
        per_page: 50,
        price_change_percentage: '1h,24h',
        sparkline: true,
        vs_currency: 'usd',
      })
      return list.map((c) => ({
        cgId: c.id,
        change1h: c.price_change_percentage_1h_in_currency ?? undefined,
        change24h: c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h ?? undefined,
        image: c.image,
        key: c.id,
        marketCap: c.market_cap ?? undefined,
        name: c.name,
        priceUsd: c.current_price ?? undefined,
        // 7 days of hourly prices; every 4th point is plenty for a thumbnail.
        sparkline: c.sparkline_in_7d?.price?.filter((_, i, all) => (all.length - 1 - i) % 4 === 0),
        symbol: c.symbol.toUpperCase(),
        volume24h: c.total_volume ?? undefined,
      }))
    },
  })
}

export interface CoinDetail {
  name: string
  symbol: string
  image?: string
  mint?: string
  cgId?: string
  decimals?: number
  priceUsd?: number
  change24h?: number
  change1h?: number
  volume24h?: number
  marketCap?: number
  liquidityUsd?: number
  topPool?: string
  topPoolDex?: string
  description?: string
}

/**
 * Resolves a coin from either a Solana mint (onchain) or a CoinGecko id, and merges both views:
 * onchain gives pools / liquidity / decimals; the coin page gives the CoinGecko id for exchange tickers.
 */
export function useCoinDetail(params: { mint?: string; id?: string }) {
  const tokenQuery = useQuery({
    enabled: !!params.mint,
    queryKey: ['onchain-token', params.mint],
    queryFn: () =>
      cgGet<OnchainOne<OnchainTokenAttributes>>(`onchain/networks/solana/tokens/${params.mint}`, {
        include: 'top_pools',
      }),
  })

  const cgId = params.id ?? tokenQuery.data?.data.attributes.coingecko_coin_id ?? undefined

  const coinQuery = useQuery({
    enabled: !!cgId,
    queryKey: ['cg-coin', cgId],
    queryFn: () =>
      cgGet<CgCoin>(`coins/${cgId}`, {
        community_data: false,
        developer_data: false,
        localization: false,
        sparkline: false,
        tickers: false,
      }),
  })

  const derivedMint = params.mint ?? coinQuery.data?.platforms?.solana ?? undefined
  const needsTokenFromCoin = !params.mint && !!derivedMint

  const derivedTokenQuery = useQuery({
    enabled: needsTokenFromCoin,
    queryKey: ['onchain-token', derivedMint],
    queryFn: () =>
      cgGet<OnchainOne<OnchainTokenAttributes>>(`onchain/networks/solana/tokens/${derivedMint}`, {
        include: 'top_pools',
      }),
  })

  const token = (params.mint ? tokenQuery.data : derivedTokenQuery.data) ?? undefined
  const coin = coinQuery.data

  const pools = (token?.included ?? []).filter((i) => i.type === 'pool') as {
    id: string
    attributes: OnchainPoolAttributes
    relationships?: OnchainOne<unknown>['data']['relationships']
  }[]
  const topPool = pools[0]
  const t = token?.data.attributes
  const md = coin?.market_data

  const detail: CoinDetail | undefined =
    t || coin
      ? {
          cgId,
          change1h:
            md?.price_change_percentage_1h_in_currency?.usd ?? num(topPool?.attributes.price_change_percentage.h1),
          change24h: md?.price_change_percentage_24h ?? num(topPool?.attributes.price_change_percentage.h24),
          decimals: t?.decimals ?? coin?.detail_platforms?.solana?.decimal_place ?? undefined,
          description:
            coin?.description?.en
              ?.replace(/<[^>]+>/g, '')
              .split('\n')[0]
              ?.slice(0, 400) || undefined,
          image: coin?.image?.large ?? (t?.image_url && !t.image_url.includes('missing') ? t.image_url : undefined),
          liquidityUsd: num(t?.total_reserve_in_usd),
          marketCap: md?.market_cap?.usd || num(t?.market_cap_usd) || num(t?.fdv_usd),
          mint: derivedMint,
          name: coin?.name ?? t?.name ?? '',
          priceUsd: md?.current_price?.usd ?? num(t?.price_usd),
          symbol: (coin?.symbol ?? t?.symbol ?? '').toUpperCase(),
          topPool: topPool?.attributes.address,
          topPoolDex: relId(topPool?.relationships, 'dex'),
          volume24h: md?.total_volume?.usd ?? num(t?.volume_usd?.h24),
        }
      : undefined

  const firstError = tokenQuery.error ?? coinQuery.error ?? derivedTokenQuery.error
  return {
    detail,
    error: detail ? null : firstError,
    isLoading: !detail && (tokenQuery.isLoading || coinQuery.isLoading || derivedTokenQuery.isLoading),
    refetch: async () => {
      await Promise.all([tokenQuery.refetch(), coinQuery.refetch(), derivedTokenQuery.refetch()])
    },
  }
}

/** Every exchange (CEX and DEX) where CoinGecko tracks this coin, deduped, busiest first. */
export function useExchangeTickers(cgId?: string) {
  return useQuery({
    enabled: !!cgId,
    queryKey: ['tickers', cgId],
    queryFn: async (): Promise<CgTicker[]> => {
      const res = await cgGet<CgTickers>(`coins/${cgId}/tickers`, {
        depth: false,
        include_exchange_logo: true,
        order: 'volume_desc',
      })
      const seen = new Set<string>()
      return res.tickers.filter((t) => {
        if (
          !t.trade_url ||
          !t.trade_url.startsWith('https://') ||
          t.is_stale ||
          t.is_anomaly ||
          seen.has(t.market.identifier)
        )
          return false
        seen.add(t.market.identifier)
        return true
      })
    },
  })
}

export type ChartRange = '1H' | '24H' | '7D'

/** Price series: onchain OHLCV for the top pool if there is one, else CoinGecko market_chart. */
export function usePriceSeries(args: { mint?: string; pool?: string; cgId?: string; range: ChartRange }) {
  const { mint, pool, cgId, range } = args
  return useQuery({
    enabled: !!pool || !!cgId,
    queryKey: ['series', mint, pool, cgId, range],
    queryFn: async (): Promise<number[]> => {
      if (pool) {
        const [timeframe, aggregate, limit] =
          range === '1H' ? ['minute', 1, 60] : range === '24H' ? ['minute', 15, 96] : ['hour', 4, 42]
        const res = await cgGet<OnchainOhlcv>(`onchain/networks/solana/pools/${pool}/ohlcv/${timeframe}`, {
          aggregate,
          currency: 'usd',
          limit,
          // Chart this coin even when it is the quote side of the pool.
          token: mint ?? 'base',
        })
        // newest first -> oldest first, close price
        return res.data.attributes.ohlcv_list.map((c) => c[4]).reverse()
      }
      const days = range === '7D' ? 7 : 1
      const res = await cgGet<CgMarketChart>(`coins/${cgId}/market_chart`, { days, vs_currency: 'usd' })
      const prices = res.prices.map((p) => p[1])
      return range === '1H' ? prices.slice(-12) : prices
    },
    refetchInterval: 60_000,
  })
}
