import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Clock, ExternalLink, RotateCcw, Trash2, Eye } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import type { Pass } from '@/types'
import { useProviders } from '@/hooks/useProviders'
import { errorMessage, revokePass } from '@/lib/flexPass'
import { ProviderLogo } from './ProviderLogo'
import { LoadingSpinner } from './LoadingSpinner'

interface PassCardProps {
  pass: Pass
  onChange?: () => void
}

export function PassCard({ pass, onChange }: PassCardProps) {
  const { getProvider } = useProviders()
  const [timeLeft, setTimeLeft] = useState<string>('')
  const [isExpired, setIsExpired] = useState(false)
  const [isRevoking, setIsRevoking] = useState(false)

  const provider = getProvider(pass.providerId)
  const expiryDate = new Date(pass.expiryTimestamp * 1000)

  useEffect(() => {
    const expiry = pass.expiryTimestamp * 1000
    const updateCountdown = () => {
      if (Date.now() >= expiry) {
        setIsExpired(true)
        setTimeLeft('Expired')
        return
      }

      setIsExpired(false)
      setTimeLeft(formatDistanceToNow(expiry, { addSuffix: true }))
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)

    return () => clearInterval(interval)
  }, [pass.expiryTimestamp])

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
    <div className={`card relative overflow-hidden transition-all duration-300 hover:shadow-soft-lg ${
      isExpired ? 'opacity-75 border-red-200 dark:border-red-800' : ''
    }`}>
      {/* Status indicator */}
      <div className={`absolute top-4 right-4 w-3 h-3 rounded-full ${
        isExpired ? 'bg-red-500' : 'bg-green-500 animate-pulse-slow'
      }`}></div>

      {/* Provider logo and info */}
      <div className="flex items-center space-x-4 mb-4">
        <ProviderLogo name={provider?.name} logoUrl={provider?.logoUrl} />
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 dark:text-white truncate">
            {provider?.name || 'Unknown Provider'}
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Pass #{pass.tokenId}
          </p>
        </div>
      </div>

      {/* Expiry info */}
      <div className="mb-4">
        <div className="flex items-center space-x-2 mb-2">
          <Clock className="w-4 h-4 text-gray-400" />
          <span className={`text-sm font-medium ${
            isExpired ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'
          }`}>
            {timeLeft}
          </span>
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400">
          Expires: {expiryDate.toLocaleDateString()} at {expiryDate.toLocaleTimeString()}
        </div>
      </div>

      {/* Progress bar */}
      {!isExpired && (
        <div className="mb-4">
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className="bg-primary-500 h-2 rounded-full transition-all duration-1000"
              style={{
                width: `${Math.max(0, Math.min(100,
                  ((pass.expiryTimestamp * 1000 - Date.now()) / (pass.durationSeconds * 1000)) * 100
                ))}%`
              }}
            ></div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="flex space-x-2">
          {!isExpired && (
            <button
              onClick={handleAccess}
              className="btn-primary text-sm px-3 py-1.5 flex items-center space-x-1"
            >
              <Eye className="w-3 h-3" />
              <span>Access</span>
            </button>
          )}
          <Link
            to={`/buy?provider=${pass.providerId}&extend=${pass.tokenId}`}
            className={`${isExpired ? 'btn-primary' : 'btn-outline'} text-sm px-3 py-1.5 flex items-center space-x-1`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isExpired ? 'Renew' : 'Extend'}</span>
          </Link>
        </div>

        <div className="flex space-x-2">
          <Link
            to={`/pass/${pass.tokenId}`}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200"
            title="View details"
          >
            <ExternalLink className="w-4 h-4" />
          </Link>
          <button
            onClick={handleRevoke}
            disabled={isRevoking}
            className="text-gray-400 hover:text-red-500 transition-colors duration-200 disabled:opacity-50"
            title="Revoke pass"
          >
            {isRevoking ? <LoadingSpinner size="sm" /> : <Trash2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Price info */}
      <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
        <div className="text-xs text-gray-500 dark:text-gray-400">
          Value: ${(pass.pricePaid / 1000000).toFixed(2)}
        </div>
      </div>
    </div>
  )
}
