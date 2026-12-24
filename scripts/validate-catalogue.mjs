import { readFile } from 'node:fs/promises'

const registryPath = new URL('../src/lib/catalogue/registry.json', import.meta.url)
const raw = await readFile(registryPath, 'utf8')
let entries

try {
  entries = JSON.parse(raw)
} catch (error) {
  console.error(`Catalogue is not valid JSON: ${error instanceof Error ? error.message : error}`)
  process.exit(1)
}

const categories = new Set(['development', 'weather', 'social', 'commerce', 'reference'])
const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
const authTypes = new Set(['none', 'api-key', 'bearer', 'basic', 'unknown'])
const corsStates = new Set(['unknown', 'browser-tested'])
const allowedFields = new Set(['id', 'name', 'category', 'method', 'url', 'description', 'tags', 'auth', 'websiteUrl', 'docsUrl', 'sampleParams', 'sampleBody', 'corsSupport', 'verification'])
const sensitiveKeyPattern = /authorization|token|secret|password|passwd|api[_-]?key|credential|cookie|session|jwt|private[_-]?key/i
const ids = new Set()
const requests = new Set()
const errors = []
const isHttpsUrl = (value) => {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

if (!Array.isArray(entries)) errors.push('The registry root must be an array.')

for (const [index, entry] of (Array.isArray(entries) ? entries : []).entries()) {
  const label = `Entry ${index + 1}${entry?.id ? ` (${entry.id})` : ''}`
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    errors.push(`${label}: expected an object.`)
    continue
  }

  for (const field of ['id', 'name', 'category', 'method', 'url', 'description', 'tags', 'auth', 'corsSupport', 'verification']) {
    if (!(field in entry)) errors.push(`${label}: missing required field "${field}".`)
  }
  for (const field of Object.keys(entry)) {
    if (!allowedFields.has(field)) errors.push(`${label}: unsupported field "${field}".`)
  }

  if (typeof entry.id !== 'string' || entry.id.length < 3 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id)) {
    errors.push(`${label}: id must be lowercase kebab-case.`)
  } else if (ids.has(entry.id)) {
    errors.push(`${label}: duplicate id "${entry.id}".`)
  } else ids.add(entry.id)

  if (typeof entry.name !== 'string' || entry.name.trim().length < 2 || entry.name.length > 80) errors.push(`${label}: name must be 2–80 characters.`)
  if (!categories.has(entry.category)) errors.push(`${label}: category is not supported.`)
  if (!methods.has(entry.method)) errors.push(`${label}: method is not supported.`)
  if (!isHttpsUrl(entry.url)) errors.push(`${label}: url must be a valid HTTPS URL without embedded credentials.`)
  if (typeof entry.description !== 'string' || entry.description.trim().length < 20 || entry.description.length > 240) errors.push(`${label}: description must be 20–240 characters.`)
  if (!Array.isArray(entry.tags) || entry.tags.length === 0 || entry.tags.some((tag) => typeof tag !== 'string' || !tag.trim() || tag.length > 24)) errors.push(`${label}: tags must be non-empty strings up to 24 characters.`)
  if (Array.isArray(entry.tags) && new Set(entry.tags).size !== entry.tags.length) errors.push(`${label}: tags must not contain duplicates.`)
  if (!authTypes.has(entry.auth)) errors.push(`${label}: auth must be one of ${[...authTypes].join(', ')}.`)
  if (!corsStates.has(entry.corsSupport)) errors.push(`${label}: corsSupport must be unknown or browser-tested.`)
  if (!entry.verification || typeof entry.verification !== 'object' || !['not-checked', 'browser-tested'].includes(entry.verification.status)) {
    errors.push(`${label}: verification status is invalid.`)
  } else {
    if (Object.keys(entry.verification).some((key) => !['status', 'checkedAt', 'note'].includes(key))) {
      errors.push(`${label}: verification contains an unsupported field.`)
    }
    if (entry.verification.checkedAt !== undefined) {
      const checkedAt = entry.verification.checkedAt
      if (typeof checkedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(checkedAt) || !Number.isFinite(Date.parse(checkedAt))) {
        errors.push(`${label}: verification.checkedAt must be a valid ISO date-time.`)
      }
    }
    if (entry.verification.note !== undefined && (typeof entry.verification.note !== 'string' || entry.verification.note.length > 240)) {
      errors.push(`${label}: verification.note must be a string up to 240 characters.`)
    }
  }
  if (entry.corsSupport === 'browser-tested' && (!entry.verification?.checkedAt || !entry.verification?.note?.trim() || entry.verification.status !== 'browser-tested')) errors.push(`${label}: browser-tested CORS requires a date, verification note, and browser-tested verification status.`)
  if (entry.corsSupport === 'unknown' && entry.verification?.status === 'browser-tested') errors.push(`${label}: verification status and corsSupport must agree.`)

  for (const field of ['websiteUrl', 'docsUrl']) {
    if (entry[field] !== undefined && !isHttpsUrl(entry[field])) errors.push(`${label}: ${field} must be a valid HTTPS URL.`)
  }

  if (entry.sampleParams !== undefined && (!Array.isArray(entry.sampleParams) || entry.sampleParams.some((param) => !param || typeof param.key !== 'string' || typeof param.value !== 'string' || typeof param.enabled !== 'boolean' || Object.keys(param).some((key) => !['key', 'value', 'enabled'].includes(key))))) {
    errors.push(`${label}: sampleParams must contain only key, value, and enabled fields.`)
  }
  if (Array.isArray(entry.sampleParams) && entry.sampleParams.some((param) => sensitiveKeyPattern.test(param.key))) errors.push(`${label}: sampleParams contains a secret-like parameter name; do not contribute credentials.`)
  if (entry.sampleBody !== undefined && (typeof entry.sampleBody !== 'string' || entry.sampleBody.length > 20000)) errors.push(`${label}: sampleBody must be a string no longer than 20,000 characters.`)
  if (entry.sampleBody && entry.method === 'GET') errors.push(`${label}: GET entries must not include a sampleBody.`)
  if (typeof entry.sampleBody === 'string') {
    try {
      const body = JSON.parse(entry.sampleBody)
      const hasSecretKey = (value) => {
        if (Array.isArray(value)) return value.some(hasSecretKey)
        if (!value || typeof value !== 'object') return false
        return Object.entries(value).some(([key, nested]) => sensitiveKeyPattern.test(key) || hasSecretKey(nested))
      }
      if (hasSecretKey(body)) errors.push(`${label}: sampleBody contains a secret-like field name.`)
    } catch {
      errors.push(`${label}: sampleBody must be valid JSON.`)
    }
  }

  if (typeof entry.url === 'string' && methods.has(entry.method)) {
    try {
      const url = new URL(entry.url)
      if ([...url.searchParams.keys()].some((key) => sensitiveKeyPattern.test(key))) errors.push(`${label}: url includes a secret-like query parameter name.`)
    } catch {}
    let normalized = entry.url
    try {
      const parsed = new URL(entry.url)
      parsed.hash = ''
      normalized = `${entry.method} ${parsed.toString()}`
    } catch {}
    if (requests.has(normalized)) errors.push(`${label}: duplicate method and URL (${normalized}).`)
    else requests.add(normalized)
  }
}

if (errors.length) {
  console.error(`Catalogue validation failed with ${errors.length} issue(s):\n- ${errors.join('\n- ')}`)
  process.exit(1)
}

console.log(`Catalogue valid: ${entries.length} endpoint entries; IDs and method/URL pairs are unique.`)
