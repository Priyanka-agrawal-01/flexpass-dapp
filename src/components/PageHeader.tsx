import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

interface PageHeaderProps {
  kicker?: string
  title: React.ReactNode // wrap a word in <em> to set it in italic tomato
  description?: React.ReactNode
  action?: React.ReactNode
  back?: { to: string; label: string }
}

export function PageHeader({ kicker, title, description, action, back }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-6 border-b-[1.5px] border-ink pb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link
            to={back.to}
            className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors duration-200 hover:text-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            {back.label}
          </Link>
        )}
        {kicker && <div className="kicker mb-4 flex">{kicker}</div>}
        <h1 className="h-display text-5xl sm:text-6xl">{title}</h1>
        {description && <p className="mt-4 max-w-xl text-muted">{description}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  )
}
