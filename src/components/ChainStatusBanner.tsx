import React, { useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { CHAIN_UNREACHABLE, fetchBlockNumber } from '@/lib/flexPass'

// Warns on every page while the blockchain is unreachable, and reloads all data once it's back
export function ChainStatusBanner() {
  const queryClient = useQueryClient()
  const wasDown = useRef(false)

  const { isError } = useQuery(['chainStatus'], fetchBlockNumber, {
    refetchInterval: 5000,
    retry: false,
    onError: () => {
      wasDown.current = true
    },
    onSuccess: () => {
      if (wasDown.current) {
        wasDown.current = false
        queryClient.invalidateQueries()
      }
    },
  })

  if (!isError) return null

  return (
    <div className="bg-red-600 text-white text-sm px-4 py-2">
      <div className="max-w-7xl mx-auto flex items-center justify-center space-x-2 text-center">
        <AlertTriangle className="w-4 h-4 flex-shrink-0" />
        <span>{CHAIN_UNREACHABLE}</span>
      </div>
    </div>
  )
}
