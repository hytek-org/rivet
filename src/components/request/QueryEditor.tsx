import * as React from 'react'
import { Plus, Trash2, Check, Copy, CopyPlus } from 'lucide-react'
import type { KeyValuePair } from '@/lib/http/types'
import { Button } from '@/components/ui/Button'
import { copyToClipboard } from '@/lib/utils'

interface QueryEditorProps {
  params: KeyValuePair[]
  onChange: (params: KeyValuePair[]) => void
}

export function QueryEditor({ params, onChange }: QueryEditorProps) {
  const [copied, setCopied] = React.useState(false)

  const handleToggle = (id: string) => {
    onChange(
      params.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)),
    )
  }

  const handleUpdate = (id: string, field: 'key' | 'value', val: string) => {
    onChange(params.map((p) => (p.id === id ? { ...p, [field]: val } : p)))
  }

  const handleDuplicate = (param: KeyValuePair) => {
    const clone: KeyValuePair = {
      id: `param-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      key: param.key,
      value: param.value,
      enabled: param.enabled,
    }
    const idx = params.findIndex((p) => p.id === param.id)
    const next = [...params]
    next.splice(idx + 1, 0, clone)
    onChange(next)
  }

  const handleDelete = (id: string) => {
    onChange(params.filter((p) => p.id !== id))
  }

  const handleAdd = () => {
    const newItem: KeyValuePair = {
      id: `param-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      key: '',
      value: '',
      enabled: true,
    }
    onChange([...params, newItem])
  }

  const handleClearAll = () => {
    onChange([])
  }

  const queryString = React.useMemo(() => {
    const active = params.filter((p) => p.enabled && p.key.trim().length > 0)
    if (active.length === 0) return ''
    const sp = new URLSearchParams()
    active.forEach((p) => sp.append(p.key.trim(), p.value))
    return `?${sp.toString()}`
  }, [params])

  const copyQueryString = async () => {
    if (!queryString) return
    const ok = await copyToClipboard(queryString)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  const activeCount = params.filter((p) => p.enabled && p.key.trim()).length

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium text-(--text-secondary)">
          Query Parameters{' '}
          <span className="font-mono text-[11px] tabular-nums text-(--text-muted)">
            ({activeCount} active)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {params.length > 0 && (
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
            onClick={handleAdd}
          >
            <Plus className="size-3" />
            <span>Add param</span>
          </Button>
        </div>
      </div>

      {params.length === 0 ? (
        <div className="border-y border-(--border-subtle) py-6 text-center text-xs text-(--text-muted)">
          No query parameters configured.{' '}
          <button
            type="button"
            onClick={handleAdd}
            className="ml-1 font-medium text-(--accent) hover:underline"
          >
            Add one
          </button>
        </div>
      ) : (
        <div className="border-t border-(--border-color)">
          <div className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_56px] gap-2 border-b border-(--border-color) px-1.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-(--text-muted)">
            <span className="text-center">On</span>
            <span>Key</span>
            <span>Value</span>
            <span className="sr-only">Actions</span>
          </div>

          <div className="divide-y divide-(--border-subtle)">
            {params.map((param) => (
              <div
                key={param.id}
                className={`group grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_56px] items-center gap-2 px-1.5 py-1 transition-colors hover:bg-(--bg-hover) ${
                  !param.enabled ? 'opacity-55' : ''
                }`}
              >
                <div className="flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={param.enabled}
                    onChange={() => handleToggle(param.id)}
                    aria-label={`Enable parameter ${param.key || 'unnamed'}`}
                    className="size-3.5 rounded-sm border-(--border-color) accent-(--accent)"
                  />
                </div>
                <input
                  type="text"
                  aria-label={`Parameter key ${param.key || 'unnamed'}`}
                  value={param.key}
                  onChange={(e) =>
                    handleUpdate(param.id, 'key', e.target.value)
                  }
                  placeholder="key"
                  className="h-7 w-full bg-transparent px-1 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:bg-(--bg-surface-raised) rounded-sm"
                />
                <input
                  type="text"
                  aria-label={`Parameter value for ${param.key || 'unnamed'}`}
                  value={param.value}
                  onChange={(e) =>
                    handleUpdate(param.id, 'value', e.target.value)
                  }
                  placeholder="value"
                  className="h-7 w-full bg-transparent px-1 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:bg-(--bg-surface-raised) rounded-sm"
                />
                <div className="flex items-center justify-end gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleDuplicate(param)}
                    className="rounded-sm p-1 text-(--text-muted) opacity-60 transition-opacity hover:bg-(--bg-surface-raised) hover:text-(--text-primary) group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label={`Duplicate parameter ${param.key || 'unnamed'}`}
                    title="Duplicate row"
                  >
                    <CopyPlus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(param.id)}
                    className="rounded-sm p-1 text-(--text-muted) opacity-60 transition-opacity hover:bg-(--danger-surface) hover:text-(--danger) group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label={`Delete parameter ${param.key || 'unnamed'}`}
                    title="Delete row"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {queryString && (
        <div className="flex items-center justify-between gap-2 border-t border-(--border-subtle) pt-2 font-mono text-[11px] text-(--text-secondary)">
          <span className="truncate">
            <span className="select-none text-(--text-muted)">Query: </span>
            {queryString}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => void copyQueryString()}
            className="h-6 shrink-0 px-2 text-[10.5px]"
          >
            {copied ? (
              <Check className="size-3 text-(--success)" />
            ) : (
              <Copy className="size-3" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </div>
      )}
    </div>
  )
}
