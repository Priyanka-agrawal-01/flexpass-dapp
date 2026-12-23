// Deploys FlexPass to Base Sepolia (a free public test network) for the live site.
// Usage: npm run deploy:sepolia
//   1st run: creates a deployer wallet and tells you where to get free test ETH for it
//   2nd run: deploys FlexPass, creates and funds the payment server's minter wallet,
//            and prints the settings for Vercel (website) and Render (payment server)
// Re-running after a successful deploy just prints the settings again.
// Keys are kept in .env.sepolia, which git ignores. Never share or commit that file.
const fs = require("fs");
const path = require("path");
const { parseEnv } = require("util");
const { ethers } = require("ethers");
const { upsertEnv } = require("./lib/localChain.cjs");

const ROOT = path.join(__dirname, "..");
const ENV_FILE = process.env.DEPLOY_ENV_FILE || path.join(ROOT, ".env.sepolia");
const RPC_URL = process.env.DEPLOY_RPC_URL || "https://sepolia.base.org";
const USDC_ADDRESS = process.env.DEPLOY_USDC_ADDRESS || "0x036CbD53842c5426634e7929541eC2318f3dCF7e"; // Circle's Base Sepolia USDC
const BASE_SEPOLIA_CHAIN_ID = 84532n;
const EXPLORER = "https://sepolia.basescan.org";
// The minter wallet pays the gas for every Razorpay pass. It is topped up towards this many passes'
// worth (about 0.0005 ETH at Base Sepolia gas prices); if the deployer has less to spare, it gets what's left
const MINTER_TARGET_PASSES = 150n;
const SETUP_GAS = 300_000n; // funding the minter, setMinter and transferOwnership
const MINT_GAS = 300_000n; // one issuePass, rounded up
const MIN_PASSES = 5n; // the deploy waits until the minter can get gas for at least this many
const LOW_PASSES = 20n; // below this, the summary suggests topping the minter up
const HEADER = "# Base Sepolia deployment (npm run deploy:sepolia). SECRET: never share or commit this file.";
const FAUCETS = [
  "https://portal.cdp.coinbase.com/products/faucet",
  "https://console.optimism.io/faucet",
  "https://faucet.quicknode.com/base/sepolia",
];

function readEnvFile(file) {
  return fs.existsSync(file) ? parseEnv(fs.readFileSync(file, "utf8")) : {};
}

const eth = (wei) => Number(ethers.formatEther(wei)).toFixed(6);

function printSettings({ chainId, flexPassAddress, owner, minterAddress, minterBalance, passes }) {
  console.log(`
FlexPass is live on Base Sepolia: ${EXPLORER}/address/${flexPassAddress}
Owner (admin console): ${owner}
Payment server wallet: ${minterAddress}
  has ${eth(minterBalance)} ETH, enough gas for about ${passes} Razorpay passes${passes < LOW_PASSES ? `
  (low: send more free faucet ETH to this address any time)` : ""}

Website: Vercel > Project > Settings > Environment Variables
  VITE_CHAIN_ID=${chainId}
  VITE_FLEXPASS_CONTRACT_ADDRESS=${flexPassAddress}
  VITE_USDC_CONTRACT_ADDRESS=${USDC_ADDRESS}
  VITE_API_URL=https://<your-render-service>.onrender.com

Payment server: Render > Service > Environment
  FLEXPASS_CONTRACT_ADDRESS=${flexPassAddress}
  MINTER_PRIVATE_KEY=<copy it from ${path.basename(ENV_FILE)}>
  RAZORPAY_KEY_ID=<copy it from .env.local>
  RAZORPAY_KEY_SECRET=<copy it from .env.local>
  CORS_ORIGIN=https://<your-vercel-app>.vercel.app
(RPC_URL and USD_INR_RATE are preset by render.yaml)`);
}

