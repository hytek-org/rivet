import type { HistoryItem } from './types.ts'
import type { HttpRequestConfig, HttpResponse, HttpError, KeyValuePair } from '../http/types.ts'

const STORAGE_KEY = 'rivet_request_history'
const MAX_HISTORY_ITEMS = 50
const VALID_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
const VALID_BODY_TYPES = new Set(['none', 'json', 'text'])

const SENSITIVE_NAME_PATTERN = /authorization|token|secret|password|passwd|api[_-]?key|access[_-]?key|client[_-]?secret|credential|cookie|session|jwt|private[_-]?key/i

function isSensitiveName(value: string): boolean {
  const normalized = value.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
  return SENSITIVE_NAME_PATTERN.test(normalized)
}

function isValidPair(value: unknown): value is KeyValuePair {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.key === 'string' &&
    typeof candidate.value === 'string' &&
    typeof candidate.enabled === 'boolean'
  )
}

function isValidHistoryItem(value: unknown): value is HistoryItem {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.url === 'string' &&
    candidate.url.length > 0 &&
    typeof candidate.method === 'string' &&
    VALID_METHODS.has(candidate.method) &&
    typeof candidate.bodyType === 'string' &&
    VALID_BODY_TYPES.has(candidate.bodyType) &&
    typeof candidate.timestamp === 'number' &&
    Number.isFinite(candidate.timestamp) &&
    (candidate.status === undefined || typeof candidate.status === 'number') &&
    (candidate.statusText === undefined || typeof candidate.statusText === 'string') &&
    (candidate.durationMs === undefined || (typeof candidate.durationMs === 'number' && Number.isFinite(candidate.durationMs))) &&
    (candidate.error === undefined || typeof candidate.error === 'string') &&
    Array.isArray(candidate.params) &&
    Array.isArray(candidate.headers) &&
    candidate.params.every(isValidPair) &&
    candidate.headers.every(isValidPair) &&
    (candidate.body === undefined || typeof candidate.body === 'string')
  )
}

/** Detects URL components that should not be copied into browser navigation state. */
export function hasSensitiveUrlInformation(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl)
    if (url.username || url.password) return true
    if ([...url.searchParams.keys()].some(isSensitiveName)) return true

    const fragment = url.hash.slice(1)
    const fragmentQuery = fragment.includes('?')
      ? fragment.slice(fragment.indexOf('?') + 1)
      : fragment
    return [...new URLSearchParams(fragmentQuery).keys()].some(isSensitiveName)
  } catch {
    return false
  }
}

function redactRawSecretPairs(value: string): string {
  return value.replace(/([?&#])([^=&#]+)=([^&#]*)/g, (match, separator: string, rawKey: string) => {
    let key = rawKey
    try {
      key = decodeURIComponent(rawKey.replace(/\+/g, ' '))
    } catch {
      // Keep the raw key if its percent-encoding is malformed.
    }
    return isSensitiveName(key) ? `${separator}${rawKey}=[redacted]` : match
  })
}

/** Removes URL user information and redacts secret-looking query parameter values. */
export function sanitizeHistoryUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl)
    url.username = ''
    url.password = ''
    // Rebuild instead of using URLSearchParams.set(): set() collapses duplicate
    // keys, which are valid and meaningful in many APIs.
    const safeSearchEntries = [...url.searchParams.entries()].map(([key, value]) => [
      key,
      isSensitiveName(key) ? '[redacted]' : value,
    ] as const)
    url.search = ''
    for (const [key, value] of safeSearchEntries) {
      url.searchParams.append(key, value)
    }

    // OAuth fragments may be a plain query or a route followed by a query.
    // Preserve the route prefix while redacting every sensitive pair.
    const rawFragment = url.hash.slice(1)
    const fragmentQueryIndex = rawFragment.indexOf('?')
    const fragmentQuery =
      fragmentQueryIndex >= 0
        ? rawFragment.slice(fragmentQueryIndex + 1)
        : rawFragment
    if (fragmentQuery.includes('=')) {
      const hash = new URLSearchParams(fragmentQuery)
      const safeHashEntries = [...hash.entries()].map(([key, value]) => [
        key,
        isSensitiveName(key) ? '[redacted]' : value,
      ] as const)
      if (safeHashEntries.some(([key]) => isSensitiveName(key))) {
        const safeHash = new URLSearchParams()
        for (const [key, value] of safeHashEntries) safeHash.append(key, value)
        const fragmentPrefix =
          fragmentQueryIndex >= 0
            ? rawFragment.slice(0, fragmentQueryIndex + 1)
            : ''
        url.hash = `${fragmentPrefix}${safeHash.toString()}`
      }
    }
    return url.toString()
  } catch {
    // Keep invalid URLs inspectable without retaining obvious user information
    // or secret-like query and fragment values.
    const withoutUserInfo = rawUrl.replace(/(https?:\/\/)[^/@\s]*@/i, '$1[redacted]@')
    return redactRawSecretPairs(withoutUserInfo)
  }
}

