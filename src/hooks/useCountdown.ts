import { useEffect, useState } from 'react'
import { formatCountdown } from '@/lib/format'

// Seconds left until a Unix timestamp (in seconds), updated every second
export function useCountdown(expiryTimestamp: number | undefined) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!expiryTimestamp) return
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [expiryTimestamp])

  const secondsLeft = expiryTimestamp ? Math.max(0, Math.ceil(expiryTimestamp - now / 1000)) : 0

  return {
    secondsLeft,
    isExpired: !!expiryTimestamp && secondsLeft === 0,
    label: formatCountdown(secondsLeft),
  }
}
