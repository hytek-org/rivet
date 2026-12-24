import type { AuthConfig, KeyValuePair } from '@/lib/http/types'
import type {
  ApiCollection,
  CollectionEnvironment,
  CollectionFolder,
  CollectionsWorkspaceData,
  ExportFormat,
  ExportScope,
  RivetCollectionBundle,
  SavedRequest,
} from './types.ts'
import { buildZipArchive } from './zip.ts'

const SENSITIVE_HEADER_KEYS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'cookie2',
  'set-cookie',
  'set-cookie2',
  'x-api-key',
  'api-key',
  'x-auth-token',
  'x-access-token',
])

export interface ExportResult {
  filename: string
  mimeType: string
  content: string | Uint8Array
  warnings: string[]
  redactedCount: number
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || 'rivet-export'
}

function redactHeaders(
  headers: KeyValuePair[],
  includeSecrets: boolean,
  redacted: string[],
): KeyValuePair[] {
  return headers.map((h) => {
    const keyLower = h.key.trim().toLowerCase()
    if (!includeSecrets && SENSITIVE_HEADER_KEYS.has(keyLower) && h.value) {
      redacted.push(`Header "${h.key}"`)
      return { ...h, value: '<redacted>' }
    }
    return { ...h }
  })
}

function redactAuth(
  auth: AuthConfig,
  includeSecrets: boolean,
  redacted: string[],
): AuthConfig {
  if (includeSecrets) return { ...auth }
  if (auth.type === 'bearer' && auth.token) {
    redacted.push('Bearer token')
    return { type: 'bearer', token: '{{bearerToken}}' }
  }
  if (auth.type === 'basic' && (auth.username || auth.password)) {
    redacted.push('Basic auth credentials')
    return {
      type: 'basic',
      username: auth.username ? '{{username}}' : '',
      password: auth.password ? '{{password}}' : '',
    }
  }
  return { ...auth }
}

function redactEnvironment(
  env: CollectionEnvironment,
  includeSecrets: boolean,
  redacted: string[],
): CollectionEnvironment {
  return {
    ...env,
    variables: env.variables.map((v) => {
      if (!includeSecrets && v.isSecret && v.value) {
        redacted.push(`Env "${env.name}.${v.key}"`)
        return { ...v, value: '' }
      }
      return { ...v }
    }),
  }
}

function collectSubtreeFolders(
  rootFolderId: string,
  allFolders: CollectionFolder[],
): CollectionFolder[] {
  const ids = new Set<string>([rootFolderId])
  let added = true
  while (added) {
    added = false
    for (const f of allFolders) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id)
        added = true
      }
    }
  }
  return allFolders.filter((f) => ids.has(f.id))
}

function selectScopeData(
  workspace: CollectionsWorkspaceData,
  scope: ExportScope,
): {
  collections: ApiCollection[]
  folders: CollectionFolder[]
  requests: SavedRequest[]
  environments: CollectionEnvironment[]
  baseName: string
} {
  if (scope.kind === 'request') {
    const req = workspace.requests.find((r) => r.id === scope.requestId)
    const col = req
      ? workspace.collections.find((c) => c.id === req.collectionId)
      : undefined
    return {
      collections: col ? [col] : [],
      folders: [],
      requests: req ? [req] : [],
      environments: [],
      baseName: req ? req.name : 'request',
    }
  }

  if (scope.kind === 'folder') {
    const rootFolder = workspace.folders.find((f) => f.id === scope.folderId)
    if (!rootFolder) {
      return {
        collections: [],
        folders: [],
        requests: [],
        environments: [],
        baseName: 'folder',
      }
    }
    const folders = collectSubtreeFolders(rootFolder.id, workspace.folders)
    const folderIds = new Set(folders.map((f) => f.id))
    const col = workspace.collections.find(
      (c) => c.id === rootFolder.collectionId,
    )
    const requests = workspace.requests.filter(
      (r) => r.folderId && folderIds.has(r.folderId),
    )
    return {
      collections: col ? [col] : [],
      folders,
      requests,
      environments: [],
      baseName: rootFolder.name,
    }
  }

  if (scope.kind === 'collection') {
    const col = workspace.collections.find((c) => c.id === scope.collectionId)
    return {
      collections: col ? [col] : [],
      folders: workspace.folders.filter(
        (f) => f.collectionId === scope.collectionId,
      ),
      requests: workspace.requests.filter(
        (r) => r.collectionId === scope.collectionId,
      ),
      environments: [],
      baseName: col ? col.name : 'collection',
    }
  }

  if (scope.kind === 'selected') {
    const idSet = new Set(scope.collectionIds)
    return {
      collections: workspace.collections.filter((c) => idSet.has(c.id)),
      folders: workspace.folders.filter((f) => idSet.has(f.collectionId)),
      requests: workspace.requests.filter((r) => idSet.has(r.collectionId)),
      environments: [],
      baseName: 'rivet-selected-collections',
    }
  }

  return {
    collections: workspace.collections,
    folders: workspace.folders,
    requests: workspace.requests,
    environments: workspace.environments,
    baseName: 'rivet-workspace',
  }
}

