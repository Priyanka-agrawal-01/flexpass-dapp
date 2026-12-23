// The parts of FlexPass.sol the payment server uses
export const FLEXPASS_ABI = [
  'function calculatePrice(uint256 providerId, uint256 durationSeconds) view returns (uint256)',
  'function hasActivePass(address user, uint256 providerId) view returns (bool)',
  'function passByPaymentRef(bytes32 paymentRef) view returns (uint256)',
  'function issuePass(address to, uint256 providerId, uint256 durationSeconds, bytes32 paymentRef) returns (uint256)',
  'function minter() view returns (address)',
  'function owner() view returns (address)',
  'event PassIssued(uint256 indexed tokenId, address indexed to, bytes32 paymentRef)',
]
