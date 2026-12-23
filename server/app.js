import crypto from 'node:crypto'
import express from 'express'
import { ethers } from 'ethers'

const MAX_DURATION_SECONDS = 30 * 24 * 60 * 60

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// "84.50" -> 8450n paise per US dollar
export function parseInrRate(rate) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(rate ?? '').trim())
  const paise = match ? BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0')) : 0n
  if (paise === 0n) throw new Error(`USD_INR_RATE must be a positive number like 84.50, got "${rate}"`)
  return paise
}

// USDC amounts have 6 decimals. Round up so a pass is never undercharged
export function usdcToPaise(priceUsdc, paisePerUsd) {
  return (priceUsdc * paisePerUsd + 999_999n) / 1_000_000n
}

export function isValidSignature(payload, signature, secret) {
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(payload).digest('hex'))
  const received = Buffer.from(String(signature ?? ''))
  return expected.length === received.length && crypto.timingSafeEqual(expected, received)
}

// Razorpay SDK errors carry { statusCode, error: { description } }; network failures don't
async function razorpayCall(action, fn) {
  try {
    return await fn()
  } catch (err) {
    if (err?.statusCode === 401) {
      throw new HttpError(502, 'Razorpay rejected the API keys. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the payment server.')
    }
    const description = err?.error?.description
    if (description) throw new HttpError(502, `Razorpay could not ${action}: ${description}`)
    console.error(`Razorpay request failed (${action}):`, err)
    throw new HttpError(502, `Could not reach Razorpay to ${action}. Check the payment server's internet connection.`)
  }
}

function parsePositiveInt(value, name) {
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number <= 0) throw new HttpError(400, `${name} must be a positive integer`)
  return number
}

/**
 * Razorpay checkout for FlexPass passes.
 *
 * POST /api/razorpay/order   creates an INR order priced from the contract
 * POST /api/razorpay/verify  checks the checkout signature, then mints the pass
 * POST /api/razorpay/webhook (optional) mints for payments whose browser never called verify
 *
 * The Razorpay order ID, hashed, is the on-chain paymentRef, so each order mints at most one pass.
 */
