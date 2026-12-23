import { erc20ABI } from 'wagmi'
import { getNetwork, getPublicClient, switchNetwork, waitForTransaction, writeContract } from 'wagmi/actions'
import type { Address, Hash } from 'viem'
import { hardhat } from 'viem/chains'
import { APP_CHAIN, FLEXPASS_ADDRESS, RPC_URL, USDC_ADDRESS } from '@/config/constants'
import { FLEXPASS_ABI } from '@/config/flexPassAbi'
import type { Pass, Provider } from '@/types'

function contractAddress(): Address {
  if (!FLEXPASS_ADDRESS) {
    throw new Error('FlexPass contract is not configured. Set VITE_FLEXPASS_CONTRACT_ADDRESS (npm run deploy:local does this for a local chain).')
  }
  return FLEXPASS_ADDRESS
}

function client() {
  return getPublicClient({ chainId: APP_CHAIN.id })
}

export const CHAIN_UNREACHABLE = `Can't reach the blockchain at ${RPC_URL ?? APP_CHAIN.rpcUrls.default.http[0]}.` +
  (APP_CHAIN.id === hardhat.id ? ' Start it by running "npm run dev" in the project folder.' : ' Check your connection and try again.')

// viem wraps "the chain isn't running" in an HttpRequestError / TimeoutError somewhere down the cause chain
export function isNetworkError(err: unknown): boolean {
  for (let cause: unknown = err; cause && typeof cause === 'object'; cause = (cause as { cause?: unknown }).cause) {
    if (['HttpRequestError', 'TimeoutError'].includes((cause as Error).name)) return true
  }
  return false
}

// Short, readable message from viem/wagmi errors
export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (isNetworkError(err)) return CHAIN_UNREACHABLE
  if (err && typeof err === 'object') {
    const { shortMessage, message } = err as { shortMessage?: string; message?: string }
    return shortMessage || message || fallback
  }
  return fallback
}

export function fetchBlockNumber() {
  return client().getBlockNumber()
}

export async function fetchProviders(): Promise<Provider[]> {
  const address = contractAddress()
  const nextId = await client().readContract({ address, abi: FLEXPASS_ABI, functionName: 'nextProviderId' })
  const ids = Array.from({ length: Number(nextId) - 1 }, (_, i) => i + 1)
  return Promise.all(ids.map(async (id) => {
    const [name, logoUrl, hourlyRateUsdc, active] = await client().readContract({
      address, abi: FLEXPASS_ABI, functionName: 'providers', args: [BigInt(id)],
    })
    return { id, name, logoUrl, hourlyRateUsdc: Number(hourlyRateUsdc), active }
  }))
}

// Returns null for token IDs that were never minted. owner is null once a pass is revoked (burned)
export async function fetchPass(tokenId: number): Promise<(Pass & { owner: Address | null }) | null> {
  const address = contractAddress()
  const [providerId, expiryTimestamp, purchaseTimestamp, buyer, durationSeconds, pricePaid] = await client().readContract({
    address, abi: FLEXPASS_ABI, functionName: 'passes', args: [BigInt(tokenId)],
  })
  if (providerId === 0n) return null

  const owner = await client()
    .readContract({ address, abi: FLEXPASS_ABI, functionName: 'ownerOf', args: [BigInt(tokenId)] })
    .catch(() => null)

  return {
    tokenId,
    providerId: Number(providerId),
    expiryTimestamp: Number(expiryTimestamp),
    purchaseTimestamp: Number(purchaseTimestamp),
    buyer,
    durationSeconds: Number(durationSeconds),
    pricePaid: Number(pricePaid),
    owner,
  }
}

export async function fetchPassesByOwner(owner: Address): Promise<Pass[]> {
  const tokenIds = await client().readContract({
    address: contractAddress(), abi: FLEXPASS_ABI, functionName: 'getPassesByOwner', args: [owner],
  })
  const passes = await Promise.all(tokenIds.map((id) => fetchPass(Number(id))))
  return passes.filter((pass): pass is NonNullable<typeof pass> => pass !== null).sort((a, b) => b.tokenId - a.tokenId)
}

