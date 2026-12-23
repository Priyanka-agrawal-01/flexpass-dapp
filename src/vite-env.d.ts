/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Base URL of the payment API; leave unset to use the Vite dev proxy
  readonly VITE_API_URL?: string
  // Chain and contracts FlexPass runs on (npm run deploy:local fills these in for a local chain)
  readonly VITE_CHAIN_ID?: string
  readonly VITE_RPC_URL?: string
  readonly VITE_FLEXPASS_CONTRACT_ADDRESS?: string
  readonly VITE_USDC_CONTRACT_ADDRESS?: string
}
