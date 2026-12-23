# FlexPass Deployment Guide

FlexPass currently runs locally (see the README's Getting started). This guide covers Razorpay setup and what it takes to deploy to a public test network.

## 💳 Razorpay Payments

Buyers can pay in INR by card, UPI or netbanking instead of USDC. The payment server in `server/` creates a Razorpay order, verifies the payment signature with your secret key, then calls `FlexPass.issuePass()` to mint the pass to the buyer's account. Each Razorpay order can mint only one pass, enforced on-chain. If the contract refuses the pass (for example, the buyer already has an active one), the server refunds the payment automatically.

Buyers don't need a crypto wallet: if they aren't connected, checkout creates a guest account (a key stored in their browser) and the pass is minted to it. They can back up that key from the key icon next to their address in the header.

### Local setup
1. In the Razorpay Dashboard, switch to **Test Mode** and generate API keys (Account & Settings > API Keys).
2. Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and optionally `USD_INR_RATE` (default 84.00) to `.env.local` (see `.env.example`).
3. Run `npm run dev`. It starts a local chain, deploys the contracts with a funded minter wallet (writing the chain settings into `.env.local`), starts the payment server on port 3001, and serves the app, which forwards `/api` to it.
4. Pay with Razorpay's [test cards or UPI IDs](https://razorpay.com/docs/payments/payments/test-card-details/), for example UPI `success@razorpay`.

If anything is missing, `npm run dev` prints exactly what, and checkout shows the same reason.

To keep the chain (and its passes) running across restarts of the app, run `npm run chain` in its own terminal; `npm run dev` then reuses it and deploys to it if needed. `npm run dev:app` runs only the website, and `npm run server` only the payment API.

## 🌐 Deploying to a public network

This is not set up yet. Deploying to Base Sepolia (a free test network) takes four pieces:

### 1. Contract
- Add a `baseSepolia` network (RPC `https://sepolia.base.org`, your deployer key from an environment variable) to `hardhat.config.cjs`.
- Deploy `FlexPass` with Base Sepolia's USDC address, `0x036CbD53842c5426634e7929541eC2318f3dCF7e`. The constructor takes the USDC address.
- Keep the optimizer settings from `hardhat.config.cjs` (enabled, 200 runs). FlexPass needs them to stay under the 24 KB contract size limit, and verification on Basescan must use the same settings.

### 2. Minter wallet
- Create a separate wallet for the payment server and fund it with a little Base Sepolia ETH for gas.
- From the owner wallet, call `setMinter(<minter address>)` on FlexPass.

### 3. Payment server
- Deploy `server/` to any Node 20.12+ host (Render, Railway, a VPS) and start it with `npm run server`. It listens on `PORT` (default 3001).
- Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `USD_INR_RATE`, `RPC_URL`, `FLEXPASS_CONTRACT_ADDRESS`, `MINTER_PRIVATE_KEY`, and `CORS_ORIGIN` (the website's URL).
- Recommended: in the Razorpay Dashboard, add a webhook to `https://<server>/api/razorpay/webhook` for `payment.captured`, and set `RAZORPAY_WEBHOOK_SECRET`. This mints passes for buyers whose browser closed before the payment was confirmed.
- Run a single server instance. It queues mints in memory so the minter wallet's transactions don't collide.

### 4. Website
- Deploy to any static host (Vercel, Netlify): build command `npm run build`, output directory `dist`.
- Set `VITE_CHAIN_ID=84532`, `VITE_FLEXPASS_CONTRACT_ADDRESS`, `VITE_USDC_CONTRACT_ADDRESS`, and `VITE_API_URL` (the payment server's URL).

Keep `RAZORPAY_KEY_SECRET` and `MINTER_PRIVATE_KEY` out of any `VITE_` variable, or they will be bundled into the public website.

## 🆘 Troubleshooting

**Red "Can't reach the blockchain" banner**
The chain isn't running or `VITE_RPC_URL` is wrong. Locally, start `npm run dev`.

**Checkout says Razorpay is off**
The reason is shown in checkout and in the `npm run dev` output, usually missing or rejected keys.

**"Razorpay rejected the API keys"**
Check `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. If you set an IP whitelist on the keys, make sure it includes the payment server's public IP.

**USDC payment option is disabled**
The connected account has no USDC. Locally, run `npm run fund:local -- <address>`.
