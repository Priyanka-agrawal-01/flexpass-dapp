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
    <div className={compact ? 'space-y-1' : 'grid grid-cols-1 gap-4 sm:grid-cols-2'}>
      {options.map(({ id, icon: Icon, title, hint, onClick }) => (
        <button
          key={id}
          onClick={onClick}
          disabled={isConnecting}
          className={`group flex w-full items-center gap-3.5 text-left transition-all duration-200 disabled:opacity-50 ${
            compact
              ? 'rounded-xl px-3 py-2.5 hover:bg-paper'
              : 'rounded-2xl border-[1.5px] border-ink bg-card p-5 enabled:hover:-translate-x-0.5 enabled:hover:-translate-y-0.5 enabled:hover:shadow-[4px_4px_0_rgb(var(--ink))]'
          }`}
        >
          <span className={`grid h-10 w-10 flex-shrink-0 place-items-center rounded-full transition-colors duration-200 ${
            id === 'guest' ? 'bg-accent text-white' : 'bg-ink text-paper'
          }`}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold">{title}</span>
            <span className="block text-xs text-muted">{hint}</span>
          </span>
        </button>
      ))}
      {error && <p className="notice-error sm:col-span-2">{error}</p>}
    </div>
  )
}
