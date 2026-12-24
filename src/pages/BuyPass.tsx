import React, { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ProviderSelector } from '@/components/ProviderSelector'
import { DurationInput } from '@/components/DurationInput'
import { PriceDisplay } from '@/components/PriceDisplay'
import { CheckoutModal } from '@/components/CheckoutModal'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { PageHeader } from '@/components/PageHeader'
import { STAMP_CLASSES, Ticket } from '@/components/Ticket'
import { useProviders } from '@/hooks/useProviders'
import { formatHours, providerDescription, serial, ticketTone } from '@/lib/format'
import type { DurationUnit, PricingCalculation } from '@/types'

function StepHeading({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <h2 className="mb-5 flex items-baseline gap-3">
      <span className="font-display text-3xl italic leading-none text-accent">{n}</span>
      <span className="font-display text-2xl tracking-[-0.01em]">{children}</span>
    </h2>
  )
}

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

  const previewTone = provider ? ticketTone(provider.id, provider.name) : 'cream'

  return (
    <div className="space-y-12">
      <PageHeader
        back={extendTokenId ? { to: `/pass/${extendTokenId}`, label: `Back to pass Nº ${serial(extendTokenId)}` } : undefined}
        kicker={extendTokenId ? 'Extension' : 'Box office'}
        title={extendTokenId ? <>Add <em>more time.</em></> : <>Get your <em>pass.</em></>}
        description={extendTokenId
          ? 'Choose how much time to add. An expired pass restarts from now.'
          : 'Pick a service and how long you need it. You pay for exactly that time.'}
      />

      <div className="grid items-start gap-12 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-12">
          <section>
            <StepHeading n="i.">{extendTokenId ? 'Service' : 'Pick a service'}</StepHeading>
            {isLoading ? (
              <div className="flex justify-center py-8 text-accent">
                <LoadingSpinner />
              </div>
            ) : error ? (
              <p className="notice-error break-words">Could not load services: {error}</p>
            ) : (
              <ProviderSelector
                providers={activeProviders}
                selectedProvider={selectedProvider}
                onSelect={setSelectedProvider}
                disabled={!!extendTokenId}
              />
            )}
          </section>

          <section>
            <StepHeading n="ii.">{extendTokenId ? 'Time to add' : 'Choose the time'}</StepHeading>
            <DurationInput
              duration={duration}
              unit={unit}
              onDurationChange={setDuration}
              onUnitChange={setUnit}
            />
          </section>
        </div>

        <aside className="space-y-8 lg:sticky lg:top-8">
          <StepHeading n="iii.">Your ticket</StepHeading>

          {/* Live preview of the pass being bought */}
          <div className="ticket-shadow">
            <Ticket tone={previewTone} serial={extendTokenId ? serial(extendTokenId) : '----'} faded={!provider}>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-70">
                {extendTokenId ? 'Adds' : 'Admit one'} · {formatHours(Math.ceil(durationSeconds / 3600))}
              </span>
              <span className="mt-2 truncate font-display text-[34px] font-bold leading-none tracking-[-0.02em]">
                {provider?.name ?? 'Pick a service'}
              </span>
              <span className="mt-1 text-[13px] opacity-75">
                {provider ? providerDescription(provider.name) : 'Your ticket appears here'}
              </span>
              <div className="mt-auto flex items-end justify-between gap-3 pt-6">
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.2em] opacity-60">Price</span>
                  <span className="font-mono text-2xl font-bold tracking-[-0.02em]">
                    {pricing ? `$${pricing.priceUsdc}` : '$—'}
                  </span>
                </div>
                <span className={`stamp ${STAMP_CLASSES[previewTone]}`}>Preview</span>
              </div>
            </Ticket>
          </div>

          {pricing && <PriceDisplay pricing={pricing} />}

          <div>
            <button
              onClick={() => setShowCheckout(true)}
              disabled={!pricing}
              className="btn-primary btn-lg w-full"
            >
              {pricing
                ? <>{extendTokenId ? 'Extend' : 'Buy'} for ${pricing.priceUsdc} <ArrowRight className="h-5 w-5" /></>
                : 'Pick a service to continue'}
            </button>
            <p className="mt-3 text-center text-sm text-muted">
              {extendTokenId
                ? 'Extensions are paid in USDC from the wallet that holds the pass.'
                : 'Pay with USDC from your wallet, or by card, UPI or netbanking with Razorpay. No crypto wallet needed for Razorpay.'}
            </p>
          </div>
        </aside>
      </div>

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
