/**
 * Seeker Trending API proxy (Cloudflare Worker).
 *
 * Keeps the CoinGecko API key out of the APK. The app only talks to this worker:
 *   GET  /api/cg/<coingecko path>   -> CoinGecko REST (allowlisted read-only paths, cached)
 *   GET  /api/jup/quote             -> Jupiter quote
 *   POST /api/jup/swap              -> Jupiter swap transaction builder
 *   POST /api/rpc                   -> Solana mainnet JSON-RPC (allowlisted methods)
 *   GET  /health
 */

export interface Env {
  /** CoinGecko API key. Set with `npx wrangler secret put COINGECKO_API_KEY` (or .dev.vars locally). */
  COINGECKO_API_KEY?: string
  /** "pro" (paid plans incl. Analyst) or "demo" (free demo key). */
  COINGECKO_PLAN?: string
  /** Jupiter swap API base. Defaults to the keyless lite API. */
  JUPITER_BASE_URL?: string
  /** Optional Jupiter portal key, sent as x-api-key. */
  JUPITER_API_KEY?: string
  /** Mainnet RPC to forward to (e.g. a Helius URL with key). Defaults to PublicNode (keyless); api.mainnet-beta blocks Cloudflare. */
  SOLANA_RPC_URL?: string
}

const RPC_METHODS = new Set([
  'getAccountInfo',
  'getBalance',
  'getBlockHeight',
  'getFeeForMessage',
  'getLatestBlockhash',
  'getMultipleAccounts',
  'getProgramAccounts',
  'getSignatureStatuses',
  'getSignaturesForAddress',
  'getSlot',
  'getTokenAccountBalance',
  'getTokenAccountsByOwner',
  'getTransaction',
  'isBlockhashValid',
  'sendTransaction',
  'simulateTransaction',
])

async function proxyRpc(request: Request, env: Env) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const body = await request.text()
  if (body.length > 64_000) return json({ error: 'Body too large' }, 413)
  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }
  const calls = Array.isArray(parsed) ? parsed : [parsed]
  if (!calls.length || calls.length > 20) return json({ error: 'Bad batch size' }, 400)
  for (const c of calls) {
    const method = (c as { method?: unknown })?.method
    if (typeof method !== 'string' || !RPC_METHODS.has(method)) {
      return json({ error: `RPC method not allowed: ${String(method)}` }, 403)
    }
  }
  const upstream = await fetch(env.SOLANA_RPC_URL || 'https://solana-rpc.publicnode.com', {
    body,
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  return new Response(upstream.body, { headers: { 'content-type': 'application/json' }, status: upstream.status })
}

const CACHE_SECONDS = 60

// Read-only CoinGecko paths the app is allowed to request. Anything else is rejected.
const CG_ALLOWED: RegExp[] = [
  /^search\/trending$/,
  /^coins\/markets$/,
  /^coins\/[a-z0-9-]+$/,
  /^coins\/[a-z0-9-]+\/tickers$/,
  /^coins\/[a-z0-9-]+\/market_chart$/,
  /^onchain\/networks\/solana\/trending_pools$/,
  /^onchain\/networks\/solana\/new_pools$/,
  /^onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  /^onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}\/pools$/,
  /^onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}\/info$/,
  /^onchain\/networks\/solana\/pools\/[1-9A-HJ-NP-Za-km-z]{32,44}\/ohlcv\/(minute|hour|day)$/,
]

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra },
    status,
  })
}

async function proxyCoinGecko(request: Request, env: Env, ctx: ExecutionContext, path: string, search: string) {
  if (!CG_ALLOWED.some((re) => re.test(path))) {
    return json({ error: 'Path not allowed' }, 403)
  }
  if (!env.COINGECKO_API_KEY) {
    return json({ error: 'Server is missing COINGECKO_API_KEY' }, 500)
  }

  const isPro = (env.COINGECKO_PLAN ?? 'pro').toLowerCase() === 'pro'
  const base = isPro ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'
  const upstreamUrl = `${base}/${path}${search}`

  // Cache by the public URL (never includes the key).
  const cache = caches.default
  const cacheKey = new Request(new URL(request.url).toString(), { method: 'GET' })
  const cached = await cache.match(cacheKey)
  if (cached) return cached

  const upstream = await fetch(upstreamUrl, {
    headers: {
      accept: 'application/json',
      [isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: env.COINGECKO_API_KEY,
    },
  })

  const response = new Response(upstream.body, {
    headers: {
      'cache-control': upstream.ok ? `public, max-age=${CACHE_SECONDS}` : 'no-store',
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
    },
    status: upstream.status,
  })
  if (upstream.ok) ctx.waitUntil(cache.put(cacheKey, response.clone()))
  return response
}

async function proxyJupiter(request: Request, env: Env, action: 'quote' | 'swap', search: string) {
  const base = (env.JUPITER_BASE_URL ?? 'https://lite-api.jup.ag/swap/v1').replace(/\/$/, '')
  const headers: Record<string, string> = { accept: 'application/json' }
  if (env.JUPITER_API_KEY) headers['x-api-key'] = env.JUPITER_API_KEY

  if (action === 'quote') {
    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
    const upstream = await fetch(`${base}/quote${search}`, { headers })
    return new Response(upstream.body, { headers: { 'content-type': 'application/json' }, status: upstream.status })
  }

  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const body = await request.text()
  if (body.length > 64_000) return json({ error: 'Body too large' }, 413)
  const upstream = await fetch(`${base}/swap`, {
    body,
    headers: { ...headers, 'content-type': 'application/json' },
    method: 'POST',
  })
  return new Response(upstream.body, { headers: { 'content-type': 'application/json' }, status: upstream.status })
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const { pathname, search } = url

    try {
      if (pathname === '/health') return json({ ok: true })

      if (pathname.startsWith('/api/cg/')) {
        if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
        return await proxyCoinGecko(request, env, ctx, pathname.slice('/api/cg/'.length), search)
      }

      if (pathname === '/api/jup/quote') return await proxyJupiter(request, env, 'quote', search)
      if (pathname === '/api/jup/swap') return await proxyJupiter(request, env, 'swap', search)
      if (pathname === '/api/rpc') return await proxyRpc(request, env)

      return json({ error: 'Not found' }, 404)
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Upstream error' }, 502)
    }
  },
}
