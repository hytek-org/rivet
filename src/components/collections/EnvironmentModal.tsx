import * as React from 'react'
import { Eye, EyeOff, Plus, Trash2, X, Download, Upload } from 'lucide-react'
import { createId } from '@/lib/collections/storage'
import type {
  CollectionEnvironment,
  EnvironmentVariable,
} from '@/lib/collections/types'
import { Button } from '@/components/ui/Button'

interface EnvironmentModalProps {
  open: boolean
  environments: CollectionEnvironment[]
  activeEnvironmentId: string | null
  onClose: () => void
  onSaveEnvironment: (env: CollectionEnvironment) => Promise<void>
  onDeleteEnvironment: (id: string) => Promise<void>
  onSelectActive: (id: string | null) => Promise<void>
}

export function EnvironmentModal({
  open,
  environments,
  activeEnvironmentId,
  onClose,
  onSaveEnvironment,
  onDeleteEnvironment,
  onSelectActive,
}: EnvironmentModalProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(
    activeEnvironmentId ?? environments.at(0)?.id ?? null,
  )
  const [draft, setDraft] = React.useState<CollectionEnvironment | null>(null)
  const [revealedIds, setRevealedIds] = React.useState<Set<string>>(
    () => new Set(),
  )
  const importRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open) return
    const targetId = activeEnvironmentId ?? selectedId
    const initial =
      (targetId ? environments.find((e) => e.id === targetId) : undefined) ??
      environments.at(0) ??
      null
    setSelectedId(initial ? initial.id : null)
    setDraft(initial ? structuredClone(initial) : null)
    setRevealedIds(new Set())
  }, [open, environments, activeEnvironmentId, selectedId])

  React.useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  const handleCreateEnv = async (presetName?: string) => {
    const now = Date.now()
    const newEnv: CollectionEnvironment = {
      id: createId('env'),
      name: presetName ?? `Environment ${environments.length + 1}`,
      variables: [
        {
          id: createId('var'),
          key: 'baseUrl',
          value: 'https://jsonplaceholder.typicode.com',
          enabled: true,
          isSecret: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    }
    await onSaveEnvironment(newEnv)
    setSelectedId(newEnv.id)
    setDraft(structuredClone(newEnv))
    if (!activeEnvironmentId) {
      await onSelectActive(newEnv.id)
    }
  }

  const handleAddVar = () => {
    if (!draft) return
    const v: EnvironmentVariable = {
      id: createId('var'),
      key: '',
      value: '',
      enabled: true,
      isSecret: false,
    }
    setDraft({ ...draft, variables: [...draft.variables, v] })
  }

  const handleExportEnv = () => {
    if (!draft) return
    const redacted: CollectionEnvironment = {
      ...draft,
      variables: draft.variables.map((v) =>
        v.isSecret ? { ...v, value: '' } : { ...v },
      ),
    }
    const blob = new Blob([JSON.stringify(redacted, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${draft.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}.env.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportEnv = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as Partial<CollectionEnvironment>
      if (typeof parsed.name === 'string' && Array.isArray(parsed.variables)) {
        const now = Date.now()
        const env: CollectionEnvironment = {
          id: createId('env'),
          name: parsed.name,
          variables: parsed.variables,
          createdAt: now,
          updatedAt: now,
        }
        await onSaveEnvironment(env)
        setSelectedId(env.id)
        setDraft(structuredClone(env))
      }
    } catch {
      // Ignore malformed JSON
    }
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
        aria-label="Manage environments"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-sm border border-(--border-color) bg-(--bg-surface) shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-(--border-color) px-4 py-3">
          <h2 className="text-sm font-semibold text-(--text-primary)">
            Local Environments
          </h2>
          <div className="flex items-center gap-2">
            <input
              ref={importRef}
              type="file"
              accept=".json"
              onChange={(e) => void handleImportEnv(e.target.files)}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => importRef.current?.click()}
            >
              <Upload className="size-3" />
              <span>Import JSON</span>
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close environments"
              className="rounded-sm p-1 text-(--text-muted) hover:text-(--text-primary)"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="grid min-h-[320px] flex-1 overflow-hidden md:grid-cols-[200px_1fr]">
          {/* Env list */}
          <div className="flex flex-col border-b border-(--border-color) bg-(--bg-app) p-2.5 md:border-b-0 md:border-r">
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => void handleCreateEnv()}
              className="mb-2 w-full"
            >
              <Plus className="size-3" />
              <span>New Environment</span>
            </Button>

            <div className="flex-1 space-y-1 overflow-y-auto">
              {environments.map((env) => {
                const isSelected = draft?.id === env.id
                const isActive = activeEnvironmentId === env.id
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(env.id)
                      setDraft(structuredClone(env))
                    }}
                    className={`flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-xs ${
                      isSelected
                        ? 'bg-(--bg-surface) font-medium text-(--text-primary)'
                        : 'text-(--text-secondary) hover:bg-(--bg-hover)'
                    }`}
                  >
                    <span className="truncate">{env.name}</span>
                    {isActive && (
                      <span className="size-1.5 shrink-0 rounded-full bg-(--success)" />
                    )}
                  </button>
                )
              })}

              {environments.length === 0 && (
                <div className="space-y-1.5 pt-2 text-[11px] text-(--text-muted)">
                  <p>No environments yet.</p>
                  <div className="flex flex-wrap gap-1">
                    {['Local', 'Development', 'Staging', 'Production'].map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => void handleCreateEnv(preset)}
                          className="rounded-sm border border-(--border-color) px-1.5 py-0.5 text-[10px] hover:border-(--accent)"
                        >
                          + {preset}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Env editor */}
          <div className="flex flex-col overflow-y-auto p-4 text-xs">
            {draft ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    aria-label="Environment name"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft({ ...draft, name: e.target.value })
                    }
                    className="h-8 flex-1 rounded-sm border border-(--border-color) bg-(--bg-app) px-2.5 text-xs font-medium text-(--text-primary) outline-none focus:border-(--accent)"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={handleExportEnv}
                    title="Export environment (secrets redacted)"
                  >
                    <Download className="size-3" />
                    <span>Export</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => void onDeleteEnvironment(draft.id)}
                    className="text-(--danger)"
                  >
                    <Trash2 className="size-3" />
                  </Button>
                </div>

                <div className="border-t border-(--border-color)">
                  <div className="grid grid-cols-[26px_1fr_1fr_54px_28px] gap-2 border-b border-(--border-color) px-1 py-1.5 font-mono text-[10px] uppercase text-(--text-muted)">
                    <span>On</span>
                    <span>Variable</span>
                    <span>Value</span>
                    <span>Secret</span>
                    <span />
                  </div>
                  <div className="divide-y divide-(--border-subtle)">
                    {draft.variables.map((v) => {
                      const revealed = revealedIds.has(v.id)
                      return (
                        <div
                          key={v.id}
                          className="grid grid-cols-[26px_1fr_1fr_54px_28px] items-center gap-2 px-1 py-1.5"
                        >
                          <input
                            type="checkbox"
                            checked={v.enabled}
                            aria-label={`Enable ${v.key || 'variable'}`}
                            onChange={() =>
                              setDraft({
                                ...draft,
                                variables: draft.variables.map((item) =>
                                  item.id === v.id
                                    ? { ...item, enabled: !item.enabled }
                                    : item,
                                ),
                              })
                            }
                            className="size-3.5 accent-(--accent)"
                          />
                          <input
                            type="text"
                            value={v.key}
                            placeholder="baseUrl"
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                variables: draft.variables.map((item) =>
                                  item.id === v.id
                                    ? { ...item, key: e.target.value }
                                    : item,
                                ),
                              })
                            }
                            className="h-7 w-full bg-transparent px-1 font-mono text-xs text-(--text-primary) outline-none"
                          />
                          <div className="relative flex items-center">
                            <input
                              type={
                                v.isSecret && !revealed ? 'password' : 'text'
                              }
                              value={v.value}
                              placeholder="value"
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  variables: draft.variables.map((item) =>
                                    item.id === v.id
                                      ? { ...item, value: e.target.value }
                                      : item,
                                  ),
                                })
                              }
                              className="h-7 w-full bg-transparent px-1 pr-6 font-mono text-xs text-(--text-primary) outline-none"
                            />
                            {v.isSecret && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedIds((prev) => {
                                    const next = new Set(prev)
                                    if (next.has(v.id)) next.delete(v.id)
                                    else next.add(v.id)
                                    return next
                                  })
                                }
                                aria-label="Toggle secret visibility"
                                className="absolute right-1 text-(--text-muted)"
                              >
                                {revealed ? (
                                  <EyeOff className="size-3" />
                                ) : (
                                  <Eye className="size-3" />
                                )}
                              </button>
                            )}
                          </div>
                          <input
                            type="checkbox"
                            checked={v.isSecret}
                            aria-label={`Mark ${v.key || 'variable'} as secret`}
                            onChange={() =>
                              setDraft({
                                ...draft,
                                variables: draft.variables.map((item) =>
                                  item.id === v.id
                                    ? { ...item, isSecret: !item.isSecret }
                                    : item,
                                ),
                              })
                            }
                            className="mx-auto size-3.5 accent-(--accent)"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                variables: draft.variables.filter(
                                  (item) => item.id !== v.id,
                                ),
                              })
                            }
                            aria-label="Delete variable"
                            className="text-(--text-muted) hover:text-(--danger)"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={handleAddVar}
                  >
                    <Plus className="size-3" />
                    <span>Add variable</span>
                  </Button>
                  <Button
                    type="button"
                    variant="default"
                    size="xs"
                    onClick={() => void onSaveEnvironment(draft)}
                  >
                    Save environment
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center text-(--text-muted)">
                Create or select an environment to define{' '}
                <code className="mx-1 font-mono">{'{{variables}}'}</code>.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
