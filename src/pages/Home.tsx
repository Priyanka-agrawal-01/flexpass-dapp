import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ProviderLogo } from '@/components/ProviderLogo'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { STAMP_CLASSES, Ticket } from '@/components/Ticket'
import { useProviders } from '@/hooks/useProviders'
import { useWallet } from '@/hooks/useWallet'
import { useCountdown } from '@/hooks/useCountdown'
import { APP_CHAIN } from '@/config/constants'
import { providerDescription, ticketTone, usd } from '@/lib/format'
import type { Provider } from '@/types'

const STEPS = [
  { n: 'i.', title: 'Pick a service and time', description: 'Choose hours or days. You pay for exactly that, nothing more.' },
  { n: 'ii.', title: 'Pay your way', description: 'USDC from a crypto wallet, or card, UPI and netbanking through Razorpay.' },
  { n: 'iii.', title: 'Keep your ticket', description: 'Your pass is an NFT with a live countdown. Extend it whenever you like.' },
]

// Shown before the providers load, and if the chain can't be reached
const SAMPLE_PROVIDERS: Provider[] = [
  { id: 1, name: 'ChatGPT', logoUrl: '', hourlyRateUsdc: 5_000_000, active: true },
  { id: 3, name: 'Netflix', logoUrl: '', hourlyRateUsdc: 3_000_000, active: true },
]

const DEMO_HOURS = 3

// The decorative ticket pair in the hero, with a countdown that ticks like a real pass
function HeroTickets({ front, back }: { front: Provider; back: Provider }) {
  const [demoExpiry] = useState(() => Math.floor(Date.now() / 1000) + DEMO_HOURS * 3600 - 19)
  const { label } = useCountdown(demoExpiry)
  const frontTone = ticketTone(front.id, front.name)
  const backTone = ticketTone(back.id, back.name)

  return (
    <div className="group relative mx-auto h-[340px] w-full max-w-[440px] sm:h-[400px]" aria-hidden="true">
      <div className="ticket-shadow absolute left-6 top-0 w-[88%] rotate-[8deg] transition-transform duration-500 group-hover:translate-x-3 group-hover:rotate-[11deg]">
        <Ticket tone={backTone === frontTone ? 'tomato' : backTone} serial="0039">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-70">Admit one · 2 hours</span>
          <span className="mt-2 truncate font-display text-4xl font-bold leading-none tracking-[-0.02em]">{back.name}</span>
          <span className="mt-1 text-[13px] opacity-75">{providerDescription(back.name)}</span>
        </Ticket>
      </div>
      <div className="ticket-shadow absolute left-0 top-[110px] w-[94%] -rotate-[5deg] transition-transform duration-500 group-hover:-translate-y-2 group-hover:-rotate-1 sm:top-[130px]">
        <Ticket tone={frontTone} serial="0042">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-70">Admit one · {DEMO_HOURS} hours</span>
          <span className="mt-2 truncate font-display text-[40px] font-bold leading-none tracking-[-0.02em]">{front.name}</span>
          <span className="mt-1 text-[13px] opacity-75">
            {DEMO_HOURS} hours · {usd(front.hourlyRateUsdc * DEMO_HOURS)}
          </span>
          <div className="mt-auto flex items-end justify-between gap-3 pt-5">
            <div>
              <span className="block text-[10px] uppercase tracking-[0.2em] opacity-60">Time left</span>
              <span className="font-mono text-[28px] font-bold tracking-[-0.02em]">{label}</span>
            </div>
            <span className={`stamp ${STAMP_CLASSES[frontTone]}`}>Valid</span>
          </div>
        </Ticket>
      </div>
    </div>
  )
}

function Marquee({ providers }: { providers: Provider[] }) {
  const items = [
    ...providers.map((p) => `${p.name} ${usd(p.hourlyRateUsdc)}/hr`),
    'Pay by UPI',
    'Pay in USDC',
    'No monthly plans',
  ]
  const run = (hidden: boolean) => (
    <div className="flex shrink-0 items-center gap-12 pr-12" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <React.Fragment key={i}>
          <span>{item}</span>
          <span className="text-lg not-italic text-mustard">✦</span>
        </React.Fragment>
      ))}
    </div>
  )

  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 overflow-hidden border-y-[1.5px] border-ink bg-ink text-paper">
      <div className="flex w-max animate-marquee py-4 font-display text-2xl italic motion-reduce:animate-none">
        {run(false)}
        {run(true)}
      </div>
    </div>
  )
}

