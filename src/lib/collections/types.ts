import type {
  AuthConfig,
  BodyType,
  HttpMethod,
  KeyValuePair,
} from '@/lib/http/types'

export interface ApiCollection {
  id: string
  name: string
  description: string
  color?: string
  createdAt: number
  updatedAt: number
}

export interface CollectionFolder {
  id: string
  collectionId: string
  parentId: string | null
  name: string
  description?: string
  order: number
  createdAt: number
  updatedAt: number
}

export interface SavedRequest {
  id: string
  collectionId: string
  folderId: string | null
  name: string
  description: string
  method: HttpMethod
  url: string
  params: KeyValuePair[]
  headers: KeyValuePair[]
  bodyType: BodyType
  body: string
  auth: AuthConfig
  timeoutMs?: number
  order: number
  createdAt: number
  updatedAt: number
}

export interface EnvironmentVariable {
  id: string
  key: string
  value: string
  enabled: boolean
  isSecret: boolean
}

export interface CollectionEnvironment {
  id: string
  name: string
  variables: EnvironmentVariable[]
  createdAt: number
  updatedAt: number
}

export interface CollectionsWorkspaceData {
  collections: ApiCollection[]
  folders: CollectionFolder[]
  requests: SavedRequest[]
  environments: CollectionEnvironment[]
  activeEnvironmentId: string | null
}

export interface RivetCollectionBundle {
  format: 'rivet-collections'
  version: 1
  exportedAt: string
  includesSecrets: boolean
  collections: ApiCollection[]
  folders: CollectionFolder[]
  requests: SavedRequest[]
  environments?: CollectionEnvironment[]
}

export type ImportFormat =
  | 'rivet'
  | 'postman_v21'
  | 'openapi_json'
  | 'openapi_yaml'
  | 'curl'

export type DuplicateStrategy = 'skip' | 'keep_both' | 'replace'

export interface ImportPreview {
  format: ImportFormat
  sourceName: string
  collections: ApiCollection[]
  folders: CollectionFolder[]
  requests: SavedRequest[]
  environments: CollectionEnvironment[]
  duplicates: string[]
  warnings: string[]
  errors: string[]
}

export type ExportFormat =
  | 'rivet'
  | 'postman_v21'
  | 'openapi_json'
  | 'curl'

export type ExportScope =
  | { kind: 'request'; requestId: string }
  | { kind: 'folder'; folderId: string }
  | { kind: 'collection'; collectionId: string }
  | { kind: 'selected'; collectionIds: string[] }
  | { kind: 'all' }
