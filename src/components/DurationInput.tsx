import React from 'react'
import { Minus, Plus } from 'lucide-react'
import type { DurationUnit } from '@/types'

interface DurationInputProps {
  duration: number
  unit: DurationUnit
  onDurationChange: (duration: number) => void
  onUnitChange: (unit: DurationUnit) => void
}

const PRESETS: Record<DurationUnit, number[]> = {
  hours: [1, 3, 6, 12, 24],
  days: [1, 3, 7, 14, 30],
}

export function DurationInput({
  duration,
  unit,
  onDurationChange,
  onUnitChange
}: DurationInputProps) {
  // The contract allows at most 30 days per purchase or extension
  const maxFor = (u: DurationUnit) => (u === 'hours' ? 720 : 30)
  const clamp = (value: number, u: DurationUnit) => Math.min(maxFor(u), Math.max(1, value))

  const changeUnit = (next: DurationUnit) => {
    onUnitChange(next)
    if (duration > maxFor(next)) onDurationChange(maxFor(next))
  }

  const unitWord = unit === 'hours' ? (duration === 1 ? 'hour' : 'hours') : (duration === 1 ? 'day' : 'days')

  return (
    <div className="space-y-6">
      {/* Unit toggle */}
      <div className="inline-flex rounded-full border-[1.5px] border-ink p-1" role="group" aria-label="Duration unit">
        {(['hours', 'days'] as const).map((u) => (
          <button
            key={u}
            onClick={() => changeUnit(u)}
            aria-pressed={unit === u}
            className={`rounded-full px-6 py-2 text-sm font-semibold capitalize transition-colors duration-200 ${
              unit === u ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
            }`}
          >
            {u}
          </button>
        ))}
      </div>

      {/* Amount with steppers */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => onDurationChange(clamp(duration - 1, unit))}
          disabled={duration <= 1}
          className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-full border-[1.5px] border-ink transition-colors duration-200 enabled:hover:bg-ink enabled:hover:text-paper disabled:opacity-30"
          aria-label="Less time"
        >
          <Minus className="h-5 w-5" />
        </button>
        <input
          type="number"
          min="1"
          max={maxFor(unit)}
          value={duration}
          onChange={(e) => onDurationChange(clamp(parseInt(e.target.value) || 1, unit))}
          className="input w-28 py-2 text-center font-display text-4xl font-medium"
          aria-label={`Number of ${unit}`}
        />
        <button
          onClick={() => onDurationChange(clamp(duration + 1, unit))}
          disabled={duration >= maxFor(unit)}
          className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-full border-[1.5px] border-ink transition-colors duration-200 enabled:hover:bg-ink enabled:hover:text-paper disabled:opacity-30"
          aria-label="More time"
        >
          <Plus className="h-5 w-5" />
        </button>
        <span className="ml-1 font-display text-3xl italic text-muted">{unitWord}</span>
      </div>

      {/* Quick presets */}
      <div className="flex flex-wrap gap-2">
        {PRESETS[unit].map((preset) => (
          <button
            key={preset}
            onClick={() => onDurationChange(preset)}
            className={`rounded-full border-[1.5px] px-4 py-1.5 text-sm font-semibold transition-colors duration-200 ${
              duration === preset
                ? 'border-accent bg-accent text-white'
                : 'border-line text-ink hover:border-ink'
            }`}
          >
            {preset}{unit === 'hours' ? 'h' : 'd'}
          </button>
        ))}
      </div>
    </div>
  )
}
