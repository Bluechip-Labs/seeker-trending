import {
  address,
  getBase58Decoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getSignatureFromTransaction,
  getTransactionCodec,
  getTransactionDecoder,
  type Signature,
  type SignatureBytes,
} from '@solana/kit'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useState } from 'react'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { jupGet, jupPost } from '@/features/market/data-access/api'
import { type JupQuote, type JupSwapResponse, SOL_MINT } from '@/features/market/data-access/types'
import { isRpcBusy } from '@/features/wallet/util/format-error'

export const SLIPPAGE_BPS = 100 // 1%

/**
 * Right after the wallet app hands control back, Android can briefly block the app's network
 * (DNS fails with UnknownHostException). Retry network calls made at that moment.
 * Also retries when the public Solana RPC is briefly rate limited (429): the request was refused, not processed.
 */
async function withNetworkRetry<T>(fn: () => Promise<T>, attempts = 5): Promise<T> {
  let lastError: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      const msg =
        error instanceof Error
          ? `${error.message} ${String((error as { cause?: unknown }).cause ?? '')}`
          : String(error)
      if (!isRpcBusy(error) && !/fetch failed|network|UnknownHost|resolve host|timed out/i.test(msg)) throw error
      await new Promise((r) => setTimeout(r, 800 * (i + 1)))
    }
  }
  throw lastError
}

export function useDebounced<T>(value: T, ms = 450) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

export function useJupiterQuote(args: { inputMint: string; outputMint: string; amount: string | null }) {
  const { amount, inputMint, outputMint } = args
  return useQuery({
    enabled: !!amount && amount !== '0',
    queryKey: ['jup-quote', inputMint, outputMint, amount],
    queryFn: () =>
      jupGet<JupQuote>('quote', {
        amount: amount!,
        inputMint,
        outputMint,
        restrictIntermediateTokens: true,
        slippageBps: SLIPPAGE_BPS,
      }),
    refetchInterval: 15_000,
    retry: 1,
  })
}

/** Raw base-unit balance of `mint` (or SOL) for the connected wallet on the selected cluster. */
export function useWalletBalance(mint: string) {
  const { account } = useMobileWallet()
  const { client, cluster } = useAppCluster()
  return useQuery({
    enabled: !!account,
    queryKey: ['swap-balance', cluster.id, account?.address, mint],
    queryFn: async (): Promise<bigint> => {
      const owner = account!.address
      if (mint === SOL_MINT) {
        const { value } = await client.rpc.getBalance(owner, { commitment: 'confirmed' }).send()
        return value
      }
      const { value } = await client.rpc
        .getTokenAccountsByOwner(owner, { mint: address(mint) }, { commitment: 'confirmed', encoding: 'jsonParsed' })
        .send()
      return value.reduce((sum, acc) => {
        const parsed = acc.account.data as unknown as { parsed?: { info?: { tokenAmount?: { amount?: string } } } }
        return sum + BigInt(parsed.parsed?.info?.tokenAmount?.amount ?? '0')
      }, 0n)
    },
  })
}

type Rpc = ReturnType<typeof useAppCluster>['client']['rpc']

async function waitForConfirmation(rpc: Rpc, signature: string, resend?: () => Promise<unknown>, timeoutMs = 60_000) {
  const started = Date.now()
  let lastSend = Date.now()
  while (Date.now() - started < timeoutMs) {
    // Re-broadcast every few seconds until it lands; the same signed transaction can't execute twice.
    if (resend && Date.now() - lastSend > 3_000) {
      lastSend = Date.now()
      await resend().catch(() => undefined)
    }
    let value
    try {
      ;({ value } = await rpc.getSignatureStatuses([signature as Signature]).send())
    } catch {
      await new Promise((r) => setTimeout(r, 1500))
      continue
    }
    const status = value[0]
    if (status?.err)
      throw new Error(
        'Swap failed on-chain: ' + JSON.stringify(status.err, (_, v) => (typeof v === 'bigint' ? v.toString() : v)),
      )
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return true
    await new Promise((r) => setTimeout(r, 1500))
  }
  return false
}

