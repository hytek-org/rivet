import * as React from 'react'
import { ArrowUpRight, Terminal } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { RequestBuilder } from '@/components/request/RequestBuilder'
import { ResponseViewer } from '@/components/response/ResponseViewer'
import {
  DEFAULT_TIMEOUT_MS,
  buildEffectiveUrl,
  executeHttpRequest,
  parseQueryParamsFromUrl,
} from '@/lib/http/client'
import type {
  HttpError,
  HttpMethod,
  HttpRequestConfig,
  HttpResponse,
  KeyValuePair,
} from '@/lib/http/types'
import { sanitizeHistoryUrl } from '@/lib/history/storage'
import { cn } from '@/lib/utils'

interface RequestPreset {
  label: string
  method: HttpMethod
  url: string
  bodyType: 'none' | 'json'
  body: string
}

const PRESETS: readonly RequestPreset[] = [
  {
    label: 'GET Post',
    method: 'GET',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
    bodyType: 'none',
    body: '',
  },
  {
    label: 'POST Create',
    method: 'POST',
    url: 'https://jsonplaceholder.typicode.com/posts',
    bodyType: 'json',
    body: JSON.stringify(
      {
        title: 'Testing Rivet API Workspace',
        body: 'Building and sending HTTP payloads client-side.',
        userId: 1,
      },
      null,
      2,
    ),
  },
  {
    label: 'GET Weather',
    method: 'GET',
    url: 'https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current=temperature_2m',
    bodyType: 'none',
    body: '',
  },
]

function syncJsonContentTypeHeader(
  headers: KeyValuePair[],
  bodyType: 'none' | 'json',
): KeyValuePair[] {
  const withoutContentType = headers.filter(
    (h) => h.key.trim().toLowerCase() !== 'content-type',
  )
  if (bodyType !== 'json') return withoutContentType
  return [
    ...withoutContentType,
    {
      id: 'content-type-json',
      key: 'Content-Type',
      value: 'application/json',
      enabled: true,
    },
  ]
}

const initialConfig: HttpRequestConfig = {
  url: PRESETS[0].url,
  method: PRESETS[0].method,
  params: parseQueryParamsFromUrl(PRESETS[0].url),
  headers: [
    { id: 'accept', key: 'Accept', value: 'application/json', enabled: true },
  ],
  bodyType: PRESETS[0].bodyType,
  body: PRESETS[0].body,
  auth: { type: 'none' },
  timeoutMs: DEFAULT_TIMEOUT_MS,
}

