import * as React from 'react'
import {
  Copy,
  Check,
  AlertTriangle,
  Loader2,
  Inbox,
  FileCode,
  Layers,
  Info,
} from 'lucide-react'
import type { HttpResponse, HttpError } from '@/lib/http/types'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { copyToClipboard, formatBytes } from '@/lib/utils'
import { ResponseHeaders } from './ResponseHeaders'
import { ResponseMetadata } from './ResponseMetadata'

const MAX_RENDER_CHARS = 200_000

interface ResponseViewerProps {
  response?: HttpResponse
  error?: HttpError
  isLoading: boolean
  activeTab: 'body' | 'headers' | 'metadata'
  onChangeTab: (tab: 'body' | 'headers' | 'metadata') => void
}

export function ResponseViewer({
  response,
  error,
  isLoading,
  activeTab,
  onChangeTab,
}: ResponseViewerProps) {
  const [copied, setCopied] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<'pretty' | 'raw'>('pretty')

  const copyBody = async () => {
    if (!response?.rawBody) return
    const ok = await copyToClipboard(response.rawBody)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    }
  }

  const formattedPayload = React.useMemo(() => {
    if (!response || response.rawBody.trim().length === 0) {
      return { text: '', truncated: false }
    }
    const full =
      response.isJson && viewMode === 'pretty'
        ? JSON.stringify(response.data, null, 2)
        : response.rawBody

    if (full.length > MAX_RENDER_CHARS) {
      return {
        text: full.slice(0, MAX_RENDER_CHARS),
        truncated: true,
        totalChars: full.length,
      }
    }
    return { text: full, truncated: false, totalChars: full.length }
  }, [response, viewMode])

  // Initial State: No request sent
  if (!isLoading && !response && !error) {
    return (
      <div className="py-16 text-center">
        <Inbox className="mx-auto size-5 text-[var(--text-muted)] mb-3" strokeWidth={1.6} />
        <h3 className="text-sm font-medium text-[var(--text-primary)]">
          No response yet
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)] max-w-xs mx-auto leading-relaxed">
          Send a request to inspect status, timing, headers, and body payload.
        </p>
      </div>
    )
  }

  // Loading State
  if (isLoading) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="mx-auto size-5 animate-spin text-[var(--accent)] mb-3" />
        <h3 className="text-sm font-medium text-[var(--text-primary)]">
          Sending request…
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Waiting for server response.
        </p>
      </div>
    )
  }

  // Network or Execution Error (No response object)
  if (error && !response) {
    const isAbort = error.kind === 'abort'
    const borderClass = isAbort
      ? 'border-[var(--warning)]/40'
      : 'border-[var(--danger)]/35'
    const headingColor = isAbort
      ? 'text-[var(--warning)]'
      : 'text-[var(--danger)]'

    return (
      <div
        className={`border ${borderClass} rounded-lg bg-[var(--bg-surface)] p-5 shadow-xs space-y-3`}
      >
        <div
          className={`flex items-center gap-2 ${headingColor} font-semibold text-sm`}
        >
          <AlertTriangle className="size-4 shrink-0" />
          <span>{error.message}</span>
        </div>

        {error.details && (
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {error.details}
          </p>
        )}

        <div className="p-3 rounded bg-[var(--bg-surface-raised)] border border-[var(--border-color)] font-mono text-[11px] text-[var(--text-muted)] space-y-1">
          <div>Error Type: {error.kind.toUpperCase()}</div>
          {error.durationMs !== undefined && (
            <div>Duration: {error.durationMs} ms</div>
          )}
          {error.requestUrl && (
            <div className="truncate">Target: {error.requestUrl}</div>
          )}
        </div>

        {!isAbort && (
          <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            <strong>Troubleshooting tips:</strong>
            <ul className="list-disc pl-4 mt-1 space-y-0.5">
              <li>
                Verify the target server is online, resolves via DNS, and has a
                valid TLS certificate.
              </li>
              <li>
                If testing a third-party API, verify it enables{' '}
                <code className="font-mono">Access-Control-Allow-Origin</code>{' '}
                for browser requests.
              </li>
              <li>
                Avoid <code className="font-mono">http://</code> endpoints when
                loading Rivet from <code className="font-mono">https://</code>{' '}
                (mixed content restriction).
              </li>
            </ul>
          </div>
        )}
      </div>
    )
  }

  if (!response) return null

  const isHttpError = response.status >= 400
  const headerCount = Object.keys(response.headers).length

  return (
    <div className="min-w-0">
      {/* Compact Response Status & Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-0">
        <div className="flex flex-wrap items-center gap-3 pb-2.5">
          <StatusBadge
            status={response.status}
            statusText={response.statusText}
          />
          <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
            {response.durationMs} ms
          </span>
          <span
            className="text-xs font-mono tabular-nums text-[var(--text-muted)]"
            title={
              response.sizeSource === 'decoded'
                ? 'Decoded UTF-8 body byte length'
                : response.sizeSource === 'binary'
                  ? 'Binary buffer byte length'
                  : 'No response body'
            }
          >
            {formatBytes(response.sizeBytes)}
          </span>
        </div>

        {/* Tab Selection */}
        <div
          role="tablist"
          aria-label="Response views"
          className="flex items-center gap-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'body'}
            onClick={() => onChangeTab('body')}
            className={`flex items-center gap-1.5 py-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
              activeTab === 'body'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FileCode className="size-3.5" />
            <span>Body</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'headers'}
            onClick={() => onChangeTab('headers')}
            className={`flex items-center gap-1.5 py-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
              activeTab === 'headers'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="size-3.5" />
            <span>Headers</span>
            <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
              {headerCount}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'metadata'}
            onClick={() => onChangeTab('metadata')}
            className={`flex items-center gap-1.5 py-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
              activeTab === 'metadata'
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Info className="size-3.5" />
            <span>Metadata</span>
          </button>
        </div>
      </div>

      {/* HTTP Error notification banner if 4xx or 5xx */}
      {isHttpError && (
        <div className="mt-3 px-3 py-2 rounded-md bg-[var(--warning-surface)] border border-[var(--warning)]/25 text-xs text-[var(--warning)] flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="size-3.5 shrink-0" />
            Server responded with HTTP {response.status} ({response.statusText}
            ). Body payload is preserved below.
          </span>
        </div>
      )}

      {/* Body Tab Panel */}
      {activeTab === 'body' && (
        <div role="tabpanel" className="pt-3 space-y-2.5">
          {response.jsonParseError && (
            <div className="px-3 py-2 rounded bg-[var(--warning-surface)] border border-[var(--warning)]/25 text-[11px] text-[var(--warning)] flex items-start gap-2">
              <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
              <span>
                Response declared a JSON content type, but parsing failed:{' '}
                <code className="font-mono">{response.jsonParseError}</code>.
                Showing raw text below.
              </span>
            </div>
          )}

          {/* Controls bar */}
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px]">
                {response.isBinary
                  ? `Binary (${response.contentType || 'octet-stream'})`
                  : response.isJson
                    ? 'JSON'
                    : response.contentType || 'Text'}
              </span>
              {response.isJson && (
                <div className="flex items-center border border-[var(--border-color)] rounded overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode('pretty')}
                    className={`px-2 py-0.5 text-[10px] font-mono ${
                      viewMode === 'pretty'
                        ? 'bg-[var(--bg-surface-raised)] font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Pretty
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('raw')}
                    className={`px-2 py-0.5 text-[10px] font-mono ${
                      viewMode === 'raw'
                        ? 'bg-[var(--bg-surface-raised)] font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Raw
                  </button>
                </div>
              )}
            </div>

            {response.rawBody && !response.isBinary && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={copyBody}
                className="h-7 text-[11px]"
              >
                {copied ? (
                  <Check className="size-3 text-[var(--success)] mr-1" />
                ) : (
                  <Copy className="size-3 mr-1" />
                )}
                {copied ? 'Copied' : 'Copy Payload'}
              </Button>
            )}
          </div>

          {formattedPayload.truncated && (
            <div className="px-3 py-1.5 rounded bg-[var(--info-surface)] border border-[var(--info)]/25 text-[11px] text-[var(--info)]">
              Display truncated to {MAX_RENDER_CHARS.toLocaleString()} of{' '}
              {formattedPayload.totalChars?.toLocaleString()} characters for
              responsiveness. Use &ldquo;Copy Payload&rdquo; for the full body.
            </div>
          )}

          {/* Response Payload Viewer */}
          <div className="border border-[var(--border-color)] rounded-md bg-[var(--bg-surface-raised)] p-3 overflow-x-auto max-h-[500px]">
            {response.rawBody.trim().length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] italic py-4 text-center">
                (Empty response body
                {response.status === 204 ? ' — 204 No Content' : ''})
              </div>
            ) : (
              <pre
                className={`font-mono text-xs text-[var(--text-primary)] leading-relaxed ${
                  response.isJson && viewMode === 'pretty'
                    ? 'whitespace-pre'
                    : 'whitespace-pre-wrap break-all'
                }`}
              >
                {formattedPayload.text}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* Headers Tab Panel */}
      {activeTab === 'headers' && (
        <div role="tabpanel" className="pt-3">
          <ResponseHeaders headers={response.headers} />
        </div>
      )}

      {/* Metadata Tab Panel */}
      {activeTab === 'metadata' && (
        <div role="tabpanel" className="pt-3">
          <ResponseMetadata response={response} />
        </div>
      )}
    </div>
  )
}
