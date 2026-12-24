import React, { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { X, Check, AlertCircle, ExternalLink, Wallet, CreditCard, Info } from 'lucide-react'
import { formatUnits } from 'viem'
import { LoadingSpinner } from './LoadingSpinner'
import { ProviderLogo } from './ProviderLogo'
import { useWallet } from '@/hooks/useWallet'
import { useProviders } from '@/hooks/useProviders'
import { BLOCK_EXPLORER_URL, FLEXPASS_ADDRESS, USDC_DECIMALS } from '@/config/constants'
import { approveUsdcIfNeeded, buyPassWithUsdc, errorMessage, extendPassWithUsdc } from '@/lib/flexPass'
import { checkRazorpayAvailable, createRazorpayOrder, formatMinorUnits, payWithRazorpay, verifyRazorpayPayment } from '@/lib/razorpay'
import { serial } from '@/lib/format'
import type { PricingCalculation } from '@/types'

interface CheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (tokenId: number) => void
  providerId: number
  pricing: PricingCalculation
  extendTokenId?: number
}

type PaymentMethod = 'usdc' | 'razorpay'

// 'review' is before the buyer starts; USDC goes approve -> purchase, Razorpay goes pay -> mint
type CheckoutStep = 'review' | 'approve' | 'purchase' | 'pay' | 'mint' | 'success' | 'error'

type StepState = 'idle' | 'active' | 'done'

function stepState(step: CheckoutStep, activeOn: CheckoutStep, doneOn: CheckoutStep[]): StepState {
  if (step === activeOn) return 'active'
  return doneOn.includes(step) ? 'done' : 'idle'
}

interface StepRowProps {
  number: number
  state: StepState
  title: string
  description: string
}