export function LiveRequestDemo() {
  const [config, setConfig] = React.useState<HttpRequestConfig>(initialConfig)
  const [isLoading, setIsLoading] = React.useState(false)
  const [response, setResponse] = React.useState<HttpResponse>()
  const [error, setError] = React.useState<HttpError>()
  const [requestTab, setRequestTab] = React.useState<
    'params' | 'headers' | 'body' | 'auth'
  >('params')
  const [responseTab, setResponseTab] = React.useState<
    'body' | 'headers' | 'metadata'
  >('body')
  const controllerRef = React.useRef<AbortController | null>(null)

  React.useEffect(() => {
    return () => {
      controllerRef.current?.abort()
    }
  }, [])

  const applyPreset = React.useCallback((preset: RequestPreset) => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setIsLoading(false)
    setResponse(undefined)
    setError(undefined)
    setConfig((current) => ({
      ...current,
      method: preset.method,
      url: preset.url,
      params: parseQueryParamsFromUrl(preset.url),
      headers: syncJsonContentTypeHeader(current.headers, preset.bodyType),
      bodyType: preset.bodyType,
      body: preset.body,
    }))
    setRequestTab(preset.bodyType === 'json' ? 'body' : 'params')
  }, [])

  const send = React.useCallback(async () => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setIsLoading(true)
    setResponse(undefined)
    setError(undefined)

    try {
      const result = await executeHttpRequest(config, controller.signal)
      if (controllerRef.current !== controller) return
      setResponse(result.response)
      setError(result.error)
    } catch (cause) {
      if (controllerRef.current !== controller) return
      setError({
        kind: 'unknown',
        message: cause instanceof Error ? cause.message : 'Request failed',
        timestamp: Date.now(),
        requestUrl: config.url,
        requestMethod: config.method,
      })
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null
        setIsLoading(false)
      }
    }
  }, [config])

  const cancel = React.useCallback(() => {
    const controller = controllerRef.current
    if (!controller) return
    controllerRef.current = null
    controller.abort()
    setIsLoading(false)
    setResponse(undefined)
    setError({
      kind: 'abort',
      message: 'Request cancelled',
      details: 'The in-flight browser request was cancelled.',
      timestamp: Date.now(),
      requestUrl: config.url,
      requestMethod: config.method,
    })
  }, [config.method, config.url])

  const effectiveUrl = buildEffectiveUrl(config.url, config.params)
  const playgroundUrl = sanitizeHistoryUrl(effectiveUrl.url || config.url)

  const statusSuffix = response?.statusText ? ` ${response.statusText}` : ''
  const responseStateLabel = isLoading
    ? 'Executing…'
    : response
      ? `${String(response.status)}${statusSuffix}`.trim()
      : error
        ? 'Failed'
        : 'Idle'

  const responseToneClass = response
    ? 'text-(--success)'
    : error
      ? 'text-(--danger)'
      : 'text-(--text-muted)'

  return (
    <section
      aria-label="Live HTTP request workbench"
      className="overflow-hidden rounded-(--radius-panel) border border-(--border-color) bg-(--bg-surface)"
    >
      {/* Compact workbench chrome bar */}
      <div className="flex flex-col gap-2.5 border-b border-(--border-color) bg-(--bg-surface-raised)/60 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Terminal
            className="size-3.5 shrink-0 text-(--accent)"
            strokeWidth={1.8}
          />
          <h2 className="text-xs font-semibold tracking-[-0.01em] text-(--text-primary)">
            Live workbench
          </h2>
          <span className="hidden text-(--border-strong) sm:inline">·</span>
          <span className="hidden font-mono text-[11px] text-(--text-muted) sm:inline">
            native fetch · no proxy
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {/* Quick request presets */}
          <div
            role="group"
            aria-label="Sample requests"
            className="flex items-center gap-1"
          >
            {PRESETS.map((preset) => {
              const isActive =
                config.url === preset.url && config.method === preset.method
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    'rounded-sm px-2 py-1 font-mono text-[10.5px] transition-colors',
                    isActive
                      ? 'border border-(--border-color) bg-(--bg-surface) font-medium text-(--text-primary)'
                      : 'text-(--text-muted) hover:text-(--text-primary)',
                  )}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <span
            aria-hidden="true"
            className="hidden h-3.5 w-px bg-(--border-color) sm:block"
          />

          <Link
            to="/playground"
            search={{
              url: playgroundUrl,
              method: config.method,
              tab: requestTab,
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-sm text-[11.5px] font-medium text-(--accent) transition-colors hover:text-(--accent-hover) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)"
          >
            <span>Open in Playground</span>
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>

      {/* Split request / response panes */}
      <div className="grid min-w-0 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        {/* Request pane */}
        <div className="flex min-w-0 flex-col p-4 sm:p-5">
          <RequestBuilder
            config={config}
            isLoading={isLoading}
            onChange={(patch) =>
              setConfig((current) => ({ ...current, ...patch }))
            }
            onSend={() => void send()}
            onCancel={cancel}
            activeTab={requestTab}
            onChangeTab={setRequestTab}
          />
        </div>

        {/* Response pane */}
        <div className="flex min-w-0 flex-col border-t border-(--border-color) bg-(--bg-app)/40 p-4 sm:p-5 xl:border-l xl:border-t-0">
          <div className="mb-3 flex items-center justify-between border-b border-(--border-subtle) pb-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-(--text-muted)">
              Response
            </span>
            <span
              className={cn(
                'font-mono text-[10.5px] tabular-nums',
                responseToneClass,
              )}
            >
              {responseStateLabel}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <ResponseViewer
              response={response}
              error={error}
              isLoading={isLoading}
              activeTab={responseTab}
              onChangeTab={setResponseTab}
            />
          </div>
        </div>
      </div>
    </section>
  )
}