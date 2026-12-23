import { useQuery } from '@tanstack/react-query'
import { DEFAULT_PROVIDERS, FLEXPASS_ADDRESS } from '@/config/constants'
import { errorMessage, fetchProviders } from '@/lib/flexPass'
import type { Provider } from '@/types'

// Providers and rates from the contract; the built-in list until a contract is configured
export function useProviders() {
  const { data, isLoading, error } = useQuery(['providers'], fetchProviders, {
    enabled: !!FLEXPASS_ADDRESS,
    staleTime: 60_000,
  })

  const providers: Provider[] = FLEXPASS_ADDRESS ? data ?? [] : [...DEFAULT_PROVIDERS]

  return {
    providers,
    activeProviders: providers.filter((p) => p.active),
    getProvider: (id: number) => providers.find((p) => p.id === id),
    isLoading: !!FLEXPASS_ADDRESS && isLoading,
    error: error ? errorMessage(error, 'Could not load providers') : null,
  }
}
