import React, { useState } from 'react'
import { Info } from 'lucide-react'
import { formatUnits } from 'viem'
import { useWallet } from '@/hooks/useWallet'
import { useAdmin } from '@/hooks/useAdmin'
import { useProviders } from '@/hooks/useProviders'
import { ProviderManagement } from '@/components/ProviderManagement'
import { WithdrawModal } from '@/components/WithdrawModal'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { PageHeader } from '@/components/PageHeader'
import { ContractNotConfigured } from '@/pages/Dashboard'
import { APP_CHAIN, BLOCK_EXPLORER_URL, FLEXPASS_ADDRESS, USDC_ADDRESS, USDC_DECIMALS } from '@/config/constants'
import { shortAddress } from '@/lib/format'

const TABS = [
  { id: 'providers' as const, label: 'Providers' },
  { id: 'contract' as const, label: 'Contract' },
]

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
      <div className="flex justify-center py-16 text-accent">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const revenue = Number(formatUnits(totalCollectedUsdc, USDC_DECIMALS))

  const stats = [
    { label: 'USDC revenue', value: `$${revenue.toFixed(2)}` },
    { label: 'Providers', value: `${providers.filter((p) => p.active).length} / ${providers.length}`, hint: 'active / total' },
    { label: 'Network', value: APP_CHAIN.name },
    { label: 'Owner', value: owner ? shortAddress(owner) : '—', mono: true },
  ]

  const contractRows = [
    { label: 'FlexPass contract', value: FLEXPASS_ADDRESS, link: BLOCK_EXPLORER_URL && `${BLOCK_EXPLORER_URL}/address/${FLEXPASS_ADDRESS}` },
    { label: 'Contract owner', value: owner ?? '—', link: BLOCK_EXPLORER_URL && owner && `${BLOCK_EXPLORER_URL}/address/${owner}` },
    { label: 'USDC contract', value: USDC_ADDRESS ?? 'Not configured', link: BLOCK_EXPLORER_URL && USDC_ADDRESS && `${BLOCK_EXPLORER_URL}/token/${USDC_ADDRESS}` },
    { label: 'Network', value: `${APP_CHAIN.name} (chain ID ${APP_CHAIN.id})` },
    { label: 'USDC held by the contract', value: `${revenue.toFixed(2)} USDC`, note: 'Razorpay payments are collected in your Razorpay account.' },
  ]

  return (
    <div className="space-y-12">
      <PageHeader
        kicker="Back office"
        title={<>Admin <em>console.</em></>}
        description="Manage services and their hourly rates, and collect USDC revenue."
        action={
          <button
            onClick={() => setShowWithdraw(true)}
            disabled={!isOwner || totalCollectedUsdc === 0n}
            className="btn-primary"
          >
            Withdraw USDC
          </button>
        }
      />

      {error && <p className="notice-error break-words">{error}</p>}

      {!isOwner && (
        <div className="notice-info">
          <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent" />
          <p>
            Read-only view. {isConnected ? 'The connected account is not' : 'Connect'} the contract owner
            {owner ? <> (<span className="font-mono">{shortAddress(owner)}</span>)</> : null} to edit providers or withdraw revenue.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-[1.5px] overflow-hidden rounded-2xl border-[1.5px] border-ink bg-ink lg:grid-cols-4">
        {stats.map(({ label, value, hint, mono }) => (
          <div key={label} className="min-w-0 bg-card px-5 py-5 sm:px-6">
            <span className="label mb-1">{label}</span>
            <span className={`block truncate ${mono ? 'font-mono text-xl font-bold' : 'font-display text-3xl font-medium'}`}>
              {value}
            </span>
            {hint && <span className="text-xs text-muted">{hint}</span>}
          </div>
        ))}
      </div>

      <div>
        <div className="mb-8 flex gap-8 border-b-[1.5px] border-line" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`-mb-[1.5px] border-b-2 pb-3 text-xs font-bold uppercase tracking-[0.14em] transition-colors duration-200 ${
                activeTab === tab.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'providers' && <ProviderManagement providers={providers} canEdit={isOwner} />}
        {activeTab === 'contract' && (
          <div className="card divide-y-[1.5px] divide-dashed divide-line py-2">
            {contractRows.map(({ label, value, link, note }) => (
              <div key={label} className="grid gap-1 py-4 sm:grid-cols-[220px_1fr] sm:gap-6">
                <span className="text-sm text-muted">{label}</span>
                <div className="min-w-0">
                  {link ? (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-sm hover:text-accent">
                      {value}
                    </a>
                  ) : (
                    <span className="break-all font-mono text-sm">{value}</span>
                  )}
                  {note && <p className="mt-1 text-xs text-muted">{note}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <WithdrawModal
        isOpen={showWithdraw}
        onClose={() => setShowWithdraw(false)}
        available={totalCollectedUsdc}
        onWithdrawn={refetch}
      />
    </div>
  )
}
