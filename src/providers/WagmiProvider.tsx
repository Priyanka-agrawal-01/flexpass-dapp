import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiConfig, createConfig } from 'wagmi'
import { createPublicClient, http } from 'viem'
import { CoinbaseWalletConnector } from 'wagmi/connectors/coinbaseWallet'
import { APP_CHAIN, RPC_URL } from '@/config/constants'
import { GuestConnector } from '@/lib/guestConnector'
import { isNetworkError } from '@/lib/flexPass'

// Fail fast when the chain is unreachable (ChainStatusBanner reloads everything once it's back);
// retry other failures once
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: (failureCount, error) => failureCount < 1 && !isNetworkError(error) } },
})

const config = createConfig({
  autoConnect: true,
  connectors: [
    new CoinbaseWalletConnector({
      chains: [APP_CHAIN],
      options: {
        appName: 'FlexPass',
        appLogoUrl: 'https://flexpass.app/logo.png',
        jsonRpcUrl: RPC_URL,
      },
    }),
    new GuestConnector({ chains: [APP_CHAIN], options: { rpcUrl: RPC_URL } }),
  ],
  publicClient: createPublicClient({
    chain: APP_CHAIN,
    transport: http(RPC_URL, { retryCount: 0, timeout: 10_000 }),
  }) as any,
})

interface WagmiProviderProps {
  children: React.ReactNode
}

export function WagmiProvider({ children }: WagmiProviderProps) {
  return (
    <WagmiConfig config={config}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </WagmiConfig>
  )
}
