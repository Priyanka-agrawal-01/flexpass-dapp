// CommonJS config: package.json sets "type": "module", which Hardhat 2 configs don't support
require("@nomicfoundation/hardhat-ethers");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.19",
    // Without the optimizer FlexPass exceeds the 24 KB contract size limit
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
};
