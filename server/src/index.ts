/**
 * SolSeeker API proxy (Cloudflare Worker).
 *
 * Keeps the CoinGecko API key out of the APK. The app only talks to this worker:
 *   GET  /api/cg/<coingecko path>   -> CoinGecko REST (allowlisted read-only paths, cached)
 *   GET  /api/jup/quote             -> Jupiter quote
 *   POST /api/jup/swap              -> Jupiter swap transaction builder
 *   POST /api/rpc                   -> Solana mainnet JSON-RPC (allowlisted methods)
 *   GET  /health
 *   GET  /.well-known/assetlinks.json -> Digital Asset Links, so wallets can verify the app's https identity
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
  /** Cloudflare rate-limit binding (wrangler.toml [[ratelimits]]). Optional so local dev works without it. */
  /** SHA-256 signing-cert fingerprint(s) of the APK, comma-separated. Defaults to the release APK's key. */
  ANDROID_CERT_SHA256?: string
  RATE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
}

// Only the cheap, read-only methods the app actually uses. The wallet broadcasts transactions itself.
const RPC_METHODS = new Set([
  'getAccountInfo',
  'getBalance',
  'getFeeForMessage',
  'getLatestBlockhash',
  'getMultipleAccounts',
  'getSignatureStatuses',
  'getSignaturesForAddress',
  'getSlot',
  'getTokenAccountBalance',
  'getTokenAccountsByOwner',
  'isBlockhashValid',
  // The app sends swaps the user's wallet has signed (it can't create or sign transactions itself).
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
  if (!calls.length || calls.length > 10) return json({ error: 'Bad batch size' }, 400)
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

// Query parameters the app sends to CoinGecko. Anything else is dropped so random params can't bust the cache.
const CG_PARAMS = new Set([
  'aggregate',
  'before_timestamp',
  'category',
  'community_data',
  'currency',
  'days',
  'depth',
  'developer_data',
  'duration',
  'include',
  'include_exchange_logo',
  'limit',
  'localization',
  'market_data',
  'order',
  'page',
  'per_page',
  'price_change_percentage',
  'sparkline',
  'tickers',
  'token',
  'vs_currency',
])
const CG_NUMERIC_CAPS: Record<string, number> = { days: 30, limit: 1000, page: 10, per_page: 250 }

function normalizeCgParams(search: string): string {
  const out = new URLSearchParams()
  const entries = [...new URLSearchParams(search)]
    .filter(([k]) => CG_PARAMS.has(k))
    .sort(([a], [b]) => a.localeCompare(b))
  for (const [k, raw] of entries) {
    if (raw.length > 200) continue
    const cap = CG_NUMERIC_CAPS[k]
    if (cap !== undefined) {
      const n = Number(raw)
      if (!Number.isFinite(n) || n < 0) continue
      out.set(k, String(Math.min(Math.floor(n), cap)))
    } else {
      out.set(k, raw)
    }
  }
  const qs = out.toString()
  return qs ? `?${qs}` : ''
}

// Best-effort per-IP limiter for a single isolate (Cloudflare reuses isolates for nearby traffic).
const RATE_LIMIT = 120
const RATE_WINDOW_MS = 60_000
const hits = new Map<string, { count: number; resetAt: number }>()

function allowInIsolate(ip: string): boolean {
  const now = Date.now()
  const entry = hits.get(ip)
  if (!entry || entry.resetAt <= now) {
    if (hits.size > 5000) hits.clear()
    hits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return true
  }
  entry.count++
  return entry.count <= RATE_LIMIT
}

// The current app ID first. The old ID stays so v1.0.4 and earlier installs still verify.
const ANDROID_PACKAGES = ['com.bluechiplabs.solseeker', 'com.anonymous.seeker_trending']
// SHA-256 fingerprint(s) of the private release signing key, from ANDROID_CERT_SHA256 (comma separated).
// No default: without it the route returns 404, so no app identity is vouched for by accident.
function assetLinks(env: Env) {
  const fingerprints = (env.ANDROID_CERT_SHA256 ?? '')
    .split(',')
    .map((f) => f.trim())
    .filter((f) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f))
  if (fingerprints.length === 0) return null
  return ANDROID_PACKAGES.map((packageName) => ({
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: packageName, sha256_cert_fingerprints: fingerprints },
  }))
}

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
  const query = normalizeCgParams(search)
  const upstreamUrl = `${base}/${path}${query}`

  // Cache by the normalized public URL (never includes the key).
  const cache = caches.default
  const publicUrl = new URL(request.url)
  const cacheKey = new Request(`${publicUrl.origin}/api/cg/${path}${query}`, { method: 'GET' })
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
      if (pathname === '/.well-known/assetlinks.json') {
        // Verifiers (e.g. MWA wallets) require the exact content type "application/json", without a charset.
        const links = assetLinks(env)
        if (!links) return json({ error: 'Not found' }, 404)
        return new Response(JSON.stringify(links), {
          headers: { 'cache-control': 'public, max-age=3600', 'content-type': 'application/json' },
        })
      }

      // Per-client rate limit: in-isolate counter plus the Cloudflare rate-limiting binding when available.
      const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
      let allowed = allowInIsolate(ip)
      if (allowed && env.RATE_LIMITER) allowed = (await env.RATE_LIMITER.limit({ key: ip })).success
      if (!allowed) return json({ error: 'Too many requests' }, 429, { 'retry-after': '60' })

      if (pathname.startsWith('/api/cg/')) {
        if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
        return await proxyCoinGecko(request, env, ctx, pathname.slice('/api/cg/'.length), search)
      }

      if (pathname === '/api/jup/quote') return await proxyJupiter(request, env, 'quote', search)
      if (pathname === '/api/jup/swap') return await proxyJupiter(request, env, 'swap', search)
      if (pathname === '/api/rpc') return await proxyRpc(request, env)

      return json({ error: 'Not found' }, 404)
    } catch (error) {
      // Log details server-side only; never echo upstream errors (they could contain upstream URLs).
      console.error('proxy error', pathname, error instanceof Error ? error.name : 'unknown')
      return json({ error: 'Upstream error' }, 502)
    }
  },
}
