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

/** Plain-language wallet errors: say what happened and that nothing was sent. */
export function formatWalletError(error: unknown) {
  const msg = formatError(error)
  if (/CancellationException|cancell?ed/i.test(msg)) return 'The wallet closed before you approved. Nothing was sent.'
  if (/ERROR_NOT_SIGNED|ERROR_AUTHORIZATION_FAILED|declin|reject|denied/i.test(msg))
    return 'You declined in your wallet. Nothing was sent.'
  if (/too many requests|429/i.test(msg)) return `The wallet's servers are busy (${msg}). Nothing was sent; try again in a minute.`
  return msg
}
