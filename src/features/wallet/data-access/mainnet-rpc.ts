import { createSolanaRpc } from '@solana/kit'

import { API_URL } from '@/features/market/data-access/api'

// .skr domains and Seeker Genesis Tokens live on mainnet no matter which cluster the app targets.
export const mainnetRpc = createSolanaRpc(`${API_URL}/api/rpc`)