/** Strips common credential headers and any header name that looks secret-bearing. */
export function sanitizeHistoryHeaders(
  headers: HttpRequestConfig['headers'],
): HttpRequestConfig['headers'] {
  return headers
    .filter((header) => !isSensitiveName(header.key.trim()))
    .map((header) => ({ ...header }))
}

function sanitizeHistoryParams(params: KeyValuePair[]): KeyValuePair[] {
  return params.map((param) => ({
    ...param,
    value: isSensitiveName(param.key.trim()) ? '[redacted]' : param.value,
  }))
}

function sanitizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeJsonValue)
  if (!value || typeof value !== 'object') return value

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, nested]) => [
      key,
      isSensitiveName(key) ? '[redacted]' : sanitizeJsonValue(nested),
    ]),
  )
}

/**
 * JSON bodies are retained with secret-like properties redacted. Arbitrary
 * text bodies are omitted because Rivet cannot safely identify secrets in
 * unstructured text without changing the payload semantics.
 */
function sanitizeHistoryBody(
  body: string | undefined,
  bodyType: HistoryItem['bodyType'],
): string | undefined {
  if (!body || bodyType !== 'json') return undefined
  try {
    return JSON.stringify(sanitizeJsonValue(JSON.parse(body)), null, 2)
  } catch {
    return undefined
  }
}

function sanitizeHistoryItem(item: HistoryItem): HistoryItem {
  return {
    ...item,
    url: sanitizeHistoryUrl(item.url),
    params: sanitizeHistoryParams(item.params),
    headers: sanitizeHistoryHeaders(item.headers),
    body: sanitizeHistoryBody(item.body, item.bodyType),
    error: item.error ? 'Request failed' : undefined,
  }
}

/**
 * Loads request history from localStorage safely with runtime validation.
 * Entries written by older versions are sanitized before they are returned,
 * then rewritten to remove secrets that may have been stored previously.
 */
export function getHistory(): HistoryItem[] {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const safeItems = parsed
      .filter(isValidHistoryItem)
      .slice(0, MAX_HISTORY_ITEMS)
      .map(sanitizeHistoryItem)
    const safeJson = JSON.stringify(safeItems)
    if (safeJson !== JSON.stringify(parsed)) {
      try {
        window.localStorage.setItem(STORAGE_KEY, safeJson)
      } catch (storageError) {
        console.warn('Failed to persist sanitized Rivet history:', storageError)
      }
    }
    return safeItems
  } catch (err) {
    console.warn('Failed to read Rivet history from localStorage:', err)
    return []
  }
}

/** Finds a single history item by its id. */
export function getHistoryItemById(id: string): HistoryItem | undefined {
  return getHistory().find((item) => item.id === id)
}

/** Saves a completed request without persisting authentication secrets. */
export function recordRequestHistory(
  config: HttpRequestConfig,
  result?: { response?: HttpResponse; error?: HttpError },
): HistoryItem {
  const current = getHistory()
  const durationMs = result?.response?.durationMs ?? result?.error?.durationMs
  const safeBody = sanitizeHistoryBody(config.body, config.bodyType)

  const item: HistoryItem = sanitizeHistoryItem({
    id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    method: config.method,
    url: config.url,
    status: result?.response?.status,
    statusText: result?.response?.statusText,
    durationMs,
    // Detailed errors stay in the live response panel. A history entry only
    // needs a failure marker; arbitrary exception text may contain secrets.
    error: result?.error ? 'Request failed' : undefined,
    params: config.params.map((param) => ({ ...param })),
    headers: config.headers.map((header) => ({ ...header })),
    bodyType: config.bodyType,
    body: config.method === 'GET' || config.method === 'DELETE' ? undefined : safeBody,
  })

  const updated = [item, ...current.filter((entry) => entry.id !== item.id)].slice(0, MAX_HISTORY_ITEMS)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (err) {
    console.warn('Failed to save Rivet history to localStorage:', err)
  }
  return item
}

/** Clears all saved request history. */
export function clearHistory(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch (err) {
    console.warn('Failed to clear Rivet history:', err)
  }
}

/** Deletes a single history item by id. */
export function deleteHistoryItem(id: string): void {
  const updated = getHistory().filter((item) => item.id !== id)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (err) {
    console.warn('Failed to update Rivet history:', err)
  }
}
