import React, { useEffect, useRef, useState } from 'react'
import { Wallet, Copy, Check, ChevronDown, KeyRound } from 'lucide-react'
import { useWallet } from '@/hooks/useWallet'
import { getGuestKey } from '@/lib/guestConnector'
import { AddBalanceModal } from './AddBalanceModal'
import { ConnectOptions } from './ConnectOptions'

export function WalletButton() {
  const { address, isConnected, isGuest, usdcBalance, isConnecting, disconnect } = useWallet()
  const [showAddBalance, setShowAddBalance] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [copied, setCopied] = useState<'address' | 'key' | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!showMenu) return
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setShowMenu(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [showMenu])

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  const copy = async (text: string, what: 'address' | 'key') => {
    await navigator.clipboard.writeText(text)
    setCopied(what)
    setTimeout(() => setCopied(null), 2000)
  }

  const backUpGuestKey = () => {
    const key = getGuestKey()
    if (!key) return
    const ok = window.confirm(
      'Your passes are held by a key saved in this browser. Copy it somewhere safe (a password manager) so you can restore them, or import it into a wallet app.\n\nAnyone with this key controls your passes. Copy it now?'
    )
    if (ok) copy(key, 'key')
  }

  if (!isConnected) {
    return (
      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setShowMenu((open) => !open)}
          className="btn-primary flex items-center space-x-2"
          disabled={isConnecting}
        >
          <Wallet className="w-4 h-4" />
          <span>{isConnecting ? 'Connecting...' : 'Connect'}</span>
          <ChevronDown className="w-4 h-4" />
        </button>
        {showMenu && (
          <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft-lg p-2 z-40">
            <ConnectOptions compact onDone={() => setShowMenu(false)} />
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* USDC Balance */}
        {!isGuest && (
          <div className="hidden lg:flex items-center space-x-2 bg-gray-100 dark:bg-gray-700 px-3 py-2 rounded-lg">
            <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
              <span className="text-xs font-bold text-white">$</span>
            </div>
            <span className="text-sm font-medium text-gray-900 dark:text-white">
              {parseFloat(usdcBalance).toFixed(2)} USDC
            </span>
            <button
              onClick={() => setShowAddBalance(true)}
              className="text-xs text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
            >
              Add
            </button>
          </div>
        )}

        {/* Account */}
        <div className="flex items-center space-x-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 px-3 py-2 rounded-lg">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          {isGuest && (
            <span className="text-xs font-semibold text-primary-700 dark:text-primary-300 bg-primary-100 dark:bg-primary-900 px-1.5 py-0.5 rounded">
              Guest
            </span>
          )}
          <span className="hidden sm:inline text-sm font-mono text-gray-900 dark:text-white">
            {formatAddress(address!)}
          </span>
          <button
            onClick={() => copy(address!, 'address')}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200"
            title="Copy address"
          >
            {copied === 'address' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
          </button>
          {isGuest && (
            <button
              onClick={backUpGuestKey}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200"
              title="Back up guest account key"
            >
              {copied === 'key' ? <Check className="w-4 h-4 text-green-500" /> : <KeyRound className="w-4 h-4" />}
            </button>
          )}
        </div>

        <button
          onClick={disconnect}
          className="btn-outline text-sm px-3 py-2"
        >
          {isGuest ? 'Sign out' : 'Disconnect'}
        </button>
      </div>

      <AddBalanceModal
        isOpen={showAddBalance}
        onClose={() => setShowAddBalance(false)}
      />
    </>
  )
}