async function ensureAppChain() {
  const { chain } = getNetwork()
  if (chain?.id !== APP_CHAIN.id) await switchNetwork({ chainId: APP_CHAIN.id })
}

async function waitForSuccess(hash: Hash) {
  const receipt = await waitForTransaction({ hash, chainId: APP_CHAIN.id })
  if (receipt.status !== 'success') throw new Error('Transaction failed on-chain')
  return hash
}

export async function approveUsdcIfNeeded(owner: Address, amount: bigint): Promise<void> {
  if (!USDC_ADDRESS) throw new Error('USDC contract is not configured. Set VITE_USDC_CONTRACT_ADDRESS.')
  const spender = contractAddress()
  const allowance = await client().readContract({
    address: USDC_ADDRESS, abi: erc20ABI, functionName: 'allowance', args: [owner, spender],
  })
  if (allowance >= amount) return

  await ensureAppChain()
  const { hash } = await writeContract({
    address: USDC_ADDRESS, abi: erc20ABI, functionName: 'approve', args: [spender, amount], chainId: APP_CHAIN.id,
  })
  await waitForSuccess(hash)
}

export async function buyPassWithUsdc(owner: Address, providerId: number, durationSeconds: number) {
  const address = contractAddress()
  await ensureAppChain()
  const { hash } = await writeContract({
    address, abi: FLEXPASS_ABI, functionName: 'buyPass', args: [BigInt(providerId), BigInt(durationSeconds)], chainId: APP_CHAIN.id,
  })
  await waitForSuccess(hash)
  const tokenId = await client().readContract({
    address, abi: FLEXPASS_ABI, functionName: 'activePassByProvider', args: [owner, BigInt(providerId)],
  })
  return { tokenId: Number(tokenId), txHash: hash }
}

export async function extendPassWithUsdc(tokenId: number, additionalSeconds: number) {
  await ensureAppChain()
  const { hash } = await writeContract({
    address: contractAddress(), abi: FLEXPASS_ABI, functionName: 'extendPass', args: [BigInt(tokenId), BigInt(additionalSeconds)], chainId: APP_CHAIN.id,
  })
  await waitForSuccess(hash)
  return { tokenId, txHash: hash }
}

export async function fetchAdminInfo() {
  const address = contractAddress()
  const [owner, totalCollectedUsdc] = await Promise.all([
    client().readContract({ address, abi: FLEXPASS_ABI, functionName: 'owner' }),
    client().readContract({ address, abi: FLEXPASS_ABI, functionName: 'totalCollectedUsdc' }),
  ])
  return { owner, totalCollectedUsdc }
}

export async function saveProvider(provider: Omit<Provider, 'id'> & { id?: number }) {
  await ensureAppChain()
  const { hash } = provider.id
    ? await writeContract({
        address: contractAddress(), abi: FLEXPASS_ABI, functionName: 'updateProvider', chainId: APP_CHAIN.id,
        args: [BigInt(provider.id), provider.name, provider.logoUrl, BigInt(provider.hourlyRateUsdc), provider.active],
      })
    : await writeContract({
        address: contractAddress(), abi: FLEXPASS_ABI, functionName: 'addProvider', chainId: APP_CHAIN.id,
        args: [provider.name, provider.logoUrl, BigInt(provider.hourlyRateUsdc)],
      })
  return waitForSuccess(hash)
}

export async function withdrawUsdc(amount: bigint) {
  await ensureAppChain()
  const { hash } = await writeContract({
    address: contractAddress(), abi: FLEXPASS_ABI, functionName: 'withdrawUsdc', args: [amount], chainId: APP_CHAIN.id,
  })
  return waitForSuccess(hash)
}

export async function revokePass(tokenId: number) {
  await ensureAppChain()
  const { hash } = await writeContract({
    address: contractAddress(), abi: FLEXPASS_ABI, functionName: 'revokePass', args: [BigInt(tokenId)], chainId: APP_CHAIN.id,
  })
  return waitForSuccess(hash)
}
