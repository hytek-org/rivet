import * as React from 'react'
import {
  Send,
  X,
  AlertCircle,
  Copy,
  Check,
  Terminal,
  RotateCcw,
} from 'lucide-react'
import type { HttpMethod, HttpRequestConfig } from '@/lib/http/types'
import {
  buildEffectiveUrl,
  isValidUrl,
  validateJsonBody,
} from '@/lib/http/client'
import { isRestrictedHeader } from '@/lib/http/restrictedHeaders'
import { copyToClipboard } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { QueryEditor } from './QueryEditor'
import { HeadersEditor } from './HeadersEditor'
import { BodyEditor } from './BodyEditor'
import { AuthEditor } from './AuthEditor'

interface RequestBuilderProps {
  config: HttpRequestConfig
  isLoading: boolean
  onChange: (patch: Partial<HttpRequestConfig>) => void
  onSend: () => void
  onCancel: () => void
  onReset?: () => void
  activeTab: 'params' | 'headers' | 'body' | 'auth'
  onChangeTab: (tab: 'params' | 'headers' | 'body' | 'auth') => void
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

const METHOD_TEXT_COLORS: Record<HttpMethod, string> = {
  GET: 'text-(--method-get)',
  POST: 'text-(--method-post)',
  PUT: 'text-(--method-put)',
  PATCH: 'text-(--method-patch)',
  DELETE: 'text-(--method-delete)',
}

const TIMEOUT_OPTIONS = [
  { label: '10s', value: 10_000 },
  { label: '30s', value: 30_000 },
  { label: '60s', value: 60_000 },
  { label: '120s', value: 120_000 },
]

const SENSITIVE_HEADER_KEYS = new Set([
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
])

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function buildRedactedCurl(
  config: HttpRequestConfig,
  effectiveUrl: string,
): string {
  const parts: string[] = ['curl', '-X', config.method, shellQuote(effectiveUrl)]

  for (const h of config.headers) {
    const key = h.key.trim()
    if (!h.enabled || !key || isRestrictedHeader(key)) continue
    const val = SENSITIVE_HEADER_KEYS.has(key.toLowerCase())
      ? '<redacted>'
      : h.value
    parts.push('-H', shellQuote(`${key}: ${val}`))
  }

  if (config.auth.type === 'bearer') {
    parts.push('-H', shellQuote('Authorization: Bearer <redacted>'))
  } else if (config.auth.type === 'basic') {
    parts.push('-H', shellQuote('Authorization: Basic <redacted>'))
  }

  const supportsBody = ['POST', 'PUT', 'PATCH'].includes(config.method)
  if (supportsBody && config.bodyType !== 'none' && config.body.trim()) {
    if (
      config.bodyType === 'json' &&
      !config.headers.some(
        (h) => h.enabled && h.key.trim().toLowerCase() === 'content-type',
      )
    ) {
      parts.push('-H', shellQuote('Content-Type: application/json; charset=utf-8'))
    }
    parts.push('--data-raw', shellQuote(config.body))
  }

  return parts.join(' ')
}

export function RequestBuilder({
  config,
  isLoading,
  onChange,
  onSend,
  onCancel,
  onReset,
  activeTab,
  onChangeTab,
}: RequestBuilderProps) {
  const [copiedUrl, setCopiedUrl] = React.useState(false)
  const [copiedCurl, setCopiedCurl] = React.useState(false)

  const urlValid = React.useMemo(() => {
    if (!config.url.trim()) return true
    return isValidUrl(config.url)
  }, [config.url])

  const effectiveUrlResult = React.useMemo(() => {
    if (!config.url.trim()) return { url: '' }
    return buildEffectiveUrl(config.url, config.params)
  }, [config.url, config.params])

  const supportsBody = ['POST', 'PUT', 'PATCH'].includes(config.method)

  const jsonValidation = React.useMemo(() => {
    if (!supportsBody || config.bodyType !== 'json') return { valid: true }
    return validateJsonBody(config.body)
  }, [supportsBody, config.bodyType, config.body])

  const hasInvalidJson =
    supportsBody &&
    config.bodyType === 'json' &&
    config.body.trim().length > 0 &&
    !jsonValidation.valid

  const canSend =
    Boolean(config.url.trim()) && urlValid && !hasInvalidJson && !isLoading

  const enabledParamsCount = config.params.filter(
    (p) => p.enabled && p.key.trim(),
  ).length
  const enabledHeadersCount = config.headers.filter(
    (h) => h.enabled && h.key.trim(),
  ).length
  const hasBody =
    supportsBody &&
    config.bodyType !== 'none' &&
    config.body.trim().length > 0
  const hasAuth = config.auth.type !== 'none'

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) {
      onCancel()
    } else if (canSend) {
      onSend()
    }
  }

  const handleCopyEffectiveUrl = async () => {
    if (!effectiveUrlResult.url) return
    const ok = await copyToClipboard(effectiveUrlResult.url)
    if (ok) {
      setCopiedUrl(true)
      window.setTimeout(() => setCopiedUrl(false), 1500)
    }
  }

  const handleCopyCurl = async () => {
    const target = effectiveUrlResult.url || config.url.trim()
    if (!target) return
    const ok = await copyToClipboard(buildRedactedCurl(config, target))
    if (ok) {
      setCopiedCurl(true)
      window.setTimeout(() => setCopiedCurl(false), 1500)
    }
  }

  return (
    <div className="min-w-0">
      {/* Unified Request Command Bar */}
      <form onSubmit={handleSubmit} className="space-y-2 pb-3.5">
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          {/* Segmented Method + URL + Timeout bar */}
          <div
            className={`flex min-w-0 flex-1 items-center rounded-sm border bg-(--bg-surface) transition-colors ${
              !urlValid
                ? 'border-(--danger) focus-within:border-(--danger) focus-within:ring-2 focus-within:ring-(--danger)/15'
                : 'border-(--border-color) hover:border-(--border-strong) focus-within:border-(--accent) focus-within:ring-2 focus-within:ring-(--accent)/15'
            }`}
          >
            <select
              aria-label="HTTP method"
              value={config.method}
              onChange={(e) =>
                onChange({ method: e.target.value as HttpMethod })
              }
              disabled={isLoading}
              className={`h-9 shrink-0 cursor-pointer border-r border-(--border-subtle) bg-transparent pl-3 pr-2 font-mono text-xs font-semibold outline-none ${METHOD_TEXT_COLORS[config.method]}`}
            >
              {METHODS.map((m) => (
                <option
                  key={m}
                  value={m}
                  className="bg-(--bg-surface) text-(--text-primary)"
                >
                  {m}
                </option>
              ))}
            </select>

            <div className="relative flex min-w-0 flex-1 items-center">
              <input
                type="text"
                aria-label="Request URL"
                value={config.url}
                onChange={(e) => onChange({ url: e.target.value })}
                placeholder="https://api.example.com/v1/resource"
                disabled={isLoading}
                className="h-9 w-full bg-transparent px-3 pr-7 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none"
              />
              {config.url && (
                <button
                  type="button"
                  onClick={() => onChange({ url: '' })}
                  disabled={isLoading}
                  className="absolute right-2 rounded-sm p-0.5 text-(--text-muted) hover:text-(--text-primary)"
                  aria-label="Clear URL"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Request timeout"
              title="Request timeout"
              value={config.timeoutMs ?? 30_000}
              onChange={(e) =>
                onChange({ timeoutMs: Number(e.target.value) })
              }
              disabled={isLoading}
              className="hidden h-9 shrink-0 cursor-pointer border-l border-(--border-subtle) bg-transparent px-2.5 font-mono text-[11px] tabular-nums text-(--text-muted) outline-none hover:text-(--text-primary) sm:block"
            >
              {TIMEOUT_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-(--bg-surface) text-(--text-primary)"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Primary & Utility Actions */}
          <div className="flex shrink-0 items-center gap-1.5">
            {isLoading ? (
              <Button
                type="button"
                variant="destructive"
                onClick={onCancel}
                className="h-9 flex-1 px-4 font-medium sm:flex-none"
              >
                <X className="size-3.5" />
                <span>Cancel</span>
              </Button>
            ) : (
              <Button
                type="submit"
                variant="default"
                disabled={!canSend}
                className="h-9 flex-1 px-4 font-medium sm:flex-none"
              >
                <Send className="size-3.5" />
                <span>Send</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => void handleCopyCurl()}
              disabled={!config.url.trim() || !urlValid}
              title="Copy as cURL (secrets redacted)"
              aria-label="Copy request as cURL"
              className="h-9 w-9 shrink-0"
            >
              {copiedCurl ? (
                <Check className="size-3.5 text-(--success)" />
              ) : (
                <Terminal className="size-3.5" />
              )}
            </Button>

            {onReset && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onReset}
                disabled={isLoading}
                title="Reset request"
                aria-label="Reset request"
                className="h-9 w-9 shrink-0 text-(--text-muted)"
              >
                <RotateCcw className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Live effective URL preview */}
        {urlValid && effectiveUrlResult.url && (
          <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-(--text-muted)">
            <div className="flex min-w-0 items-center gap-1.5 font-mono">
              <span className="shrink-0 font-sans text-[10.5px] uppercase tracking-[0.06em]">
                Effective
              </span>
              <span className="truncate text-(--text-secondary)">
                {effectiveUrlResult.url}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyEffectiveUrl()}
              aria-label="Copy effective URL"
              className="inline-flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10.5px] text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
            >
              {copiedUrl ? (
                <Check className="size-3 text-(--success)" />
              ) : (
                <Copy className="size-3" />
              )}
              <span>{copiedUrl ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>
        )}

        {/* Validation hints */}
        {!urlValid && (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-(--danger)">
            <AlertCircle className="size-3.5 shrink-0" />
            <span>
              Enter an absolute HTTP or HTTPS URL (e.g. https://api.example.com).
            </span>
          </div>
        )}

        {hasInvalidJson && (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-(--danger)">
            <AlertCircle className="size-3.5 shrink-0" />
            <span>
              Fix the JSON syntax error in the Body tab before sending.
            </span>
          </div>
        )}
      </form>

      {/* Request Configuration Tabs */}
      <div
        role="tablist"
        aria-label="Request configuration"
        className="flex items-center gap-5 overflow-x-auto border-b border-(--border-color)"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'params'}
          onClick={() => onChangeTab('params')}
          className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 py-2 text-xs font-medium transition-colors ${
            activeTab === 'params'
              ? 'border-(--accent) text-(--text-primary)'
              : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
          }`}
        >
          <span>Params</span>
          {enabledParamsCount > 0 && (
            <span className="rounded-sm bg-(--bg-surface-raised) px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums text-(--text-secondary)">
              {enabledParamsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'headers'}
          onClick={() => onChangeTab('headers')}
          className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 py-2 text-xs font-medium transition-colors ${
            activeTab === 'headers'
              ? 'border-(--accent) text-(--text-primary)'
              : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
          }`}
        >
          <span>Headers</span>
          {enabledHeadersCount > 0 && (
            <span className="rounded-sm bg-(--bg-surface-raised) px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums text-(--text-secondary)">
              {enabledHeadersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'body'}
          onClick={() => onChangeTab('body')}
          className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 py-2 text-xs font-medium transition-colors ${
            activeTab === 'body'
              ? 'border-(--accent) text-(--text-primary)'
              : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
          }`}
        >
          <span className={!supportsBody ? 'opacity-60' : undefined}>Body</span>
          {hasBody && (
            <span
              className={`size-1.5 rounded-full ${
                hasInvalidJson ? 'bg-(--danger)' : 'bg-(--accent)'
              }`}
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'auth'}
          onClick={() => onChangeTab('auth')}
          className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 py-2 text-xs font-medium transition-colors ${
            activeTab === 'auth'
              ? 'border-(--accent) text-(--text-primary)'
              : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
          }`}
        >
          <span>Auth</span>
          {hasAuth && (
            <span className="size-1.5 rounded-full bg-(--accent)" />
          )}
        </button>
      </div>

      {/* Active Tab Panel */}
      <div role="tabpanel" className="pt-4">
        {activeTab === 'params' && (
          <QueryEditor
            params={config.params}
            onChange={(params) => onChange({ params })}
          />
        )}

        {activeTab === 'headers' && (
          <HeadersEditor
            headers={config.headers}
            onChange={(headers) => onChange({ headers })}
            hasActiveAuth={hasAuth}
          />
        )}

        {activeTab === 'body' && (
          <BodyEditor
            method={config.method}
            bodyType={config.bodyType}
            body={config.body}
            onChangeType={(bodyType) => onChange({ bodyType })}
            onChangeBody={(body) => onChange({ body })}
          />
        )}

        {activeTab === 'auth' && (
          <AuthEditor
            auth={config.auth}
            onChange={(auth) => onChange({ auth })}
          />
        )}
      </div>
    </div>
  )
}