function StepRow({ number, state, title, description }: StepRowProps) {
  return (
    <div className={`flex items-center gap-4 rounded-2xl border-[1.5px] p-3.5 transition-colors duration-300 ${
      state === 'active' ? 'border-accent bg-accent/5' :
      state === 'done' ? 'border-forest/50 bg-forest/5' :
      'border-line'
    }`}>
      <div className={`grid h-8 w-8 flex-shrink-0 place-items-center rounded-full border-[1.5px] ${
        state === 'active' ? 'border-accent bg-accent text-white' :
        state === 'done' ? 'border-forest bg-forest text-paper' :
        'border-line text-muted'
      }`}>
        {state === 'active' ? (
          <LoadingSpinner size="sm" />
        ) : state === 'done' ? (
          <Check className="h-4 w-4" />
        ) : (
          <span className="font-display text-sm font-bold">{number}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
    </div>
  )
}

export function CheckoutModal({
  isOpen,
  onClose,
  onSuccess,
  providerId,
  pricing,
  extendTokenId,
}: CheckoutModalProps) {
  const queryClient = useQueryClient()
  const { address, isConnected, usdcBalanceRaw, connectGuest, refetchBalance } = useWallet()
  const { getProvider } = useProviders()
  const [chosenMethod, setChosenMethod] = useState<PaymentMethod | null>(null)
  const [step, setStep] = useState<CheckoutStep>('review')
  const [txHash, setTxHash] = useState<string>('')
  const [tokenId, setTokenId] = useState<number>(0)
  const [error, setError] = useState<string>('')
  const [razorpayTotal, setRazorpayTotal] = useState<string | null>(null)
  const [razorpayProblem, setRazorpayProblem] = useState<string | null>(null)

  const provider = getProvider(providerId)
  const priceUnits = BigInt(provider?.hourlyRateUsdc ?? 0) * BigInt(Math.ceil(pricing.durationSeconds / 3600))

  useEffect(() => {
    if (!isOpen || extendTokenId) return
    checkRazorpayAvailable()
      .then(() => setRazorpayProblem(null))
      .catch((err) => setRazorpayProblem(errorMessage(err)))
  }, [isOpen, extendTokenId])

  if (!isOpen) return null

  const usdcProblem =
    !FLEXPASS_ADDRESS ? 'The FlexPass contract is not configured' :
    !isConnected ? 'Connect a crypto wallet to pay with USDC' :
    usdcBalanceRaw < priceUnits ? `Not enough USDC (you have ${Number(formatUnits(usdcBalanceRaw, USDC_DECIMALS)).toFixed(2)})` :
    null
  const razorpayUnavailable = extendTokenId ? 'Extensions are paid in USDC' : razorpayProblem

  // Extensions are USDC-only; otherwise default to whichever method can be used
  const method: PaymentMethod = extendTokenId ? 'usdc' : chosenMethod ?? (usdcProblem ? 'razorpay' : 'usdc')

  const paymentMethods = [
    { id: 'usdc' as const, label: 'USDC', hint: 'From your crypto wallet', icon: Wallet, problem: usdcProblem },
    { id: 'razorpay' as const, label: 'Razorpay', hint: 'Card, UPI, netbanking', icon: CreditCard, problem: razorpayUnavailable },
  ]

  const finish = (result: { tokenId: number; txHash?: string }) => {
    setTokenId(result.tokenId)
    setTxHash(result.txHash ?? '')
    setStep('success')
    refetchBalance()
    queryClient.invalidateQueries(['passes'])
    queryClient.invalidateQueries(['pass', result.tokenId])
  }

  const handleUsdc = async () => {
    try {
      if (!address) throw new Error('Connect a crypto wallet to pay with USDC')
      setStep('approve')
      await approveUsdcIfNeeded(address, priceUnits)

      setStep('purchase')
      finish(extendTokenId
        ? await extendPassWithUsdc(extendTokenId, pricing.durationSeconds)
        : await buyPassWithUsdc(address, providerId, pricing.durationSeconds))
    } catch (err) {
      setError(errorMessage(err, 'Transaction failed'))
      setStep('error')
    }
  }

  const handleRazorpay = async () => {
    try {
      setStep('pay')
      // Buyers without a crypto wallet get a guest account to hold the pass
      const walletAddress = address ?? await connectGuest()

      const order = await createRazorpayOrder({
        providerId,
        durationSeconds: pricing.durationSeconds,
        walletAddress,
      })
      setRazorpayTotal(formatMinorUnits(order.amount, order.currency))

      const payment = await payWithRazorpay(order, `${provider?.name ?? 'FlexPass'} pass, ${pricing.duration} ${pricing.unit}`)
      if (!payment) {
        setStep('review')
        return
      }

      setStep('mint')
      const issued = await verifyRazorpayPayment(payment)
      finish({ tokenId: Number(issued.tokenId), txHash: issued.txHash })
    } catch (err) {
      setError(errorMessage(err, 'Payment failed'))
      setStep('error')
    }
  }

  const handleSuccess = () => {
    onSuccess(tokenId)
    onClose()
  }

  const handleRetry = () => {
    setStep('review')
    setError('')
    setTxHash('')
    setTokenId(0)
  }

  const busy = step === 'approve' || step === 'purchase' || step === 'pay' || step === 'mint'
  const selected = paymentMethods.find((m) => m.id === method)!

  return (
    <div className="modal-overlay" onClick={busy ? undefined : onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="label mb-1">Checkout</span>
            <h2 className="font-display text-3xl font-medium tracking-[-0.02em]">
              {extendTokenId ? <>Extend pass <em className="text-accent">Nº {serial(extendTokenId)}</em></> : 'Your order'}
            </h2>
          </div>
          <button onClick={onClose} className="icon-btn -mr-2" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Order summary */}
          <div className="mb-6 flex items-center gap-4 rounded-2xl border-[1.5px] border-dashed border-ink/40 p-4">
            <ProviderLogo name={provider?.name} logoUrl={provider?.logoUrl} />
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-xl font-medium leading-tight">{provider?.name} pass</h3>
              <p className="text-sm text-muted">
                {extendTokenId ? '+' : ''}{pricing.duration} {pricing.unit}
              </p>
            </div>
            <div className="text-right">
              <span className="block font-display text-2xl font-bold leading-none">
                {method === 'razorpay' && razorpayTotal ? razorpayTotal : `$${pricing.priceUsdc}`}
              </span>
              <span className="font-mono text-xs text-muted">
                {method === 'razorpay' ? (razorpayTotal ? 'via Razorpay' : 'charged in INR') : 'USDC'}
              </span>
            </div>
          </div>

          {/* Payment method */}
          {step === 'review' && !extendTokenId && (
            <div className="mb-4 grid grid-cols-2 gap-3">
              {paymentMethods.map(({ id, label, hint, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setChosenMethod(id)}
                  aria-pressed={method === id}
                  className={`flex flex-col items-start gap-3 rounded-2xl border-[1.5px] p-4 text-left transition-all duration-200 ${
                    method === id
                      ? '-translate-x-0.5 -translate-y-0.5 border-ink shadow-[4px_4px_0_rgb(var(--ink))]'
                      : 'border-line hover:border-ink'
                  }`}
                >
                  <span className={`grid h-9 w-9 place-items-center rounded-full ${method === id ? 'bg-accent text-white' : 'bg-paper text-ink'}`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-xs text-muted">{hint}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 'review' && (selected.problem || (method === 'razorpay' && !isConnected)) && (
            <div className={`mb-4 ${selected.problem ? 'notice-warn' : 'notice-info'}`}>
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>
                {selected.problem ?? "No crypto wallet needed. We'll create a guest account in this browser to hold your pass."}
              </span>
            </div>
          )}

          {/* Steps */}
          <div className="space-y-3">
            {method === 'usdc' ? (
              <>
                <StepRow
                  number={1}
                  state={stepState(step, 'approve', ['purchase', 'success'])}
                  title="Approve USDC"
                  description={`Allow the contract to spend $${pricing.priceUsdc} USDC`}
                />
                <StepRow
                  number={2}
                  state={stepState(step, 'purchase', ['success'])}
                  title={extendTokenId ? 'Extend the pass' : 'Buy the pass'}
                  description={extendTokenId ? 'Add the time to your FlexPass NFT' : 'Mint your FlexPass NFT'}
                />
              </>
            ) : (
              <>
                <StepRow
                  number={1}
                  state={stepState(step, 'pay', ['mint', 'success'])}
                  title="Pay with Razorpay"
                  description="Card, UPI or netbanking in Razorpay's secure checkout"
                />
                <StepRow
                  number={2}
                  state={stepState(step, 'mint', ['success'])}
                  title="Get your pass"
                  description={isConnected ? 'We mint your FlexPass NFT to your account' : 'We mint your FlexPass NFT to your guest account'}
                />
              </>
            )}

            {/* Error State */}
            {step === 'error' && (
              <div className="notice-error">
                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {method === 'razorpay' ? 'Payment failed' : 'Transaction failed'}
                  </p>
                  <p className="break-words opacity-90">{error}</p>
                </div>
              </div>
            )}

            {/* Success state */}
            {step === 'success' && (
              <div className="space-y-3">
                <div className="notice-success items-center">
                  <span className="stamp flex-shrink-0">Valid</span>
                  <div className="flex-1">
                    <p className="font-semibold">
                      {extendTokenId ? 'Pass extended!' : "You're in!"}
                    </p>
                    <p className="opacity-90">
                      {extendTokenId ? `Pass Nº ${serial(tokenId)} now has more time` : `Pass Nº ${serial(tokenId)} has been minted to your account`}
                    </p>
                  </div>
                </div>

                {txHash && BLOCK_EXPLORER_URL && (
                  <a
                    href={`${BLOCK_EXPLORER_URL}/tx/${txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 text-sm font-semibold text-accent hover:underline"
                  >
                    View on block explorer <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="modal-footer">
          {step === 'review' && (
            <>
              <button onClick={onClose} className="btn-outline">
                Cancel
              </button>
              {method === 'usdc' ? (
                <button onClick={handleUsdc} disabled={!!usdcProblem} className="btn-primary">
                  {extendTokenId ? 'Approve & extend' : 'Approve & buy'}
                </button>
              ) : (
                <button onClick={handleRazorpay} disabled={!!razorpayUnavailable} className="btn-primary">
                  Pay with Razorpay
                </button>
              )}
            </>
          )}

          {busy && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <LoadingSpinner size="sm" className="text-accent" />
              <span>
                {step === 'pay' ? 'Waiting for payment...' :
                 step === 'mint' ? 'Printing your ticket...' :
                 step === 'approve' ? 'Confirm the approval in your wallet...' :
                 'Confirm the transaction in your wallet...'}
              </span>
            </div>
          )}

          {step === 'success' && (
            <button onClick={handleSuccess} className="btn-primary">
              See my ticket
            </button>
          )}

          {step === 'error' && (
            <>
              <button onClick={onClose} className="btn-outline">
                Close
              </button>
              <button onClick={handleRetry} className="btn-primary">
                Try again
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
