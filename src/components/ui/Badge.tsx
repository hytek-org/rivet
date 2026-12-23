import type * as React from 'react'
import { cn } from '@/lib/utils'
import type { HttpMethod } from '@/lib/http/types'

export interface MethodBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  method: HttpMethod
  size?: 'sm' | 'default'
}

const METHOD_STYLES: Record<HttpMethod, string> = {
  GET: 'text-[var(--method-get)] bg-[color-mix(in_srgb,var(--method-get)_10%,transparent)] border-[color-mix(in_srgb,var(--method-get)_22%,transparent)]',
  POST: 'text-[var(--method-post)] bg-[color-mix(in_srgb,var(--method-post)_10%,transparent)] border-[color-mix(in_srgb,var(--method-post)_22%,transparent)]',
  PUT: 'text-[var(--method-put)] bg-[color-mix(in_srgb,var(--method-put)_10%,transparent)] border-[color-mix(in_srgb,var(--method-put)_22%,transparent)]',
  PATCH:
    'text-[var(--method-patch)] bg-[color-mix(in_srgb,var(--method-patch)_10%,transparent)] border-[color-mix(in_srgb,var(--method-patch)_22%,transparent)]',
  DELETE:
    'text-[var(--method-delete)] bg-[color-mix(in_srgb,var(--method-delete)_10%,transparent)] border-[color-mix(in_srgb,var(--method-delete)_22%,transparent)]',
}

export function MethodBadge({
  method,
  size = 'default',
  className,
  ...props
}: MethodBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center font-mono font-semibold border rounded',
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs',
        METHOD_STYLES[method],
        className,
      )}
      {...props}
    >
      {method}
    </span>
  )
}

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status?: number
  statusText?: string
  error?: boolean
}

export function StatusBadge({
  status,
  statusText,
  error,
  className,
  ...props
}: StatusBadgeProps) {
  if (error || status === undefined || status === 0) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono font-semibold border text-[var(--status-5xx)] bg-[color-mix(in_srgb,var(--status-5xx)_10%,transparent)] border-[color-mix(in_srgb,var(--status-5xx)_22%,transparent)]',
          className,
        )}
        {...props}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-5xx)]" />
        {status ? `${status} Error` : 'Network Error'}
      </span>
    )
  }

  let statusColor = 'var(--text-muted)'
  if (status >= 200 && status < 300) statusColor = 'var(--status-2xx)'
  else if (status >= 300 && status < 400) statusColor = 'var(--status-3xx)'
  else if (status >= 400 && status < 500) statusColor = 'var(--status-4xx)'
  else if (status >= 500) statusColor = 'var(--status-5xx)'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono font-semibold border',
        className,
      )}
      style={{
        color: statusColor,
        backgroundColor: `color-mix(in srgb, ${statusColor} 10%, transparent)`,
        borderColor: `color-mix(in srgb, ${statusColor} 22%, transparent)`,
      }}
      {...props}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: statusColor }}
      />
      <span>
        {status} {statusText || ''}
      </span>
    </span>
  )
}
