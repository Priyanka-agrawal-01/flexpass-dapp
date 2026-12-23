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
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Add USDC Balance
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-gray-600 dark:text-gray-300">
            To purchase FlexPass subscriptions, you'll need USDC tokens in your wallet.
          </p>

          <div className="space-y-3">
            {isLocalChain && (
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <h3 className="font-medium text-gray-900 dark:text-white mb-2">
                  Local test chain
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Send this account test ETH and USDC from your terminal:
                </p>
                <code className="block text-xs font-mono break-all bg-white dark:bg-gray-900 rounded p-2 text-gray-900 dark:text-gray-100">
                  npm run fund:local -- {address}
                </code>
              </div>
            )}

            {faucetUrl && (
              <a
                href={faucetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors duration-200"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900 dark:text-white">
                      Get Testnet USDC
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Free testnet tokens for Base Sepolia
                    </p>
                  </div>
                </div>
                <ExternalLink className="w-5 h-5 text-gray-400" />
              </a>
            )}

            <div className="p-4 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
              <h3 className="font-medium text-gray-900 dark:text-white mb-2">
                Other Options
              </h3>
              <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                <li>• Bridge USDC from other networks</li>
                <li>• Purchase USDC on a centralized exchange</li>
                <li>• Swap other tokens for USDC on a DEX</li>
              </ul>
            </div>
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Note:</strong> This is a testnet application. Only use testnet tokens, never real funds.
            </p>
          </div>
        </div>

        <div className="flex justify-end p-6 border-t border-gray-200 dark:border-gray-700">
          <button onClick={onClose} className="btn-primary">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
