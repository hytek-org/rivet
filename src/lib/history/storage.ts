import type { HistoryItem } from './types.ts'
import type { HttpRequestConfig, HttpResponse, HttpError } from '../http/types.ts'

const STORAGE_KEY = 'rivet_request_history'
const MAX_HISTORY_ITEMS = 50
const VALID_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
const VALID_BODY_TYPES = new Set(['none', 'json', 'text'])
const SENSITIVE_HEADER_NAMES = new Set([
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
  'x-csrf-token',
  'x-xsrf-token',
])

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
    Array.isArray(candidate.params) &&
    Array.isArray(candidate.headers)
  )
}

/**
 * Loads request history from localStorage safely with runtime validation.
 */
export function getHistory(): HistoryItem[] {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.filter(isValidHistoryItem)
  } catch (err) {
    console.warn('Failed to parse Rivet history from localStorage:', err)
    return []
  }
}

/**
 * Finds a single history item by its id.
 */
export function getHistoryItemById(id: string): HistoryItem | undefined {
  return getHistory().find((item) => item.id === id)
}

/**
 * Sanitizes headers by stripping sensitive authentication and cookie headers.
 */
export function sanitizeHistoryHeaders(
  headers: HttpRequestConfig['headers'],
): HttpRequestConfig['headers'] {
  return headers
    .filter((h) => !SENSITIVE_HEADER_NAMES.has(h.key.trim().toLowerCase()))
    .map((h) => ({ ...h }))
}

/**
 * Saves a completed request into history. Never saves secrets or tokens.
 */
export function recordRequestHistory(
  config: HttpRequestConfig,
  result?: { response?: HttpResponse; error?: HttpError },
): HistoryItem {
  const current = getHistory()

  const safeHeaders = sanitizeHistoryHeaders(config.headers)

  // Status is only recorded if a genuine response was returned
  const status = result?.response?.status
  const statusText = result?.response?.statusText
  const durationMs = result?.response?.durationMs ?? result?.error?.durationMs
  const error = result?.error?.message

  const item: HistoryItem = {
    id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    method: config.method,
    url: config.url,
    status,
    statusText,
    durationMs,
    error,
    params: config.params.map((p) => ({ ...p })),
    headers: safeHeaders,
    bodyType: config.bodyType,
    body:
      config.method === 'GET' || config.method === 'DELETE'
        ? undefined
        : config.body,
  }

  const updated = [item, ...current.filter((h) => h.id !== item.id)].slice(
    0,
    MAX_HISTORY_ITEMS,
  )

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (err) {
    console.warn('Failed to save Rivet history to localStorage:', err)
  }

  return item
}

/**
 * Clears all saved request history.
 */
export function clearHistory(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch (err) {
    console.warn('Failed to clear Rivet history:', err)
  }
}

/**
 * Deletes a single history item by id.
 */
export function deleteHistoryItem(id: string): void {
  const current = getHistory()
  const updated = current.filter((item) => item.id !== id)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (err) {
    console.warn('Failed to update Rivet history:', err)
  }
}
