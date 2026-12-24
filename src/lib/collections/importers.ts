import type {
  AuthConfig,
  BodyType,
  HttpMethod,
  KeyValuePair,
} from '@/lib/http/types'
import { createId } from './storage.ts'
import type {
  ApiCollection,
  CollectionEnvironment,
  CollectionFolder,
  CollectionsWorkspaceData,
  ImportPreview,
  SavedRequest,
} from './types.ts'

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_NESTING_DEPTH = 16

const SUPPORTED_METHODS = new Set<HttpMethod>([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
])

function normalizeMethod(raw: unknown, warnings: string[]): HttpMethod {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : 'GET'
  if (SUPPORTED_METHODS.has(upper as HttpMethod)) {
    return upper as HttpMethod
  }
  warnings.push(
    `Unsupported HTTP method "${String(raw)}" was mapped to GET.`,
  )
  return 'GET'
}

// ---------------------------------------------------------------------------
// Minimal OpenAPI-capable YAML parser (zero dependencies)
// ---------------------------------------------------------------------------

interface YamlLine {
  indent: number
  text: string
}

function stripYamlComment(line: string): string {
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '"' && !inSingle) inDouble = !inDouble
    else if (ch === '#' && !inSingle && !inDouble) {
      if (i === 0 || /\s/.test(line[i - 1])) {
        return line.slice(0, i)
      }
    }
  }
  return line
}

function parseYamlScalar(raw: string): unknown {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '~' || trimmed === 'null') return null
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed)

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }

  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim()
    if (!inner) return []
    return inner.split(',').map((part) => parseYamlScalar(part))
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      return JSON.parse(trimmed) as unknown
    } catch {
      return trimmed
    }
  }

  return trimmed
}

function splitKeyValue(text: string): { key: string; rest: string } | null {
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '"' && !inSingle) inDouble = !inDouble
    else if (ch === ':' && !inSingle && !inDouble) {
      const next = text.at(i + 1)
      if (next === undefined || next === ' ' || next === '\t') {
        const rawKey = text.slice(0, i).trim()
        const key =
          (rawKey.startsWith('"') && rawKey.endsWith('"')) ||
          (rawKey.startsWith("'") && rawKey.endsWith("'"))
            ? rawKey.slice(1, -1)
            : rawKey
        return { key, rest: text.slice(i + 1).trim() }
      }
    }
  }
  return null
}

