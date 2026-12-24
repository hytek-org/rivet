import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  AlertTriangle,
  Copy,
  Download,
  FolderKanban,
  Layers,
  Lock,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
  Plus,
  Save,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react'

import type {
  HttpError,
  HttpRequestConfig,
  HttpResponse,
} from '@/lib/http/types'
import {
  DEFAULT_TIMEOUT_MS,
  executeHttpRequest,
  parseQueryParamsFromUrl,
} from '@/lib/http/client'
import { recordRequestHistory } from '@/lib/history/storage'
import {
  commitImportSnapshot,
  createCollection,
  createFolder,
  createRequest,
  deleteCollection,
  deleteEnvironment,
  deleteFolder,
  deleteRequest,
  duplicateCollection,
  duplicateRequest,
  formatStorageError,
  listWorkspaceData,
  loadExampleCollection,
  moveRequest,
  reorderRequest,
  setActiveEnvironmentId,
  updateCollection,
  updateFolder,
  updateRequest,
  upsertEnvironment,
} from '@/lib/collections/storage'
import { resolveRequestVariables } from '@/lib/collections/variables'
import type {
  CollectionsWorkspaceData,
  DuplicateStrategy,
  ExportScope,
  ImportPreview,
  SavedRequest,
} from '@/lib/collections/types'
import { CollectionTree } from '@/components/collections/CollectionTree'
import { ImportModal } from '@/components/collections/ImportModal'
import { ExportModal } from '@/components/collections/ExportModal'
import { EnvironmentModal } from '@/components/collections/EnvironmentModal'
import { RequestBuilder } from '@/components/request/RequestBuilder'
import { ResponseViewer } from '@/components/response/ResponseViewer'
import { Button } from '@/components/ui/Button'

export const Route = createFileRoute('/collections')({
  component: CollectionsPage,
})

function requestToDraft(req: SavedRequest): SavedRequest {
  return {
    ...req,
    params: req.params.map((p) => ({ ...p })),
    headers: req.headers.map((h) => ({ ...h })),
    auth: { ...req.auth },
  }
}

function isRequestDirty(a: SavedRequest | null, b: SavedRequest | null): boolean {
  if (!a || !b) return false
  return (
    a.name !== b.name ||
    a.description !== b.description ||
    a.method !== b.method ||
    a.url !== b.url ||
    a.bodyType !== b.bodyType ||
    a.body !== b.body ||
    a.timeoutMs !== b.timeoutMs ||
    a.collectionId !== b.collectionId ||
    a.folderId !== b.folderId ||
    JSON.stringify(a.params) !== JSON.stringify(b.params) ||
    JSON.stringify(a.headers) !== JSON.stringify(b.headers) ||
    JSON.stringify(a.auth) !== JSON.stringify(b.auth)
  )
}

