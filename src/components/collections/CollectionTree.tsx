import * as React from 'react'
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  Lock,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  ArrowUp,
  ArrowDown,
  Pencil,
} from 'lucide-react'
import type {
  ApiCollection,
  CollectionFolder,
  SavedRequest,
} from '@/lib/collections/types'
import { MethodBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

interface CollectionTreeProps {
  collections: ApiCollection[]
  folders: CollectionFolder[]
  requests: SavedRequest[]
  selectedRequestId: string | null
  searchQuery: string
  onSearchChange: (q: string) => void
  onSelectRequest: (id: string) => void
  onCreateCollection: () => void
  onRenameCollection: (id: string, name: string) => void
  onDuplicateCollection: (id: string) => void
  onDeleteCollection: (id: string) => void
  onCreateFolder: (collectionId: string, parentId: string | null) => void
  onRenameFolder: (id: string, name: string) => void
  onDeleteFolder: (id: string) => void
  onCreateRequest: (collectionId: string, folderId: string | null) => void
  onDuplicateRequest: (id: string) => void
  onDeleteRequest: (id: string) => void
  onReorderRequest: (id: string, direction: 'up' | 'down') => void
  onMoveRequest: (
    requestId: string,
    targetCollectionId: string,
    targetFolderId: string | null,
  ) => void
  onOpenImport: () => void
  onExportCollection: (collectionId: string) => void
  onExportFolder: (folderId: string) => void
  onExportRequest: (requestId: string) => void
  onExportAll: () => void
}

export function CollectionTree({
  collections,
  folders,
  requests,
  selectedRequestId,
  searchQuery,
  onSearchChange,
  onSelectRequest,
  onCreateCollection,
  onRenameCollection,
  onDuplicateCollection,
  onDeleteCollection,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateRequest,
  onDuplicateRequest,
  onDeleteRequest,
  onReorderRequest,
  onMoveRequest,
  onOpenImport,
  onExportCollection,
  onExportFolder,
  onExportRequest,
  onExportAll,
}: CollectionTreeProps) {
  const [expandedCols, setExpandedCols] = React.useState<Set<string>>(
    () => new Set(collections.map((c) => c.id)),
  )
  const [expandedFolders, setExpandedFolders] = React.useState<Set<string>>(
    () => new Set(),
  )
  const [editing, setEditing] = React.useState<{
    kind: 'collection' | 'folder'
    id: string
    value: string
  } | null>(null)
  const [draggedReqId, setDraggedReqId] = React.useState<string | null>(null)

  React.useEffect(() => {
    setExpandedCols((prev) => {
      const next = new Set(prev)
      for (const c of collections) {
        if (!prev.has(c.id)) next.add(c.id)
      }
      return next
    })
  }, [collections])

  const q = searchQuery.trim().toLowerCase()

  const toggleCollection = (id: string) => {
    setExpandedCols((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleFolder = (id: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const commitRename = () => {
    if (!editing) return
    const trimmed = editing.value.trim()
    if (trimmed) {
      if (editing.kind === 'collection') {
        onRenameCollection(editing.id, trimmed)
      } else {
        onRenameFolder(editing.id, trimmed)
      }
    }
    setEditing(null)
  }

  const matchesSearch = (req: SavedRequest) => {
    if (!q) return true
    return (
      req.name.toLowerCase().includes(q) ||
      req.url.toLowerCase().includes(q) ||
      req.method.toLowerCase().includes(q)
    )
  }

  const renderRequestRow = (req: SavedRequest, siblingsCount: number, idx: number) => {
    const isSelected = selectedRequestId === req.id
    return (
      <div
        key={req.id}
        draggable
        onDragStart={() => setDraggedReqId(req.id)}
        onDragEnd={() => setDraggedReqId(null)}
        className={`group flex min-w-0 items-center gap-1 rounded-sm border-l-2 pr-1 transition-colors ${
          isSelected
            ? 'border-l-(--accent) bg-(--accent)/8'
            : 'border-l-transparent hover:bg-(--bg-hover)'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectRequest(req.id)}
          className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--focus-ring)"
        >
          <MethodBadge method={req.method} size="sm" className="shrink-0" />
          <span
            className={`truncate text-xs ${
              isSelected
                ? 'font-medium text-(--text-primary)'
                : 'text-(--text-secondary)'
            }`}
            title={`${req.method} ${req.url}`}
          >
            {req.name}
          </span>
        </button>

        <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex group-focus-within:flex">
          {idx > 0 && (
            <button
              type="button"
              onClick={() => onReorderRequest(req.id, 'up')}
              title="Move up"
              aria-label={`Move ${req.name} up`}
              className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
            >
              <ArrowUp className="size-3" />
            </button>
          )}
          {idx < siblingsCount - 1 && (
            <button
              type="button"
              onClick={() => onReorderRequest(req.id, 'down')}
              title="Move down"
              aria-label={`Move ${req.name} down`}
              className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
            >
              <ArrowDown className="size-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDuplicateRequest(req.id)}
            title="Duplicate request"
            aria-label={`Duplicate ${req.name}`}
            className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
          >
            <Copy className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => onExportRequest(req.id)}
            title="Export request"
            aria-label={`Export ${req.name}`}
            className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
          >
            <Download className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteRequest(req.id)}
            title="Delete request"
            aria-label={`Delete ${req.name}`}
            className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--danger-surface) hover:text-(--danger)"
          >
            <Trash2 className="size-3" />
          </button>
        </div>
      </div>
    )
  }

  const renderFolder = (
    folder: CollectionFolder,
    depth: number,
  ): React.ReactNode => {
    const childFolders = folders
      .filter(
        (f) =>
          f.collectionId === folder.collectionId && f.parentId === folder.id,
      )
      .sort((a, b) => a.order - b.order)

    const childRequests = requests
      .filter(
        (r) =>
          r.collectionId === folder.collectionId &&
          r.folderId === folder.id &&
          matchesSearch(r),
      )
      .sort((a, b) => a.order - b.order)

    const folderMatches = folder.name.toLowerCase().includes(q)
    if (q && !folderMatches && childRequests.length === 0 && childFolders.length === 0) {
      return null
    }

    const isExpanded = q ? true : expandedFolders.has(folder.id)
    const isEditing =
      editing?.kind === 'folder' && editing.id === folder.id

    return (
      <div key={folder.id} style={{ paddingLeft: `${depth * 12}px` }}>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (draggedReqId) {
              onMoveRequest(draggedReqId, folder.collectionId, folder.id)
              setDraggedReqId(null)
            }
          }}
          className="group flex items-center gap-1 rounded-sm px-1.5 py-1 hover:bg-(--bg-hover)"
        >
          <button
            type="button"
            onClick={() => toggleFolder(folder.id)}
            aria-label={isExpanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
            className="rounded-sm p-0.5 text-(--text-muted) hover:text-(--text-primary)"
          >
            {isExpanded ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
          </button>

          {isExpanded ? (
            <FolderOpen className="size-3.5 shrink-0 text-(--accent)" />
          ) : (
            <Folder className="size-3.5 shrink-0 text-(--text-muted)" />
          )}

          {isEditing ? (
            <input
              type="text"
              autoFocus
              value={editing.value}
              onChange={(e) =>
                setEditing({ ...editing, value: e.target.value })
              }
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename()
                if (e.key === 'Escape') setEditing(null)
              }}
              className="h-6 min-w-0 flex-1 rounded-sm border border-(--accent) bg-(--bg-surface) px-1.5 text-xs text-(--text-primary) outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => toggleFolder(folder.id)}
              className="min-w-0 flex-1 truncate text-left text-xs font-medium text-(--text-primary)"
            >
              {folder.name}
            </button>
          )}

          <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex group-focus-within:flex">
            <button
              type="button"
              onClick={() => onCreateRequest(folder.collectionId, folder.id)}
              title="Add request to folder"
              aria-label={`Add request to ${folder.name}`}
              className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
            >
              <Plus className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => onCreateFolder(folder.collectionId, folder.id)}
              title="Add subfolder"
              aria-label={`Add subfolder in ${folder.name}`}
              className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
            >
              <FolderPlus className="size-3" />
            </button>
            <button
              type="button"
              onClick={() =>
                setEditing({ kind: 'folder', id: folder.id, value: folder.name })
              }
              title="Rename folder"
              aria-label={`Rename ${folder.name}`}
              className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
            >
              <Pencil className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => onExportFolder(folder.id)}
              title="Export folder"
              aria-label={`Export ${folder.name}`}
              className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
            >
              <Download className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteFolder(folder.id)}
              title="Delete folder"
              aria-label={`Delete ${folder.name}`}
              className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--danger-surface) hover:text-(--danger)"
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="ml-3 border-l border-(--border-subtle) pl-1.5 space-y-0.5">
            {childFolders.map((cf) => renderFolder(cf, depth + 1))}
            {childRequests.map((req, idx) =>
              renderRequestRow(req, childRequests.length, idx),
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <aside
      aria-label="Collections explorer"
      className="flex h-full min-h-0 flex-col"
    >
      {/* Top sidebar actions */}
      <div className="shrink-0 space-y-2 pb-3">
        <div className="flex items-center justify-between gap-1.5">
          <Button
            type="button"
            variant="default"
            size="xs"
            onClick={onCreateCollection}
            className="h-7 flex-1 text-xs font-medium"
          >
            <Plus className="size-3.5" />
            <span>New Collection</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onOpenImport}
            title="Import collections, OpenAPI, or cURL"
            className="h-7 px-2 text-xs"
          >
            <Upload className="size-3.5" />
            <span>Import</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onExportAll}
            disabled={collections.length === 0}
            title="Export all collections"
            aria-label="Export all collections"
            className="size-7 shrink-0"
          >
            <Download className="size-3.5" />
          </Button>
        </div>

        {/* Search collections & requests */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-(--text-muted)" />
          <input
            type="search"
            aria-label="Search collections and requests"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter collections & requests…"
            className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-surface) pl-8 pr-7 text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:border-(--accent)"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-(--text-muted) hover:text-(--text-primary)"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tree scroll area */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto border-t border-(--border-subtle) py-2.5">
        {collections.length === 0 ? (
          <p className="py-6 text-center text-xs text-(--text-muted)">
            No collections yet.
          </p>
        ) : (
          collections.map((col) => {
            const rootFolders = folders
              .filter((f) => f.collectionId === col.id && f.parentId === null)
              .sort((a, b) => a.order - b.order)
            const rootRequests = requests
              .filter(
                (r) =>
                  r.collectionId === col.id &&
                  r.folderId === null &&
                  matchesSearch(r),
              )
              .sort((a, b) => a.order - b.order)

            const colMatches = col.name.toLowerCase().includes(q)
            const hasMatchingSubtree =
              rootRequests.length > 0 ||
              folders.some(
                (f) =>
                  f.collectionId === col.id &&
                  (f.name.toLowerCase().includes(q) ||
                    requests.some(
                      (r) => r.folderId === f.id && matchesSearch(r),
                    )),
              )

            if (q && !colMatches && !hasMatchingSubtree) {
              return null
            }

            const isExpanded = q ? true : expandedCols.has(col.id)
            const isEditing =
              editing?.kind === 'collection' && editing.id === col.id

            return (
              <div key={col.id} className="space-y-0.5">
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (draggedReqId) {
                      onMoveRequest(draggedReqId, col.id, null)
                      setDraggedReqId(null)
                    }
                  }}
                  className="group flex items-center gap-1 rounded-sm px-1.5 py-1 hover:bg-(--bg-hover)"
                >
                  <button
                    type="button"
                    onClick={() => toggleCollection(col.id)}
                    aria-label={isExpanded ? `Collapse ${col.name}` : `Expand ${col.name}`}
                    className="rounded-sm p-0.5 text-(--text-muted) hover:text-(--text-primary)"
                  >
                    {isExpanded ? (
                      <ChevronDown className="size-3.5" />
                    ) : (
                      <ChevronRight className="size-3.5" />
                    )}
                  </button>

                  {isEditing ? (
                    <input
                      type="text"
                      autoFocus
                      value={editing.value}
                      onChange={(e) =>
                        setEditing({ ...editing, value: e.target.value })
                      }
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename()
                        if (e.key === 'Escape') setEditing(null)
                      }}
                      className="h-6 min-w-0 flex-1 rounded-sm border border-(--accent) bg-(--bg-surface) px-1.5 text-xs font-semibold text-(--text-primary) outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleCollection(col.id)}
                      className="min-w-0 flex-1 truncate text-left text-xs font-semibold text-(--text-primary)"
                    >
                      {col.name}
                    </button>
                  )}

                  <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex group-focus-within:flex">
                    <button
                      type="button"
                      onClick={() => onCreateRequest(col.id, null)}
                      title="New request"
                      aria-label={`New request in ${col.name}`}
                      className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
                    >
                      <Plus className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateFolder(col.id, null)}
                      title="New folder"
                      aria-label={`New folder in ${col.name}`}
                      className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
                    >
                      <FolderPlus className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          kind: 'collection',
                          id: col.id,
                          value: col.name,
                        })
                      }
                      title="Rename collection"
                      aria-label={`Rename ${col.name}`}
                      className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateCollection(col.id)}
                      title="Duplicate collection"
                      aria-label={`Duplicate ${col.name}`}
                      className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
                    >
                      <Copy className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportCollection(col.id)}
                      title="Export collection"
                      aria-label={`Export ${col.name}`}
                      className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
                    >
                      <Download className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCollection(col.id)}
                      title="Delete collection"
                      aria-label={`Delete ${col.name}`}
                      className="rounded-sm p-0.5 text-(--text-muted) hover:bg-(--danger-surface) hover:text-(--danger)"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="ml-2.5 space-y-0.5 border-l border-(--border-subtle) pl-1.5">
                    {rootFolders.map((f) => renderFolder(f, 0))}
                    {rootRequests.map((req, idx) =>
                      renderRequestRow(req, rootRequests.length, idx),
                    )}
                    {rootFolders.length === 0 && rootRequests.length === 0 && (
                      <div className="px-2 py-1.5 text-[11px] text-(--text-muted)">
                        Empty ·{' '}
                        <button
                          type="button"
                          onClick={() => onCreateRequest(col.id, null)}
                          className="text-(--accent) hover:underline"
                        >
                          add request
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Privacy footer */}
      <div className="shrink-0 border-t border-(--border-subtle) pt-2.5 text-[11px] leading-relaxed text-(--text-muted)">
        <div className="flex items-center gap-1.5 font-medium text-(--text-secondary)">
          <Lock className="size-3 text-(--accent)" />
          <span>Private · Stored locally in this browser</span>
        </div>
        <p className="mt-0.5 text-[10.5px]">
          Clearing browser data removes local collections. Export backups
          regularly.
        </p>
      </div>
    </aside>
  )
}