export function createApp({ razorpay, flexPass, keyId, keySecret, webhookSecret, paisePerUsd, corsOrigin }) {
  const app = express()
  const json = express.json({ limit: '10kb' })

  if (corsOrigin) {
    app.use((req, res, next) => {
      res.set('Access-Control-Allow-Origin', corsOrigin)
      res.set('Access-Control-Allow-Headers', 'Content-Type')
      res.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
      if (req.method === 'OPTIONS') return res.sendStatus(204)
      next()
    })
  }

  // Mints go out one at a time so the minter wallet's nonces never collide,
  // and concurrent verify/webhook calls for the same order share one result
  let mintQueue = Promise.resolve()
  const inFlight = new Map()

  function issueOnce(orderId, paymentId) {
    if (!inFlight.has(orderId)) {
      inFlight.set(orderId, issueForPayment(orderId, paymentId).finally(() => inFlight.delete(orderId)))
    }
    return inFlight.get(orderId)
  }

  async function issueForPayment(orderId, paymentId) {
    const paymentRef = ethers.id(orderId)
    const existing = await flexPass.passByPaymentRef(paymentRef)
    if (existing !== 0n) return { tokenId: existing.toString() }

    const [order, fetchedPayment] = await razorpayCall('look up the payment', () => Promise.all([
      razorpay.orders.fetch(orderId),
      razorpay.payments.fetch(paymentId),
    ]))
    if (fetchedPayment.order_id !== orderId) throw new HttpError(400, 'Payment does not belong to this order')

    let payment = fetchedPayment
    if (payment.status === 'authorized') {
      payment = await razorpayCall('capture the payment', () => razorpay.payments.capture(paymentId, payment.amount, payment.currency))
    }
    if (payment.status !== 'captured') throw new HttpError(402, `Payment is ${payment.status}, not captured`)

    const { providerId, durationSeconds, wallet } = order.notes
    const mint = mintQueue.then(async () => {
      const tx = await flexPass.issuePass(wallet, providerId, durationSeconds, paymentRef)
      const receipt = await tx.wait()
      const issued = receipt.logs
        .map((log) => { try { return flexPass.interface.parseLog(log) } catch { return null } })
        .find((event) => event?.name === 'PassIssued')
      return { tokenId: issued.args.tokenId.toString(), txHash: receipt.hash }
    })
    mintQueue = mint.catch(() => {})

    try {
      return await mint
    } catch (err) {
      // The pass may have been minted even though we lost track of the transaction
      const minted = await flexPass.passByPaymentRef(paymentRef).catch(() => 0n)
      if (minted !== 0n) return { tokenId: minted.toString() }

      // Only a contract revert, or the node refusing a mint the minter can't pay gas for, proves
      // nothing was minted; anything else might still land
      if (err?.code !== 'CALL_EXCEPTION' && err?.code !== 'INSUFFICIENT_FUNDS') {
        console.error(`Pass issuance failed for paid order ${orderId}:`, err)
        throw new HttpError(502, `Payment received, but the pass could not be issued yet. Contact support with order ${orderId}.`)
      }

      if (err.code === 'INSUFFICIENT_FUNDS') {
        console.error('The minter wallet is out of gas money: send it Base Sepolia ETH, or Razorpay payments will keep being refunded.')
      }
      const reason = err.code === 'INSUFFICIENT_FUNDS' ? 'the payment service is temporarily out of gas' : err.reason ?? 'contract rejected the pass'
      try {
        await razorpay.payments.refund(paymentId, { amount: payment.amount })
      } catch (refundErr) {
        console.error(`Refund failed for order ${orderId}:`, refundErr)
        throw new HttpError(502, `Could not issue the pass (${reason}) and the automatic refund failed. Contact support with order ${orderId}.`)
      }
      throw new HttpError(409, `Could not issue the pass (${reason}). Your payment has been refunded.`)
    }
  }

  // Lets the checkout know the payment server is up before the buyer clicks Pay
  app.get('/api/razorpay/status', (req, res) => {
    res.json({ ok: true })
  })

  app.post('/api/razorpay/order', json, async (req, res) => {
    const providerId = parsePositiveInt(req.body?.providerId, 'providerId')
    const durationSeconds = parsePositiveInt(req.body?.durationSeconds, 'durationSeconds')
    if (durationSeconds > MAX_DURATION_SECONDS) throw new HttpError(400, 'Duration too long')
    if (!ethers.isAddress(req.body?.walletAddress)) throw new HttpError(400, 'walletAddress must be a valid address')
    const wallet = ethers.getAddress(req.body.walletAddress)

    let priceUsdc, hasActivePass
    try {
      priceUsdc = await flexPass.calculatePrice(providerId, durationSeconds)
      hasActivePass = await flexPass.hasActivePass(wallet, providerId)
    } catch (err) {
      if (err?.code === 'CALL_EXCEPTION') throw new HttpError(400, 'Provider not active')
      console.error('FlexPass contract read failed:', err)
      throw new HttpError(502, 'The payment server could not read the FlexPass contract. Check RPC_URL and FLEXPASS_CONTRACT_ADDRESS, and that the chain is running.')
    }

    // Check now so buyers aren't charged for a pass the contract would refuse
    if (hasActivePass) {
      throw new HttpError(409, 'This account already has an active pass for this provider')
    }

    const order = await razorpayCall('create the order', () => razorpay.orders.create({
      amount: Number(usdcToPaise(priceUsdc, paisePerUsd)),
      currency: 'INR',
      receipt: `flexpass_${providerId}_${Date.now()}`,
      notes: { providerId: String(providerId), durationSeconds: String(durationSeconds), wallet },
    }))

    res.json({ keyId, orderId: order.id, amount: order.amount, currency: order.currency })
  })

  app.post('/api/razorpay/verify', json, async (req, res) => {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body ?? {}
    if (!orderId || !paymentId || !signature) throw new HttpError(400, 'Missing payment details')
    if (!isValidSignature(`${orderId}|${paymentId}`, signature, keySecret)) {
      throw new HttpError(400, 'Invalid payment signature')
    }

    res.json(await issueOnce(String(orderId), String(paymentId)))
  })

  if (webhookSecret) {
    app.post('/api/razorpay/webhook', express.raw({ type: '*/*', limit: '100kb' }), async (req, res) => {
      if (!Buffer.isBuffer(req.body) || !isValidSignature(req.body, req.get('x-razorpay-signature'), webhookSecret)) {
        throw new HttpError(400, 'Invalid webhook signature')
      }

      const event = JSON.parse(req.body.toString('utf8'))
      const payment = event.payload?.payment?.entity
      if (!['payment.captured', 'order.paid'].includes(event.event) || !payment?.order_id) {
        return res.json({ ignored: true })
      }

      try {
        res.json(await issueOnce(payment.order_id, payment.id))
      } catch (err) {
        // Razorpay retries non-2xx responses, which only helps for temporary failures
        if (err instanceof HttpError && err.status < 500) return res.json({ ignored: true, reason: err.message })
        throw err
      }
    })
  }

  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' })
    console.error(err)
    res.status(502).json({ error: 'Payment service error' })
  })

  return app
}
