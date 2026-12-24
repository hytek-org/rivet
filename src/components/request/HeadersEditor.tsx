import { Plus, Trash2, AlertTriangle, CopyPlus } from 'lucide-react'
import type { KeyValuePair } from '@/lib/http/types'
import {
  isRestrictedHeader,
  getRestrictedHeaderExplanation,
} from '@/lib/http/restrictedHeaders'
import { Button } from '@/components/ui/Button'

interface HeadersEditorProps {
  headers: KeyValuePair[]
  onChange: (headers: KeyValuePair[]) => void
  hasActiveAuth?: boolean
}

const COMMON_HEADER_KEYS = [
  'Accept',
  'Content-Type',
  'Authorization',
  'Cache-Control',
  'X-Requested-With',
  'X-API-Key',
]

export function HeadersEditor({
  headers,
  onChange,
  hasActiveAuth = false,
}: HeadersEditorProps) {
  const handleToggle = (id: string) => {
    onChange(
      headers.map((h) => (h.id === id ? { ...h, enabled: !h.enabled } : h)),
    )
  }

  const handleUpdate = (id: string, field: 'key' | 'value', val: string) => {
    onChange(headers.map((h) => (h.id === id ? { ...h, [field]: val } : h)))
  }

  const handleDuplicate = (header: KeyValuePair) => {
    const clone: KeyValuePair = {
      id: `header-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      key: header.key,
      value: header.value,
      enabled: header.enabled,
    }
    const idx = headers.findIndex((h) => h.id === header.id)
    const next = [...headers]
    next.splice(idx + 1, 0, clone)
    onChange(next)
  }

  const handleDelete = (id: string) => {
    onChange(headers.filter((h) => h.id !== id))
  }

  const handleAdd = (defaultKey = '', defaultValue = '') => {
    const newItem: KeyValuePair = {
      id: `header-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      key: defaultKey,
      value: defaultValue,
      enabled: true,
    }
    onChange([...headers, newItem])
  }

  const handleClearAll = () => {
    onChange([])
  }

  const activeCount = headers.filter((h) => h.enabled && h.key.trim()).length

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium text-(--text-secondary)">
          Request Headers{' '}
          <span className="font-mono text-[11px] tabular-nums text-(--text-muted)">
            ({activeCount} active)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {headers.length > 0 && (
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
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => handleAdd()}
          >
            <Plus className="size-3" />
            <span>Add header</span>
          </Button>
        </div>
      </div>

      {headers.length === 0 ? (
        <div className="border-y border-(--border-subtle) py-6 text-center text-xs text-(--text-muted)">
          No custom headers configured.{' '}
          <button
            type="button"
            onClick={() => handleAdd('Accept', 'application/json')}
            className="ml-1 font-medium text-(--accent) hover:underline"
          >
            Add Accept: application/json
          </button>
        </div>
      ) : (
        <div className="border-t border-(--border-color)">
          <div className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_56px] gap-2 border-b border-(--border-color) px-1.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-(--text-muted)">
            <span className="text-center">On</span>
            <span>Header</span>
            <span>Value</span>
            <span className="sr-only">Actions</span>
          </div>

          <datalist id="common-headers-list">
            {COMMON_HEADER_KEYS.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>

          <div className="divide-y divide-(--border-subtle)">
            {headers.map((header) => {
              const restricted = isRestrictedHeader(header.key)
              const warningText = restricted
                ? getRestrictedHeaderExplanation(header.key)
                : null

              return (
                <div
                  key={header.id}
                  className={`group grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_56px] items-center gap-2 px-1.5 py-1 transition-colors hover:bg-(--bg-hover) ${
                    !header.enabled ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-center justify-center">
                    <input
                      type="checkbox"
                      checked={header.enabled}
                      onChange={() => handleToggle(header.id)}
                      aria-label={`Enable header ${header.key || 'unnamed'}`}
                      className="size-3.5 rounded-sm border-(--border-color) accent-(--accent)"
                    />
                  </div>
                  <div className="relative flex min-w-0 items-center gap-1">
                    <input
                      type="text"
                      list="common-headers-list"
                      aria-label={`Header name ${header.key || 'unnamed'}`}
                      value={header.key}
                      onChange={(e) =>
                        handleUpdate(header.id, 'key', e.target.value)
                      }
                      placeholder="Header"
                      className="h-7 w-full rounded-sm bg-transparent px-1 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:bg-(--bg-surface-raised)"
                    />
                    {restricted && (
                      <span
                        title={warningText ?? 'Restricted by browser Fetch API'}
                        className="shrink-0 cursor-help text-(--warning)"
                      >
                        <AlertTriangle className="size-3.5" />
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    aria-label={`Header value for ${header.key || 'unnamed'}`}
                    value={header.value}
                    onChange={(e) =>
                      handleUpdate(header.id, 'value', e.target.value)
                    }
                    placeholder="Value"
                    className="h-7 w-full rounded-sm bg-transparent px-1 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:bg-(--bg-surface-raised)"
                  />
                  <div className="flex items-center justify-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleDuplicate(header)}
                      className="rounded-sm p-1 text-(--text-muted) opacity-60 transition-opacity hover:bg-(--bg-surface-raised) hover:text-(--text-primary) group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`Duplicate header ${header.key || 'unnamed'}`}
                      title="Duplicate row"
                    >
                      <CopyPlus className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(header.id)}
                      className="rounded-sm p-1 text-(--text-muted) opacity-60 transition-opacity hover:bg-(--danger-surface) hover:text-(--danger) group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`Delete header ${header.key || 'unnamed'}`}
                      title="Delete row"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {headers.some(
        (h) => h.enabled && h.key.trim().toLowerCase() === 'authorization',
      ) &&
        hasActiveAuth && (
          <div className="flex items-start gap-2 rounded-sm border border-(--warning)/30 bg-(--warning-surface) px-3 py-2 text-[11px] text-(--warning)">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>
              An active configuration in the <strong>Auth</strong> tab will
              override the manual{' '}
              <code className="font-mono">Authorization</code> header when
              sending.
            </span>
          </div>
        )}

      <p className="border-l-2 border-(--border-strong) pl-2.5 text-[11px] leading-relaxed text-(--text-muted)">
        Browser Fetch restricts <code className="font-mono">Host</code>,{' '}
        <code className="font-mono">Cookie</code>,{' '}
        <code className="font-mono">Origin</code>, and{' '}
        <code className="font-mono">Sec-*</code> headers.
      </p>
    </div>
  )
}
