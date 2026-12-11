import Ionicons from '@expo/vector-icons/Ionicons'
import { useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { ActivityIndicator, Linking, ScrollView, Text, TextInput, View } from 'react-native'

import { Pressable } from '@/features/core/ui/press-feedback'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { SOL_MINT } from '@/features/market/data-access/types'
import { MarketUiCoinAvatar } from '@/features/market/ui/market-ui-coin-avatar'
import { formatAmount, fromBaseUnits, toBaseUnits } from '@/features/market/util/format'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError, formatWalletError } from '@/features/wallet/util/format-error'

import {
  SLIPPAGE_BPS,
  useDebounced,
  useExecuteSwap,
  useJupiterQuote,
  useTestSignSwap,
  useWalletBalance,
} from './data-access/use-swap'

const SOL_DECIMALS = 9
const SOL_FEE_RESERVE = 10_000_000n // keep 0.01 SOL for fees / rent
const BUY_PRESETS = ['0.05', '0.1', '0.5', '1']
const SELL_PRESETS = [25, 50, 100]

// Simulation stops at these when the signing wallet simply has no SOL yet; the signature itself checked out.
const UNFUNDED_ERRORS = /InvalidAccountForFee|AccountNotFound|InsufficientFundsForFee/

function describeTestSign(simError: string | null | undefined, unitsConsumed: string | undefined) {
  if (!simError) {
    return `✓ Simulated on Solana mainnet: the swap would succeed${unitsConsumed ? ` (${unitsConsumed} compute units)` : ''}. Nothing was sent.`
  }
  if (UNFUNDED_ERRORS.test(simError)) {
    return '✓ Signature verified on Solana mainnet. Nothing was sent: add SOL to this wallet to make the swap for real.'
  }
  return `Simulated on mainnet: the swap would not go through right now (${simError.slice(0, 80)}). Nothing was sent.`
}

