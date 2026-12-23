// Razorpay checkout: the payment API (server/) creates the order and mints the pass;
// the browser only opens Razorpay's checkout window in between
const API_URL = import.meta.env.VITE_API_URL ?? ''
const CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js'

export interface RazorpayOrder {
  keyId: string
  orderId: string
  amount: number // smallest currency unit (paise)
  currency: string
}

export interface RazorpayPaymentResult {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

export interface IssuedPass {
  tokenId: string
  txHash?: string
}

interface RazorpayCheckoutOptions {
  key: string
  amount: number
  currency: string
  order_id: string
  name: string
  description: string
  handler: (result: RazorpayPaymentResult) => void
  modal: { ondismiss: () => void }
  theme: { color: string }
}

interface RazorpayCheckout {
  open: () => void
  on: (event: 'payment.failed', callback: (response: { error: { description: string } }) => void) => void
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckout
  }
}

let scriptPromise: Promise<void> | null = null

export function loadRazorpayCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = CHECKOUT_SCRIPT_URL
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      script.remove()
      reject(new Error('Could not load Razorpay checkout. Check your connection and try again.'))
    }
    document.body.appendChild(script)
  })
  return scriptPromise
}

const SERVER_UNREACHABLE = import.meta.env.DEV
  ? 'Razorpay checkout is off. Add your Razorpay test keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) to .env.local and restart "npm run dev".'
  : 'Card and UPI payments are unavailable right now. Please try again later.'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, init)
  } catch {
    throw new Error(SERVER_UNREACHABLE)
  }
  const data = await response.json().catch(() => null)
  // No JSON body means the request never reached the payment server (e.g. the dev proxy's target is down)
  if (!data) throw new Error(SERVER_UNREACHABLE)
  if (!response.ok) throw new Error(data.error ?? `Payment service error (${response.status})`)
  return data as T
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// Resolves when the payment server is up; rejects with a readable reason otherwise
export function checkRazorpayAvailable() {
  return request<{ ok: true }>('/api/razorpay/status')
}

export function createRazorpayOrder(params: { providerId: number; durationSeconds: number; walletAddress: string }) {
  return postJson<RazorpayOrder>('/api/razorpay/order', params)
}

export function verifyRazorpayPayment(result: RazorpayPaymentResult) {
  return postJson<IssuedPass>('/api/razorpay/verify', result)
}

// Resolves with the signed payment, or null if the buyer closes checkout without paying.
// A failed attempt keeps checkout open for a retry, so failures only reject on close.
export async function payWithRazorpay(order: RazorpayOrder, description: string): Promise<RazorpayPaymentResult | null> {
  await loadRazorpayCheckout()
  const Razorpay = window.Razorpay
  if (!Razorpay) throw new Error('Razorpay checkout did not load')

  return new Promise((resolve, reject) => {
    let lastFailure: string | null = null
    const checkout = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.orderId,
      name: 'FlexPass',
      description,
      handler: resolve,
      modal: {
        ondismiss: () => (lastFailure ? reject(new Error(lastFailure)) : resolve(null)),
      },
      theme: { color: '#3b82f6' },
    })
    checkout.on('payment.failed', (response) => {
      lastFailure = response.error.description
    })
    checkout.open()
  })
}

export function formatMinorUnits(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount / 100)
}
