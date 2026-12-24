// `npm run dev`: everything for local development in ONE process, so Ctrl+C stops all of it.
//   1. A local blockchain at 127.0.0.1:8545 with FlexPass deployed (reuses one already running)
//   2. The Razorpay payment API on :3001 (or the next free port), once Razorpay keys are in .env.local
//   3. The Vite dev server for the website
// The local chain lives in memory, so passes reset when you stop this command.
// `npm run dev:app` runs only the website.
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
const require = createRequire(import.meta.url)
const { LOCAL_RPC, LOCAL_CHAIN_ID, deployLocal } = require('./lib/localChain.cjs')

const log = (message) => console.log(`\x1b[36m[flexpass]\x1b[0m ${message}`)
const warn = (message) => console.log(`\x1b[33m[flexpass]\x1b[0m ${message}`)

// .env.local over .env, with real environment variables winning (same as Vite)
function readEnv() {
  const env = {}
  for (const file of ['.env', '.env.local']) {
    try {
      Object.assign(env, parseEnv(fs.readFileSync(path.join(ROOT, file), 'utf8')))
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
  }
  return { ...env, ...process.env }
}

function isPortInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1')
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}

// First free port from `start`, so another app already on 3001 doesn't stop npm run dev
async function findFreePort(start) {
  for (let port = start; port < start + 20; port++) {
    if (!(await isPortInUse(port))) return port
  }
  throw new Error(`No free port between ${start} and ${start + 19} for the payment API`)
}

async function hasContractCode(address) {
  if (!address) return false
  const response = await fetch(LOCAL_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getCode', params: [address, 'latest'] }),
  })
  const { result } = await response.json()
  return !!result && result !== '0x'
}

async function startLocalChain() {
  if (await isPortInUse(8545)) {
    log(`Using the blockchain already running at ${LOCAL_RPC}`)
    if (await hasContractCode(readEnv().VITE_FLEXPASS_CONTRACT_ADDRESS)) return
    log('FlexPass is not deployed on it yet, deploying...')
    const hardhatCli = require.resolve('hardhat/internal/cli/cli.js')
    const { status } = spawnSync(process.execPath, [hardhatCli, 'run', 'scripts/deploy-local.cjs', '--network', 'localhost'], { stdio: 'inherit' })
    if (status !== 0) throw new Error('Deploying FlexPass to the running chain failed')
    return
  }

  // Run Hardhat's JSON-RPC node inside this process and deploy to the same in-memory chain
  const hre = require('hardhat')
  const { TASK_NODE_GET_PROVIDER, TASK_NODE_CREATE_SERVER } = require('hardhat/builtin-tasks/task-names')
  await hre.run('compile', { quiet: true })
  const provider = await hre.run(TASK_NODE_GET_PROVIDER, {})
  // Hardhat would otherwise print every RPC call, burying the useful output
  await provider.request({ method: 'hardhat_setLoggingEnabled', params: [false] })
  const server = await hre.run(TASK_NODE_CREATE_SERVER, { hostname: '127.0.0.1', port: 8545, provider })
  await server.listen()
  const { flexPassAddress, owner } = await deployLocal(hre.ethers)
  log(`Started a local blockchain at ${LOCAL_RPC} and deployed FlexPass to ${flexPassAddress} (owner ${owner})`)
  log('The local chain lives in memory: passes reset when you stop npm run dev.')
}

// While Razorpay is off, answer the site's /api calls with the reason (instead of proxy errors)
async function servePaymentsOff(reason, port) {
  const { default: express } = await import('express')
  const app = express()
  app.use('/api', (req, res) => res.status(503).json({ error: `Razorpay checkout is off: ${reason}` }))
  await new Promise((resolve) => app.listen(port, resolve).on('error', resolve))
}

async function startPaymentServer() {
  const env = readEnv()
  // Not env.PORT: dev tools often set PORT for the website itself
  const preferredPort = 3001
  const port = await findFreePort(preferredPort)
  if (port !== preferredPort) warn(`Port ${preferredPort} is used by another app, so the payment API uses port ${port}`)
  // The Vite dev server forwards the website's /api calls here (see vite.config.ts)
  process.env.PAYMENT_API_URL = `http://localhost:${port}`

  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    const reason = 'add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (Razorpay test keys) to .env.local, then restart npm run dev.'
    warn(`Razorpay checkout is OFF: ${reason}`)
    return servePaymentsOff(reason, port)
  }
  if (!env.USD_INR_RATE) log('USD_INR_RATE is not set, using 84.00 (set it in .env.local to change)')

  const { startServer, ConfigError } = await import('../server/index.js')
  try {
    await startServer({ USD_INR_RATE: '84.00', ...env, PORT: String(port) })
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err
    warn(`Razorpay checkout is OFF: ${err.message}`)
    return servePaymentsOff(err.message, port)
  }
}

async function startWebsite() {
  // Pass through the common Vite CLI flags (e.g. npm run dev -- --port 5180 --strictPort)
  const args = process.argv.slice(2)
  const valueOf = (flag) => {
    const index = args.indexOf(flag)
    return index >= 0 ? args[index + 1] : undefined
  }

  const { createServer } = await import('vite')
  const vite = await createServer({
    server: {
      port: valueOf('--port') ? Number(valueOf('--port')) : undefined,
      strictPort: args.includes('--strictPort') || undefined,
      host: args.includes('--host') || undefined,
    },
  })
  await vite.listen()
  vite.printUrls()
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(0))
}

try {
  const chainId = Number(readEnv().VITE_CHAIN_ID || LOCAL_CHAIN_ID)
  if (chainId === LOCAL_CHAIN_ID) {
    await startLocalChain()
  } else {
    log(`Using chain ${chainId} from .env.local, so no local blockchain is started`)
  }
  await startPaymentServer()
  await startWebsite()
} catch (err) {
  console.error(err)
  process.exit(1)
}
