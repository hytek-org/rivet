import type {
  HttpRequestConfig,
  HttpExecutionResult,
  HttpResponse,
  KeyValuePair,
} from './types.ts'
import { classifyFetchError } from './errors.ts'
import { isRestrictedHeader } from './restrictedHeaders.ts'

export const DEFAULT_TIMEOUT_MS = 30_000

const NO_BODY_STATUS_CODES = new Set([204, 205, 304])

/**
 * Validates whether a string can be parsed as an absolute HTTP/HTTPS URL.
 */
export function isValidUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false
  const trimmed = rawUrl.trim()
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Builds the effective target URL from a base URL and query parameter pairs.
 * - If `params` contains rows, enabled rows with non-empty keys are serialized via URLSearchParams
 *   (preserving duplicates and encoding special characters).
 * - If `params` is empty, any existing query string on `baseUrl` is preserved untouched.
 */
export function buildEffectiveUrl(
  baseUrl: string,
  params: KeyValuePair[],
): { url: string; error?: string } {
  const trimmed = baseUrl.trim()
  if (!trimmed) {
    return { url: '', error: 'Request URL cannot be empty' }
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return {
      url: trimmed,
      error: 'Invalid URL format (must include http:// or https://)',
    }
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      url: trimmed,
      error: 'Only http:// and https:// URLs are supported',
    }
  }

  if (params.length > 0) {
    const enabledParams = params.filter(
      (p) => p.enabled && p.key.trim().length > 0,
    )
    const searchParams = new URLSearchParams()
    for (const item of enabledParams) {
      searchParams.append(item.key.trim(), item.value)
    }
    const paramString = searchParams.toString()
    parsed.search = paramString ? `?${paramString}` : ''
  }

  return { url: parsed.toString() }
}

/**
 * Parses query parameters from a URL into an array of KeyValuePair objects.
 */
export function parseQueryParamsFromUrl(urlString: string): KeyValuePair[] {
  try {
    const parsed = new URL(urlString.trim())
    const results: KeyValuePair[] = []
    let index = 0
    parsed.searchParams.forEach((value, key) => {
      results.push({
        id: `param-${index}-${Math.random().toString(36).slice(2, 7)}`,
        key,
        value,
        enabled: true,
      })
      index += 1
    })
    return results
  } catch {
    return []
  }
}

/**
 * Encodes a UTF-8 string into Base64 reliably (handles non-Latin1 characters).
 */
export function encodeBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

/**
 * Builds the Authorization header value for Bearer or Basic authentication.
 */
export function buildAuthHeader(
  auth: HttpRequestConfig['auth'],
): string | null {
  if (auth.type === 'bearer') {
    const token = auth.token.trim()
    return token ? `Bearer ${token}` : null
  }
  if (auth.type === 'basic') {
    return `Basic ${encodeBase64Utf8(`${auth.username}:${auth.password}`)}`
  }
  return null
}

export interface JsonValidationResult {
  valid: boolean
  empty?: boolean
  error?: string
  line?: number
  column?: number
}

/**
 * Validates JSON syntax and extracts line/column information when available.
 */
export function validateJsonBody(raw: string): JsonValidationResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { valid: true, empty: true }
  }
  try {
    JSON.parse(trimmed)
    return { valid: true }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Invalid JSON format'
    const positionMatch = /position\s+(\d+)/i.exec(message)
    if (positionMatch) {
      const pos = Number(positionMatch[1])
      if (Number.isFinite(pos) && pos >= 0) {
        const upToPos = trimmed.slice(0, pos)
        const lines = upToPos.split('\n')
        return {
          valid: false,
          error: message,
          line: lines.length,
          column: lines[lines.length - 1].length + 1,
        }
      }
    }
    return { valid: false, error: message }
  }
}

function isJsonContentType(contentType: string): boolean {
  const normalized = contentType.toLowerCase()
  return (
    normalized.includes('application/json') ||
    normalized.includes('+json')
  )
}

function isBinaryContentType(contentType: string): boolean {
  const normalized = contentType.toLowerCase().split(';')[0].trim()
  if (!normalized) return false
  return (
    normalized.startsWith('image/') ||
    normalized.startsWith('audio/') ||
    normalized.startsWith('video/') ||
    normalized.startsWith('font/') ||
    normalized === 'application/octet-stream' ||
    normalized === 'application/pdf' ||
    normalized === 'application/zip' ||
    normalized === 'application/gzip' ||
    normalized === 'application/wasm'
  )
}

/**
 * Executes a genuine HTTP request using the browser's Fetch API and measures metrics.
 * Does NOT fabricate mock data or simulate responses.
 */
