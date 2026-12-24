import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Check, Copy, Play, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MethodBadge, StatusBadge } from '@/components/ui/Badge'
import type { HttpMethod } from '@/lib/http/types'

type PreviewTab = 'body' | 'headers' | 'timing'

interface PresetResponse {
  method: HttpMethod
  url: string
  status: number
  statusText: string
  durationMs: number
  sizeBytes: string
  headers: Array<[string, string]>
  timing: Array<{ phase: string; ms: number }>
  body: string
}

const PRESETS: Record<HttpMethod, PresetResponse> = {
  GET: {
    method: 'GET',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
    status: 200,
    statusText: 'OK',
    durationMs: 184,
    sizeBytes: '292 B',
    headers: [
      ['content-type', 'application/json; charset=utf-8'],
      ['cache-control', 'max-age=43200'],
      ['x-content-type-options', 'nosniff'],
      ['vary', 'Origin, Accept-Encoding'],
    ],
    timing: [
      { phase: 'DNS lookup', ms: 14 },
      { phase: 'TCP + TLS handshake', ms: 46 },
      { phase: 'TTFB (First byte)', ms: 118 },
      { phase: 'Content download', ms: 6 },
    ],
    body: JSON.stringify(
      {
        userId: 1,
        id: 1,
        title: 'sunt aut facere repellat provident occaecati',
        body: 'quia et suscipit\nsuscipit recusandae consequuntur expedita et cum',
      },
      null,
      2,
    ),
  },
  POST: {
    method: 'POST',
    url: 'https://jsonplaceholder.typicode.com/posts',
    status: 201,
    statusText: 'Created',
    durationMs: 226,
    sizeBytes: '118 B',
    headers: [
      ['content-type', 'application/json; charset=utf-8'],
      ['location', '/posts/101'],
      ['access-control-expose-headers', 'Location'],
    ],
    timing: [
      { phase: 'DNS lookup', ms: 12 },
      { phase: 'TCP + TLS handshake', ms: 44 },
      { phase: 'TTFB (First byte)', ms: 161 },
      { phase: 'Content download', ms: 9 },
    ],
    body: JSON.stringify(
      {
        id: 101,
        title: 'release-notes-v2',
        body: 'Payload accepted by upstream',
        userId: 1,
      },
      null,
      2,
    ),
  },
  PUT: {
    method: 'PUT',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
    status: 200,
    statusText: 'OK',
    durationMs: 198,
    sizeBytes: '124 B',
    headers: [
      ['content-type', 'application/json; charset=utf-8'],
      ['etag', 'W/"7c-200-put"'],
    ],
    timing: [
      { phase: 'DNS lookup', ms: 11 },
      { phase: 'TCP + TLS handshake', ms: 45 },
      { phase: 'TTFB (First byte)', ms: 135 },
      { phase: 'Content download', ms: 7 },
    ],
    body: JSON.stringify(
      {
        id: 1,
        title: 'updated-title',
        body: 'Replaced full resource',
        userId: 1,
      },
      null,
      2,
    ),
  },
  PATCH: {
    method: 'PATCH',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
    status: 200,
    statusText: 'OK',
    durationMs: 162,
    sizeBytes: '142 B',
    headers: [
      ['content-type', 'application/json; charset=utf-8'],
      ['x-ratelimit-remaining', '99'],
    ],
    timing: [
      { phase: 'DNS lookup', ms: 10 },
      { phase: 'TCP + TLS handshake', ms: 41 },
      { phase: 'TTFB (First byte)', ms: 106 },
      { phase: 'Content download', ms: 5 },
    ],
    body: JSON.stringify(
      {
        id: 1,
        title: 'patched-field-only',
        userId: 1,
      },
      null,
      2,
    ),
  },
  DELETE: {
    method: 'DELETE',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
    status: 200,
    statusText: 'OK',
    durationMs: 149,
    sizeBytes: '2 B',
    headers: [
      ['content-type', 'application/json; charset=utf-8'],
      ['cache-control', 'no-store'],
    ],
    timing: [
      { phase: 'DNS lookup', ms: 11 },
      { phase: 'TCP + TLS handshake', ms: 40 },
      { phase: 'TTFB (First byte)', ms: 94 },
      { phase: 'Content download', ms: 4 },
    ],
    body: '{}',
  },
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

function highlightJsonLine(line: string): React.ReactNode {
  const keyMatch = /^(\s*)("[^"]+":)(\s*)(.*)$/.exec(line)
  if (keyMatch) {
    const [, indent, key, gap, rest] = keyMatch
    return (
      <>
        {indent}
        <span style={{ color: 'var(--json-key)' }}>{key}</span>
        {gap}
        {renderJsonValue(rest)}
      </>
    )
  }
  return renderJsonValue(line)
}

function renderJsonValue(raw: string): React.ReactNode {
  const trimmed = raw.trim()
  const trailingComma = trimmed.endsWith(',') ? ',' : ''
  const core = trailingComma ? trimmed.slice(0, -1) : trimmed

  if (core.startsWith('"') && core.endsWith('"')) {
    return (
      <>
        <span style={{ color: 'var(--json-string)' }}>{core}</span>
        {trailingComma && <span className="text-[var(--text-muted)]">{trailingComma}</span>}
      </>
    )
  }
  if (/^-?\d+(\.\d+)?$/.test(core)) {
    return (
      <>
        <span style={{ color: 'var(--json-number)' }}>{core}</span>
        {trailingComma && <span className="text-[var(--text-muted)]">{trailingComma}</span>}
      </>
    )
  }
  if (core === 'true' || core === 'false') {
    return (
      <>
        <span style={{ color: 'var(--json-boolean)' }}>{core}</span>
        {trailingComma && <span className="text-[var(--text-muted)]">{trailingComma}</span>}
      </>
    )
  }
  if (core === 'null') {
    return (
      <>
        <span style={{ color: 'var(--json-null)' }}>{core}</span>
        {trailingComma && <span className="text-[var(--text-muted)]">{trailingComma}</span>}
      </>
    )
  }
  return <span className="text-[var(--text-secondary)]">{raw}</span>
}

export function RequestWorkspacePreview() {
  const [method, setMethod] = React.useState<HttpMethod>('GET')
  const [url, setUrl] = React.useState<string>(PRESETS.GET.url)
  const [activeTab, setActiveTab] = React.useState<PreviewTab>('body')
  const [sending, setSending] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const [runCount, setRunCount] = React.useState(0)

  const current = PRESETS[method]
  const lines = current.body.split('\n')
  const displayDuration =
    runCount === 0 ? current.durationMs : Math.max(92, current.durationMs - (runCount % 4) * 11)

  function handleMethodChange(nextMethod: HttpMethod) {
    setMethod(nextMethod)
    setUrl(PRESETS[nextMethod].url)
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (sending) return
    setSending(true)
    window.setTimeout(() => {
      setRunCount((c) => c + 1)
      setSending(false)
    }, 220)
  }

  function handleCopy() {
    navigator.clipboard.writeText(current.body).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div
      className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border-color)] bg-[var(--bg-surface)]"
      style={{ boxShadow: 'var(--shadow-panel)' }}
    >
      {/* Top chrome bar */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)] bg-[var(--bg-surface-raised)] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)]">
            rivet
          </span>
          <span className="text-[var(--border-strong)]">/</span>
          <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
            {method.toLowerCase()}-post
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden font-mono text-[10px] text-[var(--text-muted)] sm:inline">
            Fetch API · Client-side
          </span>
          <Link
            to="/playground"
            search={{
              url: url || current.url,
              method,
              tab: 'params',
            }}
            className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            Playground
            <ArrowUpRight className="size-3" />
          </Link>
        </div>
      </div>

      {/* Request bar */}
      <form
        onSubmit={handleSend}
        className="flex flex-col gap-2 border-b border-[var(--border-color)] p-3 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center rounded-[var(--radius-control)] border border-[var(--border-color)] bg-[var(--bg-app)] focus-within:border-[var(--accent)]">
          <label htmlFor="preview-method" className="sr-only">
            HTTP method
          </label>
          <select
            id="preview-method"
            value={method}
            onChange={(e) => handleMethodChange(e.target.value as HttpMethod)}
            className="h-9 rounded-l-[var(--radius-control)] border-r border-[var(--border-color)] bg-transparent px-2.5 font-mono text-[11px] font-semibold text-[var(--text-primary)] focus:outline-none"
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <label htmlFor="preview-url" className="sr-only">
            Request URL
          </label>
          <input
            id="preview-url"
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            spellCheck={false}
            className="h-9 min-w-0 flex-1 bg-transparent px-3 font-mono text-[12px] text-[var(--text-primary)] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={sending}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          <Play className="size-3.5 fill-current" />
          {sending ? 'Sending' : 'Send'}
        </button>
      </form>

      {/* Response metadata bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] bg-[var(--bg-surface)] px-3.5 py-2">
        <div className="flex items-center gap-1" role="tablist" aria-label="Response sections">
          {(
            [
              ['body', 'Body'],
              ['headers', `Headers (${current.headers.length})`],
              ['timing', 'Timing'],
            ] as const
          ).map(([id, label]) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={cn(
                  'relative rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
                )}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge status={current.status} statusText={current.statusText} />
          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            {displayDuration} ms
          </span>
          <span className="hidden font-mono text-[11px] text-[var(--text-muted)] tabular-nums sm:inline">
            {current.sizeBytes}
          </span>
        </div>
      </div>

      {/* Response viewport */}
      <div className="relative bg-[var(--bg-app)]">
        {activeTab === 'body' && (
          <>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-1.5 text-[10px] font-mono text-[var(--text-muted)]">
              <span>application/json · formatted</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-sans font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-raised)] hover:text-[var(--text-primary)]"
                >
                  {copied ? (
                    <>
                      <Check className="size-3 text-[var(--success)]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      Copy
                    </>
                  )}
                </button>
                {url !== current.url && (
                  <button
                    type="button"
                    onClick={() => setUrl(current.url)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-sans font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-raised)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="size-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto py-3 font-mono text-[11.5px] leading-[1.7] tabular-nums">
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[2.5rem_minmax(0,1fr)] px-3 hover:bg-[var(--bg-hover)]"
                >
                  <span className="select-none pr-3 text-right text-[var(--text-muted)]/70">
                    {idx + 1}
                  </span>
                  <span className="whitespace-pre">{highlightJsonLine(line)}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'headers' && (
          <div className="divide-y divide-[var(--border-subtle)] font-mono text-[11.5px]">
            {current.headers.map(([key, value]) => (
              <div
                key={key}
                className="grid grid-cols-[minmax(140px,12rem)_minmax(0,1fr)] gap-3 px-4 py-2.5"
              >
                <span className="truncate text-[var(--json-key)]">{key}</span>
                <span className="truncate text-[var(--text-secondary)]">{value}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'timing' && (
          <div className="space-y-3 px-4 py-4">
            {current.timing.map((item) => {
              const widthPct = Math.max(8, Math.round((item.ms / displayDuration) * 100))
              return (
                <div key={item.phase} className="space-y-1">
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-[var(--text-secondary)]">{item.phase}</span>
                    <span className="font-mono text-[var(--text-muted)] tabular-nums">
                      {item.ms} ms
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-raised)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Footer status strip */}
      <div className="flex items-center justify-between border-t border-[var(--border-color)] bg-[var(--bg-surface)] px-3.5 py-2 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <MethodBadge method={method} size="sm" className="min-w-0 px-1.5 py-0 text-[9.5px]" />
          Interactive sample state
        </span>
        <span className="font-mono text-[10.5px]">⌘K palette</span>
      </div>
    </div>
  )
}