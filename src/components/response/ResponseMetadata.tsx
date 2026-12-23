import type { HttpResponse } from '@/lib/http/types'
import { MethodBadge, StatusBadge } from '@/components/ui/Badge'
import { formatBytes } from '@/lib/utils'

interface ResponseMetadataProps {
  response: HttpResponse
}

export function ResponseMetadata({ response }: ResponseMetadataProps) {
  const sizeLabel =
    response.sizeSource === 'empty'
      ? '0 B (empty body)'
      : response.sizeSource === 'binary'
        ? `${formatBytes(response.sizeBytes, 2)} (binary buffer length)`
        : `${formatBytes(response.sizeBytes, 2)} (${response.sizeBytes.toLocaleString()} bytes decoded UTF-8)`

  const items = [
    { label: 'Target URL', value: response.requestUrl, mono: true },
    {
      label: 'HTTP Method',
      value: <MethodBadge method={response.requestMethod} size="sm" />,
    },
    {
      label: 'HTTP Status',
      value: (
        <StatusBadge
          status={response.status}
          statusText={response.statusText}
        />
      ),
    },
    {
      label: 'Latency / Duration',
      value: `${response.durationMs} ms`,
      mono: true,
    },
    {
      label: 'Payload Size',
      value: sizeLabel,
      mono: true,
    },
    {
      label: 'Content-Type',
      value: response.contentType || 'Not specified',
      mono: true,
    },
    {
      label: 'Timestamp',
      value:
        new Date(response.timestamp).toLocaleTimeString() +
        ` (${new Date(response.timestamp).toISOString()})`,
      mono: true,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="border border-[var(--border-color)] rounded-md overflow-hidden bg-[var(--bg-surface)]">
        <div className="px-3 py-2 bg-[var(--bg-surface-raised)] border-b border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]">
          Execution Details
        </div>
        <div className="divide-y divide-[var(--border-color)]">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] gap-3 px-3 py-2 text-xs"
            >
              <span className="text-[var(--text-muted)] font-medium">
                {item.label}
              </span>
              <span
                className={`text-[var(--text-primary)] break-all ${
                  item.mono ? 'font-mono text-[11px]' : ''
                }`}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Browser Context Explanatory Card */}
      <div className="p-3 bg-[var(--bg-surface-raised)] border border-[var(--border-color)] rounded-md text-[11px] text-[var(--text-muted)] leading-relaxed space-y-1">
        <div className="font-semibold text-[var(--text-primary)]">
          Browser Network Runtime Note
        </div>
        <p>
          Rivet runs client-side in the browser using the native Fetch API.
          Requests are subject to browser CORS policies. Only CORS-exposed
          response headers are observable by JavaScript, and payload size
          reflects the decoded response body rather than compressed wire
          transfer bytes.
        </p>
      </div>
    </div>
  )
}
