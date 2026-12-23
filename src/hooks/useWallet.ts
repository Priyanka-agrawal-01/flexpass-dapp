import { useAccount, useConnect, useDisconnect, useBalance } from 'wagmi'
import { formatUnits, type Address } from 'viem'
import { APP_CHAIN, USDC_ADDRESS, USDC_DECIMALS } from '@/config/constants'
import type { WalletState } from '@/types'

export function useWallet(): WalletState & {
  connect: () => void
  connectGuest: () => Promise<Address>
  disconnect: () => void
  isGuest: boolean
  isConnecting: boolean
  usdcBalanceRaw: bigint
  refetchBalance: () => void
  chainId: number
} {
  const { address, isConnected, connector } = useAccount()
  const { connect: wagmiConnect, connectAsync, connectors, isLoading: isConnecting, error: connectError } = useConnect()
  const { disconnect } = useDisconnect()

  const { data: usdcBalance, isLoading: isBalanceLoading, error: balanceError, refetch } = useBalance({
    address,
    token: USDC_ADDRESS,
    chainId: APP_CHAIN.id,
    enabled: !!address && !!USDC_ADDRESS,
  })

  const connect = () => {
    const coinbaseConnector = connectors.find(c => c.id === 'coinbaseWallet') || connectors[0]
    if (coinbaseConnector) {
      wagmiConnect({ connector: coinbaseConnector })
    }
  }

  const connectGuest = async () => {
    const guest = connectors.find(c => c.id === 'guest')
    if (!guest) throw new Error('Guest accounts are not available')
    const result = await connectAsync({ connector: guest })
    return result.account
  }

  return {
    address: address ?? null,
    isConnected,
    usdcBalance: usdcBalance ? formatUnits(usdcBalance.value, USDC_DECIMALS) : '0',
    usdcBalanceRaw: usdcBalance?.value ?? 0n,
    isLoading: isBalanceLoading,
    error: connectError?.message || balanceError?.message || null,
    connect,
    connectGuest,
    disconnect: () => disconnect(),
    isGuest: connector?.id === 'guest',
    isConnecting,
    refetchBalance: () => { refetch() },
    chainId: APP_CHAIN.id,
  }
}