export function parseSimpleYaml(source: string): unknown {
  const lines: YamlLine[] = []
  for (const rawLine of source.split(/\r?\n/)) {
    const cleaned = stripYamlComment(rawLine).replace(/\t/g, '  ')
    if (!cleaned.trim() || cleaned.trim() === '---' || cleaned.trim() === '...') {
      continue
    }
    const indent = cleaned.search(/\S/)
    lines.push({ indent, text: cleaned.trim() })
  }

  if (lines.length === 0) return null

  let idx = 0

  function parseBlock(minIndent: number, depth: number): unknown {
    if (depth > MAX_NESTING_DEPTH + 10) {
      throw new Error('YAML nesting depth exceeds safety limit.')
    }
    if (idx >= lines.length) return null

    const current = lines[idx]
    if (current.text.startsWith('- ') || current.text === '-') {
      return parseSequence(current.indent, depth)
    }
    if (splitKeyValue(current.text)) {
      return parseMapping(minIndent, depth)
    }
    idx += 1
    return parseYamlScalar(current.text)
  }

  function parseSequence(seqIndent: number, depth: number): unknown[] {
    const arr: unknown[] = []
    while (idx < lines.length) {
      const line = lines[idx]
      if (line.indent < seqIndent) break
      if (line.indent > seqIndent) break
      if (!line.text.startsWith('- ') && line.text !== '-') break

      const afterDash = line.text === '-' ? '' : line.text.slice(2).trim()
      idx += 1

      if (!afterDash) {
        if (idx < lines.length && lines[idx].indent > seqIndent) {
          arr.push(parseBlock(lines[idx].indent, depth + 1))
        } else {
          arr.push(null)
        }
      } else {
        const kv = splitKeyValue(afterDash)
        if (kv) {
          const obj: Record<string, unknown> = {}
          if (kv.rest) {
            obj[kv.key] = parseYamlScalar(kv.rest)
          } else if (idx < lines.length && lines[idx].indent > seqIndent + 2) {
            obj[kv.key] = parseBlock(lines[idx].indent, depth + 1)
          } else if (idx < lines.length && lines[idx].indent > seqIndent) {
            obj[kv.key] = parseBlock(lines[idx].indent, depth + 1)
          } else {
            obj[kv.key] = null
          }
          if (idx < lines.length && lines[idx].indent > seqIndent) {
            const extra = parseMapping(seqIndent + 1, depth + 1)
            Object.assign(obj, extra)
          }
          arr.push(obj)
        } else {
          arr.push(parseYamlScalar(afterDash))
        }
      }
    }
    return arr
  }

  function parseMapping(
    mapIndent: number,
    depth: number,
  ): Record<string, unknown> {
    const obj: Record<string, unknown> = {}
    const expectedIndent = lines[idx]?.indent ?? mapIndent

    while (idx < lines.length) {
      const line = lines[idx]
      if (line.indent < expectedIndent) break
      if (line.text.startsWith('- ') || line.text === '-') break

      const kv = splitKeyValue(line.text)
      if (!kv) {
        idx += 1
        continue
      }

      idx += 1
      if (kv.rest === '|' || kv.rest === '>') {
        const blockLines: string[] = []
        const blockIndent = idx < lines.length ? lines[idx].indent : line.indent + 2
        while (idx < lines.length && lines[idx].indent >= blockIndent) {
          blockLines.push(lines[idx].text)
          idx += 1
        }
        obj[kv.key] = blockLines.join(kv.rest === '|' ? '\n' : ' ')
      } else if (kv.rest) {
        obj[kv.key] = parseYamlScalar(kv.rest)
      } else if (idx < lines.length && lines[idx].indent > line.indent) {
        obj[kv.key] = parseBlock(lines[idx].indent, depth + 1)
      } else if (
        idx < lines.length &&
        lines[idx].indent === line.indent &&
        (lines[idx].text.startsWith('- ') || lines[idx].text === '-')
      ) {
        obj[kv.key] = parseSequence(lines[idx].indent, depth + 1)
      } else {
        obj[kv.key] = null
      }
    }
    return obj
  }

  return parseBlock(lines[0].indent, 0)
}

// ---------------------------------------------------------------------------
// cURL Parser
// ---------------------------------------------------------------------------

function tokenizeCurl(input: string): string[] {
  const normalized = input.replace(/\\\r?\n/g, ' ').trim()
  const tokens: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < normalized.length) {
        current += normalized[i + 1]
        i += 1
      } else if (ch === quote) {
        quote = null
      } else {
        current += ch
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current)
        current = ''
      }
    } else {
      current += ch
    }
  }
  if (current) tokens.push(current)
  return tokens
}

