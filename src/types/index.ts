export interface Provider {
  id: number;
  name: string;
  logoUrl: string;
  hourlyRateUsdc: number;
  active: boolean;
}

export interface Pass {
  tokenId: number;
  providerId: number;
  expiryTimestamp: number;
  purchaseTimestamp: number;
  buyer: string;
  durationSeconds: number;
  pricePaid: number;
  provider?: Provider;
  owner?: string | null; // null once the pass is revoked
}

export interface PassMetadata {
  name: string;
  description: string;
  image: string;
  attributes: Array<{
    trait_type: string;
    value: string;
  }>;
}

export interface WalletState {
  address: `0x${string}` | null;
  isConnected: boolean;
  usdcBalance: string;
  isLoading: boolean;
  error: string | null;
}

export interface ContractAddresses {
  flexPass: string;
  usdc: string;
}

export interface BuyPassParams {
  providerId: number;
  durationSeconds: number;
  price: string;
}

export interface ExtendPassParams {
  tokenId: number;
  additionalSeconds: number;
  additionalCost: string;
}

export type DurationUnit = 'hours' | 'days';

export interface PricingCalculation {
  duration: number;
  unit: DurationUnit;
  durationSeconds: number;
  priceUsdc: string;
  hourlyRate: number;
}
