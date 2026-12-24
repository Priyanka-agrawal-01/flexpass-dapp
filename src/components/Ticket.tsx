import React from 'react'
import type { TicketTone } from '@/lib/format'

// Tickets keep their printed colors in light and dark mode, like a real ticket would
const TONE_CLASSES: Record<TicketTone, string> = {
  cream: 'bg-cream text-[#1b1814]',
  tomato: 'bg-[#ff5a36] text-cream',
  pine: 'bg-pine text-cream',
  mustard: 'bg-[#f2b234] text-[#1b1814]',
}

// Stamp color that reads well on each ticket color
export const STAMP_CLASSES: Record<TicketTone, string> = {
  cream: 'text-pine',
  tomato: 'text-cream',
  pine: 'text-[#f2b234]',
  mustard: 'text-pine',
}

interface TicketProps {
  tone?: TicketTone
  serial: string
  faded?: boolean
  size?: 'md' | 'lg'
  className?: string
  children: React.ReactNode
}

// An admission ticket: main part on the left, tear-off stub with serial and barcode on the right
export function Ticket({ tone = 'cream', serial, faded = false, size = 'md', className = '', children }: TicketProps) {
  return (
    <div className={`ticket ${TONE_CLASSES[tone]} ${faded ? 'opacity-70 grayscale' : ''} ${size === 'lg' ? 'min-h-[260px]' : 'min-h-[210px]'} ${className}`}>
      <div className={`ticket-main ${size === 'lg' ? 'p-7 sm:p-8' : 'p-5 sm:p-6'}`}>{children}</div>
      <div className="ticket-stub px-2 py-5" aria-hidden="true">
        <span className="rotate-180 font-mono text-xs tracking-[0.2em] opacity-70 [writing-mode:vertical-rl]">
          Nº {serial}
        </span>
        <span className={`barcode opacity-85 ${size === 'lg' ? 'h-24 w-12' : 'h-16 w-10'}`} />
      </div>
    </div>
  )
}

// Thin bar showing how much of the pass is left
export function TicketProgress({ percent }: { percent: number }) {
  return (
    <div className="h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,currentColor_18%,transparent)]">
      <div
        className="h-full rounded-full bg-current transition-[width] duration-1000 ease-linear"
        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  )
}