function parseCurlCommand(
  rawText: string,
  sourceName: string,
): ImportPreview {
  const warnings: string[] = []
  const tokens = tokenizeCurl(rawText)
  if (tokens.length === 0 || tokens[0].toLowerCase() !== 'curl') {
    return {
      format: 'curl',
      sourceName,
      collections: [],
      folders: [],
      requests: [],
      environments: [],
      duplicates: [],
      warnings: [],
      errors: ['Input does not appear to be a valid cURL command.'],
    }
  }

  let method: HttpMethod | null = null
  let url = ''
  const headers: KeyValuePair[] = []
  const bodyChunks: string[] = []
  let auth: AuthConfig = { type: 'none' }

  for (let i = 1; i < tokens.length; i += 1) {
    const tok = tokens[i]
    if ((tok === '-X' || tok === '--request') && tokens[i + 1]) {
      method = normalizeMethod(tokens[++i], warnings)
    } else if ((tok === '-H' || tok === '--header') && tokens[i + 1]) {
      const headerStr = tokens[++i]
      const colonIdx = headerStr.indexOf(':')
      if (colonIdx > 0) {
        const key = headerStr.slice(0, colonIdx).trim()
        const value = headerStr.slice(colonIdx + 1).trim()
        if (key.toLowerCase() === 'authorization' && value.startsWith('Bearer ')) {
          auth = { type: 'bearer', token: value.slice(7).trim() }
        } else {
          headers.push({
            id: createId('hdr'),
            key,
            value,
            enabled: true,
          })
        }
      }
    } else if (
      (tok === '-d' ||
        tok === '--data' ||
        tok === '--data-raw' ||
        tok === '--data-binary' ||
        tok === '--data-urlencode') &&
      tokens[i + 1]
    ) {
      bodyChunks.push(tokens[++i])
    } else if ((tok === '-u' || tok === '--user') && tokens[i + 1]) {
      const creds = tokens[++i]
      const sep = creds.indexOf(':')
      auth = {
        type: 'basic',
        username: sep >= 0 ? creds.slice(0, sep) : creds,
        password: sep >= 0 ? creds.slice(sep + 1) : '',
      }
    } else if (tok === '--url' && tokens[i + 1]) {
      url = tokens[++i]
    } else if (!tok.startsWith('-') && !url) {
      url = tok
    }
  }

  if (!url) {
    return {
      format: 'curl',
      sourceName,
      collections: [],
      folders: [],
      requests: [],
      environments: [],
      duplicates: [],
      warnings,
      errors: ['No URL was found in the cURL command.'],
    }
  }

  const body = bodyChunks.join('&')
  const effectiveMethod: HttpMethod = method ?? (body ? 'POST' : 'GET')
  let bodyType: BodyType = 'none'
  if (body) {
    try {
      JSON.parse(body)
      bodyType = 'json'
    } catch {
      bodyType = 'text'
    }
  }

  const params: KeyValuePair[] = []
  let cleanUrl = url
  try {
    const parsed = new URL(url)
    parsed.searchParams.forEach((value, key) => {
      params.push({ id: createId('prm'), key, value, enabled: true })
    })
    cleanUrl = parsed.toString()
  } catch {
    // Keep raw URL (may contain {{variables}})
  }

  const now = Date.now()
  const colId = createId('col')
  let requestName = 'Imported cURL Request'
  try {
    const u = new URL(cleanUrl)
    requestName = `${effectiveMethod} ${u.pathname || '/'}`
  } catch {
    requestName = `${effectiveMethod} ${cleanUrl.slice(0, 40)}`
  }

  const collection: ApiCollection = {
    id: colId,
    name: sourceName || 'Imported cURL',
    description: 'Imported from cURL command.',
    createdAt: now,
    updatedAt: now,
  }

  const request: SavedRequest = {
    id: createId('req'),
    collectionId: colId,
    folderId: null,
    name: requestName,
    description: '',
    method: effectiveMethod,
    url: cleanUrl,
    params,
    headers,
    bodyType,
    body,
    auth,
    order: 0,
    createdAt: now,
    updatedAt: now,
  }

  return {
    format: 'curl',
    sourceName,
    collections: [collection],
    folders: [],
    requests: [request],
    environments: [],
    duplicates: [],
    warnings,
    errors: [],
  }
}

// ---------------------------------------------------------------------------
// Postman Collection v2.1 Parser
// ---------------------------------------------------------------------------

function extractPostmanUrl(urlField: unknown): {
  url: string
  params: KeyValuePair[]
} {
  if (typeof urlField === 'string') {
    const params: KeyValuePair[] = []
    try {
      const parsed = new URL(urlField)
      parsed.searchParams.forEach((value, key) => {
        params.push({ id: createId('prm'), key, value, enabled: true })
      })
    } catch {
      // ignore invalid URLs (e.g. {{baseUrl}}/path)
    }
    return { url: urlField, params }
  }

  if (urlField && typeof urlField === 'object') {
    const u = urlField as Record<string, unknown>
    const raw = typeof u.raw === 'string' ? u.raw : ''
    const params: KeyValuePair[] = []

    if (Array.isArray(u.query)) {
      for (const q of u.query) {
        if (q && typeof q === 'object') {
          const item = q as Record<string, unknown>
          params.push({
            id: createId('prm'),
            key: typeof item.key === 'string' ? item.key : '',
            value: typeof item.value === 'string' ? item.value : '',
            enabled: item.disabled !== true,
          })
        }
      }
    }

    if (raw) {
      return { url: raw, params }
    }

    const protocol = typeof u.protocol === 'string' ? `${u.protocol}://` : 'https://'
    const host = Array.isArray(u.host) ? u.host.join('.') : String(u.host ?? '')
    const path = Array.isArray(u.path) ? `/${u.path.join('/')}` : ''
    return { url: `${protocol}${host}${path}`, params }
  }

  return { url: '', params: [] }
}

