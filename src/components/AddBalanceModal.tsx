import React from 'react'
import { X, ExternalLink, Zap } from 'lucide-react'
import { useWallet } from '@/hooks/useWallet'
import { hardhat } from 'viem/chains'
import { FAUCET_URLS } from '@/config/constants'

interface AddBalanceModalProps {
  isOpen: boolean
  onClose: () => void
}

export function AddBalanceModal({ isOpen, onClose }: AddBalanceModalProps) {
  const { chainId, address } = useWallet()

  if (!isOpen) return null

  const faucetUrl = FAUCET_URLS[chainId]
  const isLocalChain = chainId === hardhat.id

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="label mb-1">Wallet</span>
            <h2 className="font-display text-3xl font-medium tracking-[-0.02em]">Add USDC</h2>
          </div>
          <button onClick={onClose} className="icon-btn -mr-2" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <p className="text-muted">
            To buy passes with USDC, you need USDC tokens in your wallet.
          </p>

          {isLocalChain && (
            <div className="panel">
              <h3 className="mb-1 font-semibold">Local test chain</h3>
              <p className="mb-3 text-sm text-muted">
                Send this account test ETH and USDC from your terminal:
              </p>
              <code className="block break-all rounded-lg bg-card p-3 font-mono text-xs">
                npm run fund:local -- {address}
              </code>
            </div>
          )}

          {faucetUrl && (
            <a
              href={faucetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-4 rounded-2xl border-[1.5px] border-ink p-4 transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_rgb(var(--ink))]"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-white">
                  <Zap className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-semibold">Get testnet USDC</h3>
                  <p className="text-sm text-muted">Free test tokens for Base Sepolia</p>
                </div>
              </div>
              <ExternalLink className="h-5 w-5 text-muted" />
            </a>
          )}

          <div className="panel">
            <h3 className="mb-2 font-semibold">Other options</h3>
            <ul className="space-y-1 text-sm text-muted">
              <li>· Bridge USDC from other networks</li>
              <li>· Buy USDC on an exchange</li>
              <li>· Swap other tokens for USDC on a DEX</li>
            </ul>
          </div>

          <div className="notice-warn">
            <p>
              <strong>Note:</strong> This is a testnet app. Only use testnet tokens, never real funds.
            </p>
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn-primary">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
