# FlexPass

Pay-per-hour access passes for subscription services. Instead of a monthly plan, buyers get a pass for exactly the hours or days they need (for example, 3 hours of ChatGPT or a day of Netflix). Each pass is an NFT on the blockchain that is valid until it expires.

Buyers can pay in **USDC** from a crypto wallet, or by **card, UPI or netbanking through Razorpay**, with no crypto wallet needed.

> **Status:** runs locally on a Hardhat development chain, with Razorpay in test mode. It is not deployed to a public network.

## Features

- **Two ways to pay.** USDC straight to the smart contract, or Razorpay in INR, after which the payment server mints the pass.
- **No crypto wallet required.** Razorpay buyers get a guest account kept in their browser, which holds their passes. They can back up its key.
- **Pass NFTs (ERC-721)** with on-chain metadata, a live countdown, extension (an expired pass restarts from now) and revocation.
- **One active pass per service per user**, enforced by the contract, including when passes are transferred.
- **Safe Razorpay fulfilment.** The server verifies payment signatures, each Razorpay order can mint at most one pass (enforced on-chain), and payments are refunded automatically if the contract refuses the pass.
- **Admin console** for the contract owner: edit providers and hourly rates, and withdraw USDC revenue. Everyone else sees it read-only.
- **One-command local setup** that starts the chain, deploys the contracts, and runs the payment server and the website.

## Tech stack

| Layer | Technologies |
|---|---|
| Smart contract | Solidity 0.8.19, OpenZeppelin Contracts 4.9, Hardhat |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, wagmi and viem, TanStack Query |
| Payment server | Node.js, Express 5, Razorpay API, ethers v6 |
| Testing | Hardhat with Mocha (contract and payment API tests) |

## Getting started

**Prerequisites:** Node.js 20.12 or newer, and npm.

```bash
npm install
npm run dev
```

`npm run dev` starts everything in one process:

1. A local blockchain at `http://127.0.0.1:8545`, with the contracts deployed. Settings are written to `.env.local`.
2. The Razorpay payment server on port 3001, once Razorpay keys are configured.
3. The website at http://localhost:5173.

Ctrl+C stops all of it. The local chain lives in memory, so passes reset when you stop it.

### Razorpay (optional)

1. In the [Razorpay Dashboard](https://dashboard.razorpay.com), switch to **Test Mode** and generate API keys under **Account & Settings → API Keys**.
2. Add them to `.env.local` (see `.env.example`):
   ```
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   USD_INR_RATE=84.00
   ```
3. Restart `npm run dev`. At checkout, pay with Razorpay's [test methods](https://razorpay.com/docs/payments/payments/test-card-details/), for example UPI `success@razorpay`, or Netbanking and then **Success**.

### Paying with USDC locally

Give an account test ETH and test USDC:

```bash
npm run fund:local -- <address>
```

Add `--make-owner` to also make it the contract owner and use the admin console. To make an address the owner every time the chain starts, set `LOCAL_OWNER_ADDRESS` in `.env.local`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Local chain, contracts, payment server and website together |
| `npm run dev:app` | Website only |
| `npm run server` | Payment server only |
| `npm run chain` | A standalone local chain, which `npm run dev` reuses so passes survive app restarts |
| `npm run deploy:local` | Deploy the contracts to a running local chain |
| `npm run deploy:sepolia` | Deploy to Base Sepolia for the live site (see [DEPLOYMENT.md](DEPLOYMENT.md)) |
| `npm run fund:local -- <address> [--make-owner]` | Test ETH and USDC for an address, optionally making it the owner |
| `npm test` | Contract and payment API tests |
| `npm run build` | Type-check and build the website |

## How a Razorpay purchase works

1. The website asks the payment server for an order. The server prices it from the contract, converts USD to INR, and checks the buyer doesn't already have an active pass.
2. Razorpay Checkout collects the payment in the browser.
3. The server verifies Razorpay's payment signature (HMAC-SHA256), captures the payment, and calls `issuePass` on the contract from a minter wallet. The hashed order ID is stored on-chain, so retries and webhooks can never mint twice.
4. If the contract refuses the pass, the payment is refunded automatically. An optional webhook mints the pass if the buyer's browser closes before confirmation.

## Project structure

```
contracts/    FlexPass.sol (ERC-721 passes) and a test-only MockUSDC
server/       Express payment API: Razorpay orders, verification, webhook, minting
scripts/      npm run dev orchestration, local deploy and funding scripts
src/          React app: pages/, components/, hooks/, lib/ (contract + Razorpay clients), config/
test/         Hardhat tests for the contract and the payment API
```

## Smart contract

Main functions of `contracts/FlexPass.sol`:

- `buyPass(providerId, durationSeconds)`: pay in USDC and mint a pass
- `issuePass(to, providerId, durationSeconds, paymentRef)`: minter only; mint a pass paid off-chain (Razorpay), once per payment reference
- `extendPass(tokenId, additionalSeconds)` and `revokePass(tokenId)`
- `calculatePrice`, `isValid`, `hasActivePass`, `getPassesByOwner`
- Owner only: `addProvider`, `updateProvider`, `setMinter`, `withdrawUsdc`

Pricing is hourly, rounded up to the next hour, with at most 30 days per purchase or extension. The Hardhat config enables the Solidity optimizer, which the contract needs to stay under the 24 KB size limit.

## Testing

```bash
npm test
```

30 tests: 15 for the contract (pricing, extension, transfers, revocation, metadata, minter permissions) and 15 for the payment API. The API tests run the real server against the real contract on Hardhat's chain, with Razorpay stubbed: signature checks, single minting under concurrent calls, captures, refunds (including when the minter is out of gas), the webhook and cross-origin access.

## Security notes

- The contract has **not** been audited. It is a portfolio project, so use test networks and test keys only.
- `RAZORPAY_KEY_SECRET` and `MINTER_PRIVATE_KEY` are read only by the server. Never put them in a `VITE_` variable, or they would be bundled into the website.
- Guest account keys are stored in the browser's localStorage. Clearing site data loses the passes unless the key was backed up.

See [DEPLOYMENT.md](DEPLOYMENT.md) to put it live (Base Sepolia, Render and Vercel, all free).
