import React from 'react'
import { Link } from 'react-router-dom'
import { Ticket } from 'lucide-react'

interface EmptyStateProps {
  title: string
  description: string
  actionLabel?: string
  actionHref?: string
  icon?: React.ReactNode
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  icon
}: EmptyStateProps) {
  return (
    <div className="py-14 text-center">
      <div className="mx-auto max-w-md">
        <div className="mx-auto mb-6 grid h-20 w-20 -rotate-6 place-items-center rounded-full border-2 border-dashed border-ink/40 text-muted">
          {icon || <Ticket className="h-8 w-8" />}
        </div>
        <h2 className="h-display mb-3 text-4xl">{title}</h2>
        <p className="mb-8 text-muted">{description}</p>
        {actionLabel && actionHref && (
          <Link to={actionHref} className="btn-primary">
            {actionLabel}
          </Link>
        )}
      </div>
    </div>
  )
}
