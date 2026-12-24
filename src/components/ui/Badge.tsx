import type * as React from 'react'
import { cn } from '@/lib/utils'
import type { HttpMethod } from '@/lib/http/types'

export interface MethodBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  method: HttpMethod
  size?: 'sm' | 'default'
}

const METHOD_STYLES: Record<HttpMethod, string> = {
  GET: 'text-(--method-get) bg-[color-mix(in_srgb,var(--method-get)_9%,transparent)] border-[color-mix(in_srgb,var(--method-get)_24%,transparent)]',
  POST: 'text-(--method-post) bg-[color-mix(in_srgb,var(--method-post)_9%,transparent)] border-[color-mix(in_srgb,var(--method-post)_24%,transparent)]',
  PUT: 'text-(--method-put) bg-[color-mix(in_srgb,var(--method-put)_9%,transparent)] border-[color-mix(in_srgb,var(--method-put)_24%,transparent)]',
  PATCH:
    'text-(--method-patch) bg-[color-mix(in_srgb,var(--method-patch)_9%,transparent)] border-[color-mix(in_srgb,var(--method-patch)_24%,transparent)]',
  DELETE:
    'text-(--method-delete) bg-[color-mix(in_srgb,var(--method-delete)_9%,transparent)] border-[color-mix(in_srgb,var(--method-delete)_24%,transparent)]',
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
        'inline-flex shrink-0 items-center justify-center rounded-[5px] border font-mono font-semibold tracking-[0.04em] tabular-nums',
        size === 'sm'
          ? 'min-w-[46px] px-1.5 py-0.5 text-[10px] leading-4'
          : 'min-w-[54px] px-2 py-0.5 text-[11px] leading-4',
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

type StatusTone = '2xx' | '3xx' | '4xx' | '5xx' | 'neutral'

function resolveStatusTone(status?: number, error?: boolean): StatusTone {
  if (error || status === undefined || status === 0) return '5xx'
  if (status >= 200 && status < 300) return '2xx'
  if (status >= 300 && status < 400) return '3xx'
  if (status >= 400 && status < 500) return '4xx'
  if (status >= 500) return '5xx'
  return 'neutral'
}

const STATUS_VAR: Record<StatusTone, string> = {
  '2xx': 'var(--status-2xx)',
  '3xx': 'var(--status-3xx)',
  '4xx': 'var(--status-4xx)',
  '5xx': 'var(--status-5xx)',
  neutral: 'var(--text-muted)',
}

export function StatusBadge({
  status,
  statusText,
  error,
  className,
  style,
  ...props
}: StatusBadgeProps) {
  const isErrorState = Boolean(error) || status === undefined || status === 0
  const tone = resolveStatusTone(status, error)
  const colorVar = STATUS_VAR[tone]

  const label = isErrorState
    ? status
      ? `${String(status)} Error`
      : 'Network Error'
    : `${String(status)}${statusText ? ` ${statusText}` : ''}`

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-[5px] border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums',
        className,
      )}
      style={{
        color: colorVar,
        backgroundColor: `color-mix(in srgb, ${colorVar} 9%, transparent)`,
        borderColor: `color-mix(in srgb, ${colorVar} 24%, transparent)`,
        ...style,
      }}
      {...props}
    >
      <span
        aria-hidden="true"
        className="h-3 w-[2px] rounded-xs"
        style={{ backgroundColor: colorVar }}
      />
      <span>{label}</span>
    </span>
  )
}