export function SwapFeature(props: {
  decimals: number
  image?: string
  mint: string
  side: 'buy' | 'sell'
  symbol: string
}) {
  const { decimals, image, mint, symbol } = props
  const [side, setSide] = useState(props.side)
  const [amount, setAmount] = useState(side === 'buy' ? '0.1' : '')
  const { account, connect } = useMobileWallet()
  const { cluster, clusters, setCluster } = useAppCluster()
  const { foregroundColor, mutedColor } = useTheme()
  const queryClient = useQueryClient()

  const isBuy = side === 'buy'
  const inputMint = isBuy ? SOL_MINT : mint
  const outputMint = isBuy ? mint : SOL_MINT
  const inDecimals = isBuy ? SOL_DECIMALS : decimals
  const outDecimals = isBuy ? decimals : SOL_DECIMALS
  const inSymbol = isBuy ? 'SOL' : symbol
  const outSymbol = isBuy ? symbol : 'SOL'

  const isMainnet = cluster.id === 'solana:mainnet'
  const mainnetEnabled = clusters.some((c) => c.id === 'solana:mainnet' && c.isEnabled)
  const baseUnits = useDebounced(toBaseUnits(amount, inDecimals))
  const quote = useJupiterQuote({ amount: baseUnits, inputMint, outputMint })
  const balance = useWalletBalance(inputMint)
  const swap = useExecuteSwap()
  const testSign = useTestSignSwap()

  const outAmount = quote.data ? fromBaseUnits(quote.data.outAmount, outDecimals) : undefined
  const minOut = quote.data ? fromBaseUnits(quote.data.otherAmountThreshold, outDecimals) : undefined
  const impact = quote.data ? Number(quote.data.priceImpactPct) * 100 : undefined
  const route = quote.data?.routePlan
    .map((r) => r.swapInfo.label)
    .filter(Boolean)
    .join(' → ')
  const balanceUi = balance.data !== undefined ? fromBaseUnits(balance.data, inDecimals) : undefined
  const insufficient = balance.data !== undefined && baseUnits !== null && BigInt(baseUnits) > balance.data

  function flip() {
    void Haptics.selectionAsync()
    setSide(isBuy ? 'sell' : 'buy')
    setAmount('')
    swap.reset()
    testSign.reset()
  }

  function setPercent(pct: number) {
    if (balance.data === undefined) return
    let units = (balance.data * BigInt(pct)) / 100n
    if (inputMint === SOL_MINT) units = units > SOL_FEE_RESERVE ? units - SOL_FEE_RESERVE : 0n
    setAmount(String(fromBaseUnits(units, inDecimals)))
  }

  async function onSwap() {
    if (!quote.data) return
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
    testSign.reset()
    try {
      await swap.mutateAsync(quote.data)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      void queryClient.invalidateQueries({ queryKey: ['swap-balance'] })
    } catch {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    }
  }

  let cta = `Swap ${inSymbol} → ${outSymbol}`
  let ctaDisabled = !quote.data || swap.isPending
  if (!isMainnet) {
    cta = 'Switch to Mainnet to swap'
    ctaDisabled = !mainnetEnabled
  } else if (!account) {
    cta = 'Connect wallet'
    ctaDisabled = false
  } else if (insufficient) {
    cta = `Add ${inSymbol} to swap`
    ctaDisabled = true
  } else if (swap.isPending) {
    cta = 'Approve in your wallet…'
  }
  const showTestSign = isMainnet && !!account && insufficient && !!quote.data

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-4 px-4 pb-10 pt-2"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
    >
      {!isMainnet ? (
        <View className="flex-row items-center gap-2 rounded-xl bg-amber-500/15 p-3">
          <Ionicons color="#F59E0B" name="information-circle" size={20} />
          <Text className="flex-1 text-sm text-amber-600 dark:text-amber-400">
            Jupiter swaps run on Solana mainnet. You are on {cluster.label}.
          </Text>
        </View>
      ) : null}

      {/* You pay */}
      <View className="gap-2 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-900">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-semibold uppercase text-neutral-500">You pay</Text>
          {account && balanceUi !== undefined ? (
            <Text className="text-xs text-neutral-500">
              Balance {formatAmount(balanceUi)} {inSymbol}
            </Text>
          ) : null}
        </View>
        <View className="flex-row items-center gap-3">
          <TextInput
            className="flex-1 text-3xl font-bold"
            keyboardType="decimal-pad"
            onChangeText={(t) => {
              setAmount(t)
              swap.reset()
            }}
            placeholder="0"
            placeholderTextColor={mutedColor}
            style={{ color: foregroundColor }}
            value={amount}
          />
          <View className="flex-row items-center gap-2 rounded-full bg-white px-3 py-1.5 dark:bg-neutral-800">
            {isBuy ? null : <MarketUiCoinAvatar image={image} size={20} symbol={symbol} />}
            <Text className="font-bold text-neutral-900 dark:text-white">{inSymbol}</Text>
          </View>
        </View>
        <View className="flex-row gap-2">
          {isBuy
            ? BUY_PRESETS.map((p) => (
                <Pressable
                  className="rounded-full bg-white px-3 py-1 dark:bg-neutral-800"
                  key={p}
                  onPress={() => setAmount(p)}
                >
                  <Text className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">{p} SOL</Text>
                </Pressable>
              ))
            : SELL_PRESETS.map((p) => (
                <Pressable
                  className="rounded-full bg-white px-3 py-1 dark:bg-neutral-800"
                  disabled={balance.data === undefined}
                  key={p}
                  onPress={() => setPercent(p)}
                >
                  <Text className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    {p === 100 ? 'Max' : `${p}%`}
                  </Text>
                </Pressable>
              ))}
        </View>
      </View>

      <Pressable
        accessibilityLabel="Flip buy and sell"
        className="-my-6 z-10 self-center rounded-full border-4 border-white bg-[#9945FF] p-2 dark:border-black"
        onPress={flip}
      >
        <Ionicons color="white" name="swap-vertical" size={20} />
      </Pressable>

      {/* You receive */}
      <View className="gap-2 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-900">
        <Text className="text-xs font-semibold uppercase text-neutral-500">You receive (estimated)</Text>
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            {quote.isFetching && !quote.data ? (
              <ActivityIndicator className="self-start" />
            ) : (
              <Text className="text-3xl font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
                {outAmount !== undefined ? formatAmount(outAmount) : '—'}
              </Text>
            )}
          </View>
          <View className="flex-row items-center gap-2 rounded-full bg-white px-3 py-1.5 dark:bg-neutral-800">
            {isBuy ? <MarketUiCoinAvatar image={image} size={20} symbol={symbol} /> : null}
            <Text className="font-bold text-neutral-900 dark:text-white">{outSymbol}</Text>
          </View>
        </View>
      </View>

      {/* Quote details */}
      {quote.error && !quote.data ? (
        <Text className="text-sm text-rose-500">No route: {formatError(quote.error)}</Text>
      ) : quote.data ? (
        <View className="gap-1.5 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
          <Row label="Minimum received" value={`${formatAmount(minOut ?? 0)} ${outSymbol}`} />
          <Row
            label="Price impact"
            value={impact !== undefined ? `${impact < 0.01 ? '<0.01' : impact.toFixed(2)}%` : '—'}
            valueClass={impact !== undefined && impact > 5 ? 'text-rose-500' : undefined}
          />
          <Row label="Slippage" value={`${SLIPPAGE_BPS / 100}%`} />
          {route ? <Row label="Route" value={route} /> : null}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        className={`items-center rounded-2xl py-4 ${ctaDisabled ? 'bg-neutral-300 dark:bg-neutral-800' : isBuy ? 'bg-emerald-500' : 'bg-rose-500'}`}
        disabled={ctaDisabled}
        onPress={() => {
          if (!isMainnet) return setCluster('solana:mainnet')
          if (!account) return void connect().catch(() => undefined)
          void onSwap()
        }}
      >
        {swap.isPending ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator color="white" />
            <Text className="text-base font-bold text-white">{cta}</Text>
          </View>
        ) : (
          <Text className="text-base font-bold text-white">{cta}</Text>
        )}
      </Pressable>

      {showTestSign ? (
        <Pressable
          accessibilityRole="button"
          className="items-center rounded-2xl border-2 border-[#9945FF] py-3"
          disabled={testSign.isPending}
          onPress={async () => {
            if (!quote.data) return
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
            swap.reset()
            try {
              await testSign.mutateAsync(quote.data)
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
            } catch {
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
            }
          }}
        >
          <Text className="text-base font-bold text-[#9945FF] dark:text-[#B27BFF]">
            {testSign.isPending ? 'Approve in your wallet…' : 'Test sign this swap'}
          </Text>
          <Text className="text-xs text-neutral-500">Wallet signs, app simulates on-chain, nothing is sent</Text>
        </Pressable>
      ) : null}

      {testSign.data ? (
        <View className="gap-1 rounded-2xl bg-[#9945FF]/10 p-4">
          <Text className="font-bold text-[#9945FF] dark:text-[#B27BFF]">Signed by your wallet ✍️</Text>
          <Text className="text-xs text-neutral-600 dark:text-neutral-300">
            Signature {ellipsify(testSign.data.signature, 8)}
          </Text>
          <Text className="text-xs text-neutral-600 dark:text-neutral-300">
            {describeTestSign(testSign.data.simError, testSign.data.unitsConsumed)}
          </Text>
        </View>
      ) : null}
      {testSign.error ? (
        <Text className="text-center text-sm text-rose-500">Test sign failed: {formatWalletError(testSign.error)}</Text>
      ) : null}

      {account ? (
        <Text className="text-center text-xs text-neutral-500">
          Signing with {account.label ?? 'wallet'} · {ellipsify(account.address)} via Mobile Wallet Adapter
        </Text>
      ) : null}

      {swap.data ? (
        <View className="gap-2 rounded-2xl bg-emerald-500/15 p-4">
          <Text className="font-bold text-emerald-600 dark:text-emerald-400">
            {swap.data.confirmed ? 'Swap confirmed ✅' : 'Swap sent — waiting for confirmation'}
          </Text>
          <Pressable onPress={() => void Linking.openURL(`https://solscan.io/tx/${swap.data.signature}`)}>
            <Text className="text-sm text-[#2F80ED] dark:text-[#5AA2FF] underline">
              View on Solscan: {ellipsify(swap.data.signature, 8)}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {swap.error ? (
        <View className="rounded-2xl bg-rose-500/15 p-4">
          <Text className="font-bold text-rose-500">Swap not completed</Text>
          <Text className="text-sm text-rose-500">{formatWalletError(swap.error)}</Text>
        </View>
      ) : null}

      <Text className="text-center text-xs text-neutral-500" selectable>
        {symbol} token address: {mint}
      </Text>

      <Text className="text-center text-xs text-neutral-500">
        Routes by Jupiter. Quotes refresh every 15s. Trading memecoins is risky.
      </Text>
    </ScrollView>
  )
}

function Row({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <View className="flex-row justify-between gap-4">
      <Text className="text-sm text-neutral-500">{label}</Text>
      <Text
        className={`flex-1 text-right text-sm font-semibold ${valueClass ?? 'text-neutral-900 dark:text-white'}`}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  )
}
