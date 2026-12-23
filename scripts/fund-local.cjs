// Gives an address 10 test ETH and 1,000 test USDC on the local chain, so it can pay with USDC.
// Usage: npm run fund:local -- <address> [--make-owner]
//   --make-owner also transfers FlexPass ownership to it, to try the admin console
const path = require("path");
const { ethers } = require("ethers");

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(__dirname, "..", file));
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }
}

async function main() {
  const [address, flag] = process.argv.slice(2);
  if (!ethers.isAddress(address)) {
    throw new Error("Usage: npm run fund:local -- <address> [--make-owner]");
  }
  const usdcAddress = process.env.VITE_USDC_CONTRACT_ADDRESS;
  const flexPassAddress = process.env.VITE_FLEXPASS_CONTRACT_ADDRESS;
  if (!usdcAddress || !flexPassAddress) {
    throw new Error("No local contracts in .env.local. Run npm run chain, then npm run deploy:local.");
  }

  const provider = new ethers.JsonRpcProvider(process.env.VITE_RPC_URL || "http://127.0.0.1:8545");
  // Account #0 of the Hardhat node: it deployed the contracts and owns FlexPass
  const deployer = await provider.getSigner(0);

  await (await deployer.sendTransaction({ to: address, value: ethers.parseEther("10") })).wait();
  const usdc = new ethers.Contract(usdcAddress, ["function mint(address to, uint256 amount)"], deployer);
  await (await usdc.mint(address, 1000n * 10n ** 6n)).wait();
  console.log(`Sent 10 ETH and 1,000 USDC to ${address}`);

  if (flag === "--make-owner") {
    const flexPass = new ethers.Contract(flexPassAddress, ["function transferOwnership(address newOwner)"], deployer);
    await (await flexPass.transferOwnership(address)).wait();
    console.log(`FlexPass is now owned by ${address}`);
  }
}

main().catch((error) => {
  console.error(error.shortMessage ?? error.message ?? error);
  process.exitCode = 1;
});
