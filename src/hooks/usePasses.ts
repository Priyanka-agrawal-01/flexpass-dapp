import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { FLEXPASS_ADDRESS } from '@/config/constants'
import { errorMessage, fetchPass, fetchPassesByOwner } from '@/lib/flexPass'

// Passes owned by the connected account, read from the FlexPass contract
export function usePasses() {
  const { address } = useAccount()
  const { data, isLoading, error, refetch } = useQuery(
    ['passes', address],
    () => fetchPassesByOwner(address!),
    { enabled: !!address && !!FLEXPASS_ADDRESS, refetchInterval: 30_000 }
  )

  return {
    passes: data ?? [],
    isLoading: !!address && !!FLEXPASS_ADDRESS && isLoading,
    error: error ? errorMessage(error, 'Failed to load passes') : null,
    refetch: () => { refetch() },
  }
}

export function usePass(tokenId: number) {
  const { data, isLoading, error, refetch } = useQuery(
    ['pass', tokenId],
    () => fetchPass(tokenId),
    { enabled: !!FLEXPASS_ADDRESS && Number.isSafeInteger(tokenId) && tokenId > 0 }
  )

  return {
    pass: data ?? null,
    isLoading: !!FLEXPASS_ADDRESS && isLoading,
    error: error ? errorMessage(error, 'Failed to load pass') : null,
    refetch: () => { refetch() },
  }
}
