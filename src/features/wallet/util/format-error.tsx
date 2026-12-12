export function formatError(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  if (typeof error === 'string' && error.trim().length > 0) {
    return error
  }
  return 'Unknown error occurred'
}

/** The Solana RPC answered 429. Release builds only carry the status in the error's context, not its message. */
export function isRpcBusy(error: unknown) {
  return (error as { context?: { statusCode?: unknown } } | null)?.context?.statusCode === 429
}

/** Plain-language wallet errors: say what happened and that nothing was sent. */
export function formatWalletError(error: unknown) {
  if (isRpcBusy(error)) return 'The Solana network is busy right now. Please try again in a minute.'
  const msg = formatError(error)
  if (/CancellationException|cancell?ed/i.test(msg)) return 'The wallet closed before you approved. Nothing was sent.'
  if (/ERROR_NOT_SIGNED|ERROR_AUTHORIZATION_FAILED|declin|reject|denied/i.test(msg))
    return 'You declined in your wallet. Nothing was sent.'
  if (/too many requests|429/i.test(msg)) return `The wallet's servers are busy (${msg}). Nothing was sent; try again in a minute.`
  return msg
}
