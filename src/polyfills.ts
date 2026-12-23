import { Buffer } from 'buffer'

// Coinbase Wallet SDK v3 expects Node's global Buffer, which browsers don't provide
globalThis.Buffer = globalThis.Buffer ?? Buffer
