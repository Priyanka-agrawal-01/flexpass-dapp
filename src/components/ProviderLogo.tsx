import React, { useState } from 'react'

interface ProviderLogoProps {
  name?: string
  logoUrl?: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZES = {
  sm: { box: 'w-8 h-8 rounded-lg', img: 'w-5 h-5', text: 'text-xs' },
  md: { box: 'w-10 h-10 rounded-lg', img: 'w-6 h-6', text: 'text-sm' },
  lg: { box: 'w-16 h-16 rounded-xl', img: 'w-10 h-10', text: 'text-xl' },
}

// Provider logo that falls back to the provider's initial when the image is missing or fails to load
export function ProviderLogo({ name, logoUrl, size = 'md' }: ProviderLogoProps) {
  const [failed, setFailed] = useState(false)
  const classes = SIZES[size]

  return (
    <div className={`${classes.box} bg-gray-100 dark:bg-gray-700 flex items-center justify-center overflow-hidden flex-shrink-0`}>
      {logoUrl && !failed ? (
        <img
          src={logoUrl}
          alt={name ?? ''}
          className={`${classes.img} object-contain`}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={`${classes.text} font-bold text-gray-600 dark:text-gray-300`}>
          {name?.charAt(0) || '?'}
        </span>
      )}
    </div>
  )
}
