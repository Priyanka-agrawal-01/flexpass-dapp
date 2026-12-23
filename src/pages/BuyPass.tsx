import React, { useState, useEffect } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { ProviderSelector } from '@/components/ProviderSelector'
import { DurationInput } from '@/components/DurationInput'
import { PriceDisplay } from '@/components/PriceDisplay'
import { CheckoutModal } from '@/components/CheckoutModal'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { useProviders } from '@/hooks/useProviders'
import type { DurationUnit, PricingCalculation } from '@/types'

export function BuyPass() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { activeProviders, getProvider, isLoading, error } = useProviders()

  const extendParam = Number(searchParams.get('extend'))
  const extendTokenId = Number.isSafeInteger(extendParam) && extendParam > 0 ? extendParam : undefined

  const [selectedProvider, setSelectedProvider] = useState<number | null>(null)
  const [duration, setDuration] = useState(1)
  const [unit, setUnit] = useState<DurationUnit>('hours')
  const [showCheckout, setShowCheckout] = useState(false)

  // Pre-select provider from URL params
  useEffect(() => {
    const providerId = Number(searchParams.get('provider'))
    if (providerId > 0) {
      setSelectedProvider(providerId)
    }
  }, [searchParams])

  const provider = selectedProvider ? getProvider(selectedProvider) : undefined
  const durationSeconds = unit === 'hours' ? duration * 3600 : duration * 86400
  // Same as FlexPass.calculatePrice: every started hour is billed
  const pricing: PricingCalculation | null = provider && duration > 0 ? {
    duration,
    unit,
    durationSeconds,
    priceUsdc: (provider.hourlyRateUsdc * Math.ceil(durationSeconds / 3600) / 1000000).toFixed(2),
    hourlyRate: provider.hourlyRateUsdc / 1000000,
  } : null

  const handleCheckoutSuccess = (tokenId: number) => {
    setShowCheckout(false)
    navigate(`/pass/${tokenId}`)
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        {extendTokenId && (
          <Link
            to={`/pass/${extendTokenId}`}
            className="inline-flex items-center space-x-1 text-sm text-primary-600 dark:text-primary-400 mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to pass #{extendTokenId}</span>
          </Link>
        )}
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          {extendTokenId ? `Extend Pass #${extendTokenId}` : 'Buy FlexPass'}
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          {extendTokenId
            ? 'Choose how much time to add. Expired passes restart from now.'
            : 'Choose a provider and duration for your subscription pass'}
        </p>
      </div>

      {/* Main form */}
      <div className="card space-y-6">
        {/* Provider Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            {extendTokenId ? 'Provider' : 'Select Provider'}
          </label>
          {isLoading ? (
            <div className="flex justify-center py-6">
              <LoadingSpinner />
            </div>
          ) : error ? (
            <p className="text-sm text-red-600 dark:text-red-400 break-words">
              Could not load providers: {error}
            </p>
          ) : (
            <ProviderSelector
              providers={activeProviders}
              selectedProvider={selectedProvider}
              onSelect={setSelectedProvider}
              disabled={!!extendTokenId}
            />
          )}
        </div>

        {/* Duration Input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            {extendTokenId ? 'Time to add' : 'Duration'}
          </label>
          <DurationInput
            duration={duration}
            unit={unit}
            onDurationChange={setDuration}
            onUnitChange={setUnit}
          />
        </div>

        {/* Price Display */}
        {pricing && (
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              Price Breakdown
            </label>
            <PriceDisplay pricing={pricing} />
          </div>
        )}

        {/* Purchase Button */}
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setShowCheckout(true)}
            disabled={!pricing}
            className="w-full btn-primary py-3 text-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {pricing
              ? `${extendTokenId ? 'Extend' : 'Purchase'} for $${pricing.priceUsdc}`
              : 'Select Provider & Duration'}
          </button>

          {pricing && (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center mt-2">
              {extendTokenId
                ? 'Extensions are paid in USDC from the wallet that holds the pass'
                : 'Pay with USDC from your wallet, or by card, UPI or netbanking with Razorpay. No crypto wallet needed for Razorpay.'}
            </p>
          )}
        </div>
      </div>

      {/* Checkout Modal */}
      {showCheckout && selectedProvider && pricing && (
        <CheckoutModal
          isOpen={showCheckout}
          onClose={() => setShowCheckout(false)}
          onSuccess={handleCheckoutSuccess}
          providerId={selectedProvider}
          pricing={pricing}
          extendTokenId={extendTokenId}
        />
      )}
    </div>
  )
}
