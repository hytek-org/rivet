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
import { JsonViewer } from '../ui/JsonViewer'

const MAX_RENDER_CHARS = 200_000

interface ResponseViewerProps {
  response?: HttpResponse
  error?: HttpError
  isLoading: boolean
  activeTab: 'body' | 'headers' | 'metadata'
  onChangeTab: (tab: 'body' | 'headers' | 'metadata') => void
}

function isJsonResponse(contentType?: string, body?: string): boolean {
  if (contentType && /application\/([a-z0-9.+-]+\+)?json/i.test(contentType)) {
    return true
  }
  if (!body) return false
  const trimmed = body.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false
  try {
    JSON.parse(trimmed)
    return true
  } catch {
    return false
  }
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

  const treatAsJson = React.useMemo(() => {
    if (!response || response.isBinary) return false
    if (response.jsonParseError) return false
    return (
      Boolean(response.isJson) ||
      isJsonResponse(response.contentType, response.rawBody)
    )
  }, [response])

  const formattedPayload = React.useMemo(() => {
    if (!response || response.rawBody.trim().length === 0) {
      return { text: '', truncated: false, totalChars: 0 }
    }

    let full = response.rawBody
    if (treatAsJson && viewMode === 'pretty') {
      if (response.data !== undefined) {
        try {
          full = JSON.stringify(response.data, null, 2)
        } catch {
          full = response.rawBody
        }
      } else {
        try {
          full = JSON.stringify(JSON.parse(response.rawBody), null, 2)
        } catch {
          full = response.rawBody
        }
      }
    }

    if (full.length > MAX_RENDER_CHARS) {
      return {
        text: full.slice(0, MAX_RENDER_CHARS),
        truncated: true,
        totalChars: full.length,
      }
    }
    return { text: full, truncated: false, totalChars: full.length }
  }, [response, treatAsJson, viewMode])

  // Initial State: No request sent
  if (!isLoading && !response && !error) {
    return (
      <div className="py-14 text-center">
        <Inbox
          className="mx-auto mb-2.5 size-5 text-(--text-muted)"
          strokeWidth={1.6}
        />
        <h3 className="text-sm font-medium text-(--text-primary)">
          No response yet
        </h3>
        <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-(--text-muted)">
          Send a request to inspect status, timing, headers, and body payload.
        </p>
      </div>
    )
  }

  // Loading State
  if (isLoading) {
    return (
      <div className="py-14 text-center">
        <Loader2 className="mx-auto mb-2.5 size-5 animate-spin text-(--accent)" />
        <h3 className="text-sm font-medium text-(--text-primary)">
          Sending request…
        </h3>
        <p className="mt-1 text-xs text-(--text-muted)">
          Waiting for remote server response.
        </p>
      </div>
    )
  }

  // Network or Execution Error (No response object)
  if (error && !response) {
    const isAbort = error.kind === 'abort'
    const accentBorder = isAbort
      ? 'border-l-(--warning)'
      : 'border-l-(--danger)'
    const headingColor = isAbort ? 'text-(--warning)' : 'text-(--danger)'

    return (
      <div
        className={`space-y-3 rounded-sm border border-(--border-color) border-l-2 ${accentBorder} bg-(--bg-surface) p-4`}
      >
        <div
          className={`flex items-center gap-2 ${headingColor} text-sm font-semibold`}
        >
          <AlertTriangle className="size-4 shrink-0" />
          <span>{error.message}</span>
        </div>

        {error.details && (
          <p className="text-xs leading-relaxed text-(--text-secondary)">
            {error.details}
          </p>
        )}

        <dl className="grid grid-cols-[90px_1fr] gap-y-1.5 border-t border-(--border-subtle) pt-2.5 font-mono text-[11px]">
          <dt className="text-(--text-muted)">Type</dt>
          <dd className="text-(--text-primary)">{error.kind.toUpperCase()}</dd>
          {error.durationMs !== undefined && (
            <>
              <dt className="text-(--text-muted)">Duration</dt>
              <dd className="tabular-nums text-(--text-primary)">
                {error.durationMs} ms
              </dd>
            </>
          )}
          {error.requestUrl && (
            <>
              <dt className="text-(--text-muted)">Target</dt>
              <dd className="truncate text-(--text-secondary)">
                {error.requestUrl}
              </dd>
            </>
          )}
        </dl>

        {!isAbort && (
          <div className="border-t border-(--border-subtle) pt-2.5 text-[11px] leading-relaxed text-(--text-muted)">
            <span className="font-medium text-(--text-secondary)">
              Troubleshooting:
            </span>{' '}
            Verify server reachability and DNS/TLS, ensure{' '}
            <code className="font-mono">Access-Control-Allow-Origin</code> is
            enabled for browser requests, and avoid{' '}
            <code className="font-mono">http://</code> targets from{' '}
            <code className="font-mono">https://</code> pages.
          </div>
        )}
      </div>
    )
  }

  if (!response) return null

  const isHttpError = response.status >= 400
  const headerCount = Object.keys(response.headers).length
  const useJsonViewer =
    treatAsJson &&
    viewMode === 'pretty' &&
    !formattedPayload.truncated &&
    response.rawBody.trim().length > 0

  const jsonViewerValue =
    response.data !== undefined ? response.data : response.rawBody

  const shortContentType = response.contentType
    ? response.contentType.split(';')[0].trim()
    : undefined

  return (
    <div className="min-w-0">
      {/* Compact Response Status & Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border-color)">
        <div className="flex flex-wrap items-center gap-2.5 pb-2">
          <StatusBadge
            status={response.status}
            statusText={response.statusText}
          />
          <span className="font-mono text-xs tabular-nums text-(--text-secondary)">
            {response.durationMs} ms
          </span>
          <span
            className="font-mono text-xs tabular-nums text-(--text-muted)"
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
          {shortContentType && (
            <span className="hidden truncate font-mono text-[11px] text-(--text-muted) sm:inline max-w-[160px]">
              {shortContentType}
            </span>
          )}
        </div>

        {/* Tab Selection */}
        <div
          role="tablist"
          aria-label="Response views"
          className="flex items-center gap-5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'body'}
            onClick={() => onChangeTab('body')}
            className={`-mb-px flex items-center gap-1.5 border-b-2 py-2 text-xs font-medium transition-colors ${
              activeTab === 'body'
                ? 'border-(--accent) text-(--text-primary)'
                : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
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
            className={`-mb-px flex items-center gap-1.5 border-b-2 py-2 text-xs font-medium transition-colors ${
              activeTab === 'headers'
                ? 'border-(--accent) text-(--text-primary)'
                : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
            }`}
          >
            <Layers className="size-3.5" />
            <span>Headers</span>
            <span className="rounded-sm bg-(--bg-surface-raised) px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums text-(--text-secondary)">
              {headerCount}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'metadata'}
            onClick={() => onChangeTab('metadata')}
            className={`-mb-px flex items-center gap-1.5 border-b-2 py-2 text-xs font-medium transition-colors ${
              activeTab === 'metadata'
                ? 'border-(--accent) text-(--text-primary)'
                : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
            }`}
          >
            <Info className="size-3.5" />
            <span>Metadata</span>
          </button>
        </div>
      </div>

      {/* HTTP Error notification banner if 4xx or 5xx */}
      {isHttpError && (
        <div className="mt-3 flex items-center gap-1.5 rounded-sm border border-(--warning)/25 bg-(--warning-surface) px-3 py-2 text-xs font-medium text-(--warning)">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span>
            HTTP {response.status} ({response.statusText}) — response body
            preserved below.
          </span>
        </div>
      )}

      {/* Body Tab Panel */}
      {activeTab === 'body' && (
        <div role="tabpanel" className="space-y-2.5 pt-3">
          {response.jsonParseError && (
            <div className="flex items-start gap-2 rounded-sm border border-(--warning)/25 bg-(--warning-surface) px-3 py-2 text-[11px] text-(--warning)">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Response declared JSON content type, but parsing failed:{' '}
                <code className="font-mono">{response.jsonParseError}</code>.
                Showing raw text.
              </span>
            </div>
          )}

          {/* Controls bar */}
          <div className="flex items-center justify-between text-xs text-(--text-muted)">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px]">
                {response.isBinary
                  ? `Binary (${response.contentType || 'octet-stream'})`
                  : treatAsJson
                    ? 'JSON'
                    : response.contentType || 'Text'}
              </span>
              {treatAsJson && (
                <div className="flex overflow-hidden rounded-sm border border-(--border-color)">
                  <button
                    type="button"
                    onClick={() => setViewMode('pretty')}
                    className={`px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                      viewMode === 'pretty'
                        ? 'bg-(--bg-surface-raised) font-semibold text-(--text-primary)'
                        : 'text-(--text-muted) hover:text-(--text-primary)'
                    }`}
                  >
                    Tree
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('raw')}
                    className={`px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                      viewMode === 'raw'
                        ? 'bg-(--bg-surface-raised) font-semibold text-(--text-primary)'
                        : 'text-(--text-muted) hover:text-(--text-primary)'
                    }`}
                  >
                    Raw
                  </button>
                </div>
              )}
            </div>

            {!useJsonViewer && response.rawBody && !response.isBinary && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => void copyBody()}
                className="h-7 text-[11px]"
              >
                {copied ? (
                  <Check className="size-3 text-(--success)" />
                ) : (
                  <Copy className="size-3" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            )}
          </div>

          {formattedPayload.truncated && (
            <div className="rounded-sm border border-(--info)/25 bg-(--info-surface) px-3 py-1.5 text-[11px] text-(--info)">
              Display truncated to {MAX_RENDER_CHARS.toLocaleString()} of{' '}
              {formattedPayload.totalChars.toLocaleString()} characters for
              responsiveness. Use &ldquo;Copy&rdquo; for the full body.
            </div>
          )}

          {/* Response Payload Viewer */}
          {response.rawBody.trim().length === 0 ? (
            <div className="rounded-sm border border-(--border-subtle) bg-(--bg-surface-raised) py-6 text-center text-xs italic text-(--text-muted)">
              Empty response body
              {response.status === 204 ? ' (204 No Content)' : ''}
            </div>
          ) : useJsonViewer ? (
            <JsonViewer
              value={jsonViewerValue}
              title={response.contentType || 'application/json'}
              showToolbar={true}
              defaultExpandDepth={2}
              maxHeightClassName="max-h-[460px]"
            />
          ) : (
            <div className="max-h-[460px] overflow-x-auto rounded-sm border border-(--border-color) bg-(--bg-app) p-3">
              <pre
                className={`font-mono text-xs leading-relaxed text-(--text-primary) ${
                  treatAsJson && viewMode === 'pretty'
                    ? 'whitespace-pre'
                    : 'whitespace-pre-wrap wrap-break-word'
                }`}
              >
                {formattedPayload.text}
              </pre>
            </div>
          )}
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
