import type { HttpError, HttpErrorKind, HttpMethod } from './types.ts'

export function classifyFetchError(
  error: unknown,
  durationMs: number,
  requestUrl?: string,
  requestMethod?: HttpMethod,
  options?: { timedOut?: boolean; timeoutMs?: number },
): HttpError {
  const timestamp = Date.now()

  if (options?.timedOut) {
    const seconds = options.timeoutMs
      ? Math.round(options.timeoutMs / 1000)
      : undefined
    return {
      kind: 'timeout',
      message: seconds
        ? `Request timed out after ${seconds}s`
        : 'Request timed out',
      details:
        'The remote server did not complete a response before the configured timeout expired.',
      durationMs,
      timestamp,
      requestUrl,
      requestMethod,
    }
  }

  if (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  ) {
    return {
      kind: 'abort',
      message: 'Request was cancelled',
      details:
        'The in-flight HTTP request was deliberately cancelled before completion.',
      durationMs,
      timestamp,
      requestUrl,
      requestMethod,
    }
  }

  if (
    (error instanceof DOMException && error.name === 'TimeoutError') ||
    (error instanceof Error && error.name === 'TimeoutError')
  ) {
    return {
      kind: 'timeout',
      message: 'Request timed out',
      details:
        'The browser aborted the request because it exceeded the timeout limit.',
      durationMs,
      timestamp,
      requestUrl,
      requestMethod,
    }
  }

  if (error instanceof TypeError) {
    const rawMsg = error.message || ''
    const lowerMsg = rawMsg.toLowerCase()

    // Offline check (explicit false check because navigator.onLine may be undefined in non-browser runtimes)
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        kind: 'network',
        message: 'No internet connection',
        details:
          'The browser appears to be offline. Verify your network connectivity and try again.',
        durationMs,
        timestamp,
        requestUrl,
        requestMethod,
      }
    }

    // Browser Fetch rejections do not expose whether the underlying cause was CORS, DNS, TLS, or network.
    if (
      lowerMsg.includes('failed to fetch') ||
      lowerMsg.includes('networkerror') ||
      lowerMsg.includes('load failed')
    ) {
      const isMixedContent =
        typeof window !== 'undefined' &&
        window.location.protocol === 'https:' &&
        Boolean(requestUrl?.toLowerCase().startsWith('http://'))

      if (isMixedContent) {
        return {
          kind: 'mixed_content',
          message: 'Mixed content blocked',
          details:
            'Browsers block unencrypted http:// requests when loaded from an https:// origin. Target an https:// endpoint or run Rivet over HTTP locally.',
          durationMs,
          timestamp,
          requestUrl,
          requestMethod,
        }
      }

      return {
        kind: 'network',
        message: 'Network or CORS error',
        details:
          'The browser could not complete this request. Because browser Fetch rejections do not reveal the exact cause, this may be due to a CORS policy block, DNS failure, TLS/certificate error, unreachable host, or connection reset.',
        durationMs,
        timestamp,
        requestUrl,
        requestMethod,
      }
    }
  }

  const message =
    error instanceof Error ? error.message : 'Unknown network error'
  const kind: HttpErrorKind = message.toLowerCase().includes('url')
    ? 'invalid_url'
    : 'unknown'

  return {
    kind,
    message,
    details: 'An unexpected error occurred during request dispatch.',
    durationMs,
    timestamp,
    requestUrl,
    requestMethod,
  }
}
