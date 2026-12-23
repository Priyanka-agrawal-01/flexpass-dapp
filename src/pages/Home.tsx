import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, CreditCard, ShieldCheck, Ticket } from 'lucide-react'
import { ProviderLogo } from '@/components/ProviderLogo'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { useProviders } from '@/hooks/useProviders'
import { useWallet } from '@/hooks/useWallet'

const STEPS = [
  {
    icon: Clock,
    title: 'Pick a service and duration',
    description: 'Choose how many hours or days you need. You pay for that time only.',
  },
  {
    icon: CreditCard,
    title: 'Pay your way',
    description: 'Pay with USDC from a crypto wallet, or by card, UPI or netbanking through Razorpay.',
  },
  {
    icon: ShieldCheck,
    title: 'Get your pass',
    description: 'Your pass is an NFT that stays valid until it expires. Extend it any time.',
  },
]

export function Home() {
  const { isConnected } = useWallet()
  const { activeProviders, isLoading, error } = useProviders()

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="text-center py-8 sm:py-12">
        <div className="inline-flex items-center space-x-2 bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 px-3 py-1 rounded-full text-sm font-medium mb-6">
          <Ticket className="w-4 h-4" />
          <span>Micro-subscriptions, by the hour</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-4">
          Pay only for the hours you use
        </h1>
        <p className="max-w-2xl mx-auto text-lg text-gray-600 dark:text-gray-400 mb-8">
          FlexPass gives you short-term access to services like ChatGPT, Spotify, Netflix and Kindle.
          No monthly plans, and no crypto wallet needed when you pay with Razorpay.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link to="/buy" className="btn-primary px-6 py-3 text-lg flex items-center space-x-2">
            <span>Buy a Pass</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link to="/dashboard" className="btn-outline px-6 py-3 text-lg">
            {isConnected ? 'My Passes' : 'View My Passes'}
          </Link>
        </div>
      </section>

      {/* Providers */}
      <section>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
          Available services
        </h2>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner size="lg" />
          </div>
        ) : error ? (
          <p className="text-red-600 dark:text-red-400 break-words">
            Could not load services: {error}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {activeProviders.map((provider) => (
              <Link
                key={provider.id}
                to={`/buy?provider=${provider.id}`}
                className="card flex items-center space-x-4 hover:shadow-soft-lg hover:border-primary-300 dark:hover:border-primary-700 transition-all duration-200"
              >
                <ProviderLogo name={provider.name} logoUrl={provider.logoUrl} />
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                    {provider.name}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    ${(provider.hourlyRateUsdc / 1000000).toFixed(2)}/hour
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
          How it works
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map(({ icon: Icon, title, description }, index) => (
            <div key={title} className="card">
              <div className="flex items-center space-x-3 mb-3">
                <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center">
                  <Icon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                </div>
                <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                  Step {index + 1}
                </span>
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                {title}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
