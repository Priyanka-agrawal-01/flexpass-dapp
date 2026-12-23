import React, { useState } from 'react'
import { X, DollarSign, AlertCircle } from 'lucide-react'
import { formatUnits, parseUnits } from 'viem'
import { LoadingSpinner } from './LoadingSpinner'
import { USDC_DECIMALS } from '@/config/constants'
import { errorMessage, withdrawUsdc } from '@/lib/flexPass'

interface WithdrawModalProps {
  isOpen: boolean
  onClose: () => void
  available: bigint // USDC units held by the contract
  onWithdrawn: () => void
}

export function WithdrawModal({ isOpen, onClose, available, onWithdrawn }: WithdrawModalProps) {
  const [amount, setAmount] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const availableBalance = Number(formatUnits(available, USDC_DECIMALS))
  const maxAmount = availableBalance

  if (!isOpen) return null

  const handleWithdraw = async () => {
    let units: bigint
    try {
      units = parseUnits(amount as `${number}`, USDC_DECIMALS)
    } catch {
      setError('Please enter a valid amount')
      return
    }

    if (units <= 0n) {
      setError('Please enter a valid amount')
      return
    }

    if (units > available) {
      setError(`Amount cannot exceed ${maxAmount.toFixed(2)} USDC`)
      return
    }

    setIsLoading(true)
    setError('')

    try {
      await withdrawUsdc(units)
      onWithdrawn()
      setAmount('')
      onClose()
    } catch (err) {
      setError(errorMessage(err, 'Withdrawal failed'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleMaxClick = () => {
    setAmount(formatUnits(available, USDC_DECIMALS))
    setError('')
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Withdraw USDC
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Available Balance */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Available Balance
              </span>
              <div className="flex items-center space-x-2">
                <DollarSign className="w-4 h-4 text-gray-400" />
                <span className="text-lg font-bold text-gray-900 dark:text-white">
                  {availableBalance.toFixed(2)} USDC
                </span>
              </div>
            </div>
          </div>

          {/* Amount Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Withdrawal Amount
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0"
                max={maxAmount}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value)
                  setError('')
                }}
                className="input pr-16"
                placeholder="0.00"
                disabled={isLoading}
              />
              <button
                onClick={handleMaxClick}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
                disabled={isLoading}
              >
                MAX
              </button>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="flex items-center space-x-2 text-red-600 dark:text-red-400 text-sm">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}

          {/* Warning */}
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
              <div className="text-sm text-yellow-800 dark:text-yellow-200">
                <p className="font-medium mb-1">Important Notes:</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Withdrawals are processed immediately on-chain</li>
                  <li>Gas fees will be deducted from your wallet</li>
                  <li>This action cannot be undone</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 p-6 border-t border-gray-200 dark:border-gray-700">
          <button 
            onClick={onClose} 
            className="btn-outline"
            disabled={isLoading}
          >
            Cancel
          </button>
          <button
            onClick={handleWithdraw}
            disabled={isLoading || !amount || parseFloat(amount) <= 0}
            className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <LoadingSpinner size="sm" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <DollarSign className="w-4 h-4" />
                <span>Withdraw {amount ? `$${parseFloat(amount).toFixed(2)}` : ''} USDC</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
