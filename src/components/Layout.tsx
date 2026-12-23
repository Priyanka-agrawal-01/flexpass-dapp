import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Moon, Sun, Wallet, Settings, Home, ShoppingCart, Ticket } from 'lucide-react'
import { useTheme } from '@/providers/ThemeProvider'
import { WalletButton } from './WalletButton'
import { ChainStatusBanner } from './ChainStatusBanner'

interface LayoutProps {
  children: React.ReactNode
}

export function Layout({ children }: LayoutProps) {
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()

  const navigation = [
    { name: 'Home', href: '/', icon: Home },
    { name: 'My Passes', href: '/dashboard', icon: Ticket },
    { name: 'Buy Pass', href: '/buy', icon: ShoppingCart },
    { name: 'Admin', href: '/admin', icon: Settings },
  ]

  const navLinkClass = (href: string) => `flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors duration-200 ${
    location.pathname === href
      ? 'bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300'
      : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700'
  }`

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-soft border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center">
              <Link to="/" className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-white" />
                </div>
                <span className="hidden sm:inline text-xl font-bold text-gray-900 dark:text-white">
                  FlexPass
                </span>
              </Link>
            </div>

            {/* Navigation */}
            <nav className="hidden md:flex space-x-2 lg:space-x-4">
              {navigation.map((item) => {
                const Icon = item.icon
                return (
                  <Link key={item.name} to={item.href} className={navLinkClass(item.href)}>
                    <Icon className="w-4 h-4" />
                    <span>{item.name}</span>
                  </Link>
                )
              })}
            </nav>

            {/* Right side */}
            <div className="flex items-center space-x-2 sm:space-x-4">
              {/* Theme toggle */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors duration-200"
                aria-label="Toggle theme"
              >
                {theme === 'light' ? (
                  <Moon className="w-5 h-5" />
                ) : (
                  <Sun className="w-5 h-5" />
                )}
              </button>

              {/* Wallet button */}
              <WalletButton />
            </div>
          </div>
        </div>

        {/* Mobile navigation */}
        <nav className="md:hidden flex space-x-1 overflow-x-auto px-4 pb-2">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <Link key={item.name} to={item.href} className={navLinkClass(item.href)}>
                <Icon className="w-4 h-4" />
                <span>{item.name}</span>
              </Link>
            )
          })}
        </nav>
      </header>

      <ChainStatusBanner />

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  )
}
