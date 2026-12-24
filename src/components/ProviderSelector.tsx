import React from 'react'
import { Check } from 'lucide-react'
import type { Provider } from '@/types'
import { usd } from '@/lib/format'
import { ProviderLogo } from './ProviderLogo'

interface ProviderSelectorProps {
  providers: Provider[]
  selectedProvider: number | null
  onSelect: (providerId: number) => void
  disabled?: boolean
}

export function ProviderSelector({ providers, selectedProvider, onSelect, disabled = false }: ProviderSelectorProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {providers.map((provider) => {
        const selected = selectedProvider === provider.id
        return (
          <button
            key={provider.id}
            onClick={() => onSelect(provider.id)}
            disabled={disabled && !selected}
            aria-pressed={selected}
            className={`flex items-center gap-4 rounded-2xl border-[1.5px] bg-card p-4 text-left transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
              selected
                ? '-translate-x-0.5 -translate-y-0.5 border-ink shadow-[4px_4px_0_rgb(var(--ink))]'
                : 'border-line enabled:hover:border-ink'
            }`}
          >
            <ProviderLogo name={provider.name} logoUrl={provider.logoUrl} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-xl font-medium leading-tight">{provider.name}</div>
              <div className="text-sm text-muted">{usd(provider.hourlyRateUsdc)} per hour</div>
            </div>
            {selected && (
              <span className="grid h-7 w-7 flex-shrink-0 place-items-center rounded-full bg-accent text-white">
                <Check className="h-4 w-4" />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
