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
    <div className={`flex items-center space-x-3 p-3 rounded-lg ${
      state === 'active' ? 'bg-blue-50 dark:bg-blue-900/20' :
      state === 'done' ? 'bg-green-50 dark:bg-green-900/20' :
      'bg-gray-50 dark:bg-gray-900/40'
    }`}>
      <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
        state === 'active' ? 'bg-blue-500' :
        state === 'done' ? 'bg-green-500' :
        'bg-gray-300 dark:bg-gray-600'
      }`}>
        {state === 'active' ? (
          <LoadingSpinner size="sm" className="text-white" />
        ) : state === 'done' ? (
          <Check className="w-4 h-4 text-white" />
        ) : (
          <span className="text-xs font-bold text-white">{number}</span>
        )}
      </div>
      <div className="flex-1">
        <p className="font-medium text-gray-900 dark:text-white">
          {title}
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {description}
        </p>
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
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            {extendTokenId ? `Extend Pass #${extendTokenId}` : 'Purchase FlexPass'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Order Summary */}
          <div className="bg-gray-50 dark:bg-gray-900/40 rounded-lg p-4 mb-6">
            <div className="flex items-center space-x-3 mb-3">
              <ProviderLogo name={provider?.name} logoUrl={provider?.logoUrl} />
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">
                  {provider?.name} Pass
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {extendTokenId ? '+' : ''}{pricing.duration} {pricing.unit}
                </p>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600 dark:text-gray-400">Total:</span>
              <div className="text-right">
                <span className="text-xl font-bold text-gray-900 dark:text-white">
                  {method === 'razorpay' && razorpayTotal ? razorpayTotal : `$${pricing.priceUsdc} USDC`}
                </span>
                {method === 'razorpay' && !razorpayTotal && (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Charged in INR at checkout
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Payment Method */}
          {step === 'review' && !extendTokenId && (
            <div className="grid grid-cols-2 gap-3 mb-4">
              {paymentMethods.map(({ id, label, hint, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setChosenMethod(id)}
                  className={`flex items-center space-x-3 p-3 rounded-lg border text-left transition-colors duration-200 ${
                    method === id
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <Icon className="w-5 h-5 text-gray-600 dark:text-gray-300 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{label}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {step === 'review' && (selected.problem || (method === 'razorpay' && !isConnected)) && (
            <div className={`flex items-start space-x-2 p-3 rounded-lg mb-4 text-sm ${
              selected.problem
                ? 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200'
                : 'bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200'
            }`}>
              <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                {selected.problem ?? "No crypto wallet needed. We'll create a guest account in this browser to hold your pass."}
              </span>
            </div>
          )}

          {/* Steps */}
          <div className="space-y-4">
            {method === 'usdc' ? (
              <>
                <StepRow
                  number={1}
                  state={stepState(step, 'approve', ['purchase', 'success'])}
                  title="Approve USDC Spending"
                  description={`Allow the contract to spend $${pricing.priceUsdc} USDC`}
                />
                <StepRow
                  number={2}
                  state={stepState(step, 'purchase', ['success'])}
                  title={extendTokenId ? 'Extend Pass' : 'Purchase Pass'}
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
                  title="Receive Pass"
                  description={isConnected ? 'We mint your FlexPass NFT to your account' : 'We mint your FlexPass NFT to your guest account'}
                />
              </>
            )}

            {/* Error State */}
            {step === 'error' && (
              <div className="flex items-start space-x-3 p-3 rounded-lg bg-red-50 dark:bg-red-900/20">
                <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-red-900 dark:text-red-100">
                    {method === 'razorpay' ? 'Payment Failed' : 'Transaction Failed'}
                  </p>
                  <p className="text-sm text-red-700 dark:text-red-300 break-words">
                    {error}
                  </p>
                </div>
              </div>
            )}

            {/* Success State */}
            {step === 'success' && (
              <div className="space-y-3">
                <div className="flex items-center space-x-3 p-3 rounded-lg bg-green-50 dark:bg-green-900/20">
                  <Check className="w-6 h-6 text-green-500" />
                  <div className="flex-1">
                    <p className="font-medium text-green-900 dark:text-green-100">
                      {extendTokenId ? 'Pass Extended!' : 'Purchase Successful!'}
                    </p>
                    <p className="text-sm text-green-700 dark:text-green-300">
                      {extendTokenId ? `FlexPass #${tokenId} now has more time` : `Your FlexPass #${tokenId} has been minted`}
                    </p>
                  </div>
                </div>

                {txHash && BLOCK_EXPLORER_URL && (
                  <a
                    href={`${BLOCK_EXPLORER_URL}/tx/${txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center space-x-2 text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
                  >
                    <span>View on Block Explorer</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 p-6 border-t border-gray-200 dark:border-gray-700">
          {step === 'review' && (
            <>
              <button onClick={onClose} className="btn-outline">
                Cancel
              </button>
              {method === 'usdc' ? (
                <button onClick={handleUsdc} disabled={!!usdcProblem} className="btn-primary">
                  {extendTokenId ? 'Approve & Extend' : 'Approve & Purchase'}
                </button>
              ) : (
                <button onClick={handleRazorpay} disabled={!!razorpayUnavailable} className="btn-primary">
                  Pay with Razorpay
                </button>
              )}
            </>
          )}

          {busy && (
            <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-400">
              <LoadingSpinner size="sm" />
              <span>
                {step === 'pay' ? 'Waiting for payment...' :
                 step === 'mint' ? 'Issuing your pass...' :
                 step === 'approve' ? 'Confirm the approval in your wallet...' :
                 'Confirm the transaction in your wallet...'}
              </span>
            </div>
          )}

          {step === 'success' && (
            <button onClick={handleSuccess} className="btn-primary">
              View Pass Details
            </button>
          )}

          {step === 'error' && (
            <>
              <button onClick={onClose} className="btn-outline">
                Close
              </button>
              <button onClick={handleRetry} className="btn-primary">
                Try Again
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