function extractPostmanAuth(
  authField: unknown,
  warnings: string[],
): AuthConfig {
  if (!authField || typeof authField !== 'object') return { type: 'none' }
  const a = authField as Record<string, unknown>
  const type = typeof a.type === 'string' ? a.type : 'none'

  if (type === 'bearer' && Array.isArray(a.bearer)) {
    const tokenEntry = a.bearer.find(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        (entry as Record<string, unknown>).key === 'token',
    ) as Record<string, unknown> | undefined
    return {
      type: 'bearer',
      token: typeof tokenEntry?.value === 'string' ? tokenEntry.value : '',
    }
  }

  if (type === 'basic' && Array.isArray(a.basic)) {
    const getVal = (k: string) => {
      const found = (a.basic as Array<Record<string, unknown>>).find(
        (e) => e.key === k,
      )
      return typeof found?.value === 'string' ? found.value : ''
    }
    return {
      type: 'basic',
      username: getVal('username'),
      password: getVal('password'),
    }
  }

  if (type !== 'none' && type !== 'noauth') {
    warnings.push(`Postman auth type "${type}" is not supported and was set to None.`)
  }
  return { type: 'none' }
}

function parsePostmanCollection(
  doc: Record<string, unknown>,
  sourceName: string,
): ImportPreview {
  const warnings: string[] = []
  const now = Date.now()
  const info =
    doc.info && typeof doc.info === 'object'
      ? (doc.info as Record<string, unknown>)
      : {}

  const colId = createId('col')
  const collection: ApiCollection = {
    id: colId,
    name:
      typeof info.name === 'string' && info.name.trim()
        ? info.name.trim()
        : sourceName || 'Postman Collection',
    description: typeof info.description === 'string' ? info.description : '',
    createdAt: now,
    updatedAt: now,
  }

  const folders: CollectionFolder[] = []
  const requests: SavedRequest[] = []
  let folderOrder = 0
  let reqOrder = 0

  function walkItems(
    items: unknown[],
    parentFolderId: string | null,
    depth: number,
  ) {
    if (depth > MAX_NESTING_DEPTH) {
      warnings.push(
        `Folder nesting exceeded ${MAX_NESTING_DEPTH} levels; deeper items were skipped.`,
      )
      return
    }

    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== 'object') continue
      const item = rawItem as Record<string, unknown>

      if (Array.isArray(item.item)) {
        const folderId = createId('fld')
        folders.push({
          id: folderId,
          collectionId: colId,
          parentId: parentFolderId,
          name:
            typeof item.name === 'string' && item.name.trim()
              ? item.name.trim()
              : 'Folder',
          description:
            typeof item.description === 'string' ? item.description : undefined,
          order: folderOrder++,
          createdAt: now,
          updatedAt: now,
        })
        walkItems(item.item, folderId, depth + 1)
        continue
      }

      if (item.request && typeof item.request === 'object') {
        const req = item.request as Record<string, unknown>
        const method = normalizeMethod(req.method, warnings)
        const { url, params } = extractPostmanUrl(req.url)

        const headers: KeyValuePair[] = []
        if (Array.isArray(req.header)) {
          for (const h of req.header) {
            if (h && typeof h === 'object') {
              const hdr = h as Record<string, unknown>
              headers.push({
                id: createId('hdr'),
                key: typeof hdr.key === 'string' ? hdr.key : '',
                value: typeof hdr.value === 'string' ? hdr.value : '',
                enabled: hdr.disabled !== true,
              })
            }
          }
        }

        let bodyType: BodyType = 'none'
        let body = ''
        if (req.body && typeof req.body === 'object') {
          const b = req.body as Record<string, unknown>
          if (b.mode === 'raw' && typeof b.raw === 'string') {
            body = b.raw
            const lang = (
              (b.options as Record<string, unknown> | undefined)?.raw as
                | Record<string, unknown>
                | undefined
            )?.language
            if (lang === 'json') {
              bodyType = 'json'
            } else {
              try {
                JSON.parse(b.raw)
                bodyType = 'json'
              } catch {
                bodyType = 'text'
              }
            }
          } else if (b.mode && b.mode !== 'none') {
            warnings.push(
              `Request "${String(item.name ?? url)}" uses Postman body mode "${String(b.mode)}" which is not directly supported.`,
            )
          }
        }

        const auth = extractPostmanAuth(req.auth, warnings)

        requests.push({
          id: createId('req'),
          collectionId: colId,
          folderId: parentFolderId,
          name:
            typeof item.name === 'string' && item.name.trim()
              ? item.name.trim()
              : `${method} ${url}`,
          description:
            typeof req.description === 'string' ? req.description : '',
          method,
          url,
          params,
          headers,
          bodyType,
          body,
          auth,
          order: reqOrder++,
          createdAt: now,
          updatedAt: now,
        })
      }
    }
  }

  if (Array.isArray(doc.item)) {
    walkItems(doc.item, null, 0)
  }

  const environments: CollectionEnvironment[] = []
  if (Array.isArray(doc.variable) && doc.variable.length > 0) {
    const vars = (doc.variable as Array<Record<string, unknown>>)
      .filter((v) => typeof v.key === 'string' && v.key.trim().length > 0)
      .map((v) => ({
        id: createId('var'),
        key: String(v.key).trim(),
        value: typeof v.value === 'string' ? v.value : String(v.value ?? ''),
        enabled: v.disabled !== true,
        isSecret: /token|secret|key|password/i.test(String(v.key)),
      }))
    if (vars.length > 0) {
      environments.push({
        id: createId('env'),
        name: `${collection.name} Variables`,
        variables: vars,
        createdAt: now,
        updatedAt: now,
      })
    }
  }

  return {
    format: 'postman_v21',
    sourceName,
    collections: [collection],
    folders,
    requests,
    environments,
    duplicates: [],
    warnings,
    errors: [],
  }
}

