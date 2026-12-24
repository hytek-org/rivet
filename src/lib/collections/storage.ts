import type {
  ApiCollection,
  CollectionEnvironment,
  CollectionFolder,
  CollectionsWorkspaceData,
  DuplicateStrategy,
  SavedRequest,
} from './types.ts'

const DB_NAME = 'rivet_collections_db'
const DB_VERSION = 1

const STORES = {
  collections: 'collections',
  folders: 'folders',
  requests: 'requests',
  environments: 'environments',
  meta: 'meta',
} as const

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// In-memory fallback for non-browser / test environments without IndexedDB
interface MemoryStore {
  collections: Map<string, ApiCollection>
  folders: Map<string, CollectionFolder>
  requests: Map<string, SavedRequest>
  environments: Map<string, CollectionEnvironment>
  meta: Map<string, unknown>
}

const memoryStore: MemoryStore = {
  collections: new Map(),
  folders: new Map(),
  requests: new Map(),
  environments: new Map(),
  meta: new Map(),
}

export function resetMemoryCollectionStoreForTests(): void {
  memoryStore.collections.clear()
  memoryStore.folders.clear()
  memoryStore.requests.clear()
  memoryStore.environments.clear()
  memoryStore.meta.clear()
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined'
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORES.collections)) {
        db.createObjectStore(STORES.collections, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(STORES.folders)) {
        const folderStore = db.createObjectStore(STORES.folders, {
          keyPath: 'id',
        })
        folderStore.createIndex('collectionId', 'collectionId', {
          unique: false,
        })
      }
      if (!db.objectStoreNames.contains(STORES.requests)) {
        const reqStore = db.createObjectStore(STORES.requests, {
          keyPath: 'id',
        })
        reqStore.createIndex('collectionId', 'collectionId', { unique: false })
        reqStore.createIndex('folderId', 'folderId', { unique: false })
      }
      if (!db.objectStoreNames.contains(STORES.environments)) {
        db.createObjectStore(STORES.environments, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB'))
  })
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request error'))
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

export function formatStorageError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'Browser storage quota exceeded. Export and delete unused collections to free space.'
  }
  if (error instanceof Error) return error.message
  return 'Unable to access local browser storage.'
}

export async function listWorkspaceData(): Promise<CollectionsWorkspaceData> {
  if (!hasIndexedDb()) {
    return {
      collections: Array.from(memoryStore.collections.values()).sort(
        (a, b) => a.createdAt - b.createdAt,
      ),
      folders: Array.from(memoryStore.folders.values()).sort(
        (a, b) => a.order - b.order,
      ),
      requests: Array.from(memoryStore.requests.values()).sort(
        (a, b) => a.order - b.order,
      ),
      environments: Array.from(memoryStore.environments.values()).sort(
        (a, b) => a.createdAt - b.createdAt,
      ),
      activeEnvironmentId:
        (memoryStore.meta.get('activeEnvironmentId') as string | null) ?? null,
    }
  }

  const db = await openDatabase()
  try {
    const tx = db.transaction(
      [
        STORES.collections,
        STORES.folders,
        STORES.requests,
        STORES.environments,
        STORES.meta,
      ],
      'readonly',
    )

    const [collections, folders, requests, environments, activeMeta] =
      await Promise.all([
        reqToPromise(
          tx.objectStore(STORES.collections).getAll() as IDBRequest<
            ApiCollection[]
          >,
        ),
        reqToPromise(
          tx.objectStore(STORES.folders).getAll() as IDBRequest<
            CollectionFolder[]
          >,
        ),
        reqToPromise(
          tx.objectStore(STORES.requests).getAll() as IDBRequest<
            SavedRequest[]
          >,
        ),
        reqToPromise(
          tx.objectStore(STORES.environments).getAll() as IDBRequest<
            CollectionEnvironment[]
          >,
        ),
        reqToPromise(
          tx.objectStore(STORES.meta).get('activeEnvironmentId') as IDBRequest<
            { key: string; value: string | null } | undefined
          >,
        ),
      ])

    await txDone(tx)

    return {
      collections: collections.sort((a, b) => a.createdAt - b.createdAt),
      folders: folders.sort((a, b) => a.order - b.order),
      requests: requests.sort((a, b) => a.order - b.order),
      environments: environments.sort((a, b) => a.createdAt - b.createdAt),
      activeEnvironmentId: activeMeta?.value ?? null,
    }
  } finally {
    db.close()
  }
}

