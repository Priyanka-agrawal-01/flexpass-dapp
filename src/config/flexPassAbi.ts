import { parseAbi } from 'viem'

// The parts of contracts/FlexPass.sol the frontend reads and writes
export const FLEXPASS_ABI = parseAbi([
  'function nextProviderId() view returns (uint256)',
  'function providers(uint256 providerId) view returns (string name, string logoUrl, uint256 hourlyRateUsdc, bool active)',
  'function passes(uint256 tokenId) view returns (uint256 providerId, uint256 expiryTimestamp, uint256 purchaseTimestamp, address buyer, uint256 durationSeconds, uint256 pricePaid)',
  'function getPassesByOwner(address owner) view returns (uint256[])',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function activePassByProvider(address user, uint256 providerId) view returns (uint256)',
  'function calculatePrice(uint256 providerId, uint256 durationSeconds) view returns (uint256)',
  'function buyPass(uint256 providerId, uint256 durationSeconds) returns (uint256)',
  'function extendPass(uint256 tokenId, uint256 additionalSeconds)',
  'function revokePass(uint256 tokenId)',
  // Owner (admin console)
  'function owner() view returns (address)',
  'function totalCollectedUsdc() view returns (uint256)',
  'function addProvider(string name, string logoUrl, uint256 hourlyRateUsdc) returns (uint256)',
  'function updateProvider(uint256 providerId, string name, string logoUrl, uint256 hourlyRateUsdc, bool active)',
  'function withdrawUsdc(uint256 amount)',
])
