import * as React from 'react'
import { Copy, Check, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { copyToClipboard } from '@/lib/utils'

interface ResponseHeadersProps {
  headers: Record<string, string>
}

export function ResponseHeaders({ headers }: ResponseHeadersProps) {
  const [filter, setFilter] = React.useState('')
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null)
  const [copiedAll, setCopiedAll] = React.useState(false)

  const entries = Object.entries(headers)

  const filteredEntries = React.useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return entries
    return entries.filter(
      ([key, val]) =>
        key.toLowerCase().includes(q) || val.toLowerCase().includes(q),
    )
  }, [entries, filter])

  const copyHeader = async (key: string, value: string) => {
    const ok = await copyToClipboard(`${key}: ${value}`)
    if (ok) {
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1500)
    }
  }

  const copyAllHeaders = async () => {
    if (filteredEntries.length === 0) return
    const payload = filteredEntries.map(([k, v]) => `${k}: ${v}`).join('\n')
    const ok = await copyToClipboard(payload)
    if (ok) {
      setCopiedAll(true)
      window.setTimeout(() => setCopiedAll(false), 1500)
    }
  }

  if (entries.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-(--text-muted)">
        No response headers were exposed by the browser for this request.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Compact filter & copy bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-(--text-muted)" />
          <input
            type="text"
            aria-label="Filter response headers"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter headers by name or value…"
            className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-surface) pl-8 pr-7 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:border-(--accent)"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter('')}
              aria-label="Clear header filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-(--text-muted) hover:text-(--text-primary)"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] tabular-nums text-(--text-muted)">
            {filteredEntries.length} / {entries.length}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => void copyAllHeaders()}
            disabled={filteredEntries.length === 0}
            className="h-7 text-[11px]"
          >
            {copiedAll ? (
              <Check className="size-3 text-(--success)" />
            ) : (
              <Copy className="size-3" />
            )}
            <span>{copiedAll ? 'Copied' : 'Copy all'}</span>
          </Button>
        </div>
      </div>

      {/* Flat hairline table */}
      <div className="border-t border-(--border-color)">
        <div className="grid grid-cols-[minmax(120px,0.9fr)_minmax(0,1.6fr)_36px] gap-3 border-b border-(--border-color) px-2 py-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-(--text-muted)">
          <span>Header</span>
          <span>Value</span>
          <span className="sr-only">Copy</span>
        </div>

        <div className="max-h-[380px] divide-y divide-(--border-subtle) overflow-y-auto">
          {filteredEntries.map(([key, value]) => {
            const isCopied = copiedKey === key

            return (
              <div
                key={key}
                className="group grid grid-cols-[minmax(120px,0.9fr)_minmax(0,1.6fr)_36px] items-center gap-3 px-2 py-2 font-mono text-xs transition-colors hover:bg-(--bg-hover)"
              >
                <span
                  className="truncate font-medium text-(--text-primary)"
                  title={key}
                >
                  {key}
                </span>
                <span
                  className="select-all wrap-break-word text-[11.5px] text-(--text-secondary)"
                  title={value}
                >
                  {value}
                </span>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void copyHeader(key, value)}
                    className="rounded-sm p-1 text-(--text-muted) opacity-0 transition-opacity hover:bg-(--bg-surface-raised) hover:text-(--text-primary) group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label={`Copy ${key} header`}
                    title="Copy header"
                  >
                    {isCopied ? (
                      <Check className="size-3.5 text-(--success)" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )
          })}

          {filteredEntries.length === 0 && (
            <div className="py-6 text-center text-xs text-(--text-muted)">
              No headers matching &ldquo;{filter}&rdquo;.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
