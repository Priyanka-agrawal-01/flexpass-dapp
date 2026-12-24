import React from 'react'
import type { PricingCalculation } from '@/types'

interface PriceDisplayProps {
  pricing: PricingCalculation
}

// The price breakdown, printed as a receipt
export function PriceDisplay({ pricing }: PriceDisplayProps) {
  const totalHours = Math.ceil(pricing.durationSeconds / 3600)

  return (
    <div className="ticket-shadow">
      <div className="receipt">
        <span className="label">Receipt</span>
        <div className="receipt-row">
          <span className="text-muted">Duration</span>
          <span>
            {pricing.duration} {pricing.duration === 1 ? pricing.unit.slice(0, -1) : pricing.unit}
            {pricing.unit === 'days' && ` (${totalHours} h)`}
          </span>
        </div>
        <div className="receipt-row">
          <span className="text-muted">Rate</span>
          <span>{pricing.hourlyRate.toFixed(2)} USDC/h</span>
        </div>
        <div className="receipt-row">
          <span className="text-muted">Calculation</span>
          <span>{totalHours} × {pricing.hourlyRate.toFixed(2)}</span>
        </div>

        <div className="my-4 border-t-[1.5px] border-dashed border-ink/40" />

        <div className="flex items-end justify-between gap-4">
          <span className="font-semibold">Total</span>
          <span className="text-right">
            <span className="block font-display text-4xl font-bold leading-none">${pricing.priceUsdc}</span>
            <span className="font-mono text-xs text-muted">USDC</span>
          </span>
        </div>

        {pricing.durationSeconds % 3600 !== 0 && (
          <p className="mt-4 text-xs text-muted">Billed per started hour, so this is rounded up.</p>
        )}
      </div>
    </div>
  )
}
