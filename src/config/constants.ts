import type { Address, Chain } from 'viem'
import { base, baseSepolia, hardhat } from 'viem/chains'

const CHAINS: Record<number, Chain> = {
  [hardhat.id]: hardhat,
  [baseSepolia.id]: baseSepolia,
  [base.id]: base,
}

const CONTRACT_ADDRESSES: Record<number, { flexPass?: string; usdc?: string }> = {
  [baseSepolia.id]: {
    usdc: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', // Base Sepolia USDC
  },
  [base.id]: {
    usdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // Base Mainnet USDC
  },
}

function configuredAddress(value: string | undefined): Address | undefined {
  return value && /^0x[0-9a-fA-F]{40}$/.test(value) && !/^0x0{40}$/.test(value) ? (value as Address) : undefined
}

// The chain FlexPass is deployed on. Set by VITE_CHAIN_ID (npm run deploy:local sets 31337)
export const APP_CHAIN: Chain = CHAINS[Number(import.meta.env.VITE_CHAIN_ID)] ?? baseSepolia

export const RPC_URL = import.meta.env.VITE_RPC_URL || undefined

export const FLEXPASS_ADDRESS = configuredAddress(
  import.meta.env.VITE_FLEXPASS_CONTRACT_ADDRESS ?? CONTRACT_ADDRESSES[APP_CHAIN.id]?.flexPass
)

export const USDC_ADDRESS = configuredAddress(
  import.meta.env.VITE_USDC_CONTRACT_ADDRESS ?? CONTRACT_ADDRESSES[APP_CHAIN.id]?.usdc
)

export const USDC_DECIMALS = 6

export const FAUCET_URLS: Record<number, string> = {
  [baseSepolia.id]: 'https://faucet.quicknode.com/base/sepolia',
}

export const BLOCK_EXPLORER_URL: string | undefined = APP_CHAIN.blockExplorers?.default.url

export const DEFAULT_PROVIDERS = [
  {
    id: 1,
    name: 'ChatGPT',
    logoUrl: 'https://cdn.openai.com/API/logo-chatgpt.svg',
    hourlyRateUsdc: 5000000, // $5/hour in USDC (6 decimals)
    active: true,
  },
  {
    id: 2,
    name: 'Spotify',
    logoUrl: 'https://storage.googleapis.com/pr-newsroom-wp/1/2018/11/Spotify_Logo_CMYK_Black.png',
    hourlyRateUsdc: 2000000, // $2/hour
    active: true,
  },
  {
    id: 3,
    name: 'Netflix',
    logoUrl: 'https://assets.nflxext.com/ffe/siteui/common/icons/nficon2016.png',
    hourlyRateUsdc: 3000000, // $3/hour
    active: true,
  },
  {
    id: 4,
    name: 'Kindle',
    logoUrl: 'https://m.media-amazon.com/images/I/11tViNK8IlL.png',
    hourlyRateUsdc: 1500000, // $1.5/hour
    active: true,
  },
] as const
