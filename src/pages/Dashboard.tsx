import React from 'react'
import { Link } from 'react-router-dom'
import { Plus, AlertTriangle } from 'lucide-react'
import { useWallet } from '../hooks/useWallet'
import { PassCard } from '../components/PassCard'
import { EmptyState } from '../components/EmptyState'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { ConnectOptions } from '../components/ConnectOptions'
import { PageHeader } from '../components/PageHeader'
import { usePasses } from '../hooks/usePasses'
import { FLEXPASS_ADDRESS } from '@/config/constants'

export function ContractNotConfigured() {
  return (
    <div className="notice-warn">
      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0" />
      <div>
        <p className="font-semibold">No FlexPass contract configured</p>
        <p className="text-muted">
          Passes are read from the blockchain. For local development run <code className="font-mono">npm run chain</code>, then{' '}
          <code className="font-mono">npm run deploy:local</code>, and restart <code className="font-mono">npm run dev</code>.
        </p>
      </div>
    </div>
  )
}

export function Dashboard() {
  const { isConnected, isGuest } = useWallet()
  const { passes, isLoading, error, refetch } = usePasses()

  if (!isConnected) {
    return (
      <div className="mx-auto max-w-2xl py-10 text-center">
        <span className="kicker">My passes</span>
        <h1 className="h-display mb-5 mt-6 text-5xl sm:text-6xl">
          Sign in to see <em>your tickets.</em>
        </h1>
        <p className="mx-auto mb-10 max-w-lg text-muted">
          Use your crypto wallet, or continue as a guest if you paid with Razorpay in this browser.
        </p>
        <ConnectOptions />
      </div>
    )
  }

  if (!FLEXPASS_ADDRESS) {
    return <ContractNotConfigured />
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-16 text-accent">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <h2 className="h-display mb-3 text-4xl">
          Couldn't load <em>your passes.</em>
        </h2>
        <p className="mb-8 break-words text-muted">{error}</p>
        <button onClick={refetch} className="btn-primary">
          Try again
        </button>
      </div>
    )
  }

  const now = Date.now()
  const isActive = (expiryTimestamp: number) => expiryTimestamp * 1000 > now
  // Active passes first, soonest to expire on top; then expired ones, most recent first
  const sorted = [...passes].sort((a, b) => {
    const aActive = isActive(a.expiryTimestamp)
    const bActive = isActive(b.expiryTimestamp)
    if (aActive !== bActive) return aActive ? -1 : 1
    return aActive ? a.expiryTimestamp - b.expiryTimestamp : b.expiryTimestamp - a.expiryTimestamp
  })

  const stats = [
    { label: 'Passes', value: passes.length },
    { label: 'Active', value: passes.filter((p) => isActive(p.expiryTimestamp)).length },
    { label: 'Value', value: `$${passes.reduce((sum, p) => sum + p.pricePaid / 1_000_000, 0).toFixed(2)}` },
  ]

  return (
    <div className="space-y-12">
      <PageHeader
        kicker={isGuest ? 'Guest account' : 'Your wallet'}
        title={<>My <em>passes.</em></>}
        description={isGuest ? 'Passes held by your guest account in this browser.' : 'Every pass you hold, with time left on the clock.'}
        action={
          <Link to="/buy" className="btn-primary">
            <Plus className="h-4 w-4" />
            Buy a pass
          </Link>
        }
      />

      <div className="grid grid-cols-3 gap-[1.5px] overflow-hidden rounded-2xl border-[1.5px] border-ink bg-ink">
        {stats.map(({ label, value }) => (
          <div key={label} className="min-w-0 bg-card px-4 py-5 sm:px-7">
            <span className="label mb-1">{label}</span>
            <span className="block font-display text-xl font-medium sm:text-4xl">{value}</span>
          </div>
        ))}
      </div>

      {passes.length === 0 ? (
        <EmptyState
          title="No tickets yet"
          description="You haven't bought a pass yet. Pick a service and the hours you need, and your first ticket shows up here."
          actionLabel="Buy your first pass"
          actionHref="/buy"
        />
      ) : (
        <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
          {sorted.map((pass) => (
            <PassCard key={pass.tokenId} pass={pass} onChange={refetch} />
          ))}
        </div>
      )}
    </div>
  )
}
