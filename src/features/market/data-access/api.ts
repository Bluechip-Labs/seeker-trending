// All market, swap and mainnet RPC traffic goes through our proxy (server/), so no API key ships in the APK.
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? 'https://seeker-trending-api.bluechiplabs2026.workers.dev'
).replace(/\/$/, '')

type Params = Record<string, string | number | boolean | undefined>

/** fetch with retries on network-level failures (e.g. DNS blips right after returning from the wallet app). */
async function fetchWithRetry(input: string, init?: RequestInit, attempts = 4): Promise<Response> {
  let lastError: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetch(input, init)
    } catch (error) {
      lastError = error
      await new Promise((r) => setTimeout(r, 700 * (i + 1)))
    }
  }
  throw lastError
}

function toQuery(params: Params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined) as [string, string | number | boolean][]
  if (!entries.length) return ''
  return '?' + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&')
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    // fall through with raw text
  }
  if (!response.ok) {
    const message =
      (body && typeof body === 'object' && ('error' in body || 'message' in body)
        ? String((body as { error?: unknown; message?: unknown }).error ?? (body as { message?: unknown }).message)
        : text.slice(0, 200)) || `HTTP ${response.status}`
    throw new Error(message)
  }
  return body as T
}

/** GET a CoinGecko endpoint through the proxy. `path` is relative to /api/v3, e.g. `coins/bonk/tickers`. */
export async function cgGet<T>(path: string, params?: Params): Promise<T> {
  const response = await fetchWithRetry(`${API_URL}/api/cg/${path}${toQuery(params)}`, {
    headers: { accept: 'application/json' },
  })
  return readJson<T>(response)
}

export async function jupGet<T>(path: 'quote', params: Params): Promise<T> {
  const response = await fetchWithRetry(`${API_URL}/api/jup/${path}${toQuery(params)}`)
  return readJson<T>(response)
}

export async function jupPost<T>(path: 'swap', body: unknown): Promise<T> {
  const response = await fetchWithRetry(`${API_URL}/api/jup/${path}`, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  return readJson<T>(response)
}
