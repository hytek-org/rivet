import * as React from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  History,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'

import {
  getHistory,
  clearHistory,
  deleteHistoryItem,
} from '@/lib/history/storage'
import type { HistoryItem } from '@/lib/history/types'
import { MethodBadge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { cn, copyToClipboard } from '@/lib/utils'

export const Route = createFileRoute('/history')({
  component: HistoryPage,
})

function formatTimestamp(timestamp: number, withTime = true): string {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return 'Unknown date'

  return withTime
    ? date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : date.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      })
}

function tryParseJsonBody(body: string): { isJson: boolean; value: unknown } {
  const trimmed = body.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return { isJson: false, value: body }
  }
  try {
    return { isJson: true, value: JSON.parse(trimmed) as unknown }
  } catch {
    return { isJson: false, value: body }
  }
}

function HistoryPage() {
  const navigate = useNavigate()
  const [items, setItems] = React.useState<HistoryItem[]>([])
  const [query, setQuery] = React.useState('')
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [copiedUrl, setCopiedUrl] = React.useState(false)
  const copyTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    const storedItems = getHistory()
    setItems(storedItems)
    setSelectedId(storedItems[0]?.id ?? null)
  }, [])

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const selectedItem = React.useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  )

  const filteredItems = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) return items

    return items.filter((item) => {
      const searchableFields = [
        item.url,
        item.method,
        item.status !== undefined ? String(item.status) : '',
        item.statusText ?? '',
        item.error ?? '',
      ]
      return searchableFields.some((field) =>
        field.toLowerCase().includes(normalizedQuery),
      )
    })
  }, [items, query])

  const parsedSelectedBody = React.useMemo(() => {
    if (!selectedItem?.body) return null
    return tryParseJsonBody(selectedItem.body)
  }, [selectedItem?.body])

  const handleClearAll = () => {
    if (
      !window.confirm(
        'Are you sure you want to delete all saved request history?',
      )
    ) {
      return
    }

    clearHistory()
    setItems([])
    setSelectedId(null)
    setQuery('')
  }

  const handleDeleteItem = (id: string) => {
    const deletedIndex = items.findIndex((item) => item.id === id)
    deleteHistoryItem(id)

    const remainingItems = items.filter((item) => item.id !== id)
    setItems(remainingItems)

    if (selectedId === id) {
      const nextIndex = Math.min(
        Math.max(deletedIndex, 0),
        remainingItems.length - 1,
      )
      setSelectedId(remainingItems[nextIndex]?.id ?? null)
    }
  }

  const handleOpenInPlayground = (item: HistoryItem) => {
    void navigate({
      to: '/playground',
      search: {
        url: item.url,
        method: item.method,
        tab: item.body ? 'body' : 'params',
        history: item.id,
      },
    })
  }

  const handleCopyUrl = async (url: string) => {
    const ok = await copyToClipboard(url)
    if (!ok) return
    setCopiedUrl(true)
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedUrl(false)
      copyTimerRef.current = null
    }, 1500)
  }

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    if (filteredItems.length === 0) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return

    const currentIndex = filteredItems.findIndex(
      (item) => item.id === selectedId,
    )
    const delta = event.key === 'ArrowDown' ? 1 : -1
    const nextIndex =
      currentIndex === -1
        ? 0
        : (currentIndex + delta + filteredItems.length) % filteredItems.length
    const nextItem = filteredItems.at(nextIndex)
    if (!nextItem) return

    event.preventDefault()
    setSelectedId(nextItem.id)
  }

  return (
    <div className="bg-(--bg-app) xl:flex xl:h-[calc(100vh-3.75rem)] xl:flex-col xl:overflow-hidden">
      <div className="mx-auto flex w-full max-w-360 flex-1 flex-col px-4 pb-6 pt-5 sm:px-6 lg:px-8 xl:min-h-0 xl:pb-0">
        {/* Clean, flat page header */}
        <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-(--border-color) pb-3">
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 className="text-base font-semibold tracking-[-0.02em] text-(--text-primary)">
              History
            </h1>
            <span className="font-mono text-xs tabular-nums text-(--text-muted)">
              {String(items.length)} {items.length === 1 ? 'request' : 'requests'}
            </span>
          </div>

          {items.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleClearAll}
              className="h-7 px-2.5 text-xs font-medium text-(--text-muted) hover:text-(--danger)"
            >
              <Trash2 className="size-3.5" />
              <span>Clear all</span>
            </Button>
          )}
        </header>

        {items.length === 0 ? (
          <section className="flex flex-1 flex-col items-center justify-center py-24 text-center">
            <History
              className="mb-3 size-6 text-(--text-muted)"
              strokeWidth={1.6}
            />
            <h2 className="text-sm font-medium text-(--text-primary)">
              No request history yet
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-(--text-muted)">
              Requests sent from the Playground appear here automatically.
              Credentials are never stored.
            </p>
            <Button className="mt-5 h-8 px-3.5 text-xs font-medium" asChild>
              <Link
                to="/playground"
                search={{
                  url: 'https://jsonplaceholder.typicode.com/posts/1',
                  method: 'GET',
                  tab: 'params',
                }}
              >
                <span>Open Playground</span>
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
          </section>
        ) : (
          <div className="grid flex-1 gap-6 xl:min-h-0 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] xl:gap-0 xl:overflow-hidden">
            {/* Left pane: searchable flat request log */}
            <section
              aria-label="Saved requests"
              className="flex min-w-0 flex-col xl:min-h-0 xl:pr-6"
            >
              <div className="relative mb-3 shrink-0">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-(--text-muted)" />
                <input
                  type="search"
                  aria-label="Search request history"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter by URL, method, status, or error…"
                  className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-surface) pl-8 pr-8 font-mono text-xs text-(--text-primary) outline-none transition-colors placeholder:font-sans placeholder:text-(--text-muted) focus:border-(--accent)"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear history search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-(--text-muted) hover:text-(--text-primary)"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <div className="flex-1 border-t border-(--border-color) xl:min-h-0 xl:overflow-y-auto xl:pb-6">
                {filteredItems.length === 0 ? (
                  <div className="py-16 text-center">
                    <p className="text-xs text-(--text-muted)">
                      No requests matching &ldquo;{query}&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="mt-2 text-xs font-medium text-(--accent) hover:underline"
                    >
                      Clear filter
                    </button>
                  </div>
                ) : (
                  <ul
                    onKeyDown={handleListKeyDown}
                    className="divide-y divide-(--border-subtle)"
                  >
                    {filteredItems.map((item) => {
                      const isSelected = selectedItem?.id === item.id
                      const isCancelled =
                        item.error?.toLowerCase().includes('cancelled') ?? false

                      return (
                        <li
                          key={item.id}
                          className={cn(
                            'group flex min-w-0 items-stretch border-l-2 transition-colors',
                            isSelected
                              ? 'border-l-(--accent) bg-(--accent)/6'
                              : 'border-l-transparent hover:bg-(--bg-hover)',
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            aria-pressed={isSelected}
                            className="min-w-0 flex-1 px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--focus-ring)"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <MethodBadge method={item.method} size="sm" />
                              <span className="min-w-0 flex-1 truncate font-mono text-xs text-(--text-primary)">
                                {item.url}
                              </span>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-(--text-muted)">
                              {item.status ? (
                                <StatusBadge
                                  status={item.status}
                                  statusText={item.statusText}
                                />
                              ) : item.error ? (
                                <span
                                  className={cn(
                                    'border-l-2 pl-1.5 font-mono text-[10.5px] font-medium',
                                    isCancelled
                                      ? 'border-(--warning) text-(--warning)'
                                      : 'border-(--danger) text-(--danger)',
                                  )}
                                >
                                  {isCancelled ? 'Cancelled' : 'Failed'}
                                </span>
                              ) : (
                                <span className="font-mono text-[10.5px]">
                                  No response
                                </span>
                              )}

                              {item.durationMs !== undefined && (
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Clock3 className="size-3" />
                                  {String(item.durationMs)} ms
                                </span>
                              )}

                              <span className="ml-auto font-mono text-[10.5px] tabular-nums">
                                {formatTimestamp(item.timestamp, false)}
                              </span>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center pr-2">
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              aria-label={`Delete ${item.method} request to ${item.url}`}
                              title="Delete request"
                              className="rounded-sm p-1 text-(--text-muted) opacity-60 transition-opacity hover:bg-(--danger-surface) hover:text-(--danger) group-hover:opacity-100 focus-visible:opacity-100 sm:opacity-0"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </section>

            {/* Right pane: open inspection canvas */}
            <aside
              aria-label="Selected request details"
              className="flex min-w-0 flex-col border-t border-(--border-color) pt-6 xl:min-h-0 xl:overflow-y-auto xl:border-l xl:border-t-0 xl:pb-6 xl:pl-6 xl:pt-0"
            >
              {selectedItem ? (
                <div className="space-y-6">
                  {/* Inspector heading & primary action */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border-subtle) pb-3">
                    <div className="flex items-center gap-2.5">
                      <MethodBadge method={selectedItem.method} />
                      <h2 className="text-sm font-semibold text-(--text-primary)">
                        Request details
                      </h2>
                    </div>

                    <Button
                      type="button"
                      size="xs"
                      onClick={() => handleOpenInPlayground(selectedItem)}
                      className="h-7 px-3 text-xs font-medium"
                    >
                      <span>Open in Playground</span>
                      <ArrowUpRight className="size-3.5" />
                    </Button>
                  </div>

                  {/* Endpoint URL */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-(--text-muted)">
                        Endpoint URL
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(selectedItem.url)}
                        className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10.5px] text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
                      >
                        {copiedUrl ? (
                          <Check className="size-3 text-(--success)" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="select-all wrap-break-word font-mono text-xs leading-relaxed text-(--text-primary)">
                      {selectedItem.url}
                    </p>
                  </div>

                  {/* Flat metadata specification list */}
                  <dl className="divide-y divide-(--border-subtle) border-y border-(--border-subtle) text-xs">
                    <div className="grid grid-cols-[120px_1fr] items-baseline gap-3 py-2.5">
                      <dt className="font-medium text-(--text-muted)">Status</dt>
                      <dd className="min-w-0">
                        {selectedItem.status ? (
                          <StatusBadge
                            status={selectedItem.status}
                            statusText={selectedItem.statusText}
                          />
                        ) : (
                          <span className="font-mono text-xs text-(--danger)">
                            {selectedItem.error || 'No response'}
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="grid grid-cols-[120px_1fr] items-baseline gap-3 py-2.5">
                      <dt className="font-medium text-(--text-muted)">
                        Duration
                      </dt>
                      <dd className="font-mono tabular-nums text-(--text-primary)">
                        {selectedItem.durationMs !== undefined
                          ? `${String(selectedItem.durationMs)} ms`
                          : '—'}
                      </dd>
                    </div>

                    <div className="grid grid-cols-[120px_1fr] items-baseline gap-3 py-2.5">
                      <dt className="font-medium text-(--text-muted)">
                        Executed at
                      </dt>
                      <dd className="font-mono text-[11.5px] tabular-nums text-(--text-secondary)">
                        {formatTimestamp(selectedItem.timestamp)}
                      </dd>
                    </div>
                  </dl>

                  {selectedItem.params.length > 0 && (
                    <DetailList
                      title={`Query parameters · ${String(selectedItem.params.length)}`}
                      rows={selectedItem.params.map((param) => ({
                        key: param.key,
                        value: param.value,
                      }))}
                    />
                  )}

                  {selectedItem.headers.length > 0 && (
                    <DetailList
                      title={`Request headers · ${String(selectedItem.headers.length)}`}
                      rows={selectedItem.headers.map((header) => ({
                        key: header.key,
                        value: header.value,
                      }))}
                    />
                  )}

                  {selectedItem.body && parsedSelectedBody && (
                    <div>
                      <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-(--text-muted)">
                        Request body
                      </p>
                      {parsedSelectedBody.isJson ? (
                        <JsonViewer
                          value={parsedSelectedBody.value}
                          title="request-body.json"
                          defaultExpandDepth={2}
                          maxHeightClassName="max-h-64"
                        />
                      ) : (
                        <pre className="max-h-60 overflow-auto whitespace-pre-wrap wrap-break-word border-y border-(--border-subtle) py-3 font-mono text-xs leading-relaxed text-(--text-secondary)">
                          {selectedItem.body}
                        </pre>
                      )}
                    </div>
                  )}

                  {/* Quiet privacy note */}
                  <div className="flex items-start gap-2 border-l-2 border-(--border-strong) pl-3 text-[11px] leading-relaxed text-(--text-muted)">
                    <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-(--accent)" />
                    <span>
                      Stored locally in{' '}
                      <code className="font-mono">localStorage</code>.
                      Authentication headers, tokens, and Basic Auth credentials
                      are redacted before saving.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">
                  <History
                    className="mb-2.5 size-5 text-(--text-muted)"
                    strokeWidth={1.6}
                  />
                  <p className="text-xs text-(--text-muted)">
                    Select a request from the list to inspect its details.
                  </p>
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}

interface DetailListProps {
  title: string
  rows: Array<{ key: string; value: string }>
}

function DetailList({ title, rows }: DetailListProps) {
  return (
    <div>
      <p className="mb-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-(--text-muted)">
        {title}
      </p>
      <div className="divide-y divide-(--border-subtle) border-y border-(--border-subtle)">
        {rows.map((row, index) => (
          <div
            key={`${row.key}-${String(index)}`}
            className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3 py-2 font-mono text-xs"
          >
            <span className="wrap-break-word text-(--text-muted)">
              {row.key}
            </span>
            <span className="wrap-break-word text-right text-(--text-primary)">
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}