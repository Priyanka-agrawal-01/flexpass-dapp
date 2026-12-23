import React, { useState } from 'react'
import { Edit2, DollarSign, Settings, Info, Network, Users } from 'lucide-react'
import { formatUnits } from 'viem'
import { useWallet } from '@/hooks/useWallet'
import { useAdmin } from '@/hooks/useAdmin'
import { useProviders } from '@/hooks/useProviders'
import { ProviderManagement } from '@/components/ProviderManagement'
import { WithdrawModal } from '@/components/WithdrawModal'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { ContractNotConfigured } from '@/pages/Dashboard'
import { APP_CHAIN, FLEXPASS_ADDRESS, USDC_ADDRESS, USDC_DECIMALS } from '@/config/constants'

const shortAddress = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`

export function AdminConsole() {
  const { isConnected } = useWallet()
  const { owner, totalCollectedUsdc, isOwner, isLoading, error, refetch } = useAdmin()
  const { providers, isLoading: providersLoading } = useProviders()
  const [activeTab, setActiveTab] = useState<'providers' | 'contract'>('providers')
  const [showWithdraw, setShowWithdraw] = useState(false)

  if (!FLEXPASS_ADDRESS) {
    return <ContractNotConfigured />
  }

  if (isLoading || providersLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const revenue = Number(formatUnits(totalCollectedUsdc, USDC_DECIMALS))

  const stats = [
    { label: 'USDC Revenue', value: `$${revenue.toFixed(2)}`, icon: DollarSign, color: 'green' },
    { label: 'Providers', value: `${providers.filter((p) => p.active).length} active / ${providers.length}`, icon: Edit2, color: 'orange' },
    { label: 'Network', value: APP_CHAIN.name, icon: Network, color: 'blue' },
    { label: 'Owner', value: owner ? shortAddress(owner) : '—', icon: Users, color: 'purple' },
  ]
  const iconColors: Record<string, string> = {
    green: 'bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400',
    orange: 'bg-orange-100 dark:bg-orange-900 text-orange-600 dark:text-orange-400',
    blue: 'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400',
    purple: 'bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-400',
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Admin Console
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage providers and collect USDC revenue
          </p>
        </div>
        <button
          onClick={() => setShowWithdraw(true)}
          disabled={!isOwner || totalCollectedUsdc === 0n}
          className="btn-primary flex items-center justify-center space-x-2"
        >
          <DollarSign className="w-4 h-4" />
          <span>Withdraw USDC</span>
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 break-words">{error}</p>
      )}

      {!isOwner && (
        <div className="flex items-start space-x-3 p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
          <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-800 dark:text-blue-200">
            Read-only view. {isConnected ? 'The connected account is not' : 'Connect'} the contract owner
            {owner ? <> (<span className="font-mono">{shortAddress(owner)}</span>)</> : null} to edit providers or withdraw revenue.
          </p>
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  {label}
                </p>
                <p className="text-xl font-bold text-gray-900 dark:text-white truncate">
                  {value}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${iconColors[color]}`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'providers' as const, label: 'Providers', icon: Edit2 },
            { id: 'contract' as const, label: 'Contract', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm transition-colors duration-200 ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'providers' && <ProviderManagement providers={providers} canEdit={isOwner} />}
        {activeTab === 'contract' && (
          <div className="card space-y-4">
            {[
              { label: 'FlexPass Contract', value: FLEXPASS_ADDRESS },
              { label: 'Contract Owner', value: owner ?? '—' },
              { label: 'USDC Contract', value: USDC_ADDRESS ?? 'Not configured' },
              { label: 'Network', value: `${APP_CHAIN.name} (chain ID ${APP_CHAIN.id})` },
              { label: 'USDC Revenue Held by Contract', value: `${revenue.toFixed(2)} USDC (Razorpay payments are collected in your Razorpay account)` },
            ].map(({ label, value }) => (
              <div key={label}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {label}
                </label>
                <input type="text" value={value} readOnly className="input bg-gray-50 dark:bg-gray-900/40 font-mono text-sm" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Withdraw Modal */}
      <WithdrawModal
        isOpen={showWithdraw}
        onClose={() => setShowWithdraw(false)}
        available={totalCollectedUsdc}
        onWithdrawn={refetch}
      />
    </div>
  )
}
