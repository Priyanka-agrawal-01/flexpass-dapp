import React, { useEffect, useRef, useState } from 'react'
import { Wallet, Copy, Check, ChevronDown, KeyRound, LogOut } from 'lucide-react'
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
          className="btn-primary py-2"
          disabled={isConnecting}
          aria-expanded={showMenu}
        >
          <Wallet className="h-4 w-4" />
          <span>{isConnecting ? 'Connecting...' : 'Connect'}</span>
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${showMenu ? 'rotate-180' : ''}`} />
        </button>
        {showMenu && (
          <div className="absolute right-0 z-40 mt-3 w-80 animate-slide-up rounded-2xl border-[1.5px] border-ink bg-card p-2 shadow-2xl">
            <ConnectOptions compact onDone={() => setShowMenu(false)} />
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center gap-2">
        {/* USDC balance */}
        {!isGuest && (
          <div className="hidden items-center gap-2 rounded-full border-[1.5px] border-line px-3.5 py-1.5 lg:flex">
            <span className="font-mono text-sm font-bold">{parseFloat(usdcBalance).toFixed(2)}</span>
            <span className="text-xs text-muted">USDC</span>
            <button
              onClick={() => setShowAddBalance(true)}
              className="text-xs font-bold text-accent hover:underline"
            >
              Add
            </button>
          </div>
        )}

        {/* Account */}
        <div className="flex items-center gap-2 rounded-full border-[1.5px] border-ink px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-forest" aria-hidden="true" />
          {isGuest && (
            <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Guest
            </span>
          )}
          <span className="hidden font-mono text-sm sm:inline">
            {formatAddress(address!)}
          </span>
          <button
            onClick={() => copy(address!, 'address')}
            className="text-muted transition-colors duration-200 hover:text-ink"
            title="Copy address"
            aria-label="Copy address"
          >
            {copied === 'address' ? <Check className="h-4 w-4 text-forest" /> : <Copy className="h-4 w-4" />}
          </button>
          {isGuest && (
            <button
              onClick={backUpGuestKey}
              className="text-muted transition-colors duration-200 hover:text-ink"
              title="Back up guest account key"
              aria-label="Back up guest account key"
            >
              {copied === 'key' ? <Check className="h-4 w-4 text-forest" /> : <KeyRound className="h-4 w-4" />}
            </button>
          )}
        </div>

        <button
          onClick={disconnect}
          className="btn-outline btn-sm hidden sm:inline-flex"
        >
          {isGuest ? 'Sign out' : 'Disconnect'}
        </button>
        <button
          onClick={disconnect}
          className="icon-btn sm:hidden"
          title={isGuest ? 'Sign out' : 'Disconnect'}
          aria-label={isGuest ? 'Sign out' : 'Disconnect'}
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <AddBalanceModal
        isOpen={showAddBalance}
        onClose={() => setShowAddBalance(false)}
      />
    </>
  )
}
