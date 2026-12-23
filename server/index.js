import Razorpay from 'razorpay'
import { ethers } from 'ethers'
import { pathToFileURL } from 'node:url'
import { createApp, parseInrRate } from './app.js'
import { FLEXPASS_ABI } from './flexPassAbi.js'

export class ConfigError extends Error {}

const HINTS = {
  RAZORPAY_KEY_ID: 'Get test keys from the Razorpay Dashboard (Test Mode) > Account & Settings > API Keys.',
  RAZORPAY_KEY_SECRET: 'Shown once when you generate the API key in the Razorpay Dashboard.',
  RPC_URL: 'For Base Sepolia use https://sepolia.base.org ("npm run dev" fills it in locally).',
  FLEXPASS_CONTRACT_ADDRESS: '"npm run deploy:sepolia" prints it for Base Sepolia ("npm run dev" fills it in locally).',
  MINTER_PRIVATE_KEY: 'For Base Sepolia it is in .env.sepolia ("npm run dev" fills it in locally).',
}

/**
 * Checks the configuration, then starts the payment API. Resolves once it is listening;
 * rejects with a ConfigError explaining what to fix otherwise.
 */
export async function startServer(env = process.env) {
  const requireEnv = (name) => {
    const value = env[name]
    if (!value) {
      throw new ConfigError(`Missing ${name}. Set it in .env.local, or in your host's environment settings (e.g. Render > Environment). ${HINTS[name] ?? 'See .env.example.'}`)
    }
    return value
  }

  const keyId = requireEnv('RAZORPAY_KEY_ID')
  const keySecret = requireEnv('RAZORPAY_KEY_SECRET')
  if (!keyId.startsWith('rzp_')) throw new ConfigError(`RAZORPAY_KEY_ID should start with rzp_test_ or rzp_live_. ${HINTS.RAZORPAY_KEY_ID}`)
  if (!env.USD_INR_RATE) console.warn('USD_INR_RATE is not set, using 84.00')
  let paisePerUsd
  try {
    paisePerUsd = parseInrRate(env.USD_INR_RATE || '84.00')
  } catch (err) {
    throw err instanceof ConfigError ? err : new ConfigError(err.message)
  }

  const rpcUrl = requireEnv('RPC_URL')
  const contractAddress = requireEnv('FLEXPASS_CONTRACT_ADDRESS')
  // No request cache: back-to-back mints must each see the minter's latest nonce
  const provider = new ethers.JsonRpcProvider(rpcUrl, undefined, { staticNetwork: true, cacheTimeout: -1 })
  const minterWallet = new ethers.Wallet(requireEnv('MINTER_PRIVATE_KEY'), provider)
  const flexPass = new ethers.Contract(contractAddress, FLEXPASS_ABI, minterWallet)

  let code
  try {
    code = await provider.getCode(contractAddress)
  } catch (err) {
    throw new ConfigError(`Could not reach the chain at ${rpcUrl} (${err.shortMessage ?? err.message}). For the local chain, run "npm run dev".`)
  }
  if (code === '0x') {
    throw new ConfigError(`No contract at ${contractAddress} on ${rpcUrl}. Restart "npm run dev" to deploy it, or update FLEXPASS_CONTRACT_ADDRESS.`)
  }

  const [minter, owner] = await Promise.all([flexPass.minter(), flexPass.owner()])
  if (minter !== minterWallet.address && owner !== minterWallet.address) {
    throw new ConfigError(`${minterWallet.address} (from MINTER_PRIVATE_KEY) can't mint passes. From the owner wallet, call setMinter("${minterWallet.address}") on FlexPass.`)
  }
  if ((await provider.getBalance(minterWallet.address)) === 0n) {
    console.warn(`Warning: the minter wallet ${minterWallet.address} has no ETH for gas, so minting will fail.`)
  }

  const app = createApp({
    razorpay: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    flexPass,
    keyId,
    keySecret,
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
    paisePerUsd,
    corsOrigin: env.CORS_ORIGIN,
  })

  const port = Number(env.PORT ?? 3001)
  await new Promise((resolve, reject) => {
    const server = app.listen(port, resolve)
    server.on('error', (err) => reject(err.code === 'EADDRINUSE'
      ? new ConfigError(`Port ${port} is already in use. Stop whatever is using it, or set PORT.`)
      : err))
  })
  console.log(`FlexPass payment API listening on http://localhost:${port}`)
  console.log(`Razorpay ${keyId.startsWith('rzp_test_') ? 'test' : 'LIVE'} mode, minting on ${rpcUrl} as ${minterWallet.address}`)
}

// `npm run server`: run standalone, reading .env.local / .env
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Same precedence as Vite: .env.local wins over .env, and real env vars win over both
  for (const file of ['.env.local', '.env']) {
    try {
      process.loadEnvFile(file)
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
  }

  startServer().catch((err) => {
    console.error(err instanceof ConfigError ? `\nPayment server not started: ${err.message}\n` : err)
    process.exit(1)
  })
}
