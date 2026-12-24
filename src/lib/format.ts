// Display helpers shared by the pages

// USDC amounts are stored with 6 decimals
export const usd = (units: number) => `$${(units / 1_000_000).toFixed(2)}`

// Ticket serial number, e.g. 42 -> "0042"
export const serial = (tokenId: number) => String(tokenId).padStart(4, '0')

export const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`

// "3 hours", "1 day", "7 days"
export function formatHours(hours: number): string {
  if (hours >= 24 && hours % 24 === 0) {
    const days = hours / 24
    return `${days} ${days === 1 ? 'day' : 'days'}`
  }
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
}

// 02:59:41 under a day, "2d 04h 10m" above
export function formatCountdown(seconds: number): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m`
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds % 60)}`
}

const DESCRIPTIONS: Record<string, string> = {
  chatgpt: 'AI chat and writing',
  spotify: 'Music streaming',
  netflix: 'Movies and shows',
  kindle: 'Ebooks and reading',
}

export const providerDescription = (name?: string) =>
  (name && DESCRIPTIONS[name.toLowerCase()]) || 'Subscription service'

export type TicketTone = 'cream' | 'tomato' | 'pine' | 'mustard'

const NAMED_TONES: Record<string, TicketTone> = {
  chatgpt: 'cream',
  netflix: 'tomato',
  spotify: 'pine',
  kindle: 'mustard',
}
const TONES: TicketTone[] = ['cream', 'tomato', 'pine', 'mustard']

// Each service prints its tickets in its own color
export const ticketTone = (providerId: number, name?: string): TicketTone =>
  (name && NAMED_TONES[name.toLowerCase()]) || TONES[Math.abs(providerId - 1) % TONES.length]
