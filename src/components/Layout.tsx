import React from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/providers/ThemeProvider'
import { APP_CHAIN, BLOCK_EXPLORER_URL, FLEXPASS_ADDRESS } from '@/config/constants'
import { shortAddress } from '@/lib/format'
import { WalletButton } from './WalletButton'
import { ChainStatusBanner } from './ChainStatusBanner'

interface LayoutProps {
  children: React.ReactNode
}

const NAVIGATION = [
  { name: 'Home', href: '/' },
  { name: 'My Passes', href: '/dashboard' },
  { name: 'Buy Pass', href: '/buy' },
  { name: 'Admin', href: '/admin' },
]

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `relative whitespace-nowrap py-1 text-xs font-bold uppercase tracking-[0.14em] transition-colors duration-200 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:bg-accent after:transition-transform after:duration-300 ${
    isActive ? 'text-ink after:scale-x-100' : 'text-muted after:scale-x-0 hover:text-ink hover:after:scale-x-100'
  }`

function NavLinks() {
  return (
    <>
      {NAVIGATION.map((item) => (
        <NavLink key={item.href} to={item.href} end={item.href === '/'} className={navLinkClass}>
          {item.name}
        </NavLink>
      ))}
    </>
  )
}

export function Layout({ children }: LayoutProps) {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <header className="border-b-[1.5px] border-ink">
        <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-7">
          <Link to="/" className="group flex items-center gap-2.5" aria-label="FlexPass home">
            <span className="grid h-9 w-9 -rotate-12 place-items-center rounded-full bg-accent font-display text-lg font-bold text-white transition-transform duration-300 group-hover:rotate-0">
              F
            </span>
            <span className="hidden font-display text-[26px] font-bold italic tracking-[-0.02em] min-[420px]:inline">
              FlexPass
            </span>
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <NavLinks />
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="icon-btn"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
            </button>
            <WalletButton />
          </div>
        </div>

        <nav className="flex justify-between gap-4 overflow-x-auto border-t-[1.5px] border-dashed border-line px-5 py-3 [scrollbar-width:none] min-[400px]:justify-start min-[400px]:gap-6 md:hidden max-[359px]:[&>a]:tracking-[0.06em]">
          <NavLinks />
        </nav>
      </header>

      <ChainStatusBanner />

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-7 sm:py-14">
        {children}
      </main>

      <footer className="mt-16 bg-ink text-paper">
        <div className="mx-auto max-w-6xl overflow-hidden px-5 pb-8 pt-12 sm:px-7">
          <div className="font-display text-[clamp(72px,15vw,190px)] font-bold italic leading-[0.85] tracking-[-0.05em] text-accent">
            FlexPass
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-4 text-sm opacity-70">
            <span>Subscriptions by the hour · Built on {APP_CHAIN.name}</span>
            {FLEXPASS_ADDRESS && (
              BLOCK_EXPLORER_URL ? (
                <a
                  href={`${BLOCK_EXPLORER_URL}/address/${FLEXPASS_ADDRESS}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono transition-colors duration-200 hover:text-accent"
                >
                  Contract {shortAddress(FLEXPASS_ADDRESS)}
                </a>
              ) : (
                <span className="font-mono">Contract {shortAddress(FLEXPASS_ADDRESS)}</span>
              )
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
