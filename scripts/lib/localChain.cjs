// Shared by scripts/deploy-local.cjs and scripts/dev.mjs
const fs = require("fs");
const path = require("path");
const { parseEnv } = require("util");

const ROOT = path.join(__dirname, "..", "..");
const ENV_FILE = path.join(ROOT, ".env.local");
const LOCAL_RPC = "http://127.0.0.1:8545";
const LOCAL_CHAIN_ID = 31337;

// Updates or appends KEY=value lines in an env file (.env.local by default), leaving everything else untouched
function upsertEnv(values, file = ENV_FILE, header = "# Local chain (written by npm run deploy:local / npm run dev)") {
  const lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/) : [];
  const pending = new Map(Object.entries(values));
  const updated = lines.map((line) => {
    const key = line.match(/^\s*([A-Z0-9_]+)\s*=/)?.[1];
    if (!key || !pending.has(key)) return line;
    const value = pending.get(key);
    pending.delete(key);
    return `${key}=${value}`;
  });
  while (updated.length && updated[updated.length - 1] === "") updated.pop();
  if (pending.size) {
    if (!updated.includes(header)) updated.push("", header);
    for (const [key, value] of pending) updated.push(`${key}=${value}`);
  }
  fs.writeFileSync(file, updated.join("\n") + "\n");
}

function readEnvLocal() {
  return fs.existsSync(ENV_FILE) ? parseEnv(fs.readFileSync(ENV_FILE, "utf8")) : {};
}

/**
 * Deploys MockUSDC + FlexPass with Hardhat's ethers (hre.ethers), authorizes a funded
 * minter wallet for the payment server, and writes the settings into .env.local.
 * If LOCAL_OWNER_ADDRESS is set, that address gets test ETH + USDC and becomes the owner,
 * so it can use the admin console after every fresh local chain.
 */
async function deployLocal(ethers) {
  const [owner] = await ethers.getSigners();
  const usdc = await ethers.deployContract("MockUSDC");
  await usdc.waitForDeployment();
  const flexPass = await ethers.deployContract("FlexPass", [await usdc.getAddress()]);
  await flexPass.waitForDeployment();

  // The payment server mints Razorpay-paid passes from this wallet
  const minter = ethers.Wallet.createRandom();
  await (await owner.sendTransaction({ to: minter.address, value: ethers.parseEther("10") })).wait();
  await (await flexPass.setMinter(minter.address)).wait();

  const ownerAddress = process.env.LOCAL_OWNER_ADDRESS || readEnvLocal().LOCAL_OWNER_ADDRESS;
  if (ownerAddress) {
    if (!ethers.isAddress(ownerAddress)) throw new Error(`LOCAL_OWNER_ADDRESS is not a valid address: ${ownerAddress}`);
    await (await owner.sendTransaction({ to: ownerAddress, value: ethers.parseEther("10") })).wait();
    await (await usdc.mint(ownerAddress, 1000n * 10n ** 6n)).wait();
    await (await flexPass.transferOwnership(ownerAddress)).wait();
  }

  const flexPassAddress = await flexPass.getAddress();
  const usdcAddress = await usdc.getAddress();
  upsertEnv({
    VITE_CHAIN_ID: String(LOCAL_CHAIN_ID),
    VITE_RPC_URL: LOCAL_RPC,
    VITE_FLEXPASS_CONTRACT_ADDRESS: flexPassAddress,
    VITE_USDC_CONTRACT_ADDRESS: usdcAddress,
    RPC_URL: LOCAL_RPC,
    FLEXPASS_CONTRACT_ADDRESS: flexPassAddress,
    MINTER_PRIVATE_KEY: minter.privateKey,
  });

  return { flexPassAddress, usdcAddress, owner: ownerAddress || owner.address, minter: minter.address };
}

module.exports = { ENV_FILE, LOCAL_RPC, LOCAL_CHAIN_ID, upsertEnv, deployLocal };