export async function executeHttpRequest(
  config: HttpRequestConfig,
  signal?: AbortSignal,
): Promise<HttpExecutionResult> {
  const urlBuildResult = buildEffectiveUrl(config.url, config.params)
  if (urlBuildResult.error || !urlBuildResult.url) {
    return {
      error: {
        kind: 'invalid_url',
        message: urlBuildResult.error || 'Invalid URL provided',
        details:
          'Check that the URL begins with http:// or https:// and has a valid hostname.',
        timestamp: Date.now(),
        requestUrl: config.url,
        requestMethod: config.method,
      },
    }
  }

  const targetUrl = urlBuildResult.url
  const headers = new Headers()

  // 1. Add custom enabled non-restricted headers
  for (const header of config.headers) {
    const key = header.key.trim()
    if (!header.enabled || key.length === 0) continue
    if (isRestrictedHeader(key)) continue
    try {
      headers.append(key, header.value)
    } catch {
      return {
        error: {
          kind: 'invalid_header',
          message: `Invalid header: "${key}"`,
          details:
            'Header names and values must contain valid HTTP header characters (ISO-8859-1 / token characters).',
          timestamp: Date.now(),
          requestUrl: targetUrl,
          requestMethod: config.method,
        },
      }
    }
  }

  // 2. Apply Authentication header (overrides any manual Authorization header)
  const authHeader = buildAuthHeader(config.auth)
  if (authHeader) {
    headers.set('Authorization', authHeader)
  }

  // 3. Prepare body and method without silently mutating raw payloads
  let requestBody: string | undefined = undefined
  const supportsBody = ['POST', 'PUT', 'PATCH'].includes(config.method)

  if (supportsBody && config.bodyType !== 'none') {
    if (config.body.trim().length > 0) {
      requestBody = config.body
      if (config.bodyType === 'json' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json; charset=utf-8')
      }
    }
  }

  // 4. Combine caller abort signal with request timeout
  const timeoutMs =
    typeof config.timeoutMs === 'number' && config.timeoutMs > 0
      ? config.timeoutMs
      : DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  let timedOut = false

  const onExternalAbort = () => {
    controller.abort(signal?.reason)
  }

  if (signal) {
    if (signal.aborted) {
      return {
        error: {
          kind: 'abort',
          message: 'Request was cancelled',
          details: 'The request was cancelled before it was sent.',
          durationMs: 0,
          timestamp: Date.now(),
          requestUrl: targetUrl,
          requestMethod: config.method,
        },
      }
    }
    signal.addEventListener('abort', onExternalAbort, { once: true })
  }

  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const startTime = performance.now()

  try {
    const response = await fetch(targetUrl, {
      method: config.method,
      headers,
      body: requestBody,
      signal: controller.signal,
      cache: 'no-cache',
    })

    const durationMs = Math.round(performance.now() - startTime)

    // Extract exposed response headers into a plain record
    const responseHeaders: Record<string, string> = {}
    response.headers.forEach((value, name) => {
      responseHeaders[name] = value
    })

    const contentType = response.headers.get('content-type') || ''
    const contentLengthHeader = response.headers.get('content-length')
    const parsedContentLength = contentLengthHeader
      ? Number(contentLengthHeader)
      : NaN

    let rawBody = ''
    let parsedData: unknown | null = null
    let isJson = false
    let isBinary = false
    let jsonParseError: string | undefined
    let sizeBytes = 0
    let sizeSource: HttpResponse['sizeSource'] = 'decoded'

    if (NO_BODY_STATUS_CODES.has(response.status)) {
      sizeBytes = 0
      sizeSource = 'empty'
    } else if (isBinaryContentType(contentType)) {
      const buffer = await response.arrayBuffer()
      isBinary = true
      sizeBytes = buffer.byteLength
      sizeSource = 'binary'
      rawBody = `[Binary payload — ${contentType || 'application/octet-stream'}, ${buffer.byteLength.toLocaleString()} bytes]`
    } else {
      rawBody = await response.text()
      if (rawBody.length === 0) {
        sizeBytes = 0
        sizeSource = 'empty'
      } else {
        sizeBytes = new TextEncoder().encode(rawBody).length
        sizeSource =
          Number.isFinite(parsedContentLength) && parsedContentLength > 0
            ? 'decoded'
            : 'decoded'
      }

      if (rawBody.trim().length > 0) {
        try {
          parsedData = JSON.parse(rawBody)
          isJson = true
        } catch (parseErr) {
          isJson = false
          if (isJsonContentType(contentType)) {
            jsonParseError =
              parseErr instanceof Error
                ? parseErr.message
                : 'Response body is not valid JSON'
          }
        }
      }
    }

    const httpResponse: HttpResponse = {
      status: response.status,
      statusText:
        response.statusText || (response.ok ? 'OK' : 'HTTP Error'),
      headers: responseHeaders,
      rawBody,
      data: parsedData,
      isJson,
      isBinary,
      jsonParseError,
      contentType,
      sizeBytes,
      sizeSource,
      durationMs,
      timestamp: Date.now(),
      requestUrl: targetUrl,
      requestMethod: config.method,
    }

    return { response: httpResponse }
  } catch (err) {
    const durationMs = Math.round(performance.now() - startTime)
    const classifiedError = classifyFetchError(
      err,
      durationMs,
      targetUrl,
      config.method,
      { timedOut, timeoutMs },
    )
    return { error: classifiedError }
  } finally {
    clearTimeout(timeoutId)
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort)
    }
  }
}