export function Home() {
  const { isConnected } = useWallet()
  const { activeProviders, isLoading, error } = useProviders()

  const heroProviders = activeProviders.length >= 2 ? activeProviders : SAMPLE_PROVIDERS
  const front = heroProviders[0]
  const back = heroProviders.find((p) => p.name.toLowerCase() === 'netflix' && p.id !== front.id) ?? heroProviders[1]
  const example = activeProviders[0] ?? SAMPLE_PROVIDERS[0]

  return (
    <div>
      {/* Hero */}
      <section className="grid items-center gap-12 pb-20 pt-2 lg:grid-cols-[1.15fr_0.85fr] lg:pt-6">
        <div>
          <span className="kicker">Micro-subscriptions on {APP_CHAIN.name}</span>
          <h1 className="h-display mb-7 mt-6 text-[clamp(54px,8vw,104px)]">
            Subscriptions, <em>by the hour.</em>
          </h1>
          <p className="max-w-[500px] text-lg text-muted sm:text-xl">
            Rent an evening of Netflix or an afternoon of ChatGPT. Every pass is a ticket
            (an NFT, really) that's good until the clock runs out.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <Link to="/buy" className="btn-primary btn-lg">
              Buy a pass <ArrowRight className="h-5 w-5" />
            </Link>
            <Link to="/dashboard" className="btn-outline btn-lg">
              {isConnected ? 'My passes' : 'View my passes'}
            </Link>
          </div>
          <p className="mt-6 text-sm text-muted">
            No crypto wallet? Pay by card, UPI or netbanking with Razorpay.
          </p>
        </div>

        <HeroTickets front={front} back={back} />
      </section>

      <Marquee providers={activeProviders} />

      {/* Services */}
      <section className="pt-24">
        <div className="mb-10 grid gap-6 md:grid-cols-2 md:items-end">
          <h2 className="h-display text-[clamp(40px,5vw,64px)]">
            Now <em>showing.</em>
          </h2>
          <p className="max-w-md text-muted md:justify-self-end md:text-lg">
            Pick a service, choose the hours, and you're in. Prices are per hour, paid in USDC or in rupees.
          </p>
        </div>

        {isLoading ? (
          <div className="flex justify-center border-t-[1.5px] border-ink py-12 text-accent">
            <LoadingSpinner size="lg" />
          </div>
        ) : error ? (
          <p className="notice-error break-words">Could not load services: {error}</p>
        ) : (
          <div className="border-t-[1.5px] border-ink">
            {activeProviders.map((provider, index) => (
              <Link
                key={provider.id}
                to={`/buy?provider=${provider.id}`}
                className="group grid grid-cols-[1fr_auto] items-center gap-4 border-b-[1.5px] border-ink px-2 py-6 transition-all duration-300 hover:bg-card sm:grid-cols-[44px_auto_1fr_1fr_auto_auto] sm:gap-6 sm:hover:pl-5"
              >
                <span className="hidden font-mono text-sm text-muted sm:block">{String(index + 1).padStart(2, '0')}</span>
                <ProviderLogo name={provider.name} logoUrl={provider.logoUrl} className="hidden sm:flex" />
                <span className="truncate font-display text-[32px] font-medium leading-none tracking-[-0.02em] sm:text-[40px]">
                  {provider.name}
                </span>
                <span className="hidden text-muted sm:block">{providerDescription(provider.name)}</span>
                <span className="text-right">
                  <span className="block font-display text-2xl font-bold sm:text-3xl">{usd(provider.hourlyRateUsdc)}</span>
                  <span className="block text-xs text-muted">per hour</span>
                </span>
                <span className="hidden h-12 w-12 place-items-center rounded-full border-[1.5px] border-ink transition-all duration-300 group-hover:-rotate-45 group-hover:border-accent group-hover:bg-accent group-hover:text-white sm:grid">
                  <ArrowRight className="h-5 w-5" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="pt-28">
        <div className="mb-10 grid gap-6 md:grid-cols-2 md:items-end">
          <h2 className="h-display text-[clamp(40px,5vw,64px)]">
            Three steps. <em>No monthly bill.</em>
          </h2>
          <p className="max-w-md text-muted md:justify-self-end md:text-lg">
            No sign-up form, no auto-renew, nothing to cancel later.
          </p>
        </div>
        <div className="grid gap-[1.5px] overflow-hidden rounded-3xl border-[1.5px] border-ink bg-ink md:grid-cols-3">
          {STEPS.map(({ n, title, description }) => (
            <div key={n} className="bg-card px-7 pb-9 pt-8">
              <div className="font-display text-7xl italic leading-none text-accent">{n}</div>
              <h3 className="mb-2 mt-5 font-display text-2xl tracking-[-0.01em]">{title}</h3>
              <p className="text-muted">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Two ways to pay */}
      <section className="grid gap-8 pt-28 md:grid-cols-2">
        <div className="ticket-shadow">
          <div className="receipt">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Option A · Crypto wallet</span>
            <h3 className="mb-3 mt-3 font-display text-[34px] font-medium leading-[1.05] tracking-[-0.02em]">Pay in USDC.</h3>
            <p className="text-muted">Connect Coinbase Wallet and the pass mints straight to your address.</p>
            <div className="mt-6 border-t-[1.5px] border-dashed border-ink/40 pt-3">
              <div className="receipt-row"><span>{example.name} × 3 h</span><span>{(example.hourlyRateUsdc * 3 / 1_000_000).toFixed(2)} USDC</span></div>
              <div className="receipt-row"><span>Network</span><span>{APP_CHAIN.name}</span></div>
              <div className="receipt-row"><span>Pass goes to</span><span>Your wallet</span></div>
            </div>
          </div>
        </div>
        <div className="ticket-shadow">
          <div className="receipt bg-pine text-cream">
            <span className="text-xs font-bold uppercase tracking-[0.2em] opacity-70">Option B · No wallet needed</span>
            <h3 className="mb-3 mt-3 font-display text-[34px] font-medium leading-[1.05] tracking-[-0.02em]">Card, UPI or netbanking.</h3>
            <p className="opacity-80">Pay in rupees with Razorpay. We keep a guest account in your browser and mint the pass to it.</p>
            <div className="mt-6 border-t-[1.5px] border-dashed border-cream/40 pt-3">
              <div className="receipt-row"><span>{example.name} × 3 h</span><span>in INR</span></div>
              <div className="receipt-row"><span>Paid via</span><span>UPI · card · bank</span></div>
              <div className="receipt-row"><span>Pass goes to</span><span>Guest account</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="mt-28 border-t-[1.5px] border-ink pt-20 text-center">
        <h2 className="h-display text-[clamp(44px,6.5vw,84px)]">
          The show starts <em>whenever you do.</em>
        </h2>
        <Link to="/buy" className="btn-primary btn-lg mt-10">
          Buy a pass <ArrowRight className="h-5 w-5" />
        </Link>
      </section>
    </div>
  )
}
