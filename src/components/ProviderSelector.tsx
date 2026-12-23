import React from 'react'
import { Check } from 'lucide-react'
import type { Provider } from '@/types'
import { ProviderLogo } from './ProviderLogo'

interface ProviderSelectorProps {
  providers: Provider[]
  selectedProvider: number | null
  onSelect: (providerId: number) => void
  disabled?: boolean
}

export function ProviderSelector({ providers, selectedProvider, onSelect, disabled = false }: ProviderSelectorProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {providers.map((provider) => (
        <button
          key={provider.id}
          onClick={() => onSelect(provider.id)}
          disabled={disabled && selectedProvider !== provider.id}
          className={`relative p-4 rounded-lg border-2 transition-all duration-200 text-left disabled:opacity-40 disabled:cursor-not-allowed ${
            selectedProvider === provider.id
              ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
              : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-800'
          }`}
        >
          <div className="flex items-center space-x-3">
            <ProviderLogo name={provider.name} logoUrl={provider.logoUrl} />

            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-gray-900 dark:text-white">
                {provider.name}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                ${(provider.hourlyRateUsdc / 1000000).toFixed(2)}/hour
              </p>
            </div>

            {selectedProvider === provider.id && (
              <div className="w-5 h-5 bg-primary-500 rounded-full flex items-center justify-center flex-shrink-0">
                <Check className="w-3 h-3 text-white" />
              </div>
            )}
          </div>
        </button>
      ))}
    </div>
  )
}
