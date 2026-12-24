import * as React from 'react'
import { AlertTriangle, Download, ShieldCheck, X } from 'lucide-react'
import {
  exportCollections,
  triggerFileDownload,
} from '@/lib/collections/exporters'
import type {
  CollectionsWorkspaceData,
  ExportFormat,
  ExportScope,
} from '@/lib/collections/types'
import { Button } from '@/components/ui/Button'

interface ExportModalProps {
  open: boolean
  workspace: CollectionsWorkspaceData
  initialScope: ExportScope
  onClose: () => void
}

export function ExportModal({
  open,
  workspace,
  initialScope,
  onClose,
}: ExportModalProps) {
  const [scope, setScope] = React.useState<ExportScope>(initialScope)
  const [selectedIds, setSelectedIds] = React.useState<string[]>(() =>
    workspace.collections.map((c) => c.id),
  )
  const [format, setFormat] = React.useState<ExportFormat>('rivet')
  const [includeSecrets, setIncludeSecrets] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setScope(initialScope)
    setSelectedIds(workspace.collections.map((c) => c.id))
    setFormat('rivet')
    setIncludeSecrets(false)
  }, [open, initialScope, workspace.collections])

  React.useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const effectiveScope: ExportScope =
    scope.kind === 'selected'
      ? { kind: 'selected', collectionIds: selectedIds }
      : scope

  const preview = React.useMemo(
    () => exportCollections(workspace, effectiveScope, format, includeSecrets),
    [workspace, effectiveScope, format, includeSecrets],
  )

  if (!open) return null

  const toggleSelectedCollection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export collections"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-sm border border-(--border-color) bg-(--bg-surface) shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-(--border-color) px-4 py-3">
          <div className="flex items-center gap-2">
            <Download className="size-4 text-(--accent)" />
            <h2 className="text-sm font-semibold text-(--text-primary)">
              Export Collections
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="rounded-sm p-1 text-(--text-muted) hover:text-(--text-primary)"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {/* Scope */}
          <div>
            <label
              htmlFor="rivet-export-scope"
              className="mb-1 block font-medium text-(--text-secondary)"
            >
              Export scope
            </label>
            <select
              id="rivet-export-scope"
              value={scope.kind}
              onChange={(e) => {
                const kind = e.target.value as ExportScope['kind']
                if (kind === 'all') setScope({ kind: 'all' })
                else if (kind === 'selected')
                  setScope({ kind: 'selected', collectionIds: selectedIds })
                else if (kind === 'collection')
                  setScope({
                    kind: 'collection',
                    collectionId: workspace.collections[0]?.id ?? '',
                  })
              }}
              disabled={
                initialScope.kind === 'request' ||
                initialScope.kind === 'folder'
              }
              className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-app) px-2 text-xs text-(--text-primary) outline-none focus:border-(--accent)"
            >
              {initialScope.kind === 'request' && (
                <option value="request">Current Request</option>
              )}
              {initialScope.kind === 'folder' && (
                <option value="folder">Selected Folder</option>
              )}
              <option value="collection">Single Collection</option>
              <option value="selected">Multiple Selected Collections</option>
              <option value="all">All Collections &amp; Environments</option>
            </select>
          </div>

          {scope.kind === 'collection' && (
            <div>
              <label
                htmlFor="rivet-export-col"
                className="mb-1 block font-medium text-(--text-secondary)"
              >
                Collection
              </label>
              <select
                id="rivet-export-col"
                value={scope.collectionId}
                onChange={(e) =>
                  setScope({ kind: 'collection', collectionId: e.target.value })
                }
                className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-app) px-2 text-xs text-(--text-primary) outline-none focus:border-(--accent)"
              >
                {workspace.collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope.kind === 'selected' && (
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-sm border border-(--border-color) bg-(--bg-app) p-2">
              {workspace.collections.map((c) => (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-2 rounded-sm px-1.5 py-1 hover:bg-(--bg-hover)"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(c.id)}
                    onChange={() => toggleSelectedCollection(c.id)}
                    className="size-3.5 accent-(--accent)"
                  />
                  <span className="truncate text-(--text-primary)">
                    {c.name}
                  </span>
                </label>
              ))}
            </div>
          )}

          {/* Format */}
          <div>
            <label
              htmlFor="rivet-export-format"
              className="mb-1 block font-medium text-(--text-secondary)"
            >
              Export format
            </label>
            <select
              id="rivet-export-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
              className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-app) px-2 text-xs text-(--text-primary) outline-none focus:border-(--accent)"
            >
              <option value="rivet">Rivet Collection JSON (full fidelity)</option>
              <option value="postman_v21">Postman Collection v2.1 JSON</option>
              <option value="openapi_json">OpenAPI 3.0.3 JSON</option>
              {effectiveScope.kind === 'request' && (
                <option value="curl">cURL Command</option>
              )}
            </select>
          </div>

          {/* Credential protection */}
          <div className="space-y-2 rounded-sm border border-(--border-color) bg-(--bg-app) p-3">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={includeSecrets}
                onChange={(e) => setIncludeSecrets(e.target.checked)}
                className="mt-0.5 size-3.5 accent-(--accent)"
              />
              <div>
                <span className="font-medium text-(--text-primary)">
                  Include authentication secrets in export
                </span>
                <p className="mt-0.5 text-[11px] text-(--text-muted)">
                  By default, Bearer tokens, Basic credentials, sensitive
                  headers, and secret environment variables are redacted.
                </p>
              </div>
            </label>

            {includeSecrets ? (
              <div className="flex items-start gap-1.5 text-[11px] text-(--warning)">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Warning: Exported file will contain plaintext credentials.
                  Store it securely.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] text-(--success)">
                <ShieldCheck className="size-3.5 shrink-0" />
                <span>
                  Secrets redacted ({preview.redactedCount} field
                  {preview.redactedCount === 1 ? '' : 's'}).
                </span>
              </div>
            )}
          </div>

          {preview.warnings.length > 0 && (
            <div className="space-y-1 border-l-2 border-(--warning) pl-2.5 text-[11px] text-(--text-secondary)">
              {preview.warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          <div className="font-mono text-[11px] text-(--text-muted)">
            Output file: <span className="text-(--text-primary)">{preview.filename}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-(--border-color) px-4 py-3">
          <Button type="button" variant="ghost" size="xs" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="default"
            size="xs"
            disabled={
              scope.kind === 'selected' && selectedIds.length === 0
            }
            onClick={() => {
              triggerFileDownload(preview)
              onClose()
            }}
          >
            <Download className="size-3.5" />
            <span>Download</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
