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
// Base Sepolia gas costs a tiny fraction of a gwei, so this pays for hundreds of Razorpay mints
const MINTER_FUNDING = ethers.parseEther("0.0005");
const SETUP_GAS = 300_000n; // funding the minter, setMinter and transferOwnership
const HEADER = "# Base Sepolia deployment (npm run deploy:sepolia). SECRET: never share or commit this file.";
const FAUCETS = [
  "https://portal.cdp.coinbase.com/products/faucet",
  "https://console.optimism.io/faucet",
  "https://faucet.quicknode.com/base/sepolia",
];

function readEnvFile(file) {
  return fs.existsSync(file) ? parseEnv(fs.readFileSync(file, "utf8")) : {};
}

function printSettings({ chainId, flexPassAddress, owner }) {
  console.log(`
FlexPass is live on Base Sepolia: ${EXPLORER}/address/${flexPassAddress}
Owner (admin console): ${owner}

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

Next: send it free Base Sepolia test ETH (about 0.001 ETH is enough) from a faucet, e.g.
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

  // Each step checks what is already done, so an interrupted run can simply be repeated
  let flexPassAddress = env.FLEXPASS_CONTRACT_ADDRESS;
  const isDeployed = !!flexPassAddress && (await provider.getCode(flexPassAddress)) !== "0x";

  if (!isDeployed) {
    // Enough for the deploy and setup transactions at today's gas price (with a 2x margin), plus the minter's gas money
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, deployer);
    const fees = await provider.getFeeData();
    const gasPrice = fees.maxFeePerGas ?? fees.gasPrice;
    const deployGas = await provider.estimateGas({ ...(await factory.getDeployTransaction(USDC_ADDRESS)), from: deployer.address });
    const needed = (deployGas + SETUP_GAS) * gasPrice * 2n + MINTER_FUNDING;

    const balance = await provider.getBalance(deployer.address);
    if (balance < needed) {
      const eth = (wei) => Number(ethers.formatEther(wei)).toFixed(6);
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
  if ((await provider.getBalance(minter.address)) < MINTER_FUNDING / 2n) {
    console.log(`Funding the minter wallet ${minter.address} with ${ethers.formatEther(MINTER_FUNDING)} ETH for gas...`);
    await (await deployer.sendTransaction({ to: minter.address, value: MINTER_FUNDING })).wait();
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

  printSettings({ chainId, flexPassAddress, owner: await flexPass.owner() });
}

main().catch((error) => {
  console.error(error.shortMessage ?? error.message ?? error);
  process.exitCode = 1;
});
