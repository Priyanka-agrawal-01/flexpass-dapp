import { Connector, type WalletClient } from 'wagmi'
import { createWalletClient, http, type Address, type Chain, type Hex } from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'

const KEY_STORAGE = 'flexpass-guest-key'
const ACTIVE_STORAGE = 'flexpass-guest-active'

function storedKey(): Hex | null {
  try {
    const key = localStorage.getItem(KEY_STORAGE)
    return key && /^0x[0-9a-fA-F]{64}$/.test(key) ? (key as Hex) : null
  } catch {
    return null
  }
}

// Lets the buyer back up the key that holds their passes (e.g. to import into a wallet app)
export function getGuestKey(): Hex | null {
  return storedKey()
}

/**
 * A wallet kept in this browser for buyers without a crypto wallet. Razorpay
 * purchases mint the pass NFT to it. Signing out keeps the key so passes come
 * back on the next sign-in; clearing site data loses it unless backed up.
 */
export class GuestConnector extends Connector<undefined, { rpcUrl?: string }> {
  readonly id = 'guest'
  readonly name = 'Guest account'
  readonly ready = true
  private walletClient?: WalletClient

  constructor({ chains, options = {} }: { chains: Chain[]; options?: { rpcUrl?: string } }) {
    super({ chains, options })
  }

  async connect() {
    let key = storedKey()
    if (!key) {
      key = generatePrivateKey()
      localStorage.setItem(KEY_STORAGE, key)
    }
    localStorage.setItem(ACTIVE_STORAGE, 'true')

    const chain = this.chains[0]
    this.walletClient = createWalletClient({
      account: privateKeyToAccount(key),
      chain,
      transport: http(this.options.rpcUrl),
    }) as WalletClient

    return { account: this.walletClient.account.address, chain: { id: chain.id, unsupported: false } }
  }

  async disconnect() {
    localStorage.removeItem(ACTIVE_STORAGE)
    this.walletClient = undefined
  }

  async getAccount(): Promise<Address> {
    return (await this.getWalletClient()).account.address
  }

  async getChainId() {
    return this.chains[0].id
  }

  async getProvider() {
    return undefined
  }

  async getWalletClient() {
    if (!this.walletClient) throw new Error('Guest account is not signed in')
    return this.walletClient
  }

  // Only reconnect automatically if the buyer was signed in as a guest last time
  async isAuthorized() {
    try {
      return storedKey() !== null && localStorage.getItem(ACTIVE_STORAGE) === 'true'
    } catch {
      return false
    }
  }

  protected onAccountsChanged() {}
  protected onChainChanged() {}
  protected onDisconnect() {}
}