// ---------------------------------------------------------------------------
// OpenAPI 3.x Parser (JSON & YAML)
// ---------------------------------------------------------------------------

function buildSchemaSkeleton(schema: unknown, depth = 0): unknown {
  if (!schema || typeof schema !== 'object' || depth > 4) return {}
  const s = schema as Record<string, unknown>
  if (s.example !== undefined) return s.example
  if (s.default !== undefined) return s.default

  if (s.type === 'string') return 'string'
  if (s.type === 'number' || s.type === 'integer') return 0
  if (s.type === 'boolean') return true
  if (s.type === 'array') {
    return [buildSchemaSkeleton(s.items, depth + 1)]
  }
  if (s.type === 'object' || s.properties) {
    const obj: Record<string, unknown> = {}
    if (s.properties && typeof s.properties === 'object') {
      for (const [k, v] of Object.entries(s.properties)) {
        obj[k] = buildSchemaSkeleton(v, depth + 1)
      }
    }
    return obj
  }
  return {}
}

function parseOpenApiDocument(
  doc: Record<string, unknown>,
  format: 'openapi_json' | 'openapi_yaml',
  sourceName: string,
): ImportPreview {
  const warnings: string[] = []
  const now = Date.now()

  const info =
    doc.info && typeof doc.info === 'object'
      ? (doc.info as Record<string, unknown>)
      : {}
  const colId = createId('col')
  const collectionName =
    typeof info.title === 'string' && info.title.trim()
      ? info.title.trim()
      : sourceName || 'OpenAPI Specification'

  const collection: ApiCollection = {
    id: colId,
    name: collectionName,
    description: typeof info.description === 'string' ? info.description : '',
    createdAt: now,
    updatedAt: now,
  }

  let baseUrl = 'https://api.example.com'
  const environments: CollectionEnvironment[] = []
  if (Array.isArray(doc.servers) && doc.servers[0] && typeof doc.servers[0] === 'object') {
    const srvUrl = (doc.servers[0] as Record<string, unknown>).url
    if (typeof srvUrl === 'string' && srvUrl.trim()) {
      baseUrl = srvUrl.replace(/\/+$/, '')
      environments.push({
        id: createId('env'),
        name: `${collectionName} Server`,
        variables: [
          {
            id: createId('var'),
            key: 'baseUrl',
            value: baseUrl,
            enabled: true,
            isSecret: false,
          },
        ],
        createdAt: now,
        updatedAt: now,
      })
    }
  }

  const foldersMap = new Map<string, CollectionFolder>()
  const folders: CollectionFolder[] = []
  const requests: SavedRequest[] = []
  let folderOrder = 0
  let reqOrder = 0

  const paths =
    doc.paths && typeof doc.paths === 'object'
      ? (doc.paths as Record<string, unknown>)
      : null

  if (!paths) {
    return {
      format,
      sourceName,
      collections: [],
      folders: [],
      requests: [],
      environments: [],
      duplicates: [],
      warnings,
      errors: ['OpenAPI document is missing a valid "paths" object.'],
    }
  }

  const httpMethods = ['get', 'post', 'put', 'patch', 'delete']

  for (const [pathKey, pathValue] of Object.entries(paths)) {
    if (!pathValue || typeof pathValue !== 'object') continue
    const pathObj = pathValue as Record<string, unknown>

    for (const m of httpMethods) {
      const op = pathObj[m]
      if (!op || typeof op !== 'object') continue
      const operation = op as Record<string, unknown>
      const method = m.toUpperCase() as HttpMethod

      // Group by first OpenAPI tag as a folder
      let folderId: string | null = null
      if (Array.isArray(operation.tags) && typeof operation.tags[0] === 'string') {
        const tag = operation.tags[0].trim()
        if (tag) {
          let existingFolder = foldersMap.get(tag)
          if (!existingFolder) {
            existingFolder = {
              id: createId('fld'),
              collectionId: colId,
              parentId: null,
              name: tag,
              order: folderOrder++,
              createdAt: now,
              updatedAt: now,
            }
            foldersMap.set(tag, existingFolder)
            folders.push(existingFolder)
          }
          folderId = existingFolder.id
        }
      }

      const params: KeyValuePair[] = []
      const headers: KeyValuePair[] = []
      const combinedParams = [
        ...(Array.isArray(pathObj.parameters) ? pathObj.parameters : []),
        ...(Array.isArray(operation.parameters) ? operation.parameters : []),
      ]

      for (const p of combinedParams) {
        if (!p || typeof p !== 'object') continue
        const param = p as Record<string, unknown>
        const paramIn = param.in
        const paramName = typeof param.name === 'string' ? param.name : ''
        if (!paramName) continue
        const defaultVal =
          param.example !== undefined
            ? String(param.example)
            : param.schema &&
                typeof param.schema === 'object' &&
                (param.schema as Record<string, unknown>).default !== undefined
              ? String((param.schema as Record<string, unknown>).default)
              : ''

        if (paramIn === 'query') {
          params.push({
            id: createId('prm'),
            key: paramName,
            value: defaultVal,
            enabled: param.required === true,
          })
        } else if (paramIn === 'header') {
          headers.push({
            id: createId('hdr'),
            key: paramName,
            value: defaultVal,
            enabled: param.required === true,
          })
        }
      }

      let bodyType: BodyType = 'none'
      let body = ''
      if (
        ['POST', 'PUT', 'PATCH'].includes(method) &&
        operation.requestBody &&
        typeof operation.requestBody === 'object'
      ) {
        const rb = operation.requestBody as Record<string, unknown>
        const content =
          rb.content && typeof rb.content === 'object'
            ? (rb.content as Record<string, unknown>)
            : null
        const jsonMedia = content?.['application/json'] as
          | Record<string, unknown>
          | undefined
        if (jsonMedia) {
          bodyType = 'json'
          const sample =
            jsonMedia.example ??
            buildSchemaSkeleton(jsonMedia.schema)
          body = JSON.stringify(sample, null, 2)
        }
      }

      const summary =
        typeof operation.summary === 'string' && operation.summary.trim()
          ? operation.summary.trim()
          : typeof operation.operationId === 'string' &&
              operation.operationId.trim()
            ? operation.operationId.trim()
            : `${method} ${pathKey}`

      const normalizedPath = pathKey.startsWith('/') ? pathKey : `/${pathKey}`
      const targetUrl =
        environments.length > 0
          ? `{{baseUrl}}${normalizedPath}`
          : `${baseUrl}${normalizedPath}`

      requests.push({
        id: createId('req'),
        collectionId: colId,
        folderId,
        name: summary,
        description:
          typeof operation.description === 'string'
            ? operation.description
            : '',
        method,
        url: targetUrl,
        params,
        headers,
        bodyType,
        body,
        auth: { type: 'none' },
        order: reqOrder++,
        createdAt: now,
        updatedAt: now,
      })
    }
  }

  return {
    format,
    sourceName,
    collections: [collection],
    folders,
    requests,
    environments,
    duplicates: [],
    warnings,
    errors: [],
  }
}

