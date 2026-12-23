import React, { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Clock, ExternalLink, RotateCcw, Trash2, Eye, Copy, Check } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { useWallet } from '@/hooks/useWallet'
import { usePass } from '@/hooks/usePasses'
import { useProviders } from '@/hooks/useProviders'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { ProviderLogo } from '@/components/ProviderLogo'
import { ContractNotConfigured } from '@/pages/Dashboard'
import { BLOCK_EXPLORER_URL, FLEXPASS_ADDRESS } from '@/config/constants'
import { errorMessage, revokePass } from '@/lib/flexPass'

export function PassDetail() {
  const { tokenId: tokenIdParam } = useParams<{ tokenId: string }>()
  const tokenId = Number(tokenIdParam)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { address } = useWallet()
  const { pass, isLoading, error } = usePass(tokenId)
  const { getProvider } = useProviders()
  const [timeLeft, setTimeLeft] = useState<string>('')
  const [isExpired, setIsExpired] = useState(false)
  const [copied, setCopied] = useState(false)
  const [isRevoking, setIsRevoking] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Update countdown
  useEffect(() => {
    if (!pass) return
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
  }, [pass])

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
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (error || !pass) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold text-red-600 dark:text-red-400 mb-2">
          Pass Not Found
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mb-4 break-words">
          {error ?? `FlexPass #${tokenIdParam} does not exist.`}
        </p>
        <Link to="/dashboard" className="btn-primary">
          Back to My Passes
        </Link>
      </div>
    )
  }

  const statusLabel = isRevoked ? 'Revoked' : isExpired ? 'Expired' : 'Active'
  const isInactive = isRevoked || isExpired

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <Link
          to="/dashboard"
          className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            FlexPass #{tokenId}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {provider?.name} Subscription Pass
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="card space-y-6">
        {/* Provider Info */}
        <div className="flex items-center space-x-4">
          <ProviderLogo name={provider?.name} logoUrl={provider?.logoUrl} size="lg" />
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              {provider?.name || 'Unknown Provider'}
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              ${((provider?.hourlyRateUsdc || 0) / 1000000).toFixed(2)}/hour
            </p>
          </div>
          <div className={`w-4 h-4 rounded-full ${
            isInactive ? 'bg-red-500' : 'bg-green-500 animate-pulse-slow'
          }`}></div>
        </div>

        {/* Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-gray-50 dark:bg-gray-900/40 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Status
              </span>
            </div>
            <p className={`text-lg font-semibold ${
              isInactive ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'
            }`}>
              {statusLabel}
            </p>
            {!isRevoked && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {timeLeft}
              </p>
            )}
          </div>

          <div className="bg-gray-50 dark:bg-gray-900/40 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Token ID
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <p className="text-lg font-semibold text-gray-900 dark:text-white font-mono">
                #{tokenId}
              </p>
              <button
                onClick={copyTokenId}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-green-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        {!isInactive && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
              <span>Time Remaining</span>
              <span>{timeLeft}</span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
              <div
                className="bg-primary-500 h-3 rounded-full transition-all duration-1000"
                style={{
                  width: `${Math.max(0, Math.min(100,
                    ((pass.expiryTimestamp * 1000 - Date.now()) / (pass.durationSeconds * 1000)) * 100
                  ))}%`
                }}
              ></div>
            </div>
          </div>
        )}

        {/* Metadata */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Pass Details
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600 dark:text-gray-400">Purchased:</span>
              <p className="font-medium text-gray-900 dark:text-white">
                {new Date(pass.purchaseTimestamp * 1000).toLocaleString()}
              </p>
            </div>

            <div>
              <span className="text-gray-600 dark:text-gray-400">Expires:</span>
              <p className="font-medium text-gray-900 dark:text-white">
                {new Date(pass.expiryTimestamp * 1000).toLocaleString()}
              </p>
            </div>

            <div>
              <span className="text-gray-600 dark:text-gray-400">Total duration:</span>
              <p className="font-medium text-gray-900 dark:text-white">
                {Math.round(pass.durationSeconds / 3600)} hours
              </p>
            </div>

            <div>
              <span className="text-gray-600 dark:text-gray-400">Value:</span>
              <p className="font-medium text-gray-900 dark:text-white">
                ${(pass.pricePaid / 1000000).toFixed(2)}
              </p>
            </div>

            <div className="md:col-span-2">
              <span className="text-gray-600 dark:text-gray-400">Owner:</span>
              <p className="font-mono text-gray-900 dark:text-white break-all">
                {pass.owner ?? 'None (revoked)'}{isOwner && ' (you)'}
              </p>
            </div>
          </div>

          {BLOCK_EXPLORER_URL && !isRevoked && (
            <a
              href={`${BLOCK_EXPLORER_URL}/token/${FLEXPASS_ADDRESS}?a=${tokenId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-2 text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
            >
              <span>View NFT on Block Explorer</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>

        {actionError && (
          <p className="text-sm text-red-600 dark:text-red-400 break-words">{actionError}</p>
        )}

        {/* Actions */}
        {isOwner && (
          <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            {!isExpired && (
              <button
                onClick={handleAccess}
                className="btn-primary flex items-center space-x-2"
              >
                <Eye className="w-4 h-4" />
                <span>Access Service</span>
              </button>
            )}
            <Link
              to={`/buy?provider=${pass.providerId}&extend=${tokenId}`}
              className={`${isExpired ? 'btn-primary' : 'btn-outline'} flex items-center space-x-2`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isExpired ? 'Renew Pass' : 'Extend Pass'}</span>
            </Link>

            <button
              onClick={handleRevoke}
              disabled={isRevoking}
              className="btn-outline text-red-600 dark:text-red-400 border-red-300 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center space-x-2"
            >
              {isRevoking ? <LoadingSpinner size="sm" /> : <Trash2 className="w-4 h-4" />}
              <span>Revoke Pass</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
