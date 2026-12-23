import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { FLEXPASS_ADDRESS } from '@/config/constants'
import { errorMessage, fetchAdminInfo } from '@/lib/flexPass'

// Contract owner and USDC revenue; isOwner gates the admin console's write actions
export function useAdmin() {
  const { address } = useAccount()
  const { data, isLoading, error, refetch } = useQuery(['adminInfo'], fetchAdminInfo, {
    enabled: !!FLEXPASS_ADDRESS,
  })

  return {
    owner: data?.owner ?? null,
    totalCollectedUsdc: data?.totalCollectedUsdc ?? 0n,
    isOwner: !!data && !!address && data.owner.toLowerCase() === address.toLowerCase(),
    isLoading: !!FLEXPASS_ADDRESS && isLoading,
    error: error ? errorMessage(error, 'Could not read the contract') : null,
    refetch: () => { refetch() },
  }
}