async function putRecord<T>(storeName: string, value: T): Promise<void> {
  if (!hasIndexedDb()) return
  const db = await openDatabase()
  try {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).put(value)
    await txDone(tx)
  } finally {
    db.close()
  }
}

async function deleteRecords(storeName: string, ids: string[]): Promise<void> {
  if (ids.length === 0 || !hasIndexedDb()) return
  const db = await openDatabase()
  try {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    for (const id of ids) {
      store.delete(id)
    }
    await txDone(tx)
  } finally {
    db.close()
  }
}

// ---------------------------------------------------------------------------
// Collections CRUD
// ---------------------------------------------------------------------------

export async function createCollection(input: {
  name: string
  description?: string
  color?: string
}): Promise<ApiCollection> {
  const now = Date.now()
  const collection: ApiCollection = {
    id: createId('col'),
    name: input.name.trim() || 'Untitled Collection',
    description: input.description?.trim() ?? '',
    color: input.color,
    createdAt: now,
    updatedAt: now,
  }

  if (!hasIndexedDb()) {
    memoryStore.collections.set(collection.id, collection)
    return collection
  }
  await putRecord(STORES.collections, collection)
  return collection
}

export async function updateCollection(
  collection: ApiCollection,
): Promise<ApiCollection> {
  const updated: ApiCollection = {
    ...collection,
    name: collection.name.trim() || 'Untitled Collection',
    updatedAt: Date.now(),
  }

  if (!hasIndexedDb()) {
    memoryStore.collections.set(updated.id, updated)
    return updated
  }
  await putRecord(STORES.collections, updated)
  return updated
}