function buildCurlExport(
  req: SavedRequest,
  includeSecrets: boolean,
  redacted: string[],
): string {
  const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
  const safeHeaders = redactHeaders(req.headers, includeSecrets, redacted)
  const safeAuth = redactAuth(req.auth, includeSecrets, redacted)

  let targetUrl = req.url
  const activeParams = req.params.filter((p) => p.enabled && p.key.trim())
  if (activeParams.length > 0) {
    try {
      const parsed = new URL(req.url)
      const sp = new URLSearchParams()
      for (const p of activeParams) sp.append(p.key.trim(), p.value)
      parsed.search = sp.toString() ? `?${sp.toString()}` : ''
      targetUrl = parsed.toString()
    } catch {
      const sp = new URLSearchParams()
      for (const p of activeParams) sp.append(p.key.trim(), p.value)
      const sep = req.url.includes('?') ? '&' : '?'
      targetUrl = `${req.url}${sep}${sp.toString()}`
    }
  }

  const parts = ['curl', '-X', req.method, quote(targetUrl)]
  for (const h of safeHeaders) {
    if (h.enabled && h.key.trim()) {
      parts.push('-H', quote(`${h.key.trim()}: ${h.value}`))
    }
  }
  if (safeAuth.type === 'bearer' && safeAuth.token) {
    parts.push('-H', quote(`Authorization: Bearer ${safeAuth.token}`))
  } else if (safeAuth.type === 'basic') {
    parts.push(
      '-u',
      quote(`${safeAuth.username}:${safeAuth.password}`),
    )
  }

  if (
    ['POST', 'PUT', 'PATCH'].includes(req.method) &&
    req.bodyType !== 'none' &&
    req.body.trim()
  ) {
    if (
      req.bodyType === 'json' &&
      !safeHeaders.some(
        (h) => h.enabled && h.key.trim().toLowerCase() === 'content-type',
      )
    ) {
      parts.push('-H', quote('Content-Type: application/json; charset=utf-8'))
    }
    parts.push('--data-raw', quote(req.body))
  }

  return parts.join(' ')
}

function toPostmanItem(
  req: SavedRequest,
  includeSecrets: boolean,
  redacted: string[],
): Record<string, unknown> {
  const safeHeaders = redactHeaders(req.headers, includeSecrets, redacted)
  const safeAuth = redactAuth(req.auth, includeSecrets, redacted)

  let authObj: Record<string, unknown> | undefined
  if (safeAuth.type === 'bearer') {
    authObj = {
      type: 'bearer',
      bearer: [{ key: 'token', value: safeAuth.token, type: 'string' }],
    }
  } else if (safeAuth.type === 'basic') {
    authObj = {
      type: 'basic',
      basic: [
        { key: 'username', value: safeAuth.username, type: 'string' },
        { key: 'password', value: safeAuth.password, type: 'string' },
      ],
    }
  }

  return {
    name: req.name,
    request: {
      method: req.method,
      description: req.description || undefined,
      ...(authObj ? { auth: authObj } : {}),
      header: safeHeaders.map((h) => ({
        key: h.key,
        value: h.value,
        disabled: !h.enabled,
      })),
      url: {
        raw: req.url,
        query: req.params.map((p) => ({
          key: p.key,
          value: p.value,
          disabled: !p.enabled,
        })),
      },
      ...(req.bodyType !== 'none' && req.body.trim()
        ? {
            body: {
              mode: 'raw',
              raw: req.body,
              options: {
                raw: {
                  language: req.bodyType === 'json' ? 'json' : 'text',
                },
              },
            },
          }
        : {}),
    },
  }
}

