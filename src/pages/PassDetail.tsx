import React, { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Check, Copy, ExternalLink, RotateCcw, Trash2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { useWallet } from '@/hooks/useWallet'
import { usePass } from '@/hooks/usePasses'
import { useProviders } from '@/hooks/useProviders'
import { useCountdown } from '@/hooks/useCountdown'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { ProviderLogo } from '@/components/ProviderLogo'
import { PageHeader } from '@/components/PageHeader'
import { STAMP_CLASSES, Ticket, TicketProgress } from '@/components/Ticket'
import { ContractNotConfigured } from '@/pages/Dashboard'
import { BLOCK_EXPLORER_URL, FLEXPASS_ADDRESS } from '@/config/constants'
import { errorMessage, revokePass } from '@/lib/flexPass'
import { formatHours, providerDescription, serial, ticketTone, usd } from '@/lib/format'

export function PassDetail() {
  const { tokenId: tokenIdParam } = useParams<{ tokenId: string }>()
  const tokenId = Number(tokenIdParam)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { address } = useWallet()
  const { pass, isLoading, error } = usePass(tokenId)
  const { getProvider } = useProviders()
  const { secondsLeft, isExpired, label } = useCountdown(pass?.expiryTimestamp)
  const [copied, setCopied] = useState(false)
  const [isRevoking, setIsRevoking] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const provider = pass ? getProvider(pass.providerId) : undefined
  const isOwner = !!pass?.owner && !!address && pass.owner.toLowerCase() === address.toLowerCase()
  const isRevoked = !!pass && pass.owner === null

  const copyTokenId = async () => {
    await navigator.clipboard.writeText(String(tokenId))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleAccess = () => {
    if (provider) {
      window.open(`https://${provider.name.toLowerCase()}.com`, '_blank')
    }
  }

  const handleRevoke = async () => {
    if (!window.confirm('Revoke this pass? It is burned and the remaining time is not refunded. This cannot be undone.')) return
    try {
      setActionError(null)
      setIsRevoking(true)
      await revokePass(tokenId)
      queryClient.invalidateQueries(['passes'])
      navigate('/dashboard')
    } catch (err) {
      setActionError(`Could not revoke the pass: ${errorMessage(err)}`)
    } finally {
      setIsRevoking(false)
    }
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

  if (error || !pass) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <h2 className="h-display mb-3 text-4xl">
          Pass <em>not found.</em>
        </h2>
        <p className="mb-8 break-words text-muted">
          {error ?? `FlexPass #${tokenIdParam} does not exist.`}
        </p>
        <Link to="/dashboard" className="btn-primary">
          Back to my passes
        </Link>
      </div>
    )
  }

  const isInactive = isRevoked || isExpired
  const statusLabel = isRevoked ? 'Revoked' : isExpired ? 'Expired' : 'Valid'
  const tone = isInactive ? 'cream' : ticketTone(pass.providerId, provider?.name)
  const name = provider?.name ?? 'Unknown service'
  const totalHours = Math.round(pass.durationSeconds / 3600)

  const details: Array<{ label: string; value: React.ReactNode }> = [
    { label: 'Status', value: <span className={isInactive ? 'text-danger' : 'text-forest'}>{statusLabel}</span> },
    {
      label: 'Token ID',
      value: (
        <button onClick={copyTokenId} className="inline-flex items-center gap-1.5 hover:text-accent" title="Copy token ID">
          #{tokenId} {copied ? <Check className="h-3.5 w-3.5 text-forest" /> : <Copy className="h-3.5 w-3.5 opacity-60" />}
        </button>
      ),
    },
    { label: 'Service', value: name },
    { label: 'Rate', value: `${usd(provider?.hourlyRateUsdc ?? 0)}/h` },
    { label: 'Total time', value: formatHours(totalHours) },
    { label: 'Value', value: usd(pass.pricePaid) },
    { label: 'Purchased', value: new Date(pass.purchaseTimestamp * 1000).toLocaleString() },
    { label: 'Expires', value: new Date(pass.expiryTimestamp * 1000).toLocaleString() },
  ]

  return (
    <div className="space-y-12">
      <PageHeader
        back={{ to: '/dashboard', label: 'My passes' }}
        kicker={`${name} pass`}
        title={<>Pass <em>Nº {serial(tokenId)}</em></>}
      />

      <div className="grid items-start gap-12 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-8">
          <div className="ticket-shadow">
            <Ticket tone={tone} serial={serial(tokenId)} faded={isInactive} size="lg">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.22em] opacity-70">
                  Admit one · {formatHours(totalHours)}
                </span>
                <ProviderLogo name={provider?.name} logoUrl={provider?.logoUrl} size="sm" />
              </div>
              <span className="mt-3 truncate font-display text-5xl font-bold leading-none tracking-[-0.02em] sm:text-6xl">
                {name}
              </span>
              <span className="mt-2 text-sm opacity-75">{providerDescription(provider?.name)}</span>

              <div className="mt-auto flex items-end justify-between gap-4 pt-8">
                <div className="min-w-0">
                  <span className="block text-[11px] uppercase tracking-[0.2em] opacity-60">
                    {isRevoked ? 'Revoked' : isExpired ? 'Expired' : 'Time left'}
                  </span>
                  {isInactive ? (
                    <span className="font-mono text-xl font-bold">
                      {isRevoked ? 'No longer valid' : formatDistanceToNow(pass.expiryTimestamp * 1000, { addSuffix: true })}
                    </span>
                  ) : (
                    <span className="font-mono text-4xl font-bold tracking-[-0.02em] sm:text-5xl">{label}</span>
                  )}
                </div>
                <span className={`stamp flex-shrink-0 text-sm ${isInactive ? 'text-[#b42318]' : STAMP_CLASSES[tone]}`}>
                  {statusLabel}
                </span>
              </div>

              {!isInactive && (
                <div className="mt-5">
                  <TicketProgress percent={(secondsLeft / pass.durationSeconds) * 100} />
                </div>
              )}
            </Ticket>
          </div>

          {actionError && <p className="notice-error break-words">{actionError}</p>}

          {isOwner && (
            <div className="flex flex-wrap gap-3">
              {!isExpired && (
                <button onClick={handleAccess} className="btn-primary">
                  Open {name} <ArrowUpRight className="h-4 w-4" />
                </button>
              )}
              <Link
                to={`/buy?provider=${pass.providerId}&extend=${tokenId}`}
                className={isExpired ? 'btn-primary' : 'btn-outline'}
              >
                <RotateCcw className="h-4 w-4" />
                {isExpired ? 'Renew pass' : 'Extend pass'}
              </Link>
              <button onClick={handleRevoke} disabled={isRevoking} className="btn-danger">
                {isRevoking ? <LoadingSpinner size="sm" /> : <Trash2 className="h-4 w-4" />}
                Revoke pass
              </button>
            </div>
          )}
        </div>

        <div className="ticket-shadow">
          <div className="receipt">
            <span className="label">Pass details</span>
            <div className="mt-2 divide-y-[1.5px] divide-dashed divide-line">
              {details.map(({ label: rowLabel, value }) => (
                <div key={rowLabel} className="flex justify-between gap-4 py-2.5 text-sm">
                  <span className="text-muted">{rowLabel}</span>
                  <span className="text-right font-mono">{value}</span>
                </div>
              ))}
              <div className="py-2.5 text-sm">
                <span className="text-muted">Owner</span>
                {isOwner && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">You</span>}
                <p className="mt-1 break-all font-mono">{pass.owner ?? 'None (revoked)'}</p>
              </div>
            </div>

            {BLOCK_EXPLORER_URL && !isRevoked && (
              <a
                href={`${BLOCK_EXPLORER_URL}/token/${FLEXPASS_ADDRESS}?a=${tokenId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
              >
                View NFT on block explorer <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