// ---------------------------------------------------------------------------
// Rivet Native Collection Format Parser
// ---------------------------------------------------------------------------

function parseRivetBundle(
  doc: Record<string, unknown>,
  sourceName: string,
): ImportPreview {
  const warnings: string[] = []
  const now = Date.now()

  const rawCollections = Array.isArray(doc.collections) ? doc.collections : []
  const rawFolders = Array.isArray(doc.folders) ? doc.folders : []
  const rawRequests = Array.isArray(doc.requests) ? doc.requests : []
  const rawEnvs = Array.isArray(doc.environments) ? doc.environments : []

  const collections: ApiCollection[] = rawCollections
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c) => ({
      id: typeof c.id === 'string' ? c.id : createId('col'),
      name:
        typeof c.name === 'string' && c.name.trim()
          ? c.name.trim()
          : 'Imported Collection',
      description: typeof c.description === 'string' ? c.description : '',
      color: typeof c.color === 'string' ? c.color : undefined,
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : now,
      updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : now,
    }))

  const folders: CollectionFolder[] = rawFolders
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f, idx) => ({
      id: typeof f.id === 'string' ? f.id : createId('fld'),
      collectionId: typeof f.collectionId === 'string' ? f.collectionId : '',
      parentId: typeof f.parentId === 'string' ? f.parentId : null,
      name:
        typeof f.name === 'string' && f.name.trim() ? f.name.trim() : 'Folder',
      description:
        typeof f.description === 'string' ? f.description : undefined,
      order: typeof f.order === 'number' ? f.order : idx,
      createdAt: typeof f.createdAt === 'number' ? f.createdAt : now,
      updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : now,
    }))

  const requests: SavedRequest[] = rawRequests
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r, idx) => ({
      id: typeof r.id === 'string' ? r.id : createId('req'),
      collectionId: typeof r.collectionId === 'string' ? r.collectionId : '',
      folderId: typeof r.folderId === 'string' ? r.folderId : null,
      name:
        typeof r.name === 'string' && r.name.trim()
          ? r.name.trim()
          : 'Untitled Request',
      description: typeof r.description === 'string' ? r.description : '',
      method: normalizeMethod(r.method, warnings),
      url: typeof r.url === 'string' ? r.url : '',
      params: Array.isArray(r.params) ? (r.params as KeyValuePair[]) : [],
      headers: Array.isArray(r.headers) ? (r.headers as KeyValuePair[]) : [],
      bodyType:
        r.bodyType === 'json' || r.bodyType === 'text' ? r.bodyType : 'none',
      body: typeof r.body === 'string' ? r.body : '',
      auth:
        r.auth && typeof r.auth === 'object'
          ? (r.auth as AuthConfig)
          : { type: 'none' },
      timeoutMs: typeof r.timeoutMs === 'number' ? r.timeoutMs : undefined,
      order: typeof r.order === 'number' ? r.order : idx,
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : now,
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : now,
    }))

  const environments: CollectionEnvironment[] = rawEnvs
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
    .map((e) => ({
      id: typeof e.id === 'string' ? e.id : createId('env'),
      name:
        typeof e.name === 'string' && e.name.trim()
          ? e.name.trim()
          : 'Environment',
      variables: Array.isArray(e.variables) ? e.variables : [],
      createdAt: typeof e.createdAt === 'number' ? e.createdAt : now,
      updatedAt: typeof e.updatedAt === 'number' ? e.updatedAt : now,
    }))

  return {
    format: 'rivet',
    sourceName,
    collections,
    folders,
    requests,
    environments,
    duplicates: [],
    warnings,
    errors: collections.length === 0 ? ['No collections found in Rivet bundle.'] : [],
  }
}

