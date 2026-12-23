import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  buildAuthHeader,
  buildEffectiveUrl,
  encodeBase64Utf8,
  executeHttpRequest,
  isValidUrl,
  parseQueryParamsFromUrl,
  validateJsonBody,
} from '../src/lib/http/client.ts'
import { classifyFetchError } from '../src/lib/http/errors.ts'
import {
  getRestrictedHeaderExplanation,
  isRestrictedHeader,
} from '../src/lib/http/restrictedHeaders.ts'
import { sanitizeHistoryHeaders } from '../src/lib/history/storage.ts'
import { formatBytes } from '../src/lib/utils.ts'

describe('URL utilities', () => {
  it('validates HTTP and HTTPS URLs', () => {
    assert.equal(isValidUrl('https://api.example.com/v1/users'), true)
    assert.equal(isValidUrl('http://localhost:3000/health'), true)
    assert.equal(isValidUrl('ftp://example.com/file'), false)
    assert.equal(isValidUrl('javascript:alert(1)'), false)
    assert.equal(isValidUrl('not-a-url'), false)
    assert.equal(isValidUrl(''), false)
  })

  it('preserves existing query parameters when params list is empty', () => {
    const result = buildEffectiveUrl(
      'https://api.example.com/items?foo=bar&tag=a&tag=b',
      [],
    )
    assert.equal(result.error, undefined)
    assert.equal(
      result.url,
      'https://api.example.com/items?foo=bar&tag=a&tag=b',
    )
  })

  it('serializes enabled params, handles duplicates, and encodes special characters', () => {
    const result = buildEffectiveUrl('https://api.example.com/search', [
      { id: '1', key: 'q', value: 'hello world&more', enabled: true },
      { id: '2', key: 'tag', value: 'alpha', enabled: true },
      { id: '3', key: 'tag', value: 'beta', enabled: true },
      { id: '4', key: 'ignored', value: 'yes', enabled: false },
    ])
    assert.equal(result.error, undefined)
    assert.equal(
      result.url,
      'https://api.example.com/search?q=hello+world%26more&tag=alpha&tag=beta',
    )
  })

  it('parses query parameters from URL', () => {
    const params = parseQueryParamsFromUrl(
      'https://api.example.com/list?limit=10&sort=asc&tag=a&tag=b',
    )
    assert.equal(params.length, 4)
    assert.equal(params[0].key, 'limit')
    assert.equal(params[0].value, '10')
    assert.equal(params[2].key, 'tag')
    assert.equal(params[3].key, 'tag')
    assert.equal(params[3].value, 'b')
  })

  it('rejects non-HTTP protocols in buildEffectiveUrl', () => {
    const result = buildEffectiveUrl('file:///etc/passwd', [])
    assert.ok(result.error)
  })
})

describe('Restricted headers', () => {
  it('detects standard forbidden headers and prefixes', () => {
    assert.equal(isRestrictedHeader('Host'), true)
    assert.equal(isRestrictedHeader('cookie'), true)
    assert.equal(isRestrictedHeader('Set-Cookie'), true)
    assert.equal(isRestrictedHeader('Origin'), true)
    assert.equal(isRestrictedHeader('Content-Length'), true)
    assert.equal(isRestrictedHeader('Sec-Fetch-Mode'), true)
    assert.equal(isRestrictedHeader('Proxy-Authorization'), true)
    assert.equal(isRestrictedHeader('Accept'), false)
    assert.equal(isRestrictedHeader('X-Custom-Header'), false)
  })

  it('returns explanations only for restricted headers', () => {
    assert.ok(getRestrictedHeaderExplanation('Cookie'))
    assert.equal(getRestrictedHeaderExplanation('Accept'), null)
  })
})

describe('Authentication helpers', () => {
  it('builds Bearer header and ignores blank tokens', () => {
    assert.equal(
      buildAuthHeader({ type: 'bearer', token: '  tok_123  ' }),
      'Bearer tok_123',
    )
    assert.equal(buildAuthHeader({ type: 'bearer', token: '   ' }), null)
    assert.equal(buildAuthHeader({ type: 'none' }), null)
  })

  it('encodes Basic Auth including UTF-8 characters', () => {
    const encoded = encodeBase64Utf8('user:pässwörd')
    const header = buildAuthHeader({
      type: 'basic',
      username: 'user',
      password: 'pässwörd',
    })
    assert.equal(header, `Basic ${encoded}`)
  })
})

describe('JSON validation', () => {
  it('handles empty, valid, and invalid JSON payloads', () => {
    assert.deepEqual(validateJsonBody('   '), { valid: true, empty: true })
    assert.deepEqual(validateJsonBody('{"ok": true}'), { valid: true })
    const invalid = validateJsonBody('{\n  "ok": \n}')
    assert.equal(invalid.valid, false)
    assert.ok(invalid.error)
  })
})

