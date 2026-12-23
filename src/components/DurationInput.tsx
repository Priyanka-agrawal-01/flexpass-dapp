import React from 'react'
import { Clock, Calendar } from 'lucide-react'
import type { DurationUnit } from '@/types'

interface DurationInputProps {
  duration: number
  unit: DurationUnit
  onDurationChange: (duration: number) => void
  onUnitChange: (unit: DurationUnit) => void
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

  return (
    <div className="space-y-3">
      {/* Unit Toggle */}
      <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
        <button
          onClick={() => changeUnit('hours')}
          className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-md text-sm font-medium transition-colors duration-200 ${
            unit === 'hours'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Hours</span>
        </button>
        <button
          onClick={() => changeUnit('days')}
          className={`flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-md text-sm font-medium transition-colors duration-200 ${
            unit === 'days'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Days</span>
        </button>
      </div>

      {/* Duration Input */}
      <div className="flex items-center space-x-3">
        <div className="flex-1">
          <input
            type="number"
            min="1"
            max={maxFor(unit)}
            value={duration}
            onChange={(e) => onDurationChange(clamp(parseInt(e.target.value) || 1, unit))}
            className="input text-lg font-semibold text-center"
            placeholder="1"
          />
        </div>
        <span className="text-gray-600 dark:text-gray-400 font-medium">
          {unit === 'hours' ? (duration === 1 ? 'hour' : 'hours') : (duration === 1 ? 'day' : 'days')}
        </span>
      </div>

      {/* Quick presets */}
      <div className="flex flex-wrap gap-2">
        {unit === 'hours' ? (
          <>
            {[1, 3, 6, 12, 24].map((preset) => (
              <button
                key={preset}
                onClick={() => onDurationChange(preset)}
                className={`px-3 py-1 text-sm rounded-md transition-colors duration-200 ${
                  duration === preset
                    ? 'bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                {preset}h
              </button>
            ))}
          </>
        ) : (
          <>
            {[1, 3, 7, 14, 30].map((preset) => (
              <button
                key={preset}
                onClick={() => onDurationChange(preset)}
                className={`px-3 py-1 text-sm rounded-md transition-colors duration-200 ${
                  duration === preset
                    ? 'bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                {preset}d
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
