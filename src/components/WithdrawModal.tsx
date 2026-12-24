import React, { useState } from 'react'
import { X, AlertCircle } from 'lucide-react'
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
        <div className="modal-header">
          <div>
            <span className="label mb-1">Back office</span>
            <h2 className="font-display text-3xl font-medium tracking-[-0.02em]">Withdraw USDC</h2>
          </div>
          <button onClick={onClose} className="icon-btn -mr-2" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Available balance */}
          <div className="flex items-end justify-between gap-4 rounded-2xl border-[1.5px] border-dashed border-ink/40 p-4">
            <span className="label mb-0">Available</span>
            <span className="text-right">
              <span className="font-display text-3xl font-bold leading-none">{availableBalance.toFixed(2)}</span>
              <span className="ml-1.5 font-mono text-xs text-muted">USDC</span>
            </span>
          </div>

          {/* Amount input */}
          <div>
            <label className="label" htmlFor="withdraw-amount">
              Amount to withdraw
            </label>
            <div className="relative">
              <input
                id="withdraw-amount"
                type="number"
                step="0.01"
                min="0"
                max={maxAmount}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value)
                  setError('')
                }}
                className="input pr-20 font-mono"
                placeholder="0.00"
                disabled={isLoading}
              />
              <button
                onClick={handleMaxClick}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-3 py-1 text-xs font-bold text-accent hover:bg-accent/10"
                disabled={isLoading}
              >
                MAX
              </button>
            </div>
          </div>

          {error && (
            <div className="notice-error">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="notice-warn">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
            <div>
              <p className="mb-1 font-semibold">Good to know</p>
              <ul className="list-inside list-disc space-y-1 text-xs text-muted">
                <li>Withdrawals happen immediately on-chain</li>
                <li>Gas fees are paid from your wallet</li>
                <li>This cannot be undone</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="modal-footer">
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
            className="btn-primary"
          >
            {isLoading ? (
              <>
                <LoadingSpinner size="sm" />
                <span>Processing...</span>
              </>
            ) : (
              <span>Withdraw {amount ? `${parseFloat(amount).toFixed(2)} ` : ''}USDC</span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