describe('Error classification', () => {
  it('classifies abort distinctly from timeout and network errors', () => {
    const abortErr = classifyFetchError(
      new DOMException('Aborted', 'AbortError'),
      12,
      'https://example.com',
      'GET',
    )
    assert.equal(abortErr.kind, 'abort')

    const timeoutErr = classifyFetchError(
      new DOMException('Aborted', 'AbortError'),
      5000,
      'https://example.com',
      'GET',
      { timedOut: true, timeoutMs: 5000 },
    )
    assert.equal(timeoutErr.kind, 'timeout')
    assert.match(timeoutErr.message, /5s/)

    const netErr = classifyFetchError(
      new TypeError('Failed to fetch'),
      25,
      'https://example.com',
      'GET',
    )
    assert.equal(netErr.kind, 'network')
    assert.match(netErr.details ?? '', /do not reveal the exact cause/i)
  })
})

describe('History sanitization', () => {
  it('strips sensitive auth and cookie headers while preserving safe headers', () => {
    const sanitized = sanitizeHistoryHeaders([
      { id: '1', key: 'Accept', value: 'application/json', enabled: true },
      { id: '2', key: 'Authorization', value: 'Bearer secret', enabled: true },
      { id: '3', key: 'X-API-Key', value: 'secret', enabled: true },
      { id: '4', key: 'Cookie', value: 'sid=123', enabled: true },
      { id: '5', key: 'X-Auth-Token', value: 'tok', enabled: true },
      { id: '6', key: 'X-Trace-Id', value: 'abc', enabled: true },
    ])
    assert.deepEqual(
      sanitized.map((h) => h.key),
      ['Accept', 'X-Trace-Id'],
    )
  })
})

describe('formatBytes', () => {
  it('formats byte sizes cleanly', () => {
    assert.equal(formatBytes(0), '0 B')
    assert.equal(formatBytes(512), '512 B')
    assert.equal(formatBytes(2048), '2.0 KB')
    assert.equal(formatBytes(1024 * 1024 * 1.5), '1.50 MB')
  })
})

describe('executeHttpRequest integration (mocked fetch boundary)', () => {
  it('parses JSON response and preserves status/headers', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ id: 1, ok: true }), {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
      })

    try {
      const result = await executeHttpRequest({
        url: 'https://api.example.com/posts/1',
        method: 'GET',
        params: [],
        headers: [],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
      })
      assert.equal(result.error, undefined)
      assert.ok(result.response)
      assert.equal(result.response.status, 200)
      assert.equal(result.response.isJson, true)
      assert.deepEqual(result.response.data, { id: 1, ok: true })
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('handles 204 No Content cleanly', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () =>
      new Response(null, { status: 204, statusText: 'No Content' })

    try {
      const result = await executeHttpRequest({
        url: 'https://api.example.com/posts/1',
        method: 'DELETE',
        params: [],
        headers: [],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
      })
      assert.ok(result.response)
      assert.equal(result.response.status, 204)
      assert.equal(result.response.rawBody, '')
      assert.equal(result.response.sizeBytes, 0)
      assert.equal(result.response.sizeSource, 'empty')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('reports jsonParseError when application/json body is invalid JSON', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () =>
      new Response('{not valid json', {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      })

    try {
      const result = await executeHttpRequest({
        url: 'https://api.example.com/broken',
        method: 'GET',
        params: [],
        headers: [],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
      })
      assert.ok(result.response)
      assert.equal(result.response.isJson, false)
      assert.ok(result.response.jsonParseError)
      assert.equal(result.response.rawBody, '{not valid json')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('handles binary response content-type without decoding as text', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () =>
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' },
      })

    try {
      const result = await executeHttpRequest({
        url: 'https://api.example.com/blob',
        method: 'GET',
        params: [],
        headers: [],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
      })
      assert.ok(result.response)
      assert.equal(result.response.isBinary, true)
      assert.equal(result.response.sizeBytes, 4)
      assert.equal(result.response.sizeSource, 'binary')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('returns abort error when signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const result = await executeHttpRequest(
      {
        url: 'https://api.example.com/slow',
        method: 'GET',
        params: [],
        headers: [],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
      },
      controller.signal,
    )
    assert.ok(result.error)
    assert.equal(result.error.kind, 'abort')
  })

  it('returns timeout error when request exceeds timeoutMs', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'))
        })
      })

    try {
      const result = await executeHttpRequest({
        url: 'https://api.example.com/timeout',
        method: 'GET',
        params: [],
        headers: [],
        bodyType: 'none',
        body: '',
        auth: { type: 'none' },
        timeoutMs: 30,
      })
      assert.ok(result.error)
      assert.equal(result.error.kind, 'timeout')
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})