// ---------------------------------------------------------------------------
// Unified Import Entrypoint
// ---------------------------------------------------------------------------

export function parseImportInput(
  rawText: string,
  sourceName: string,
  existing?: CollectionsWorkspaceData,
): ImportPreview {
  const byteLength = new TextEncoder().encode(rawText).length
  if (byteLength > MAX_IMPORT_BYTES) {
    return {
      format: 'rivet',
      sourceName,
      collections: [],
      folders: [],
      requests: [],
      environments: [],
      duplicates: [],
      warnings: [],
      errors: [
        `Import exceeds the ${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB safety limit.`,
      ],
    }
  }

  const trimmed = rawText.trim()
  if (!trimmed) {
    return {
      format: 'rivet',
      sourceName,
      collections: [],
      folders: [],
      requests: [],
      environments: [],
      duplicates: [],
      warnings: [],
      errors: ['Import input is empty.'],
    }
  }

  let preview: ImportPreview

  if (/^curl\s+/i.test(trimmed)) {
    preview = parseCurlCommand(trimmed, sourceName)
  } else if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          format: 'rivet',
          sourceName,
          collections: [],
          folders: [],
          requests: [],
          environments: [],
          duplicates: [],
          warnings: [],
          errors: ['JSON root must be an object.'],
        }
      }
      const doc = parsed as Record<string, unknown>
      if (doc.format === 'rivet-collections') {
        preview = parseRivetBundle(doc, sourceName)
      } else if (
        typeof doc.openapi === 'string' &&
        doc.openapi.startsWith('3.')
      ) {
        preview = parseOpenApiDocument(doc, 'openapi_json', sourceName)
      } else if (doc.info && doc.item) {
        preview = parsePostmanCollection(doc, sourceName)
      } else {
        return {
          format: 'rivet',
          sourceName,
          collections: [],
          folders: [],
          requests: [],
          environments: [],
          duplicates: [],
          warnings: [],
          errors: [
            'Unrecognized JSON format. Supported: Rivet Collection JSON, Postman Collection v2.1, or OpenAPI 3.x JSON.',
          ],
        }
      }
    } catch (err) {
      return {
        format: 'rivet',
        sourceName,
        collections: [],
        folders: [],
        requests: [],
        environments: [],
        duplicates: [],
        warnings: [],
        errors: [
          `Invalid JSON: ${err instanceof Error ? err.message : 'Parse error'}`,
        ],
      }
    }
  } else {
    // Attempt OpenAPI 3.x YAML
    try {
      const parsed = parseSimpleYaml(trimmed)
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        typeof (parsed as Record<string, unknown>).openapi === 'string' &&
        String((parsed as Record<string, unknown>).openapi).startsWith('3.')
      ) {
        preview = parseOpenApiDocument(
          parsed as Record<string, unknown>,
          'openapi_yaml',
          sourceName,
        )
      } else {
        return {
          format: 'openapi_yaml',
          sourceName,
          collections: [],
          folders: [],
          requests: [],
          environments: [],
          duplicates: [],
          warnings: [],
          errors: [
            'Unrecognized input. Paste a cURL command, Postman v2.1 JSON, OpenAPI 3.x JSON/YAML, or Rivet JSON.',
          ],
        }
      }
    } catch (err) {
      return {
        format: 'openapi_yaml',
        sourceName,
        collections: [],
        folders: [],
        requests: [],
        environments: [],
        duplicates: [],
        warnings: [],
        errors: [
          `YAML parse failed: ${err instanceof Error ? err.message : 'Invalid YAML'}`,
        ],
      }
    }
  }

  // Detect duplicate collection / request names against existing workspace
  if (existing) {
    const dupNames = new Set<string>()
    for (const col of preview.collections) {
      if (
        existing.collections.some(
          (c) => c.name.toLowerCase() === col.name.toLowerCase(),
        )
      ) {
        dupNames.add(`Collection: ${col.name}`)
      }
    }
    for (const req of preview.requests) {
      if (
        existing.requests.some(
          (r) =>
            r.name.toLowerCase() === req.name.toLowerCase() &&
            r.method === req.method,
        )
      ) {
        dupNames.add(`${req.method} ${req.name}`)
      }
    }
    preview.duplicates = Array.from(dupNames)
  }

  return preview
}