/** The wallet doesn't offer sign-only (MWA `sign_transactions` is optional for wallets). */
function isNotSupported(error: unknown) {
  const msg = error instanceof Error ? error.message : String(error)
  return /-32601|not supported|unsupported|method not found/i.test(msg)
}

/**
 * Builds the Jupiter swap transaction server-side and asks the user's wallet to sign it over
 * Mobile Wallet Adapter; the app then sends it through its own RPC and re-broadcasts until it lands.
 * Sending from the app means the swap doesn't depend on the wallet's own servers.
 * Wallets that can't sign without sending fall back to sign-and-send. The key never leaves the wallet.
 */
export function useExecuteSwap() {
  const { account, connect, signAndSendTransaction, signTransaction } = useMobileWallet()
  const { client } = useAppCluster()

  return useMutation({
    mutationFn: async (quote: JupQuote) => {
      const owner = account ?? (await connect())
      const transaction = await withNetworkRetry(() => buildSwapTransaction(quote, owner.address))

      let signedResult
      try {
        signedResult = await signTransaction(transaction)
      } catch (error) {
        if (!isNotSupported(error)) throw error
        const slot = await withNetworkRetry(() => client.rpc.getSlot({ commitment: 'confirmed' }).send())
        const result = (await signAndSendTransaction(transaction, slot)) as unknown as SignatureBytes | SignatureBytes[]
        const signature = getBase58Decoder().decode(Array.isArray(result) ? result[0] : result)
        return { confirmed: await waitForConfirmation(client.rpc, signature), signature }
      }

      const codec = getTransactionCodec()
      const signed = codec.decode(codec.encode(signedResult))
      const signature = String(getSignatureFromTransaction(signed as Parameters<typeof getSignatureFromTransaction>[0]))
      const wire = getBase64EncodedWireTransaction(signed)
      // First send runs preflight, so a swap that would fail is reported before anything lands.
      await withNetworkRetry(() =>
        client.rpc.sendTransaction(wire, { encoding: 'base64', maxRetries: 0n, preflightCommitment: 'confirmed' }).send(),
      )
      const resend = () =>
        client.rpc.sendTransaction(wire, { encoding: 'base64', maxRetries: 0n, skipPreflight: true }).send()
      return { confirmed: await waitForConfirmation(client.rpc, signature, resend), signature }
    },
  })
}

async function buildSwapTransaction(quote: JupQuote, userPublicKey: string) {
  const { swapTransaction } = await jupPost<JupSwapResponse>('swap', {
    dynamicComputeUnitLimit: true,
    prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: 'high' } },
    quoteResponse: quote,
    userPublicKey,
    wrapAndUnwrapSol: true,
  })
  return getTransactionDecoder().decode(getBase64Encoder().encode(swapTransaction))
}

/**
 * Sign-only dry run for wallets without mainnet funds (e.g. judges using Fake Wallet):
 * builds the real Jupiter swap, asks the wallet to sign it over MWA, then simulates it on-chain.
 * Nothing is broadcast.
 */
export function useTestSignSwap() {
  const { account, connect, signTransaction } = useMobileWallet()
  const { client } = useAppCluster()

  return useMutation({
    mutationFn: async (quote: JupQuote) => {
      const owner = account ?? (await connect())
      const transaction = await withNetworkRetry(() => buildSwapTransaction(quote, owner.address))
      const signedResult = await signTransaction(transaction)
      const codec = getTransactionCodec()
      const signed = codec.decode(codec.encode(signedResult))
      const signature = getSignatureFromTransaction(signed as Parameters<typeof getSignatureFromTransaction>[0])
      const { value } = await withNetworkRetry(() =>
        client.rpc
          .simulateTransaction(getBase64EncodedWireTransaction(signed), {
            commitment: 'confirmed',
            encoding: 'base64',
            replaceRecentBlockhash: false,
            sigVerify: true,
          })
          .send(),
      )
      const simError = value.err
        ? JSON.stringify(value.err, (_, v) => (typeof v === 'bigint' ? v.toString() : v))
        : null
      return { signature: String(signature), simError, unitsConsumed: value.unitsConsumed?.toString() }
    },
  })
}
