import * as React from 'react'
import { History, Trash2, ArrowUpRight, X, Clock } from 'lucide-react'
import {
  getHistory,
  clearHistory,
  deleteHistoryItem,
} from '@/lib/history/storage'
import type { HistoryItem } from '@/lib/history/types'
import { MethodBadge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

interface HistoryPanelProps {
  open: boolean
  onClose: () => void
  onSelect: (item: HistoryItem) => void
}

export function HistoryPanel({ open, onClose, onSelect }: HistoryPanelProps) {
  const [historyItems, setHistoryItems] = React.useState<HistoryItem[]>([])
  const closeButtonRef = React.useRef<HTMLButtonElement>(null)

  const refreshHistory = React.useCallback(() => {
    setHistoryItems(getHistory())
  }, [])

  React.useEffect(() => {
    if (!open) return
    refreshHistory()
    closeButtonRef.current?.focus()
  }, [open, refreshHistory])

  React.useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  const handleClearAll = () => {
    if (
      window.confirm(
        'Are you sure you want to clear your local request history?',
      )
    ) {
      clearHistory()
      setHistoryItems([])
    }
  }

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    deleteHistoryItem(id)
    setHistoryItems((prev) => prev.filter((item) => item.id !== id))
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Request history"
        className="flex h-full w-full max-w-md flex-col border-l border-(--border-color) bg-(--bg-surface) shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-(--border-color) px-4 py-3">
          <div className="flex items-center gap-2">
            <History className="size-4 text-(--accent)" strokeWidth={1.8} />
            <h2 className="text-sm font-semibold text-(--text-primary)">
              Request History
            </h2>
            <span className="font-mono text-xs tabular-nums text-(--text-muted)">
              {historyItems.length}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {historyItems.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleClearAll}
                className="text-(--text-muted) hover:text-(--danger)"
              >
                Clear all
              </Button>
            )}
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              className="rounded-sm p-1.5 text-(--text-muted) transition-colors hover:bg-(--bg-hover) hover:text-(--text-primary)"
              aria-label="Close history"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {historyItems.length === 0 ? (
            <div className="space-y-2 py-16 text-center text-xs text-(--text-muted)">
              <Clock className="mx-auto mb-2 size-7 opacity-40" strokeWidth={1.6} />
              <div className="font-medium text-(--text-primary)">
                No history recorded yet
              </div>
              <p className="mx-auto max-w-xs leading-relaxed">
                Completed requests will automatically appear here.
                Authentication tokens are stripped for privacy.
              </p>
            </div>
          ) : (
            historyItems.map((item) => {
              const isCancelled =
                item.error?.toLowerCase().includes('cancelled') ?? false

              return (
                <div
                  key={item.id}
                  className="group relative rounded-md border border-(--border-color) bg-(--bg-surface-raised) transition-colors hover:border-(--accent)/60"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item)
                      onClose()
                    }}
                    className="block w-full space-y-2 rounded-md p-3 pr-9 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <MethodBadge method={item.method} size="sm" />
                      <span className="truncate font-mono text-xs font-medium text-(--text-primary)">
                        {item.url}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-(--border-subtle) pt-1.5 font-mono text-[11px] text-(--text-muted)">
                      <div className="flex items-center gap-2">
                        {item.status ? (
                          <StatusBadge
                            status={item.status}
                            statusText={item.statusText}
                          />
                        ) : item.error ? (
                          <span
                            className={cn(
                              'border-l-2 pl-1.5 text-[10px] font-semibold',
                              isCancelled
                                ? 'border-(--warning) text-(--warning)'
                                : 'border-(--danger) text-(--danger)',
                            )}
                          >
                            {isCancelled ? 'Cancelled' : 'Failed'}
                          </span>
                        ) : (
                          <span>Unavailable</span>
                        )}
                        {item.durationMs !== undefined && (
                          <span className="tabular-nums">
                            {String(item.durationMs)} ms
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 tabular-nums">
                        <span>
                          {new Date(item.timestamp).toLocaleTimeString()}
                        </span>
                        <ArrowUpRight className="size-3 text-(--accent) opacity-0 transition-opacity group-hover:opacity-100" />
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleDelete(item.id, e)}
                    className="absolute right-2 top-2.5 rounded-sm p-1 text-(--text-muted) opacity-0 transition-opacity hover:bg-(--bg-hover) hover:text-(--danger) group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label={`Delete ${item.method} ${item.url}`}
                    title="Delete entry"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              )
            })
          )}
        </div>

        {/* Footer info */}
        <div className="border-t border-(--border-color) bg-(--bg-surface-raised) px-3.5 py-2.5 text-[11px] text-(--text-muted)">
          History is saved locally in your browser storage (max 50 items).
        </div>
      </div>
    </div>
  )
}