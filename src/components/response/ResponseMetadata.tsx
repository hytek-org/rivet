import * as React from 'react'
import { Check, Copy } from 'lucide-react'
import type { HttpResponse } from '@/lib/http/types'
import { MethodBadge, StatusBadge } from '@/components/ui/Badge'
import { copyToClipboard, formatBytes } from '@/lib/utils'

interface ResponseMetadataProps {
  response: HttpResponse
}

export function ResponseMetadata({ response }: ResponseMetadataProps) {
  const [copiedUrl, setCopiedUrl] = React.useState(false)

  const sizeLabel =
    response.sizeSource === 'empty'
      ? '0 B (empty body)'
      : response.sizeSource === 'binary'
        ? `${formatBytes(response.sizeBytes, 2)} (binary buffer length)`
        : `${formatBytes(response.sizeBytes, 2)} (${response.sizeBytes.toLocaleString()} bytes decoded UTF-8)`

  const handleCopyUrl = async () => {
    const ok = await copyToClipboard(response.requestUrl)
    if (ok) {
      setCopiedUrl(true)
      window.setTimeout(() => setCopiedUrl(false), 1500)
    }
  }

  const items = [
    {
      label: 'Target URL',
      value: (
        <div className="flex items-start justify-between gap-2">
          <span className="wrap-break-word font-mono text-[11.5px] text-(--text-primary)">
            {response.requestUrl}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            aria-label="Copy target URL"
            title="Copy target URL"
            className="shrink-0 rounded-sm p-1 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
          >
            {copiedUrl ? (
              <Check className="size-3.5 text-(--success)" />
            ) : (
              <Copy className="size-3.5" />
            )}
          </button>
        </div>
      ),
    },
    {
      label: 'Method',
      value: <MethodBadge method={response.requestMethod} size="sm" />,
    },
    {
      label: 'Status',
      value: (
        <StatusBadge
          status={response.status}
          statusText={response.statusText}
        />
      ),
    },
    {
      label: 'Duration',
      value: (
        <span className="font-mono text-[11.5px] tabular-nums">
          {response.durationMs} ms
        </span>
      ),
    },
    {
      label: 'Payload Size',
      value: (
        <span className="font-mono text-[11.5px] tabular-nums">
          {sizeLabel}
        </span>
      ),
    },
    {
      label: 'Content-Type',
      value: (
        <span className="font-mono text-[11.5px]">
          {response.contentType || 'Not specified'}
        </span>
      ),
    },
    {
      label: 'Timestamp',
      value: (
        <span className="font-mono text-[11.5px] tabular-nums">
          {new Date(response.timestamp).toLocaleTimeString()} ·{' '}
          {new Date(response.timestamp).toISOString()}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <dl className="divide-y divide-(--border-subtle) border-t border-(--border-color)">
        {items.map((item) => (
          <div
            key={item.label}
            className="grid grid-cols-[120px_1fr] items-baseline gap-3 px-1 py-2.5 text-xs sm:grid-cols-[150px_1fr]"
          >
            <dt className="font-medium text-(--text-muted)">{item.label}</dt>
            <dd className="min-w-0 text-(--text-primary)">{item.value}</dd>
          </div>
        ))}
      </dl>

      <p className="border-l-2 border-(--border-strong) pl-3 text-[11px] leading-relaxed text-(--text-muted)">
        Executed client-side via native Fetch. Only CORS-exposed response
        headers are readable by JavaScript, and payload size reflects decoded
        body bytes rather than compressed wire transfer size.
      </p>
    </div>
  )
}
