import React from 'react'
import { Calculator, Clock, DollarSign } from 'lucide-react'
import type { PricingCalculation } from '@/types'

interface PriceDisplayProps {
  pricing: PricingCalculation
}

export function PriceDisplay({ pricing }: PriceDisplayProps) {
  const totalHours = Math.ceil(pricing.durationSeconds / 3600)
  
  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-3">
      {/* Duration breakdown */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-400">
          <Clock className="w-4 h-4" />
          <span>Duration</span>
        </div>
        <span className="font-medium text-gray-900 dark:text-white">
          {pricing.duration} {pricing.unit} ({totalHours} hours)
        </span>
      </div>

      {/* Rate breakdown */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-400">
          <Calculator className="w-4 h-4" />
          <span>Hourly Rate</span>
        </div>
        <span className="font-medium text-gray-900 dark:text-white">
          ${pricing.hourlyRate.toFixed(2)} USDC
        </span>
      </div>

      {/* Calculation */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-400">
          <span>Calculation</span>
        </div>
        <span className="font-mono text-gray-900 dark:text-white">
          {totalHours} × ${pricing.hourlyRate.toFixed(2)}
        </span>
      </div>

      {/* Divider */}
      <div className="border-t border-gray-200 dark:border-gray-700"></div>

      {/* Total */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2 text-gray-900 dark:text-white font-medium">
          <DollarSign className="w-5 h-5" />
          <span>Total Price</span>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-primary-600 dark:text-primary-400">
            ${pricing.priceUsdc}
          </div>
          <div className="text-sm text-gray-500 dark:text-gray-400">
            USDC
          </div>
        </div>
      </div>

      {/* Note about rounding */}
      {pricing.durationSeconds % 3600 !== 0 && (
        <div className="text-xs text-gray-500 dark:text-gray-400 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded p-2">
          <strong>Note:</strong> Pricing is rounded up to the nearest hour for billing purposes.
        </div>
      )}
    </div>
  )
}
