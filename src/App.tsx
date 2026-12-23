import React from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { WagmiProvider } from './providers/WagmiProvider'
import { ThemeProvider } from './providers/ThemeProvider'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { Dashboard } from './pages/Dashboard'
import { BuyPass } from './pages/BuyPass'
import { PassDetail } from './pages/PassDetail'
import { AdminConsole } from './pages/AdminConsole'
import { EmptyState } from './components/EmptyState'

function App() {
  return (
    <ThemeProvider>
      <WagmiProvider>
        <Router>
          <Layout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/buy" element={<BuyPass />} />
              <Route path="/pass/:tokenId" element={<PassDetail />} />
              <Route path="/admin" element={<AdminConsole />} />
              <Route
                path="*"
                element={
                  <EmptyState
                    title="Page Not Found"
                    description="That page doesn't exist."
                    actionLabel="Go Home"
                    actionHref="/"
                  />
                }
              />
            </Routes>
          </Layout>
        </Router>
      </WagmiProvider>
    </ThemeProvider>
  )
}

export default App
