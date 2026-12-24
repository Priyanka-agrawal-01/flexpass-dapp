import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, RotateCcw, Trash2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import type { Pass } from '@/types'
import { useProviders } from '@/hooks/useProviders'
import { useCountdown } from '@/hooks/useCountdown'
import { errorMessage, revokePass } from '@/lib/flexPass'
import { formatHours, serial, ticketTone, usd } from '@/lib/format'
import { STAMP_CLASSES, Ticket, TicketProgress } from './Ticket'
import { LoadingSpinner } from './LoadingSpinner'

interface PassCardProps {
  pass: Pass
  onChange?: () => void
}

export function PassCard({ pass, onChange }: PassCardProps) {
  const { getProvider } = useProviders()
  const { secondsLeft, isExpired, label } = useCountdown(pass.expiryTimestamp)
  const [isRevoking, setIsRevoking] = useState(false)

  const provider = getProvider(pass.providerId)
  const name = provider?.name ?? 'Unknown service'
  const tone = isExpired ? 'cream' : ticketTone(pass.providerId, provider?.name)

  const handleAccess = () => {
    // In a real app, this would redirect to the provider's service
    window.open(`https://${provider?.name.toLowerCase()}.com`, '_blank')
  }

  const handleRevoke = async () => {
    if (!window.confirm('Revoke this pass? It is burned and the remaining time is not refunded. This cannot be undone.')) return
    try {
      setIsRevoking(true)
      await revokePass(pass.tokenId)
      onChange?.()
    } catch (err) {
      window.alert(`Could not revoke the pass: ${errorMessage(err)}`)
    } finally {
      setIsRevoking(false)
    }
  }

  return (
    <div className="flex flex-col">
      <Link
        to={`/pass/${pass.tokenId}`}
        className="ticket-shadow block transition-transform duration-300 hover:-translate-y-1 hover:-rotate-1"
        aria-label={`${name} pass ${pass.tokenId}, ${isExpired ? 'expired' : `${label} left`}. View details`}
      >
        <Ticket tone={tone} serial={serial(pass.tokenId)} faded={isExpired}>
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-70">
            Admit one · {formatHours(Math.round(pass.durationSeconds / 3600))}
          </span>
          <span className="mt-2 truncate font-display text-[34px] font-bold leading-none tracking-[-0.02em]">
            {name}
          </span>
          <span className="mt-1 text-[13px] opacity-75">
            Pass Nº {serial(pass.tokenId)} · {usd(pass.pricePaid)}
          </span>

          <div className="mt-auto flex items-end justify-between gap-3 pt-6">
            <div className="min-w-0">
              <span className="block text-[10px] uppercase tracking-[0.2em] opacity-60">
                {isExpired ? 'Expired' : 'Time left'}
              </span>
              {isExpired ? (
                <span className="block font-mono text-sm font-bold leading-snug">
                  {formatDistanceToNow(pass.expiryTimestamp * 1000, { addSuffix: true })}
                </span>
              ) : (
                <span className="font-mono text-2xl font-bold tracking-[-0.02em]">{label}</span>
              )}
            </div>
            <span className={`stamp flex-shrink-0 ${isExpired ? 'text-[#b42318]' : STAMP_CLASSES[tone]}`}>
              {isExpired ? 'Expired' : 'Valid'}
            </span>
          </div>

          {!isExpired && (
            <div className="mt-4">
              <TicketProgress percent={(secondsLeft / pass.durationSeconds) * 100} />
            </div>
          )}
        </Ticket>
      </Link>

      <div className="mt-5 flex items-center gap-2 px-1">
        {!isExpired && (
          <button onClick={handleAccess} className="btn-primary btn-sm">
            Open <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
        <Link
          to={`/buy?provider=${pass.providerId}&extend=${pass.tokenId}`}
          className={`${isExpired ? 'btn-primary' : 'btn-outline'} btn-sm`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {isExpired ? 'Renew' : 'Extend'}
        </Link>
        <button
          onClick={handleRevoke}
          disabled={isRevoking}
          className="icon-btn ml-auto hover:border-danger hover:text-danger"
          title="Revoke pass"
          aria-label="Revoke pass"
        >
          {isRevoking ? <LoadingSpinner size="sm" /> : <Trash2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}