function buildPostmanJson(
  collection: ApiCollection,
  folders: CollectionFolder[],
  requests: SavedRequest[],
  includeSecrets: boolean,
  redacted: string[],
): string {
  const buildFolderTree = (parentId: string | null): unknown[] => {
    const childFolders = folders
      .filter((f) => f.collectionId === collection.id && f.parentId === parentId)
      .sort((a, b) => a.order - b.order)
      .map((f) => ({
        name: f.name,
        description: f.description,
        item: buildFolderTree(f.id),
      }))

    const childRequests = requests
      .filter((r) => r.collectionId === collection.id && r.folderId === parentId)
      .sort((a, b) => a.order - b.order)
      .map((r) => toPostmanItem(r, includeSecrets, redacted))

    return [...childFolders, ...childRequests]
  }

  const doc = {
    info: {
      _postman_id: collection.id,
      name: collection.name,
      description: collection.description || undefined,
      schema:
        'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: buildFolderTree(null),
  }

  return JSON.stringify(doc, null, 2)
}

function buildOpenApiJson(
  collection: ApiCollection,
  folders: CollectionFolder[],
  requests: SavedRequest[],
  warnings: string[],
): string {
  const folderById = new Map(folders.map((f) => [f.id, f.name]))
  const paths: Record<string, Record<string, unknown>> = {}

  for (const req of requests) {
    let pathName = '/'
    try {
      const parsed = new URL(req.url)
      pathName = parsed.pathname || '/'
    } catch {
    const stripped = req.url.replace(/^\{\{[^}]+\}\}/, '')
    const fallbackPath = stripped || ''
    pathName = fallbackPath.startsWith('/') ? fallbackPath : `/${fallbackPath}`
    }

    const methodLower = req.method.toLowerCase()
    if (!Object.prototype.hasOwnProperty.call(paths, pathName)) {
      paths[pathName] = {}
    }

    if (Object.prototype.hasOwnProperty.call(paths[pathName], methodLower)) {
      warnings.push(
        `OpenAPI paths must be unique per path+method; "${req.name}" overwrote an earlier ${req.method} ${pathName} entry.`,
      )
    }

    const parameters = [
      ...req.params
        .filter((p) => p.key.trim())
        .map((p) => ({
          name: p.key.trim(),
          in: 'query',
          required: p.enabled,
          schema: { type: 'string', default: p.value },
        })),
      ...req.headers
        .filter((h) => h.key.trim() && !SENSITIVE_HEADER_KEYS.has(h.key.trim().toLowerCase()))
        .map((h) => ({
          name: h.key.trim(),
          in: 'header',
          required: h.enabled,
          schema: { type: 'string', default: h.value },
        })),
    ]

    let requestBody: Record<string, unknown> | undefined
    if (
      ['POST', 'PUT', 'PATCH'].includes(req.method) &&
      req.bodyType === 'json' &&
      req.body.trim()
    ) {
      try {
        requestBody = {
          content: {
            'application/json': {
              example: JSON.parse(req.body) as unknown,
            },
          },
        }
      } catch {
        warnings.push(
          `Request "${req.name}" has non-JSON body content omitted from OpenAPI schema.`,
        )
      }
    }

    const tag = req.folderId ? folderById.get(req.folderId) : undefined

    paths[pathName][methodLower] = {
      summary: req.name,
      ...(req.description ? { description: req.description } : {}),
      ...(tag ? { tags: [tag] } : {}),
      ...(parameters.length > 0 ? { parameters } : {}),
      ...(requestBody ? { requestBody } : {}),
      responses: {
        '200': { description: 'Successful response' },
      },
    }
  }

  warnings.push(
    'OpenAPI 3.0 omits private authentication secrets and disabled-parameter nuances.',
  )

  return JSON.stringify(
    {
      openapi: '3.0.3',
      info: {
        title: collection.name,
        version: '1.0.0',
        ...(collection.description
          ? { description: collection.description }
          : {}),
      },
      paths,
    },
    null,
    2,
  )
}

