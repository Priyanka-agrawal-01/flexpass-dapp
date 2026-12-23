// Deploys MockUSDC + FlexPass to a separately running local chain (npm run chain) and
// writes the settings into .env.local. `npm run dev` does this automatically.
// Usage: npm run deploy:local
const { ethers, network } = require("hardhat");
const { deployLocal } = require("./lib/localChain.cjs");

async function main() {
  if (network.name !== "localhost") {
    throw new Error("Deploy to the local chain with: npm run deploy:local");
  }

  const result = await deployLocal(ethers);
  console.log(`FlexPass:  ${result.flexPassAddress}`);
  console.log(`MockUSDC:  ${result.usdcAddress}`);
  console.log(`Owner:     ${result.owner}`);
  console.log(`Minter:    ${result.minter}`);
  console.log(`\nUpdated .env.local. Restart "npm run dev" to pick it up.`);
  console.log(`Fund a test account with: npm run fund:local -- <address>`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exitCode = 1;
});
