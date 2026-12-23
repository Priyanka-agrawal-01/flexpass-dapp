import React from 'react'
import { Link } from 'react-router-dom'
import { Plus, Clock, AlertTriangle } from 'lucide-react'
import { useWallet } from '../hooks/useWallet'
import { PassCard } from '../components/PassCard'
import { EmptyState } from '../components/EmptyState'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { ConnectOptions } from '../components/ConnectOptions'
import { usePasses } from '../hooks/usePasses'
import { FLEXPASS_ADDRESS } from '@/config/constants'

export function ContractNotConfigured() {
  return (
    <div className="flex items-start space-x-3 p-4 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800">
      <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
      <div className="text-sm text-yellow-800 dark:text-yellow-200">
        <p className="font-medium">No FlexPass contract configured</p>
        <p>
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
      <div className="text-center py-12">
        <div className="max-w-xl mx-auto">
          <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <Clock className="w-8 h-8 text-gray-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Sign in to see your passes
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Use your crypto wallet, or continue as a guest if you paid with Razorpay in this browser.
          </p>
          <ConnectOptions />
        </div>
      </div>
    )
  }

  if (!FLEXPASS_ADDRESS) {
    return <ContractNotConfigured />
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="max-w-md mx-auto">
          <h2 className="text-xl font-semibold text-red-600 dark:text-red-400 mb-2">
            Error Loading Passes
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4 break-words">
            {error}
          </p>
          <button onClick={refetch} className="btn-primary">
            Try Again
          </button>
        </div>
      </div>
    )
  }

  const now = Date.now()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            My Passes
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {isGuest
              ? 'Passes held by your guest account in this browser'
              : 'Manage your active subscriptions and purchase new passes'}
          </p>
        </div>
        <Link to="/buy" className="btn-primary flex items-center justify-center space-x-2">
          <Plus className="w-4 h-4" />
          <span>Buy Pass</span>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Passes
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {passes.length}
              </p>
            </div>
            <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-primary-600 dark:text-primary-400" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Active Passes
              </p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {passes.filter(pass => pass.expiryTimestamp * 1000 > now).length}
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Value
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                ${passes.reduce((sum, pass) => sum + (pass.pricePaid / 1000000), 0).toFixed(2)}
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
              <span className="text-blue-600 dark:text-blue-400 font-bold">$</span>
            </div>
          </div>
        </div>
      </div>

      {/* Passes Grid */}
      {passes.length === 0 ? (
        <EmptyState
          title="No Passes Yet"
          description="You haven't purchased any passes yet. Get started by buying your first subscription pass."
          actionLabel="Buy Your First Pass"
          actionHref="/buy"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {passes.map((pass) => (
            <PassCard key={pass.tokenId} pass={pass} onChange={refetch} />
          ))}
        </div>
      )}
    </div>
  )
}