function CollectionsPage() {
  const [workspace, setWorkspace] = React.useState<CollectionsWorkspaceData>({
    collections: [],
    folders: [],
    requests: [],
    environments: [],
    activeEnvironmentId: null,
  })
  const [isLoaded, setIsLoaded] = React.useState(false)
  const [storageError, setStorageError] = React.useState<string | null>(null)
  const [searchQuery, setSearchQuery] = React.useState('')
  const [selectedRequestId, setSelectedRequestId] = React.useState<
    string | null
  >(null)
  const [draft, setDraft] = React.useState<SavedRequest | null>(null)

  const [requestTab, setRequestTab] = React.useState<
    'params' | 'headers' | 'body' | 'auth'
  >('params')
  const [responseTab, setResponseTab] = React.useState<
    'body' | 'headers' | 'metadata'
  >('body')

  const [isLoading, setIsLoading] = React.useState(false)
  const [response, setResponse] = React.useState<HttpResponse | undefined>()
  const [error, setError] = React.useState<HttpError | undefined>()

  const [sidebarOpenMobile, setSidebarOpenMobile] = React.useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState<boolean>(() => {
    try {
      return window.localStorage.getItem('rivet_col_sidebar_collapsed') === '1'
    } catch {
      return false
    }
  })
  const [responseCollapsed, setResponseCollapsed] = React.useState<boolean>(
    () => {
      try {
        return (
          window.localStorage.getItem('rivet_col_response_collapsed') === '1'
        )
      } catch {
        return false
      }
    },
  )
  const [sidebarWidth, setSidebarWidth] = React.useState<number>(() => {
    try {
      const saved = Number(
        window.localStorage.getItem('rivet_col_sidebar_width'),
      )
      return Number.isFinite(saved) && saved >= 200 && saved <= 480
        ? saved
        : 270
    } catch {
      return 270
    }
  })
  const [responseWidth, setResponseWidth] = React.useState<number>(() => {
    try {
      const saved = Number(
        window.localStorage.getItem('rivet_col_response_width'),
      )
      return Number.isFinite(saved) && saved >= 280 && saved <= 760
        ? saved
        : 440
    } catch {
      return 440
    }
  })
  const [importModal, setImportModal] = React.useState<{
    open: boolean
    hint?: 'collection' | 'openapi' | 'curl'
  }>({ open: false })
  const [exportScope, setExportScope] = React.useState<ExportScope | null>(null)
  const [envModalOpen, setEnvModalOpen] = React.useState(false)

  const abortControllerRef = React.useRef<AbortController | null>(null)

  React.useEffect(() => {
    try {
      window.localStorage.setItem(
        'rivet_col_sidebar_collapsed',
        sidebarCollapsed ? '1' : '0',
      )
    } catch {
      // ignore
    }
  }, [sidebarCollapsed])

  React.useEffect(() => {
    try {
      window.localStorage.setItem(
        'rivet_col_response_collapsed',
        responseCollapsed ? '1' : '0',
      )
    } catch {
      // ignore
    }
  }, [responseCollapsed])

  React.useEffect(() => {
    try {
      window.localStorage.setItem('rivet_col_sidebar_width', String(sidebarWidth))
    } catch {
      // ignore
    }
  }, [sidebarWidth])

  React.useEffect(() => {
    try {
      window.localStorage.setItem(
        'rivet_col_response_width',
        String(responseWidth),
      )
    } catch {
      // ignore
    }
  }, [responseWidth])

  const startResizeSidebar = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = sidebarWidth
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(480, Math.max(200, startW + (ev.clientX - startX)))
      setSidebarWidth(next)
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const startResizeResponse = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = responseWidth
    const onMove = (ev: PointerEvent) => {
      const next = Math.min(760, Math.max(280, startW - (ev.clientX - startX)))
      setResponseWidth(next)
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const refreshWorkspace = React.useCallback(async (selectReqId?: string | null) => {
    try {
      const data = await listWorkspaceData()
      setWorkspace(data)
      setStorageError(null)
      if (selectReqId !== undefined) {
        setSelectedRequestId(selectReqId)
        const found = data.requests.find((r) => r.id === selectReqId) ?? null
        setDraft(found ? requestToDraft(found) : null)
      }
    } catch (err) {
      setStorageError(formatStorageError(err))
    } finally {
      setIsLoaded(true)
    }
  }, [])

  React.useEffect(() => {
    void refreshWorkspace()
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [refreshWorkspace])

  const savedSelected = React.useMemo(
    () =>
      workspace.requests.find((r) => r.id === selectedRequestId) ?? null,
    [workspace.requests, selectedRequestId],
  )

  const hasUnsavedChanges = React.useMemo(
    () => isRequestDirty(draft, savedSelected),
    [draft, savedSelected],
  )

  const activeEnv = React.useMemo(
    () =>
      workspace.environments.find(
        (e) => e.id === workspace.activeEnvironmentId,
      ) ?? null,
    [workspace.environments, workspace.activeEnvironmentId],
  )

  const resolvedPreview = React.useMemo(() => {
    if (!draft) return null
    return resolveRequestVariables(draft, activeEnv)
  }, [draft, activeEnv])

  const handleSelectRequest = (id: string) => {
    if (
      hasUnsavedChanges &&
      !window.confirm(
        'You have unsaved changes on the current request. Discard them?',
      )
    ) {
      return
    }
    abortControllerRef.current?.abort()
    setIsLoading(false)
    setResponse(undefined)
    setError(undefined)
    setSelectedRequestId(id)
    const found = workspace.requests.find((r) => r.id === id) ?? null
    setDraft(found ? requestToDraft(found) : null)
    setSidebarOpenMobile(false)
  }

  const handleCreateCollection = async () => {
    const name = window.prompt('Collection name', 'New Collection')
    if (!name?.trim()) return
    try {
      const col = await createCollection({ name })
      await refreshWorkspace()
      const req = await createRequest({
        collectionId: col.id,
        folderId: null,
        name: 'Get Resource',
        description: '',
        method: 'GET',
        url: 'https://jsonplaceholder.typicode.com/posts/1',
        params: [],
        headers: [
          {
            id: `hdr_${Date.now()}`,
            key: 'Accept',
            value: 'application/json',
            enabled: true,
          },
        ],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
        timeoutMs: DEFAULT_TIMEOUT_MS,
      })
      await refreshWorkspace(req.id)
    } catch (err) {
      setStorageError(formatStorageError(err))
    }
  }

  const handleCreateRequest = async (
    collectionId: string,
    folderId: string | null,
  ) => {
    try {
      const req = await createRequest({
        collectionId,
        folderId,
        name: 'New Request',
        description: '',
        method: 'GET',
        url: 'https://jsonplaceholder.typicode.com/posts/1',
        params: [],
        headers: [
          {
            id: `hdr_${Date.now()}`,
            key: 'Accept',
            value: 'application/json',
            enabled: true,
          },
        ],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
        timeoutMs: DEFAULT_TIMEOUT_MS,
      })
      await refreshWorkspace(req.id)
    } catch (err) {
      setStorageError(formatStorageError(err))
    }
  }

  const handleSaveRequest = async () => {
    if (!draft) return
    try {
      const saved = await updateRequest(draft)
      await refreshWorkspace(saved.id)
    } catch (err) {
      setStorageError(formatStorageError(err))
    }
  }

  const handleSaveAsNew = async () => {
    if (!draft) return
    const name = window.prompt('Save as new request', `${draft.name} (Copy)`)
    if (!name?.trim()) return
    try {
      const created = await createRequest({
        collectionId: draft.collectionId,
        folderId: draft.folderId,
        name: name.trim(),
        description: draft.description,
        method: draft.method,
        url: draft.url,
        params: draft.params.map((p) => ({ ...p })),
        headers: draft.headers.map((h) => ({ ...h })),
        bodyType: draft.bodyType,
        body: draft.body,
        auth: { ...draft.auth },
        timeoutMs: draft.timeoutMs,
      })
      await refreshWorkspace(created.id)
    } catch (err) {
      setStorageError(formatStorageError(err))
    }
  }

  const handleDraftPatch = (patch: Partial<HttpRequestConfig>) => {
    setDraft((prev) => {
      if (!prev) return prev
      let nextParams = patch.params ?? prev.params
      if (patch.url !== undefined && patch.params === undefined) {
        const disabled = prev.params.filter((p) => !p.enabled)
        nextParams = [...parseQueryParamsFromUrl(patch.url), ...disabled]
      }
      return {
        ...prev,
        ...patch,
        params: nextParams,
      }
    })
  }

  const handleSend = async () => {
    if (!draft) return
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    const { resolved } = resolveRequestVariables(draft, activeEnv)

    setIsLoading(true)
    setResponse(undefined)
    setError(undefined)

    try {
      const result = await executeHttpRequest(resolved, controller.signal)
      if (abortControllerRef.current !== controller) return
      if (result.response) {
        setResponse(result.response)
        recordRequestHistory(resolved, { response: result.response })
      } else if (result.error) {
        setError(result.error)
        recordRequestHistory(resolved, { error: result.error })
      }
    } catch (err) {
      if (abortControllerRef.current !== controller) return
      const fallback: HttpError = {
        kind: 'unknown',
        message: err instanceof Error ? err.message : 'Execution failed',
        timestamp: Date.now(),
        requestUrl: resolved.url,
        requestMethod: resolved.method,
      }
      setError(fallback)
      recordRequestHistory(resolved, { error: fallback })
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
        setIsLoading(false)
      }
    }
  }

  const handleCancel = () => {
    const controller = abortControllerRef.current
    if (!controller) return
    controller.abort()
    abortControllerRef.current = null
    setIsLoading(false)
    setResponse(undefined)
    setError({
      kind: 'abort',
      message: 'Request was cancelled',
      details: 'The in-flight HTTP request was manually cancelled.',
      timestamp: Date.now(),
      requestUrl: draft?.url,
      requestMethod: draft?.method,
    })
  }

  const handleCommitImport = async (opts: {
    previews: ImportPreview[]
    targetCollectionId: string | null
    duplicateStrategy: DuplicateStrategy
  }) => {
    const merged = {
      targetCollectionId: opts.targetCollectionId,
      duplicateStrategy: opts.duplicateStrategy,
      collections: opts.previews.flatMap((p) => p.collections),
      folders: opts.previews.flatMap((p) => p.folders),
      requests: opts.previews.flatMap((p) => p.requests),
      environments: opts.previews.flatMap((p) => p.environments),
    }
    await commitImportSnapshot(merged)
    const updated = await listWorkspaceData()
    setWorkspace(updated)
    const firstReq = updated.requests.at(0)
    if (!selectedRequestId && firstReq) {
      setSelectedRequestId(firstReq.id)
      setDraft(requestToDraft(firstReq))
    }
  }

  return (
    <div className="bg-(--bg-app) xl:flex xl:h-[calc(100vh-3.75rem)] xl:flex-col xl:overflow-hidden">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pb-6 pt-4 sm:px-6 lg:px-8 xl:min-h-0 xl:pb-0">
        {/* Top bar */}
        <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-(--border-color) pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile((v) => !v)}
              aria-label="Toggle collections sidebar"
              className="inline-flex size-7 items-center justify-center rounded-sm border border-(--border-color) text-(--text-secondary) xl:hidden"
            >
              <PanelLeft className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={
                sidebarCollapsed
                  ? 'Show collections sidebar'
                  : 'Collapse collections sidebar'
              }
              aria-label={
                sidebarCollapsed
                  ? 'Show collections sidebar'
                  : 'Collapse collections sidebar'
              }
              className="hidden size-7 items-center justify-center rounded-sm border border-(--border-color) text-(--text-secondary) hover:bg-(--bg-surface) hover:text-(--text-primary) xl:inline-flex"
            >
              {sidebarCollapsed ? (
                <PanelLeft className="size-3.5" />
              ) : (
                <PanelLeftClose className="size-3.5" />
              )}
            </button>
            <h1 className="text-base font-semibold tracking-[-0.02em] text-(--text-primary)">
              Collections
            </h1>
            <span className="hidden items-center gap-1 font-mono text-[11px] text-(--text-muted) sm:inline-flex">
              <Lock className="size-3 text-(--accent)" />
              Private · Browser-only
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Environment selector */}
            <div className="flex items-center gap-1">
              <select
                aria-label="Active environment"
                value={workspace.activeEnvironmentId ?? ''}
                onChange={(e) => {
                  const next = e.target.value || null
                  void setActiveEnvironmentId(next).then(() =>
                    refreshWorkspace(),
                  )
                }}
                className="h-7 rounded-sm border border-(--border-color) bg-(--bg-surface) px-2 text-xs text-(--text-primary) outline-none focus:border-(--accent)"
              >
                <option value="">No environment</option>
                {workspace.environments.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setEnvModalOpen(true)}
                title="Manage local environments"
                className="h-7 px-2 text-xs"
              >
                <Sliders className="size-3.5" />
                <span className="hidden sm:inline">Environments</span>
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setResponseCollapsed((v) => !v)}
              title={
                responseCollapsed
                  ? 'Show response panel'
                  : 'Collapse response panel'
              }
              aria-label={
                responseCollapsed
                  ? 'Show response panel'
                  : 'Collapse response panel'
              }
              className="hidden size-7 items-center justify-center rounded-sm border border-(--border-color) text-(--text-secondary) hover:bg-(--bg-surface) hover:text-(--text-primary) xl:inline-flex"
            >
              {responseCollapsed ? (
                <PanelRight className="size-3.5" />
              ) : (
                <PanelRightClose className="size-3.5" />
              )}
            </button>
          </div>
        </header>

        {storageError && (
          <div
            role="alert"
            className="mb-3 flex items-center gap-2 rounded-sm border border-(--danger)/30 bg-(--danger-surface) px-3 py-2 text-xs text-(--danger)"
          >
            <AlertTriangle className="size-4 shrink-0" />
            <span>{storageError}</span>
          </div>
        )}

        {/* Empty Onboarding State */}
        {isLoaded && workspace.collections.length === 0 ? (
          <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <FolderKanban
              className="mb-3 size-7 text-(--accent)"
              strokeWidth={1.6}
            />
            <h2 className="text-base font-semibold text-(--text-primary)">
              Your API workspace starts here.
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-(--text-secondary)">
              Create your first private collection, import an existing Postman
              collection, or bring in an OpenAPI specification. Everything stays
              locally in your browser&apos;s IndexedDB.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => void handleCreateCollection()}
              >
                <Plus className="size-3.5" />
                <span>Create Collection</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setImportModal({ open: true, hint: 'collection' })
                }
              >
                <Upload className="size-3.5" />
                <span>Import Collection</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImportModal({ open: true, hint: 'openapi' })}
              >
                <span>Import OpenAPI</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImportModal({ open: true, hint: 'curl' })}
              >
                <span>Import cURL</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  void loadExampleCollection().then((col) => {
                    void listWorkspaceData().then((data) => {
                      setWorkspace(data)
                      const first = data.requests.find(
                        (r) => r.collectionId === col.id,
                      )
                      if (first) {
                        setSelectedRequestId(first.id)
                        setDraft(requestToDraft(first))
                      }
                    })
                  })
                }
              >
                <Sparkles className="size-3.5 text-(--accent)" />
                <span>Load Example Collection</span>
              </Button>
            </div>
          </section>
        ) : (
          /* 3-panel collapsible & resizable Postman-inspired workbench */
          <div className="flex flex-1 flex-col gap-6 xl:min-h-0 xl:flex-row xl:gap-0 xl:overflow-hidden">
            {/* Left Sidebar: Collections Explorer */}
            {!sidebarCollapsed && (
              <div
                style={{ width: undefined }}
                className={`${
                  sidebarOpenMobile ? 'block' : 'hidden'
                } shrink-0 xl:block xl:min-h-0 xl:w-(--col-sidebar-w) xl:pb-4 xl:pr-3`}
              >
                <div
                  style={
                    {
                      '--col-sidebar-w': `${sidebarWidth}px`,
                    } as React.CSSProperties
                  }
                  className="h-full xl:w-(--col-sidebar-w)"
                >
                  <CollectionTree
                collections={workspace.collections}
                folders={workspace.folders}
                requests={workspace.requests}
                selectedRequestId={selectedRequestId}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onSelectRequest={handleSelectRequest}
                onCreateCollection={() => void handleCreateCollection()}
                onRenameCollection={(id, name) => {
                  const col = workspace.collections.find((c) => c.id === id)
                  if (col)
                    void updateCollection({ ...col, name }).then(() =>
                      refreshWorkspace(),
                    )
                }}
                onDuplicateCollection={(id) =>
                  void duplicateCollection(id).then(() => refreshWorkspace())
                }
                onDeleteCollection={(id) => {
                  if (
                    window.confirm(
                      'Delete this collection and all its folders/requests?',
                    )
                  ) {
                    void deleteCollection(id).then(() => {
                      if (draft?.collectionId === id) {
                        setSelectedRequestId(null)
                        setDraft(null)
                      }
                      void refreshWorkspace()
                    })
                  }
                }}
                onCreateFolder={(collectionId, parentId) => {
                  const name = window.prompt('Folder name', 'New Folder')
                  if (name?.trim()) {
                    void createFolder({ collectionId, parentId, name }).then(
                      () => refreshWorkspace(),
                    )
                  }
                }}
                onRenameFolder={(id, name) => {
                  const fld = workspace.folders.find((f) => f.id === id)
                  if (fld)
                    void updateFolder({ ...fld, name }).then(() =>
                      refreshWorkspace(),
                    )
                }}
                onDeleteFolder={(id) => {
                  if (
                    window.confirm(
                      'Delete this folder and all nested requests?',
                    )
                  ) {
                    void deleteFolder(id).then(() => refreshWorkspace())
                  }
                }}
                onCreateRequest={(colId, fldId) =>
                  void handleCreateRequest(colId, fldId)
                }
                onDuplicateRequest={(id) =>
                  void duplicateRequest(id).then((req) =>
                    refreshWorkspace(req?.id),
                  )
                }
                onDeleteRequest={(id) => {
                  void deleteRequest(id).then(() => {
                    if (selectedRequestId === id) {
                      setSelectedRequestId(null)
                      setDraft(null)
                    }
                    void refreshWorkspace()
                  })
                }}
                onReorderRequest={(id, dir) =>
                  void reorderRequest(id, dir).then(() => refreshWorkspace())
                }
                onMoveRequest={(reqId, targetColId, targetFldId) =>
                  void moveRequest(reqId, targetColId, targetFldId).then(() =>
                    refreshWorkspace(
                      selectedRequestId === reqId ? reqId : undefined,
                    ),
                  )
                }
                onOpenImport={() => setImportModal({ open: true })}
                onExportCollection={(collectionId) =>
                  setExportScope({ kind: 'collection', collectionId })
                }
                onExportFolder={(folderId) =>
                  setExportScope({ kind: 'folder', folderId })
                }
                onExportRequest={(requestId) =>
                  setExportScope({ kind: 'request', requestId })
                }
                onExportAll={() => setExportScope({ kind: 'all' })}
              />
                </div>
              </div>
            )}

            {/* Resizable handle: Sidebar <-> Request */}
            {!sidebarCollapsed && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize collections sidebar"
                tabIndex={0}
                onPointerDown={startResizeSidebar}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft')
                    setSidebarWidth((w) => Math.max(200, w - 16))
                  if (e.key === 'ArrowRight')
                    setSidebarWidth((w) => Math.min(480, w + 16))
                }}
                className="hidden w-2 shrink-0 cursor-col-resize items-center justify-center group xl:flex"
              >
                <span className="h-full w-px bg-(--border-color) transition-colors group-hover:w-0.5 group-hover:bg-(--accent)" />
              </div>
            )}

            {/* Center Panel: Request Authoring */}
            <section
              aria-label="Collection request workspace"
              className="flex min-w-0 flex-1 flex-col xl:min-h-0 xl:overflow-y-auto xl:px-5 xl:pb-6"
            >
              {draft ? (
                <div className="space-y-4">
                  {/* Request metadata & save toolbar */}
                  <div className="space-y-2 border-b border-(--border-subtle) pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <input
                          type="text"
                          aria-label="Request name"
                          value={draft.name}
                          onChange={(e) =>
                            setDraft({ ...draft, name: e.target.value })
                          }
                          className="h-7 min-w-0 flex-1 rounded-sm border border-transparent bg-transparent px-1 text-sm font-semibold text-(--text-primary) outline-none hover:border-(--border-color) focus:border-(--accent) focus:bg-(--bg-surface)"
                        />
                        {hasUnsavedChanges && (
                          <span className="shrink-0 rounded-sm bg-(--warning-surface) px-1.5 py-0.5 font-mono text-[10px] text-(--warning)">
                            Unsaved
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant={hasUnsavedChanges ? 'default' : 'secondary'}
                          size="xs"
                          onClick={() => void handleSaveRequest()}
                          disabled={!hasUnsavedChanges}
                          className="h-7"
                        >
                          <Save className="size-3" />
                          <span>Save</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => void handleSaveAsNew()}
                          className="h-7"
                        >
                          <Copy className="size-3" />
                          <span>Save As</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() =>
                            setExportScope({
                              kind: 'request',
                              requestId: draft.id,
                            })
                          }
                          title="Export request"
                          aria-label="Export current request"
                          className="size-7"
                        >
                          <Download className="size-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label="Request description"
                        value={draft.description}
                        onChange={(e) =>
                          setDraft({ ...draft, description: e.target.value })
                        }
                        placeholder="Add a description for this endpoint…"
                        className="h-7 min-w-[200px] flex-1 bg-transparent px-1 text-xs text-(--text-secondary) placeholder:text-(--text-muted) outline-none"
                      />

                      <select
                        aria-label="Move request to collection"
                        value={draft.collectionId}
                        onChange={(e) => {
                          const targetColId = e.target.value
                          void moveRequest(draft.id, targetColId, null).then(
                            () => refreshWorkspace(draft.id),
                          )
                        }}
                        className="h-7 rounded-sm border border-(--border-color) bg-(--bg-surface) px-2 text-[11px] text-(--text-secondary) outline-none"
                      >
                        {workspace.collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {resolvedPreview &&
                      resolvedPreview.unresolvedVariables.length > 0 && (
                        <div className="flex items-center gap-1.5 text-[11px] text-(--warning)">
                          <AlertTriangle className="size-3.5 shrink-0" />
                          <span>
                            Unresolved environment variables:{' '}
                            <code className="font-mono">
                              {resolvedPreview.unresolvedVariables
                                .map((v) => `{{${v}}}`)
                                .join(', ')}
                            </code>
                          </span>
                        </div>
                      )}
                  </div>

                  <RequestBuilder
                    config={draft}
                    isLoading={isLoading}
                    onChange={handleDraftPatch}
                    onSend={() => void handleSend()}
                    onCancel={handleCancel}
                    activeTab={requestTab}
                    onChangeTab={setRequestTab}
                  />
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">
                  <Layers
                    className="mb-2.5 size-6 text-(--text-muted)"
                    strokeWidth={1.6}
                  />
                  <h2 className="text-sm font-medium text-(--text-primary)">
                    Select or create a request
                  </h2>
                  <p className="mt-1 max-w-xs text-xs text-(--text-muted)">
                    Choose an endpoint from the Collections sidebar to edit,
                    save, or execute it.
                  </p>
                </div>
              )}
            </section>

            {/* Resizable handle: Request <-> Response */}
            {!responseCollapsed && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize response panel"
                tabIndex={0}
                onPointerDown={startResizeResponse}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft')
                    setResponseWidth((w) => Math.min(760, w + 20))
                  if (e.key === 'ArrowRight')
                    setResponseWidth((w) => Math.max(280, w - 20))
                }}
                className="hidden w-2 shrink-0 cursor-col-resize items-center justify-center group xl:flex"
              >
                <span className="h-full w-px bg-(--border-color) transition-colors group-hover:w-0.5 group-hover:bg-(--accent)" />
              </div>
            )}

            {/* Right Panel: Response Inspector */}
            {!responseCollapsed && (
              <section
                aria-label="Collection response inspector"
                aria-busy={isLoading}
                style={
                  {
                    '--col-response-w': `${responseWidth}px`,
                  } as React.CSSProperties
                }
                className="flex min-w-0 shrink-0 flex-col border-t border-(--border-color) pt-6 xl:min-h-0 xl:w-(--col-response-w) xl:overflow-y-auto xl:border-t-0 xl:pb-6 xl:pl-4 xl:pt-0"
              >
              <div className="mb-3 flex shrink-0 items-center justify-between border-b border-(--border-subtle) pb-2">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-(--text-muted)">
                  Response
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-(--text-muted)">
                  {isLoading
                    ? 'Executing…'
                    : response
                      ? `${response.status} ${response.statusText}`
                      : error
                        ? error.kind === 'abort'
                          ? 'Cancelled'
                          : 'Error'
                        : 'Idle'}
                </span>
              </div>

              <ResponseViewer
                response={response}
                error={error}
                isLoading={isLoading}
                activeTab={responseTab}
                onChangeTab={setResponseTab}
              />
              </section>
            )}
          </div>
        )}
      </div>

      <ImportModal
        open={importModal.open}
        workspace={workspace}
        initialHint={importModal.hint}
        onClose={() => setImportModal({ open: false })}
        onCommit={handleCommitImport}
      />

      {exportScope && (
        <ExportModal
          open={Boolean(exportScope)}
          workspace={workspace}
          initialScope={exportScope}
          onClose={() => setExportScope(null)}
        />
      )}

      <EnvironmentModal
        open={envModalOpen}
        environments={workspace.environments}
        activeEnvironmentId={workspace.activeEnvironmentId}
        onClose={() => setEnvModalOpen(false)}
        onSaveEnvironment={async (env) => {
          await upsertEnvironment(env)
          await refreshWorkspace()
        }}
        onDeleteEnvironment={async (id) => {
          await deleteEnvironment(id)
          await refreshWorkspace()
        }}
        onSelectActive={async (id) => {
          await setActiveEnvironmentId(id)
          await refreshWorkspace()
        }}
      />
    </div>
  )
}