export function exportCollections(
  workspace: CollectionsWorkspaceData,
  scope: ExportScope,
  format: ExportFormat,
  includeSecrets = false,
): ExportResult {
  const { collections, folders, requests, environments, baseName } =
    selectScopeData(workspace, scope)
  const warnings: string[] = []
  const redacted: string[] = []

  if (format === 'curl') {
    const req = requests.at(0)
    if (!req) {
      return {
        filename: `${sanitizeFilename(baseName)}.sh`,
        mimeType: 'text/plain',
        content: '',
        warnings: ['No request found to export as cURL.'],
        redactedCount: 0,
      }
    }
    const content = buildCurlExport(req, includeSecrets, redacted)
    return {
      filename: `${sanitizeFilename(req.name)}.curl.txt`,
      mimeType: 'text/plain',
      content,
      warnings:
        redacted.length > 0
          ? [`Redacted ${redacted.length} credential field(s).`]
          : [],
      redactedCount: redacted.length,
    }
  }

  // Multi-collection ZIP export for Postman or OpenAPI when >1 collection
  if (
    (format === 'postman_v21' || format === 'openapi_json') &&
    collections.length > 1
  ) {
    const usedNames = new Set<string>()
    const entries = collections.map((col) => {
      const colFolders = folders.filter((f) => f.collectionId === col.id)
      const colRequests = requests.filter((r) => r.collectionId === col.id)
      const content =
        format === 'postman_v21'
          ? buildPostmanJson(
              col,
              colFolders,
              colRequests,
              includeSecrets,
              redacted,
            )
          : buildOpenApiJson(col, colFolders, colRequests, warnings)

      let candidate = `${sanitizeFilename(col.name)}.${format === 'postman_v21' ? 'postman_collection' : 'openapi'}.json`
      let suffix = 2
      while (usedNames.has(candidate)) {
        candidate = `${sanitizeFilename(col.name)}-${suffix}.${format === 'postman_v21' ? 'postman_collection' : 'openapi'}.json`
        suffix += 1
      }
      usedNames.add(candidate)
      return { name: candidate, content }
    })

    if (redacted.length > 0) {
      warnings.unshift(`Redacted ${redacted.length} credential field(s).`)
    }

    return {
      filename: `${sanitizeFilename(baseName)}.zip`,
      mimeType: 'application/zip',
      content: buildZipArchive(entries),
      warnings,
      redactedCount: redacted.length,
    }
  }

  if (format === 'postman_v21') {
    const col = collections.at(0) ?? {
      id: 'export',
      name: baseName,
      description: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    const content = buildPostmanJson(
      col,
      folders,
      requests,
      includeSecrets,
      redacted,
    )
    if (redacted.length > 0) {
      warnings.push(`Redacted ${redacted.length} credential field(s).`)
    }
    return {
      filename: `${sanitizeFilename(baseName)}.postman_collection.json`,
      mimeType: 'application/json',
      content,
      warnings,
      redactedCount: redacted.length,
    }
  }

  if (format === 'openapi_json') {
    const col = collections.at(0) ?? {
      id: 'export',
      name: baseName,
      description: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    const content = buildOpenApiJson(col, folders, requests, warnings)
    return {
      filename: `${sanitizeFilename(baseName)}.openapi.json`,
      mimeType: 'application/json',
      content,
      warnings,
      redactedCount: redacted.length,
    }
  }

  // Native Rivet Collection JSON (preserves all hierarchy, metadata, & optionally environments)
  const sanitizedRequests = requests.map((r) => ({
    ...r,
    headers: redactHeaders(r.headers, includeSecrets, redacted),
    auth: redactAuth(r.auth, includeSecrets, redacted),
  }))

  const sanitizedEnvs = environments.map((e) =>
    redactEnvironment(e, includeSecrets, redacted),
  )

  const bundle: RivetCollectionBundle = {
    format: 'rivet-collections',
    version: 1,
    exportedAt: new Date().toISOString(),
    includesSecrets: includeSecrets,
    collections,
    folders,
    requests: sanitizedRequests,
    ...(sanitizedEnvs.length > 0 ? { environments: sanitizedEnvs } : {}),
  }

  if (redacted.length > 0) {
    warnings.push(`Redacted ${redacted.length} credential field(s).`)
  }

  return {
    filename: `${sanitizeFilename(baseName)}.rivet.json`,
    mimeType: 'application/json',
    content: JSON.stringify(bundle, null, 2),
    warnings,
    redactedCount: redacted.length,
  }
}

export function triggerFileDownload(result: ExportResult): void {
  const blobPart: BlobPart =
    result.content instanceof Uint8Array
      ? new Uint8Array(result.content).buffer
      : result.content
  const blob = new Blob([blobPart], { type: result.mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = result.filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