async function main() {
  const env = readEnvFile(ENV_FILE);

  if (!env.DEPLOYER_PRIVATE_KEY) {
    const wallet = ethers.Wallet.createRandom();
    upsertEnv({ DEPLOYER_PRIVATE_KEY: wallet.privateKey }, ENV_FILE, HEADER);
    console.log(`Created a deployer wallet: ${wallet.address}
(its key is saved in ${path.basename(ENV_FILE)})

Next: send it free Base Sepolia test ETH (0.0001 ETH, one Coinbase faucet claim, is enough) from a faucet, e.g.
${FAUCETS.map((url) => `  ${url}`).join("\n")}
Then run npm run deploy:sepolia again.`);
    return;
  }

  // No request cache: back-to-back transactions must each see the latest nonce
  const provider = new ethers.JsonRpcProvider(RPC_URL, undefined, { cacheTimeout: -1 });
  const { chainId } = await provider.getNetwork();
  if (!process.env.DEPLOY_RPC_URL && chainId !== BASE_SEPOLIA_CHAIN_ID) {
    throw new Error(`${RPC_URL} is chain ${chainId}, not Base Sepolia (${BASE_SEPOLIA_CHAIN_ID})`);
  }
  const deployer = new ethers.Wallet(env.DEPLOYER_PRIVATE_KEY, provider);
  const artifact = require(path.join(ROOT, "artifacts/contracts/FlexPass.sol/FlexPass.json"));
  // maxFeePerGas already allows for the base fee doubling, so it is a safe upper bound per unit of gas
  const fees = await provider.getFeeData();
  const gasPrice = fees.maxFeePerGas ?? fees.gasPrice;

  // Each step checks what is already done, so an interrupted run can simply be repeated
  let flexPassAddress = env.FLEXPASS_CONTRACT_ADDRESS;
  const isDeployed = !!flexPassAddress && (await provider.getCode(flexPassAddress)) !== "0x";

  if (!isDeployed) {
    // Enough for the deploy and setup transactions; the minter gets whatever is left after that
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, deployer);
    const deployGas = await provider.estimateGas({ ...(await factory.getDeployTransaction(USDC_ADDRESS)), from: deployer.address });
    const needed = (deployGas + SETUP_GAS + MINT_GAS * MIN_PASSES) * gasPrice;

    const balance = await provider.getBalance(deployer.address);
    if (balance < needed) {
      console.log(`The deployer wallet ${deployer.address} has ${eth(balance)} ETH; it needs about ${eth(needed)} ETH.
Get free Base Sepolia test ETH from a faucet, e.g.
${FAUCETS.map((url) => `  ${url}`).join("\n")}
Then run npm run deploy:sepolia again.`);
      process.exitCode = 1;
      return;
    }

    console.log(`Deploying FlexPass from ${deployer.address}...`);
    const contract = await factory.deploy(USDC_ADDRESS);
    await contract.waitForDeployment();
    flexPassAddress = await contract.getAddress();
    upsertEnv({ FLEXPASS_CONTRACT_ADDRESS: flexPassAddress }, ENV_FILE, HEADER);
  }
  const flexPass = new ethers.Contract(flexPassAddress, artifact.abi, deployer);

  // The payment server mints Razorpay-paid passes from its own wallet
  let minterKey = env.MINTER_PRIVATE_KEY;
  if (!minterKey) {
    minterKey = ethers.Wallet.createRandom().privateKey;
    upsertEnv({ MINTER_PRIVATE_KEY: minterKey }, ENV_FILE, HEADER);
  }
  const minter = new ethers.Wallet(minterKey);

  // Top the minter up towards its target, keeping enough for the deployer's remaining setup transactions
  const minterTarget = MINTER_TARGET_PASSES * MINT_GAS * gasPrice;
  let minterBalance = await provider.getBalance(minter.address);
  if (minterBalance < minterTarget / 2n) {
    const spare = (await provider.getBalance(deployer.address)) - SETUP_GAS * gasPrice;
    const wanted = minterTarget - minterBalance;
    const amount = spare < wanted ? spare : wanted;
    if (amount > MINT_GAS * gasPrice) {
      console.log(`Funding the payment server wallet ${minter.address} with ${eth(amount)} ETH for gas...`);
      await (await deployer.sendTransaction({ to: minter.address, value: amount })).wait();
      minterBalance += amount;
    }
  }

  // Hand ownership (admin console) to your own wallet: OWNER_ADDRESS in .env.sepolia,
  // or LOCAL_OWNER_ADDRESS from .env.local
  const wantedOwner = env.OWNER_ADDRESS || readEnvFile(path.join(ROOT, ".env.local")).LOCAL_OWNER_ADDRESS;
  if (wantedOwner && !ethers.isAddress(wantedOwner)) throw new Error(`OWNER_ADDRESS is not a valid address: ${wantedOwner}`);
  const deployerIsOwner = (await flexPass.owner()) === deployer.address;

  if ((await flexPass.minter()) !== minter.address) {
    if (!deployerIsOwner) throw new Error(`The deployer no longer owns FlexPass. From the owner wallet, call setMinter("${minter.address}").`);
    await (await flexPass.setMinter(minter.address)).wait();
  }
  if (wantedOwner && deployerIsOwner && ethers.getAddress(wantedOwner) !== deployer.address) {
    await (await flexPass.transferOwnership(wantedOwner)).wait();
  }

  const passes = gasPrice > 0n ? minterBalance / (MINT_GAS * gasPrice) : 0n;
  printSettings({ chainId, flexPassAddress, owner: await flexPass.owner(), minterAddress: minter.address, minterBalance, passes });
}

main().catch((error) => {
  console.error(error.shortMessage ?? error.message ?? error);
  process.exitCode = 1;
});
