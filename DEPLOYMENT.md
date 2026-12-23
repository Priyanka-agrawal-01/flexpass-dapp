# FlexPass Deployment Guide

This guide covers Razorpay setup and putting FlexPass live on free services: the contract on **Base Sepolia** (a public test network), the payment server on **Render**, and the website on **Vercel**.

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

## 🌐 Going live (Base Sepolia + Render + Vercel)

Everything below is free. Do the steps in order: each one needs a value from the one before.

### 1. Deploy the contract to Base Sepolia
1. Run `npm run deploy:sepolia`. The first run creates a **deployer wallet**, saves its key in `.env.sepolia` (git-ignored, never share it), and prints its address.
2. Send that address free Base Sepolia test ETH from a faucet, for example the [Coinbase faucet](https://portal.cdp.coinbase.com/products/faucet) (Onchain Tools → Faucet, Base Sepolia, ETH) or the [Superchain faucet](https://console.optimism.io/faucet). One Coinbase claim (0.0001 ETH) is enough; the script works out the exact amount from the current gas price.
3. Run `npm run deploy:sepolia` again. It deploys FlexPass, creates the payment server's **minter wallet**, gives it the leftover ETH as gas money (it pays the gas for every Razorpay pass), authorizes it, and makes `LOCAL_OWNER_ADDRESS` from `.env.local` the owner (set `OWNER_ADDRESS` in `.env.sepolia` to choose another). Then it prints the settings for the next steps, including how many passes the minter's gas covers.

To top the minter up later, send faucet ETH straight to its address, or to the deployer and re-run the script. Re-running is always safe: an interrupted run picks up where it stopped.

### 2. Payment server on Render
1. Sign in at [render.com](https://render.com) with GitHub, then **New → Blueprint** and pick the `flexpass-dapp` repository. Render reads `render.yaml`.
2. Fill in the values it asks for:
   - `FLEXPASS_CONTRACT_ADDRESS` and `MINTER_PRIVATE_KEY`: from `.env.sepolia`
   - `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`: from `.env.local`
   - `CORS_ORIGIN`: your Vercel address from step 3, for example `https://flexpass-dapp.vercel.app`. If you don't know it yet, enter that guess and fix it after step 3.
3. Once deployed, open `https://<your-service>.onrender.com/api/razorpay/status`. It should show `{"ok":true}`. If not, the service's **Logs** say what's missing.
4. If your Razorpay keys have an IP whitelist, it must include Render's outbound IPs (service → **Connect → Outbound**), or use keys without a whitelist.

The free plan sleeps after about 15 minutes without traffic, so the first payment after a quiet spell can take up to a minute.

### 3. Website on Vercel
1. Sign in at [vercel.com](https://vercel.com) with GitHub, then **Add New → Project** and import `flexpass-dapp`. Vercel detects Vite. `vercel.json` makes links like `/buy` work on refresh.
2. Under **Environment Variables**, add:
   ```
   VITE_CHAIN_ID=84532
   VITE_FLEXPASS_CONTRACT_ADDRESS=<from npm run deploy:sepolia>
   VITE_USDC_CONTRACT_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
   VITE_API_URL=https://<your-service>.onrender.com
   ```
3. Click **Deploy**. If the site's address differs from the `CORS_ORIGIN` you gave Render, update it there (no trailing slash). Render redeploys automatically.

### 4. Try it
- **Razorpay:** buy a pass with test UPI `success@razorpay`. The pass is minted on Base Sepolia and shows under My Passes and on [Basescan](https://sepolia.basescan.org).
- **USDC:** connect Coinbase Wallet on Base Sepolia and get test USDC from [Circle's faucet](https://faucet.circle.com).
- **Admin console:** connect the owner wallet.

### Good to know
- Keep `RAZORPAY_KEY_SECRET` and the private keys out of any `VITE_` variable, or they will be bundled into the public website.
- The minter wallet pays gas for every Razorpay pass. If it runs out, Razorpay payments are refunded automatically instead of minted (Render's logs say so), so send it more Base Sepolia ETH when the deploy script reports it low.
- Optional: in the Razorpay Dashboard, add a webhook to `https://<your-service>.onrender.com/api/razorpay/webhook` for `payment.captured`, and set `RAZORPAY_WEBHOOK_SECRET` on Render. This mints passes for buyers whose browser closed before the payment was confirmed.
- Run a single server instance. It queues mints in memory so the minter wallet's transactions don't collide.
- The Hardhat config enables the Solidity optimizer (200 runs), which FlexPass needs to stay under the 24 KB size limit. Use the same settings if you verify the contract on Basescan.

## 🆘 Troubleshooting

**Red "Can't reach the blockchain" banner**
The chain isn't running or `VITE_RPC_URL` is wrong. Locally, start `npm run dev`.

**Checkout says Razorpay is off**
The reason is shown in checkout and in the `npm run dev` output, usually missing or rejected keys.

**"Razorpay rejected the API keys"**
Check `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. If you set an IP whitelist on the keys, make sure it includes the payment server's public IP.

**USDC payment option is disabled**
The connected account has no USDC. Locally, run `npm run fund:local -- <address>`.
