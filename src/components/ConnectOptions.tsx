import React, { useState } from 'react'
import { Wallet, CreditCard } from 'lucide-react'
import { useWallet } from '@/hooks/useWallet'
import { errorMessage } from '@/lib/flexPass'

interface ConnectOptionsProps {
  onDone?: () => void
  compact?: boolean
}

// The two ways in: a crypto wallet (USDC) or a guest account for Razorpay payments
export function ConnectOptions({ onDone, compact = false }: ConnectOptionsProps) {
  const { connect, connectGuest, isConnecting } = useWallet()
  const [error, setError] = useState<string | null>(null)

  const options = [
    {
      id: 'wallet',
      icon: Wallet,
      title: 'Connect crypto wallet',
      hint: 'Coinbase Wallet · pay with USDC',
      onClick: () => {
        connect()
        onDone?.()
      },
    },
    {
      id: 'guest',
      icon: CreditCard,
      title: 'Continue with Razorpay',
      hint: 'No crypto wallet needed · card, UPI, netbanking',
      onClick: async () => {
        try {
          setError(null)
          await connectGuest()
          onDone?.()
        } catch (err) {
          setError(errorMessage(err, 'Could not create a guest account'))
        }
      },
    },
  ]

  return (
    <div className={compact ? 'space-y-1' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}>
      {options.map(({ id, icon: Icon, title, hint, onClick }) => (
        <button
          key={id}
          onClick={onClick}
          disabled={isConnecting}
          className={`w-full flex items-center space-x-3 text-left transition-colors duration-200 disabled:opacity-50 ${
            compact
              ? 'px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700'
              : 'p-4 rounded-lg border-2 border-gray-200 dark:border-gray-700 hover:border-primary-500 bg-white dark:bg-gray-800'
          }`}
        >
          <div className="w-9 h-9 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center flex-shrink-0">
            <Icon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-white">{title}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>
          </div>
        </button>
      ))}
      {error && <p className="text-sm text-red-600 dark:text-red-400 sm:col-span-2">{error}</p>}
    </div>
  )
}
