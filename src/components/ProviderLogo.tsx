import React, { useState } from 'react'

interface ProviderLogoProps {
  name?: string
  logoUrl?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZES = {
  sm: { box: 'w-8 h-8', img: 'w-4 h-4', text: 'text-sm' },
  md: { box: 'w-11 h-11', img: 'w-6 h-6', text: 'text-lg' },
  lg: { box: 'w-16 h-16', img: 'w-9 h-9', text: 'text-2xl' },
}

// Provider logo on a cream disc; falls back to the provider's initial when the image is missing or fails to load
export function ProviderLogo({ name, logoUrl, size = 'md', className = '' }: ProviderLogoProps) {
  const [failed, setFailed] = useState(false)
  const classes = SIZES[size]

  return (
    <div className={`${classes.box} flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[#1b1814]/15 bg-cream ${className}`}>
      {logoUrl && !failed ? (
        <img
          src={logoUrl}
          alt={name ?? ''}
          className={`${classes.img} object-contain`}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={`${classes.text} font-display font-bold text-[#1b1814]`}>
          {name?.charAt(0) || '?'}
        </span>
      )}
    </div>
  )
}
