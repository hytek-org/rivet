import { describe, it, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

import {
  commitImportSnapshot,
  createCollection,
  createFolder,
  createRequest,
  deleteCollection,
  deleteFolder,
  duplicateCollection,
  duplicateRequest,
  listWorkspaceData,
  moveRequest,
  reorderRequest,
  resetMemoryCollectionStoreForTests,
  updateCollection,
  updateFolder,
  updateRequest,
  upsertEnvironment,
} from '../src/lib/collections/storage.ts'
import { resolveRequestVariables } from '../src/lib/collections/variables.ts'
import { parseImportInput } from '../src/lib/collections/importers.ts'
import { exportCollections } from '../src/lib/collections/exporters.ts'
import { buildZipArchive } from '../src/lib/collections/zip.ts'

describe('Collections storage CRUD & hierarchy', () => {
  beforeEach(() => {
    resetMemoryCollectionStoreForTests()
  })

  it('creates, renames, duplicates, and deletes collections with nested folders and requests', async () => {
    const col = await createCollection({
      name: 'Auth API',
      description: 'Authentication endpoints',
    })
    await updateCollection({ ...col, name: 'Authentication API' })

    const rootFolder = await createFolder({
      collectionId: col.id,
      parentId: null,
      name: 'Tokens',
    })
    const subFolder = await createFolder({
      collectionId: col.id,
      parentId: rootFolder.id,
      name: 'OAuth2',
    })
    await updateFolder({ ...subFolder, name: 'OAuth 2.0' })

    const req1 = await createRequest({
      collectionId: col.id,
      folderId: subFolder.id,
      name: 'Login',
      description: 'Sign in',
      method: 'POST',
      url: 'https://api.example.com/login',
      params: [],
      headers: [],
      bodyType: 'json',
      body: '{"email":"a@b.com"}',
      auth: { type: 'none' },
    })

    const req2 = await createRequest({
      collectionId: col.id,
      folderId: subFolder.id,
      name: 'Refresh',
      description: '',
      method: 'POST',
      url: 'https://api.example.com/refresh',
      params: [],
      headers: [],
      bodyType: 'none',
      body: '',
      auth: { type: 'bearer', token: 'secret_tok' },
    })

    await updateRequest({ ...req1, name: 'User Login' })
    await reorderRequest(req2.id, 'up')

    let data = await listWorkspaceData()
    assert.equal(data.collections.length, 1)
    assert.equal(data.collections[0].name, 'Authentication API')
    assert.equal(data.folders.length, 2)
    assert.equal(data.requests.length, 2)
    assert.equal(data.requests[0].id, req2.id)

    const dupReq = await duplicateRequest(req1.id)
    assert.ok(dupReq)
    await moveRequest(dupReq.id, col.id, null)

    const dupCol = await duplicateCollection(col.id)
    assert.ok(dupCol)
    data = await listWorkspaceData()
    assert.equal(data.collections.length, 2)

    await deleteFolder(rootFolder.id)
    data = await listWorkspaceData()
    // Deleting rootFolder cascades nested subFolder and its 2 requests in original col
    assert.equal(
      data.folders.filter((f) => f.collectionId === col.id).length,
      0,
    )
    // Only the moved request remains in col
    assert.equal(
      data.requests.filter((r) => r.collectionId === col.id).length,
      1,
    )

    await deleteCollection(col.id)
    await deleteCollection(dupCol.id)
    data = await listWorkspaceData()
    assert.equal(data.collections.length, 0)
  })
})

describe('Environment variable substitution', () => {
  it('resolves {{vars}} without mutating original request and reports unresolved vars', () => {
    const req = {
      url: '{{baseUrl}}/users/{{userId}}',
      method: 'GET' as const,
      params: [{ id: '1', key: 'token', value: '{{apiKey}}', enabled: true }],
      headers: [
        { id: '2', key: 'X-Env', value: '{{missingVar}}', enabled: true },
      ],
      bodyType: 'none' as const,
      body: '',
      auth: { type: 'bearer' as const, token: '{{bearerTok}}' },
    }

    const env = {
      id: 'env_1',
      name: 'Staging',
      variables: [
        {
          id: 'v1',
          key: 'baseUrl',
          value: 'https://staging.example.com',
          enabled: true,
          isSecret: false,
        },
        {
          id: 'v2',
          key: 'userId',
          value: '42',
          enabled: true,
          isSecret: false,
        },
        {
          id: 'v3',
          key: 'apiKey',
          value: 'key_abc',
          enabled: true,
          isSecret: true,
        },
        {
          id: 'v4',
          key: 'bearerTok',
          value: 'tok_xyz',
          enabled: true,
          isSecret: true,
        },
      ],
      createdAt: 1,
      updatedAt: 1,
    }

    const { resolved, unresolvedVariables } = resolveRequestVariables(req, env)
    assert.equal(resolved.url, 'https://staging.example.com/users/42')
    assert.equal(resolved.params[0].value, 'key_abc')
    assert.equal(
      resolved.auth.type === 'bearer' ? resolved.auth.token : '',
      'tok_xyz',
    )
    assert.deepEqual(unresolvedVariables, ['missingVar'])
    // Original request remains untouched
    assert.equal(req.url, '{{baseUrl}}/users/{{userId}}')
  })
})

describe('Importers (Postman v2.1, OpenAPI JSON/YAML, cURL, Rivet JSON)', () => {
  beforeEach(() => {
    resetMemoryCollectionStoreForTests()
  })

  it('imports Postman Collection v2.1 with nested folders, auth, and variables', () => {
    const postman = JSON.stringify({
      info: {
        name: 'Shop API',
        schema:
          'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      },
      variable: [{ key: 'baseUrl', value: 'https://shop.example.com' }],
      item: [
        {
          name: 'Products',
          item: [
            {
              name: 'List Products',
              request: {
                method: 'GET',
                url: {
                  raw: '{{baseUrl}}/products?limit=10',
                  query: [
                    { key: 'limit', value: '10', disabled: false },
                    { key: 'draft', value: '1', disabled: true },
                  ],
                },
                auth: {
                  type: 'bearer',
                  bearer: [{ key: 'token', value: 'pm_secret' }],
                },
              },
            },
          ],
        },
      ],
    })

    const preview = parseImportInput(postman, 'shop.postman_collection.json')
    assert.equal(preview.format, 'postman_v21')
    assert.equal(preview.errors.length, 0)
    assert.equal(preview.collections.length, 1)
    assert.equal(preview.folders.length, 1)
    assert.equal(preview.requests.length, 1)
    assert.equal(preview.requests[0].params.length, 2)
    assert.equal(preview.requests[0].params[1].enabled, false)
    assert.equal(preview.environments.length, 1)
  })

  it('imports OpenAPI 3.0 JSON and YAML specifications', () => {
    const openApiJson = JSON.stringify({
      openapi: '3.0.3',
      info: { title: 'Users Service' },
      servers: [{ url: 'https://users.example.com/v1' }],
      paths: {
        '/users': {
          get: {
            tags: ['Users'],
            summary: 'List Users',
            parameters: [{ name: 'page', in: 'query', required: true }],
          },
          post: {
            tags: ['Users'],
            summary: 'Create User',
            requestBody: {
              content: {
                'application/json': {
                  example: { name: 'Ada' },
                },
              },
            },
          },
        },
      },
    })

    const jsonPreview = parseImportInput(openApiJson, 'users.json')
    assert.equal(jsonPreview.format, 'openapi_json')
    assert.equal(jsonPreview.errors.length, 0)
    assert.equal(jsonPreview.folders.length, 1)
    assert.equal(jsonPreview.requests.length, 2)
    assert.equal(jsonPreview.environments[0].variables[0].value, 'https://users.example.com/v1')

    const yamlSpec = `
openapi: 3.0.0
info:
  title: Health API
servers:
  - url: https://health.example.com
paths:
  /ping:
    get:
      summary: Health Check
      tags:
        - System
`
    const yamlPreview = parseImportInput(yamlSpec, 'health.yaml')
    assert.equal(yamlPreview.format, 'openapi_yaml')
    assert.equal(yamlPreview.errors.length, 0)
    assert.equal(yamlPreview.requests.length, 1)
    assert.equal(yamlPreview.requests[0].name, 'Health Check')
  })

  it('imports cURL command with headers, method, and JSON body', () => {
    const curl = `curl -X POST https://api.example.com/items -H "Content-Type: application/json" -H "Authorization: Bearer mytok" -d '{"name":"widget"}'`
    const preview = parseImportInput(curl, 'curl')
    assert.equal(preview.format, 'curl')
    assert.equal(preview.errors.length, 0)
    assert.equal(preview.requests[0].method, 'POST')
    assert.equal(preview.requests[0].bodyType, 'json')
    assert.deepEqual(preview.requests[0].auth, {
      type: 'bearer',
      token: 'mytok',
    })
  })

  it('rejects malformed input cleanly without mutating storage', async () => {
    const bad = parseImportInput('{invalid json', 'broken.json')
    assert.ok(bad.errors.length > 0)
    const data = await listWorkspaceData()
    assert.equal(data.collections.length, 0)
  })
})

describe('Exporters, Credential Redaction, Round-Trip & ZIP', () => {
  beforeEach(() => {
    resetMemoryCollectionStoreForTests()
  })

  it('redacts credentials by default and supports opt-in + round-trip Rivet JSON + ZIP bulk export', async () => {
    const col1 = await createCollection({ name: 'Private API' })
    const col2 = await createCollection({ name: 'Second API' })

    const req1 = await createRequest({
      collectionId: col1.id,
      folderId: null,
      name: 'Auth Call',
      description: 'Needs bearer token',
      method: 'GET',
      url: 'https://private.example.com/me',
      params: [],
      headers: [
        { id: 'h1', key: 'X-API-Key', value: 'super_secret', enabled: true },
      ],
      bodyType: 'none',
      body: '',
      auth: { type: 'bearer', token: 'bearer_secret' },
    })

    await createRequest({
      collectionId: col2.id,
      folderId: null,
      name: 'Ping',
      description: '',
      method: 'GET',
      url: 'https://second.example.com/ping',
      params: [],
      headers: [],
      bodyType: 'none',
      body: '',
      auth: { type: 'none' },
    })

    await upsertEnvironment({
      id: 'env_sec',
      name: 'Prod',
      variables: [
        {
          id: 'v1',
          key: 'apiSecret',
          value: 'top_secret',
          enabled: true,
          isSecret: true,
        },
      ],
    })

    const workspace = await listWorkspaceData()

    // Default export redacts secrets
    const redactedExport = exportCollections(workspace, { kind: 'all' }, 'rivet', false)
    assert.equal(typeof redactedExport.content, 'string')
    assert.equal(redactedExport.redactedCount, 3)
    assert.ok(!(redactedExport.content as string).includes('bearer_secret'))
    assert.ok(!(redactedExport.content as string).includes('super_secret'))
    assert.ok(!(redactedExport.content as string).includes('top_secret'))

    // Opt-in export preserves secrets
    const fullExport = exportCollections(workspace, { kind: 'all' }, 'rivet', true)
    assert.equal(fullExport.redactedCount, 0)
    assert.ok((fullExport.content as string).includes('bearer_secret'))

    // Round-trip Rivet JSON import
    const roundTrip = parseImportInput(redactedExport.content as string, 'backup.rivet.json')
    assert.equal(roundTrip.format, 'rivet')
    assert.equal(roundTrip.collections.length, 2)
    assert.equal(roundTrip.requests.length, 2)

    await commitImportSnapshot({
      duplicateStrategy: 'keep_both',
      collections: roundTrip.collections,
      folders: roundTrip.folders,
      requests: roundTrip.requests,
      environments: roundTrip.environments,
    })
    const afterImport = await listWorkspaceData()
    assert.equal(afterImport.collections.length, 4)

    // cURL export redacts secrets
    const curlOut = exportCollections(
      workspace,
      { kind: 'request', requestId: req1.id },
      'curl',
      false,
    )
    assert.ok(!(curlOut.content as string).includes('bearer_secret'))
    assert.ok((curlOut.content as string).includes('{{bearerToken}}'))

    // Multi-collection Postman export produces a valid PKZIP archive
    const zipExport = exportCollections(workspace, { kind: 'all' }, 'postman_v21', false)
    assert.ok(zipExport.content instanceof Uint8Array)
    assert.equal(zipExport.mimeType, 'application/zip')
    // PKZIP signature: PK\x03\x04
    assert.equal(zipExport.content[0], 0x50)
    assert.equal(zipExport.content[1], 0x4b)

    const rawZip = buildZipArchive([{ name: 'test.txt', content: 'hello' }])
    assert.equal(rawZip[0], 0x50)
    assert.equal(rawZip[1], 0x4b)
  })
})
