import * as React from 'react'
import { AlertTriangle, CheckCircle2, FileUp, Upload, X } from 'lucide-react'
import { parseImportInput } from '@/lib/collections/importers'
import type {
  ApiCollection,
  CollectionsWorkspaceData,
  DuplicateStrategy,
  ImportPreview,
} from '@/lib/collections/types'
import { Button } from '@/components/ui/Button'

interface ImportModalProps {
  open: boolean
  workspace: CollectionsWorkspaceData
  initialHint?: 'collection' | 'openapi' | 'curl'
  onClose: () => void
  onCommit: (options: {
    previews: ImportPreview[]
    targetCollectionId: string | null
    duplicateStrategy: DuplicateStrategy
  }) => Promise<void>
}

const FORMAT_LABELS: Record<ImportPreview['format'], string> = {
  rivet: 'Rivet Collection JSON',
  postman_v21: 'Postman Collection v2.1',
  openapi_json: 'OpenAPI 3.x JSON',
  openapi_yaml: 'OpenAPI 3.x YAML',
  curl: 'cURL Command',
}

export function ImportModal({
  open,
  workspace,
  initialHint,
  onClose,
  onCommit,
}: ImportModalProps) {
  const [rawText, setRawText] = React.useState('')
  const [filePreviews, setFilePreviews] = React.useState<ImportPreview[]>([])
  const [targetCollectionId, setTargetCollectionId] = React.useState<string>('')
  const [duplicateStrategy, setDuplicateStrategy] =
    React.useState<DuplicateStrategy>('keep_both')
  const [isImporting, setIsImporting] = React.useState(false)
  const [commitError, setCommitError] = React.useState<string | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open) return
    setRawText('')
    setFilePreviews([])
    setTargetCollectionId('')
    setDuplicateStrategy('keep_both')
    setCommitError(null)
  }, [open])

  React.useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const pastedPreview = React.useMemo(() => {
    if (!rawText.trim()) return null
    return parseImportInput(rawText, 'Pasted Input', workspace)
  }, [rawText, workspace])

  const activePreviews = React.useMemo(() => {
    if (filePreviews.length > 0) return filePreviews
    return pastedPreview ? [pastedPreview] : []
  }, [filePreviews, pastedPreview])

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const results: ImportPreview[] = []
    for (const file of Array.from(files)) {
      const text = await file.text()
      results.push(parseImportInput(text, file.name, workspace))
    }
    setFilePreviews(results)
    setRawText('')
    setCommitError(null)
  }

  const allErrors = activePreviews.flatMap((p) => p.errors)
  const allWarnings = activePreviews.flatMap((p) => p.warnings)
  const allDuplicates = activePreviews.flatMap((p) => p.duplicates)
  const totalCollections = activePreviews.reduce(
    (sum, p) => sum + p.collections.length,
    0,
  )
  const totalFolders = activePreviews.reduce(
    (sum, p) => sum + p.folders.length,
    0,
  )
  const totalRequests = activePreviews.reduce(
    (sum, p) => sum + p.requests.length,
    0,
  )

  const canCommit =
    activePreviews.length > 0 && allErrors.length === 0 && totalRequests > 0

  const handleConfirm = async () => {
    if (!canCommit) return
    setIsImporting(true)
    setCommitError(null)
    try {
      await onCommit({
        previews: activePreviews,
        targetCollectionId: targetCollectionId || null,
        duplicateStrategy,
      })
      onClose()
    } catch (err) {
      setCommitError(
        err instanceof Error ? err.message : 'Failed to commit import.',
      )
    } finally {
      setIsImporting(false)
    }
  }

  if (!open) return null

  const placeholder =
    initialHint === 'curl'
      ? 'curl -X POST https://api.example.com/items -H "Content-Type: application/json" -d \'{"name":"rivet"}\''
      : initialHint === 'openapi'
        ? 'Paste OpenAPI 3.x JSON or YAML specification...'
        : 'Paste Postman Collection v2.1 JSON, OpenAPI 3.x JSON/YAML, Rivet JSON, or cURL command...'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import APIs and collections"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-sm border border-(--border-color) bg-(--bg-surface) shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-(--border-color) px-4 py-3">
          <div className="flex items-center gap-2">
            <Upload className="size-4 text-(--accent)" />
            <h2 className="text-sm font-semibold text-(--text-primary)">
              Import Collections &amp; Requests
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="rounded-sm p-1 text-(--text-muted) hover:text-(--text-primary)"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {/* File upload dropzone */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-dashed border-(--border-strong) bg-(--bg-app) p-3.5">
            <div className="flex items-center gap-2.5">
              <FileUp className="size-4 shrink-0 text-(--accent)" />
              <div>
                <p className="font-medium text-(--text-primary)">
                  Upload one or multiple files
                </p>
                <p className="text-[11px] text-(--text-muted)">
                  Postman v2.1 JSON, OpenAPI 3.x (JSON/YAML), Rivet JSON, or
                  cURL text (max 10 MB/file)
                </p>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".json,.yaml,.yml,.txt,.sh,.curl"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose files
            </Button>
          </div>

          {/* Paste area */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="rivet-import-paste"
                className="font-medium text-(--text-secondary)"
              >
                Or paste raw content
              </label>
              {filePreviews.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilePreviews([])}
                  className="text-[11px] text-(--accent) hover:underline"
                >
                  Clear uploaded files ({filePreviews.length})
                </button>
              )}
            </div>
            <textarea
              id="rivet-import-paste"
              rows={5}
              value={rawText}
              onChange={(e) => {
                setFilePreviews([])
                setRawText(e.target.value)
              }}
              placeholder={placeholder}
              spellCheck={false}
              className="w-full rounded-sm border border-(--border-color) bg-(--bg-app) p-2.5 font-mono text-xs text-(--text-primary) placeholder:font-sans placeholder:text-(--text-muted) outline-none focus:border-(--accent)"
            />
          </div>

          {/* Import preview */}
          {activePreviews.length > 0 && (
            <div className="space-y-3 border-t border-(--border-subtle) pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-(--text-muted)">
                  Import Preview
                </span>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums text-(--text-secondary)">
                  <span>
                    Format:{' '}
                    {activePreviews
                      .map((p) => FORMAT_LABELS[p.format])
                      .filter((v, i, a) => a.indexOf(v) === i)
                      .join(', ')}
                  </span>
                  <span>{totalCollections} collections</span>
                  <span>{totalFolders} folders</span>
                  <span>{totalRequests} requests</span>
                </div>
              </div>

              {allErrors.length > 0 && (
                <div className="space-y-1 rounded-sm border border-(--danger)/30 bg-(--danger-surface) p-2.5 text-[11px] text-(--danger)">
                  {allErrors.map((err, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              {allWarnings.length > 0 && (
                <div className="space-y-1 rounded-sm border border-(--warning)/30 bg-(--warning-surface) p-2.5 text-[11px] text-(--warning)">
                  {allWarnings.slice(0, 6).map((w, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                  {allWarnings.length > 6 && (
                    <div>+{allWarnings.length - 6} more warnings</div>
                  )}
                </div>
              )}

              {allDuplicates.length > 0 && (
                <div className="rounded-sm border border-(--border-color) bg-(--bg-app) p-2.5 text-[11px] text-(--text-secondary)">
                  <span className="font-medium text-(--text-primary)">
                    Duplicates detected ({allDuplicates.length}):
                  </span>{' '}
                  {allDuplicates.slice(0, 4).join(', ')}
                  {allDuplicates.length > 4
                    ? ` +${allDuplicates.length - 4} more`
                    : ''}
                </div>
              )}

              {allErrors.length === 0 && totalRequests > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rivet-import-target"
                      className="mb-1 block text-[11px] font-medium text-(--text-secondary)"
                    >
                      Destination
                    </label>
                    <select
                      id="rivet-import-target"
                      value={targetCollectionId}
                      onChange={(e) => setTargetCollectionId(e.target.value)}
                      className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-app) px-2 text-xs text-(--text-primary) outline-none focus:border-(--accent)"
                    >
                      <option value="">Create new collection(s)</option>
                      {workspace.collections.map((c: ApiCollection) => (
                        <option key={c.id} value={c.id}>
                          Merge into: {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="rivet-import-dup"
                      className="mb-1 block text-[11px] font-medium text-(--text-secondary)"
                    >
                      Duplicate handling
                    </label>
                    <select
                      id="rivet-import-dup"
                      value={duplicateStrategy}
                      onChange={(e) =>
                        setDuplicateStrategy(e.target.value as DuplicateStrategy)
                      }
                      className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-app) px-2 text-xs text-(--text-primary) outline-none focus:border-(--accent)"
                    >
                      <option value="keep_both">Keep both (rename)</option>
                      <option value="skip">Skip duplicates</option>
                      <option value="replace">Replace existing</option>
                    </select>
                  </div>
                </div>
              )}

              {canCommit && (
                <div className="flex items-center gap-1.5 text-[11px] text-(--success)">
                  <CheckCircle2 className="size-3.5" />
                  <span>
                    Ready to import {totalRequests} request
                    {totalRequests === 1 ? '' : 's'} into local browser storage.
                  </span>
                </div>
              )}
            </div>
          )}

          {commitError && (
            <p className="text-[11px] text-(--danger)">{commitError}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-(--border-color) px-4 py-3">
          <Button type="button" variant="ghost" size="xs" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="default"
            size="xs"
            disabled={!canCommit || isImporting}
            loading={isImporting}
            onClick={() => void handleConfirm()}
          >
            Import into browser
          </Button>
        </div>
      </div>
    </div>
  )
}