export async function duplicateCollection(
  sourceId: string,
): Promise<ApiCollection | null> {
  const data = await listWorkspaceData()
  const source = data.collections.find((c) => c.id === sourceId)
  if (!source) return null

  const now = Date.now()
  const newCollection: ApiCollection = {
    ...source,
    id: createId('col'),
    name: `${source.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  }

  const folderIdMap = new Map<string, string>()
  const sourceFolders = data.folders.filter((f) => f.collectionId === sourceId)
  for (const f of sourceFolders) {
    folderIdMap.set(f.id, createId('fld'))
  }

  const clonedFolders: CollectionFolder[] = sourceFolders.map((f) => ({
    ...f,
    id: folderIdMap.get(f.id) ?? createId('fld'),
    collectionId: newCollection.id,
    parentId: f.parentId ? (folderIdMap.get(f.parentId) ?? null) : null,
    createdAt: now,
    updatedAt: now,
  }))

  const clonedRequests: SavedRequest[] = data.requests
    .filter((r) => r.collectionId === sourceId)
    .map((r) => ({
      ...r,
      id: createId('req'),
      collectionId: newCollection.id,
      folderId: r.folderId ? (folderIdMap.get(r.folderId) ?? null) : null,
      params: r.params.map((p) => ({ ...p })),
      headers: r.headers.map((h) => ({ ...h })),
      createdAt: now,
      updatedAt: now,
    }))

  if (!hasIndexedDb()) {
    memoryStore.collections.set(newCollection.id, newCollection)
    for (const f of clonedFolders) memoryStore.folders.set(f.id, f)
    for (const r of clonedRequests) memoryStore.requests.set(r.id, r)
    return newCollection
  }

  const db = await openDatabase()
  try {
    const tx = db.transaction(
      [STORES.collections, STORES.folders, STORES.requests],
      'readwrite',
    )
    tx.objectStore(STORES.collections).put(newCollection)
    for (const f of clonedFolders) tx.objectStore(STORES.folders).put(f)
    for (const r of clonedRequests) tx.objectStore(STORES.requests).put(r)
    await txDone(tx)
    return newCollection
  } finally {
    db.close()
  }
}

export async function deleteCollection(collectionId: string): Promise<void> {
  const data = await listWorkspaceData()
  const folderIds = data.folders
    .filter((f) => f.collectionId === collectionId)
    .map((f) => f.id)
  const requestIds = data.requests
    .filter((r) => r.collectionId === collectionId)
    .map((r) => r.id)

  if (!hasIndexedDb()) {
    memoryStore.collections.delete(collectionId)
    for (const id of folderIds) memoryStore.folders.delete(id)
    for (const id of requestIds) memoryStore.requests.delete(id)
    return
  }

  const db = await openDatabase()
  try {
    const tx = db.transaction(
      [STORES.collections, STORES.folders, STORES.requests],
      'readwrite',
    )
    tx.objectStore(STORES.collections).delete(collectionId)
    for (const id of folderIds) tx.objectStore(STORES.folders).delete(id)
    for (const id of requestIds) tx.objectStore(STORES.requests).delete(id)
    await txDone(tx)
  } finally {
    db.close()
  }
}

// ---------------------------------------------------------------------------
// Folders CRUD
// ---------------------------------------------------------------------------

export async function createFolder(input: {
  collectionId: string
  parentId: string | null
  name: string
  description?: string
}): Promise<CollectionFolder> {
  const data = await listWorkspaceData()
  const siblings = data.folders.filter(
    (f) => f.collectionId === input.collectionId && f.parentId === input.parentId,
  )
  const maxOrder = siblings.reduce((m, f) => Math.max(m, f.order), -1)
  const now = Date.now()

  const folder: CollectionFolder = {
    id: createId('fld'),
    collectionId: input.collectionId,
    parentId: input.parentId,
    name: input.name.trim() || 'New Folder',
    description: input.description?.trim(),
    order: maxOrder + 1,
    createdAt: now,
    updatedAt: now,
  }

  if (!hasIndexedDb()) {
    memoryStore.folders.set(folder.id, folder)
    return folder
  }
  await putRecord(STORES.folders, folder)
  return folder
}

export async function updateFolder(
  folder: CollectionFolder,
): Promise<CollectionFolder> {
  const updated: CollectionFolder = {
    ...folder,
    name: folder.name.trim() || 'New Folder',
    updatedAt: Date.now(),
  }

  if (!hasIndexedDb()) {
    memoryStore.folders.set(updated.id, updated)
    return updated
  }
  await putRecord(STORES.folders, updated)
  return updated
}

export async function deleteFolder(folderId: string): Promise<void> {
  const data = await listWorkspaceData()
  const toDeleteFolders = new Set<string>([folderId])
  let added = true
  while (added) {
    added = false
    for (const f of data.folders) {
      if (f.parentId && toDeleteFolders.has(f.parentId) && !toDeleteFolders.has(f.id)) {
        toDeleteFolders.add(f.id)
        added = true
      }
    }
  }

  const folderIds = Array.from(toDeleteFolders)
  const requestIds = data.requests
    .filter((r) => r.folderId && toDeleteFolders.has(r.folderId))
    .map((r) => r.id)

  if (!hasIndexedDb()) {
    for (const id of folderIds) memoryStore.folders.delete(id)
    for (const id of requestIds) memoryStore.requests.delete(id)
    return
  }

  const db = await openDatabase()
  try {
    const tx = db.transaction([STORES.folders, STORES.requests], 'readwrite')
    for (const id of folderIds) tx.objectStore(STORES.folders).delete(id)
    for (const id of requestIds) tx.objectStore(STORES.requests).delete(id)
    await txDone(tx)
  } finally {
    db.close()
  }
}

// ---------------------------------------------------------------------------
// Requests CRUD
// ---------------------------------------------------------------------------

export async function createRequest(
  input: Omit<SavedRequest, 'id' | 'order' | 'createdAt' | 'updatedAt'>,
): Promise<SavedRequest> {
  const data = await listWorkspaceData()
  const siblings = data.requests.filter(
    (r) =>
      r.collectionId === input.collectionId && r.folderId === input.folderId,
  )
  const maxOrder = siblings.reduce((m, r) => Math.max(m, r.order), -1)
  const now = Date.now()

  const saved: SavedRequest = {
    ...input,
    id: createId('req'),
    name: input.name.trim() || 'Untitled Request',
    order: maxOrder + 1,
    createdAt: now,
    updatedAt: now,
  }

  if (!hasIndexedDb()) {
    memoryStore.requests.set(saved.id, saved)
    return saved
  }
  await putRecord(STORES.requests, saved)
  return saved
}

export async function updateRequest(
  request: SavedRequest,
): Promise<SavedRequest> {
  const updated: SavedRequest = {
    ...request,
    name: request.name.trim() || 'Untitled Request',
    updatedAt: Date.now(),
  }

  if (!hasIndexedDb()) {
    memoryStore.requests.set(updated.id, updated)
    return updated
  }
  await putRecord(STORES.requests, updated)
  return updated
}

export async function duplicateRequest(
  requestId: string,
): Promise<SavedRequest | null> {
  const data = await listWorkspaceData()
  const source = data.requests.find((r) => r.id === requestId)
  if (!source) return null

  return createRequest({
    collectionId: source.collectionId,
    folderId: source.folderId,
    name: `${source.name} (Copy)`,
    description: source.description,
    method: source.method,
    url: source.url,
    params: source.params.map((p) => ({ ...p })),
    headers: source.headers.map((h) => ({ ...h })),
    bodyType: source.bodyType,
    body: source.body,
    auth: { ...source.auth },
    timeoutMs: source.timeoutMs,
  })
}

export async function moveRequest(
  requestId: string,
  targetCollectionId: string,
  targetFolderId: string | null,
): Promise<SavedRequest | null> {
  const data = await listWorkspaceData()
  const source = data.requests.find((r) => r.id === requestId)
  if (!source) return null

  const siblings = data.requests.filter(
    (r) =>
      r.collectionId === targetCollectionId &&
      r.folderId === targetFolderId &&
      r.id !== requestId,
  )
  const maxOrder = siblings.reduce((m, r) => Math.max(m, r.order), -1)

  const updated: SavedRequest = {
    ...source,
    collectionId: targetCollectionId,
    folderId: targetFolderId,
    order: maxOrder + 1,
    updatedAt: Date.now(),
  }

  if (!hasIndexedDb()) {
    memoryStore.requests.set(updated.id, updated)
    return updated
  }
  await putRecord(STORES.requests, updated)
  return updated
}

export async function reorderRequest(
  requestId: string,
  direction: 'up' | 'down',
): Promise<void> {
  const data = await listWorkspaceData()
  const target = data.requests.find((r) => r.id === requestId)
  if (!target) return

  const siblings = data.requests
    .filter(
      (r) =>
        r.collectionId === target.collectionId &&
        r.folderId === target.folderId,
    )
    .sort((a, b) => a.order - b.order)

  const idx = siblings.findIndex((r) => r.id === requestId)
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return

  const current = siblings[idx]
  const neighbor = siblings[swapIdx]
  const now = Date.now()

  const updatedCurrent: SavedRequest = {
    ...current,
    order: neighbor.order,
    updatedAt: now,
  }
  const updatedNeighbor: SavedRequest = {
    ...neighbor,
    order: current.order,
    updatedAt: now,
  }

  if (!hasIndexedDb()) {
    memoryStore.requests.set(updatedCurrent.id, updatedCurrent)
    memoryStore.requests.set(updatedNeighbor.id, updatedNeighbor)
    return
  }

  const db = await openDatabase()
  try {
    const tx = db.transaction(STORES.requests, 'readwrite')
    tx.objectStore(STORES.requests).put(updatedCurrent)
    tx.objectStore(STORES.requests).put(updatedNeighbor)
    await txDone(tx)
  } finally {
    db.close()
  }
}

export async function deleteRequest(requestId: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryStore.requests.delete(requestId)
    return
  }
  await deleteRecords(STORES.requests, [requestId])
}

// ---------------------------------------------------------------------------
// Environments CRUD
// ---------------------------------------------------------------------------

export async function upsertEnvironment(
  env: Omit<CollectionEnvironment, 'createdAt' | 'updatedAt'> & {
    createdAt?: number
  },
): Promise<CollectionEnvironment> {
  const now = Date.now()
  const record: CollectionEnvironment = {
    ...env,
    name: env.name.trim() || 'Environment',
    createdAt: env.createdAt ?? now,
    updatedAt: now,
  }

  if (!hasIndexedDb()) {
    memoryStore.environments.set(record.id, record)
    return record
  }
  await putRecord(STORES.environments, record)
  return record
}

export async function deleteEnvironment(envId: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryStore.environments.delete(envId)
    if (memoryStore.meta.get('activeEnvironmentId') === envId) {
      memoryStore.meta.set('activeEnvironmentId', null)
    }
    return
  }
  await deleteRecords(STORES.environments, [envId])
}

export async function setActiveEnvironmentId(
  envId: string | null,
): Promise<void> {
  if (!hasIndexedDb()) {
    memoryStore.meta.set('activeEnvironmentId', envId)
    return
  }
  await putRecord(STORES.meta, { key: 'activeEnvironmentId', value: envId })
}

// ---------------------------------------------------------------------------
// Transactional Import Commit
// ---------------------------------------------------------------------------

export interface CommitImportOptions {
  targetCollectionId?: string | null
  duplicateStrategy: DuplicateStrategy
  collections: ApiCollection[]
  folders: CollectionFolder[]
  requests: SavedRequest[]
  environments: CollectionEnvironment[]
}

export async function commitImportSnapshot(
  options: CommitImportOptions,
): Promise<{ importedRequests: number; importedCollections: number }> {
  const existing = await listWorkspaceData()
  const collectionsToWrite: ApiCollection[] = []
  const foldersToWrite: CollectionFolder[] = []
  const requestsToWrite: SavedRequest[] = []
  const requestsToDelete: string[] = []
  const envsToWrite: CollectionEnvironment[] = []

  const collectionIdMap = new Map<string, string>()
  const folderIdMap = new Map<string, string>()

  if (options.targetCollectionId) {
    // Merge all imported items into the chosen existing collection
    for (const col of options.collections) {
      collectionIdMap.set(col.id, options.targetCollectionId)
    }
  } else {
    for (const col of options.collections) {
      const existingByName = existing.collections.find(
        (c) => c.name.toLowerCase() === col.name.toLowerCase(),
      )
      if (existingByName && options.duplicateStrategy === 'replace') {
        collectionIdMap.set(col.id, existingByName.id)
        collectionsToWrite.push({
          ...col,
          id: existingByName.id,
          createdAt: existingByName.createdAt,
          updatedAt: Date.now(),
        })
      } else {
        const newId = createId('col')
        collectionIdMap.set(col.id, newId)
        const name =
          existingByName && options.duplicateStrategy === 'keep_both'
            ? `${col.name} (Imported)`
            : col.name
        collectionsToWrite.push({ ...col, id: newId, name })
      }
    }
  }

  for (const fld of options.folders) {
    const newId = createId('fld')
    folderIdMap.set(fld.id, newId)
  }

  for (const fld of options.folders) {
    const targetColId =
      collectionIdMap.get(fld.collectionId) ?? options.targetCollectionId
    if (!targetColId) continue
    foldersToWrite.push({
      ...fld,
      id: folderIdMap.get(fld.id) ?? createId('fld'),
      collectionId: targetColId,
      parentId: fld.parentId ? (folderIdMap.get(fld.parentId) ?? null) : null,
    })
  }

  for (const req of options.requests) {
    const targetColId =
      collectionIdMap.get(req.collectionId) ?? options.targetCollectionId
    if (!targetColId) continue
    const targetFolderId = req.folderId
      ? (folderIdMap.get(req.folderId) ?? null)
      : null

    const dup = existing.requests.find(
      (r) =>
        r.collectionId === targetColId &&
        r.name.toLowerCase() === req.name.toLowerCase() &&
        r.method === req.method,
    )

    if (dup) {
      if (options.duplicateStrategy === 'skip') {
        continue
      }
      if (options.duplicateStrategy === 'replace') {
        requestsToDelete.push(dup.id)
      }
    }

    const finalName =
      dup && options.duplicateStrategy === 'keep_both'
        ? `${req.name} (Copy)`
        : req.name

    requestsToWrite.push({
      ...req,
      id: createId('req'),
      collectionId: targetColId,
      folderId: targetFolderId,
      name: finalName,
    })
  }

  for (const env of options.environments) {
    const exists = existing.environments.find(
      (e) => e.name.toLowerCase() === env.name.toLowerCase(),
    )
    if (!exists || options.duplicateStrategy === 'replace') {
      envsToWrite.push({
        ...env,
        id: exists ? exists.id : createId('env'),
      })
    }
  }

  if (!hasIndexedDb()) {
    for (const id of requestsToDelete) memoryStore.requests.delete(id)
    for (const c of collectionsToWrite) memoryStore.collections.set(c.id, c)
    for (const f of foldersToWrite) memoryStore.folders.set(f.id, f)
    for (const r of requestsToWrite) memoryStore.requests.set(r.id, r)
    for (const e of envsToWrite) memoryStore.environments.set(e.id, e)
    return {
      importedRequests: requestsToWrite.length,
      importedCollections: collectionsToWrite.length,
    }
  }

  const db = await openDatabase()
  try {
    const tx = db.transaction(
      [
        STORES.collections,
        STORES.folders,
        STORES.requests,
        STORES.environments,
      ],
      'readwrite',
    )
    const reqStore = tx.objectStore(STORES.requests)
    for (const id of requestsToDelete) reqStore.delete(id)
    for (const c of collectionsToWrite)
      tx.objectStore(STORES.collections).put(c)
    for (const f of foldersToWrite) tx.objectStore(STORES.folders).put(f)
    for (const r of requestsToWrite) reqStore.put(r)
    for (const e of envsToWrite) tx.objectStore(STORES.environments).put(e)
    await txDone(tx)

    return {
      importedRequests: requestsToWrite.length,
      importedCollections: collectionsToWrite.length,
    }
  } finally {
    db.close()
  }
}

// ---------------------------------------------------------------------------
// Optional Example Collection (Explicit User Trigger Only)
// ---------------------------------------------------------------------------

export async function loadExampleCollection(): Promise<ApiCollection> {
  const now = Date.now()
  const col = await createCollection({
    name: 'Public REST Starter',
    description:
      'Optional local starter collection with CORS-enabled public endpoints.',
  })

  const postsFolder = await createFolder({
    collectionId: col.id,
    parentId: null,
    name: 'Posts',
  })

  await createRequest({
    collectionId: col.id,
    folderId: postsFolder.id,
    name: 'List Posts',
    description: 'Fetch paginated sample posts.',
    method: 'GET',
    url: 'https://jsonplaceholder.typicode.com/posts',
    params: [
      { id: `p_${now}_1`, key: '_limit', value: '5', enabled: true },
    ],
    headers: [
      {
        id: `h_${now}_1`,
        key: 'Accept',
        value: 'application/json',
        enabled: true,
      },
    ],
    bodyType: 'none',
    body: '',
    auth: { type: 'none' },
  })

  await createRequest({
    collectionId: col.id,
    folderId: postsFolder.id,
    name: 'Create Post',
    description: 'Submit a JSON post payload.',
    method: 'POST',
    url: 'https://jsonplaceholder.typicode.com/posts',
    params: [],
    headers: [
      {
        id: `h_${now}_2`,
        key: 'Accept',
        value: 'application/json',
        enabled: true,
      },
    ],
    bodyType: 'json',
    body: JSON.stringify(
      {
        title: 'Rivet Private Collection',
        body: 'Saved locally in IndexedDB.',
        userId: 1,
      },
      null,
      2,
    ),
    auth: { type: 'none' },
  })

  await createRequest({
    collectionId: col.id,
    folderId: null,
    name: 'Weather Forecast',
    description: 'Open-Meteo current temperature & wind speed.',
    method: 'GET',
    url: 'https://api.open-meteo.com/v1/forecast',
    params: [
      { id: `p_${now}_2`, key: 'latitude', value: '40.7128', enabled: true },
      { id: `p_${now}_3`, key: 'longitude', value: '-74.0060', enabled: true },
      {
        id: `p_${now}_4`,
        key: 'current',
        value: 'temperature_2m,wind_speed_10m',
        enabled: true,
      },
    ],
    headers: [],
    bodyType: 'none',
    body: '',
    auth: { type: 'none' },
  })

  return col
}
