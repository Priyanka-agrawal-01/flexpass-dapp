// Mock API endpoints for x402 integration and sample data

export interface X402PaymentRequest {
  amount: string
  currency: 'USDC'
  providerId: number
  duration: number
  unit: 'hours' | 'days'
}

export interface X402PaymentResponse {
  paymentId: string
  status: 'pending' | 'completed' | 'failed'
  transactionHash?: string
  tokenId?: number
}

// Mock x402 payment endpoint
export async function createX402Payment(request: X402PaymentRequest): Promise<X402PaymentResponse> {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 1000))
  
  // Mock successful payment
  return {
    paymentId: `x402_${Date.now()}`,
    status: 'completed',
    transactionHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random() * 16).toString(16)).join(''),
    tokenId: Math.floor(Math.random() * 1000) + 100,
  }
}

// Mock x402 payment status check
export async function getX402PaymentStatus(paymentId: string): Promise<X402PaymentResponse> {
  await new Promise(resolve => setTimeout(resolve, 500))
  
  return {
    paymentId,
    status: 'completed',
    transactionHash: '0x' + Array.from({length: 64}, () => Math.floor(Math.random() * 16).toString(16)).join(''),
    tokenId: Math.floor(Math.random() * 1000) + 100,
  }
}

// Sample JSON data for passes
export const SAMPLE_PASSES_JSON = {
  "passes": [
    {
      "tokenId": 1,
      "providerId": 1,
      "providerName": "ChatGPT",
      "expiryTimestamp": 1693526400,
      "purchaseTimestamp": 1693522800,
      "durationSeconds": 3600,
      "pricePaid": "5.00",
      "status": "active",
      "metadata": {
        "name": "ChatGPT Pass #1",
        "description": "1-hour access to ChatGPT Premium",
        "image": "https://cdn.openai.com/API/logo-chatgpt.svg",
        "attributes": [
          {"trait_type": "Provider", "value": "ChatGPT"},
          {"trait_type": "Duration", "value": "1 hour"},
          {"trait_type": "Price", "value": "$5.00 USDC"}
        ]
      }
    },
    {
      "tokenId": 2,
      "providerId": 2,
      "providerName": "Spotify",
      "expiryTimestamp": 1693612800,
      "purchaseTimestamp": 1693526400,
      "durationSeconds": 86400,
      "pricePaid": "48.00",
      "status": "active",
      "metadata": {
        "name": "Spotify Pass #2",
        "description": "24-hour access to Spotify Premium",
        "image": "https://storage.googleapis.com/pr-newsroom-wp/1/2018/11/Spotify_Logo_CMYK_Black.png",
        "attributes": [
          {"trait_type": "Provider", "value": "Spotify"},
          {"trait_type": "Duration", "value": "24 hours"},
          {"trait_type": "Price", "value": "$48.00 USDC"}
        ]
      }
    }
  ],
  "providers": [
    {
      "id": 1,
      "name": "ChatGPT",
      "logoUrl": "https://cdn.openai.com/API/logo-chatgpt.svg",
      "hourlyRate": 5.00,
      "description": "AI-powered conversational assistant",
      "category": "AI Tools",
      "active": true
    },
    {
      "id": 2,
      "name": "Spotify",
      "logoUrl": "https://storage.googleapis.com/pr-newsroom-wp/1/2018/11/Spotify_Logo_CMYK_Black.png",
      "hourlyRate": 2.00,
      "description": "Music streaming service",
      "category": "Entertainment",
      "active": true
    },
    {
      "id": 3,
      "name": "Netflix",
      "logoUrl": "https://assets.nflxext.com/ffe/siteui/common/icons/nficon2016.png",
      "hourlyRate": 3.00,
      "description": "Video streaming platform",
      "category": "Entertainment",
      "active": true
    },
    {
      "id": 4,
      "name": "Kindle",
      "logoUrl": "https://m.media-amazon.com/images/I/11tViNK8IlL.png",
      "hourlyRate": 1.50,
      "description": "Digital book reading service",
      "category": "Education",
      "active": true
    }
  ],
  "analytics": {
    "totalRevenue": 1234.56,
    "totalPasses": 156,
    "activePasses": 42,
    "topProviders": [
      {"name": "ChatGPT", "revenue": 450.00, "passes": 90},
      {"name": "Spotify", "revenue": 384.00, "passes": 32},
      {"name": "Netflix", "revenue": 300.56, "passes": 25},
      {"name": "Kindle", "revenue": 100.00, "passes": 9}
    ]
  }
}

// Mock API endpoints
export const API_ENDPOINTS = {
  // Pass management
  GET_USER_PASSES: '/api/passes/:address',
  GET_PASS_DETAIL: '/api/passes/:tokenId',
  CREATE_PASS: '/api/passes',
  EXTEND_PASS: '/api/passes/:tokenId/extend',
  REVOKE_PASS: '/api/passes/:tokenId/revoke',
  
  // Provider management
  GET_PROVIDERS: '/api/providers',
  CREATE_PROVIDER: '/api/providers',
  UPDATE_PROVIDER: '/api/providers/:id',
  DELETE_PROVIDER: '/api/providers/:id',
  
  // Analytics
  GET_ANALYTICS: '/api/analytics',
  GET_REVENUE_CHART: '/api/analytics/revenue',
  
  // x402 integration
  X402_CREATE_PAYMENT: '/api/x402/payments',
  X402_GET_PAYMENT: '/api/x402/payments/:id',
  X402_WEBHOOK: '/api/x402/webhook',
}

// Mock webhook payload for x402
export const SAMPLE_X402_WEBHOOK = {
  "event": "payment.completed",
  "data": {
    "paymentId": "x402_1693526400123",
    "amount": "5.00",
    "currency": "USDC",
    "status": "completed",
    "transactionHash": "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
    "blockNumber": 12345678,
    "timestamp": 1693526400,
    "metadata": {
      "providerId": 1,
      "duration": 3600,
      "userAddress": "0x1234567890123456789012345678901234567890"
    }
  }
}
