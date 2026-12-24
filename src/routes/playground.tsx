import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Check, FolderPlus, History, Share2 } from 'lucide-react'

import type {
  HttpMethod,
  HttpRequestConfig,
  HttpResponse,
  HttpError,
} from '@/lib/http/types'
import {
  DEFAULT_TIMEOUT_MS,
  buildEffectiveUrl,
  executeHttpRequest,
  isValidUrl,
  parseQueryParamsFromUrl,
  validateJsonBody,
} from '@/lib/http/client'
import { CURATED_ENDPOINTS } from '@/lib/catalogue/endpoints'
import { getHistoryItemById, recordRequestHistory } from '@/lib/history/storage'
import type { HistoryItem } from '@/lib/history/types'
import { RequestBuilder } from '@/components/request/RequestBuilder'
import { ResponseViewer } from '@/components/response/ResponseViewer'
import {
  createCollection,
  createRequest as createCollectionRequest,
  listWorkspaceData,
} from '@/lib/collections/storage'
import { HistoryPanel } from '@/components/history/HistoryPanel'
import { Button } from '@/components/ui/Button'
import { copyToClipboard } from '@/lib/utils'

interface PlaygroundSearch {
  url?: string
  method?: HttpMethod
  tab?: 'params' | 'headers' | 'body' | 'auth'
  respTab?: 'body' | 'headers' | 'metadata'
  q?: string
  example?: string
  history?: string
}

const DEFAULT_URL = 'https://jsonplaceholder.typicode.com/posts/1'
const DEFAULT_METHOD: HttpMethod = 'GET'

function createDefaultConfig(url = DEFAULT_URL, method = DEFAULT_METHOD): HttpRequestConfig {
  return {
    url,
    method,
    params: parseQueryParamsFromUrl(url),
    headers: [
      {
        id: 'hdr-accept',
        key: 'Accept',
        value: 'application/json',
        enabled: true,
      },
    ],
    bodyType: 'none',
    body: '',
    auth: { type: 'none' },
    timeoutMs: DEFAULT_TIMEOUT_MS,
  }
}

export const Route = createFileRoute('/playground')({
  validateSearch: (search: Record<string, unknown>): PlaygroundSearch => {
    const validMethods: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
    const validTabs = ['params', 'headers', 'body', 'auth']
    const validRespTabs = ['body', 'headers', 'metadata']

    return {
      url: typeof search.url === 'string' ? search.url : DEFAULT_URL,
      method:
        typeof search.method === 'string' &&
        validMethods.includes(search.method as HttpMethod)
          ? (search.method as HttpMethod)
          : DEFAULT_METHOD,
      tab:
        typeof search.tab === 'string' && validTabs.includes(search.tab)
          ? (search.tab as PlaygroundSearch['tab'])
          : 'params',
      respTab:
        typeof search.respTab === 'string' &&
        validRespTabs.includes(search.respTab)
          ? (search.respTab as PlaygroundSearch['respTab'])
          : 'body',
      q: typeof search.q === 'string' ? search.q : undefined,
      example: typeof search.example === 'string' ? search.example : undefined,
      history: typeof search.history === 'string' ? search.history : undefined,
    }
  },
  component: PlaygroundPage,
})

function PlaygroundPage() {
  const navigate = useNavigate({ from: Route.fullPath })
  const search = Route.useSearch()

  const abortControllerRef = React.useRef<AbortController | null>(null)
  const shareResetTimerRef = React.useRef<number | null>(null)

  const [config, setConfig] = React.useState<HttpRequestConfig>(() => {
    if (search.history) {
      const histItem = getHistoryItemById(search.history)
      if (histItem) {
        return {
          url: histItem.url,
          method: histItem.method,
          params: histItem.params.map((p) => ({ ...p })),
          headers: histItem.headers.map((h) => ({ ...h })),
          bodyType: histItem.bodyType,
          body: histItem.body || '',
          auth: { type: 'none' },
          timeoutMs: DEFAULT_TIMEOUT_MS,
        }
      }
    }

    if (search.example) {
      const ep = CURATED_ENDPOINTS.find((item) => item.id === search.example)
      if (ep) {
        return {
          url: ep.url,
          method: ep.method,
          params: ep.sampleParams
            ? ep.sampleParams.map((p, idx) => ({
                id: `example-param-${idx}`,
                key: p.key,
                value: p.value,
                enabled: p.enabled,
              }))
            : parseQueryParamsFromUrl(ep.url),
          headers: [
            {
              id: 'hdr-accept',
              key: 'Accept',
              value: 'application/json',
              enabled: true,
            },
          ],
          bodyType: ep.sampleBody ? 'json' : 'none',
          body: ep.sampleBody || '',
          auth: { type: 'none' },
          timeoutMs: DEFAULT_TIMEOUT_MS,
        }
      }
    }

    return createDefaultConfig(
      search.url ?? DEFAULT_URL,
      search.method || DEFAULT_METHOD,
    )
  })

  const [requestTab, setRequestTab] = React.useState<
    'params' | 'headers' | 'body' | 'auth'
  >(search.tab || 'params')
  const [responseTab, setResponseTab] = React.useState<
    'body' | 'headers' | 'metadata'
  >(search.respTab || 'body')

  const [isLoading, setIsLoading] = React.useState(false)
  const [response, setResponse] = React.useState<HttpResponse | undefined>()
  const [error, setError] = React.useState<HttpError | undefined>()
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [sharedCopied, setSharedCopied] = React.useState(false)
  const [shareFailed, setShareFailed] = React.useState(false)
  const [savedToCol, setSavedToCol] = React.useState(false)

  const handleSaveToCollection = async () => {
    const data = await listWorkspaceData()
    let targetColId = data.collections[0]?.id
    if (!targetColId) {
      const colName = window.prompt('Create collection to save into', 'My Collection')
      if (!colName?.trim()) return
      const created = await createCollection({ name: colName.trim() })
      targetColId = created.id
    }
    const reqName = window.prompt(
      'Request name',
      `${config.method} ${config.url}`,
    )
    if (!reqName?.trim()) return
    await createCollectionRequest({
      collectionId: targetColId,
      folderId: null,
      name: reqName.trim(),
      description: '',
      method: config.method,
      url: config.url,
      params: config.params.map((p) => ({ ...p })),
      headers: config.headers.map((h) => ({ ...h })),
      bodyType: config.bodyType,
      body: config.body,
      auth: { ...config.auth },
      timeoutMs: config.timeoutMs,
    })
    setSavedToCol(true)
    window.setTimeout(() => setSavedToCol(false), 2000)
  }

  // Keep the editor in sync when a shared URL, Explore example, or History link changes the route.
  React.useEffect(() => {
    if (search.history) {
      const histItem = getHistoryItemById(search.history)
      if (histItem) {
        setConfig({
          url: histItem.url,
          method: histItem.method,
          params: histItem.params.map((p) => ({ ...p })),
          headers: histItem.headers.map((h) => ({ ...h })),
          bodyType: histItem.bodyType,
          body: histItem.body || '',
          auth: { type: 'none' },
          timeoutMs: DEFAULT_TIMEOUT_MS,
        })
        return
      }
    }

    if (search.example) {
      const ep = CURATED_ENDPOINTS.find((item) => item.id === search.example)
      if (ep) {
        setConfig((previous) => ({
          ...previous,
          url: ep.url,
          method: ep.method,
          params: ep.sampleParams
            ? ep.sampleParams.map((p, idx) => ({
                id: `example-param-${idx}`,
                key: p.key,
                value: p.value,
                enabled: p.enabled,
              }))
            : parseQueryParamsFromUrl(ep.url),
          bodyType: ep.sampleBody ? 'json' : 'none',
          body: ep.sampleBody || '',
          auth: { type: 'none' },
        }))
        return
      }
    }

    setConfig((previous) => {
      const incomingUrl = search.url
      const urlChanged =
        incomingUrl !== undefined && incomingUrl !== previous.url
      let nextUrl = incomingUrl ?? previous.url

      if (search.q && (!incomingUrl || !incomingUrl.includes('?'))) {
        const separator = nextUrl.includes('?') ? '&' : '?'
        nextUrl = `${nextUrl}${separator}${search.q.replace(/^\?/, '')}`
      }

      if (!urlChanged && !search.q && search.method === previous.method) {
        return previous
      }

      const disabledParams = previous.params.filter((p) => !p.enabled)
      const parsedFromUrl =
        urlChanged || search.q
          ? [...parseQueryParamsFromUrl(nextUrl), ...disabledParams]
          : previous.params

      return {
        ...previous,
        url: nextUrl,
        method: search.method || previous.method,
        params: parsedFromUrl,
      }
    })
  }, [search.url, search.method, search.q, search.example, search.history])

  React.useEffect(() => {
    if (search.tab) setRequestTab(search.tab)
    if (search.respTab) setResponseTab(search.respTab)
  }, [search.tab, search.respTab])

  React.useEffect(() => {
    return () => {
      const activeController = abortControllerRef.current
      abortControllerRef.current = null
      activeController?.abort()

      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current)
      }
    }
  }, [])

  const handleConfigChange = (patch: Partial<HttpRequestConfig>) => {
    let nextUrlForRoute: string | undefined = patch.url

    setConfig((previous) => {
      let nextParams = patch.params ?? previous.params
      let nextUrl = patch.url ?? previous.url

      if (patch.url !== undefined && patch.params === undefined) {
        const disabledParams = previous.params.filter((p) => !p.enabled)
        nextParams = [...parseQueryParamsFromUrl(patch.url), ...disabledParams]
      } else if (patch.params !== undefined && isValidUrl(previous.url)) {
        const hasAnyKey = patch.params.some((p) => p.key.trim().length > 0)
        if (hasAnyKey) {
          const built = buildEffectiveUrl(previous.url, patch.params)
          if (!built.error && built.url) {
            nextUrl = built.url
          }
        } else {
          try {
            const parsed = new URL(previous.url)
            parsed.search = ''
            nextUrl = parsed.toString()
          } catch {
            nextUrl = previous.url
          }
        }
        nextUrlForRoute = nextUrl
      }

      return {
        ...previous,
        ...patch,
        url: nextUrl,
        params: nextParams,
      }
    })

    if (nextUrlForRoute !== undefined || patch.method !== undefined) {
      navigate({
        search: (old) => ({
          ...old,
          ...(nextUrlForRoute !== undefined ? { url: nextUrlForRoute } : {}),
          ...(patch.method !== undefined ? { method: patch.method } : {}),
        }),
        replace: true,
      })
    }
  }

  const handleTabChange = (tab: 'params' | 'headers' | 'body' | 'auth') => {
    setRequestTab(tab)
    navigate({
      search: (old) => ({ ...old, tab }),
      replace: true,
    })
  }

  const handleRespTabChange = (respTab: 'body' | 'headers' | 'metadata') => {
    setResponseTab(respTab)
    navigate({
      search: (old) => ({ ...old, respTab }),
      replace: true,
    })
  }

  const executeRequest = async () => {
    const supportsBody = ['POST', 'PUT', 'PATCH'].includes(config.method)
    if (
      supportsBody &&
      config.bodyType === 'json' &&
      config.body.trim().length > 0 &&
      !validateJsonBody(config.body).valid
    ) {
      setRequestTab('body')
      return
    }

    abortControllerRef.current?.abort()

    const controller = new AbortController()
    abortControllerRef.current = controller
    const requestConfig = config

    setIsLoading(true)
    setError(undefined)
    setResponse(undefined)

    try {
      const result = await executeHttpRequest(requestConfig, controller.signal)

      if (abortControllerRef.current !== controller) return

      if (result.response) {
        setResponse(result.response)
        recordRequestHistory(requestConfig, { response: result.response })
      } else if (result.error) {
        setError(result.error)
        recordRequestHistory(requestConfig, { error: result.error })
      }
    } catch (err) {
      if (abortControllerRef.current !== controller) return

      const unexpectedError: HttpError = {
        kind: 'unknown',
        message: err instanceof Error ? err.message : 'Execution failed',
        timestamp: Date.now(),
        requestUrl: requestConfig.url,
        requestMethod: requestConfig.method,
      }

      setError(unexpectedError)
      recordRequestHistory(requestConfig, { error: unexpectedError })
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
        setIsLoading(false)
      }
    }
  }

  const handleCancelRequest = () => {
    const controller = abortControllerRef.current
    if (!controller) return

    controller.abort()
    abortControllerRef.current = null
    setIsLoading(false)
    setResponse(undefined)
    setError({
      kind: 'abort',
      message: 'Request was cancelled',
      details: 'The in-flight HTTP request was manually cancelled.',
      timestamp: Date.now(),
      requestUrl: config.url,
      requestMethod: config.method,
    })
  }

  const handleReset = () => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    setIsLoading(false)
    setResponse(undefined)
    setError(undefined)
    setConfig(createDefaultConfig())
    setRequestTab('params')
    setResponseTab('body')
    navigate({
      search: {
        url: DEFAULT_URL,
        method: DEFAULT_METHOD,
        tab: 'params',
        respTab: 'body',
      },
      replace: true,
    })
  }

  const handleLoadFromHistory = (item: HistoryItem) => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    setIsLoading(false)
    setResponse(undefined)
    setError(undefined)

    const nextConfig: HttpRequestConfig = {
      url: item.url,
      method: item.method,
      params: item.params.map((param) => ({ ...param })),
      headers: item.headers.map((header) => ({ ...header })),
      bodyType: item.bodyType,
      body: item.body || '',
      auth: { type: 'none' },
      timeoutMs: DEFAULT_TIMEOUT_MS,
    }

    setConfig(nextConfig)
    navigate({
      search: (old) => ({
        ...old,
        url: item.url,
        method: item.method,
      }),
      replace: true,
    })
  }

  const handleShareUrl = async () => {
    const ok = await copyToClipboard(window.location.href)
    if (ok) {
      setSharedCopied(true)
      setShareFailed(false)

      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current)
      }

      shareResetTimerRef.current = window.setTimeout(() => {
        setSharedCopied(false)
      }, 2200)
    } else {
      setSharedCopied(false)
      setShareFailed(true)
    }
  }

  const executeRequestRef = React.useRef(executeRequest)
  executeRequestRef.current = executeRequest

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key === 'Enter' &&
        !event.repeat &&
        !event.isComposing
      ) {
        if (!isLoading && config.url.trim() && isValidUrl(config.url)) {
          event.preventDefault()
          void executeRequestRef.current()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isLoading, config.url])

  const responseStatusLabel = isLoading
    ? 'Executing…'
    : response
      ? `${response.status} ${response.statusText}`.trim()
      : error
        ? error.kind === 'abort'
          ? 'Cancelled'
          : 'Error'
        : 'Idle'

  return (
    <div className="bg-(--bg-app) xl:flex xl:h-[calc(100vh-3.75rem)] xl:flex-col xl:overflow-hidden">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pb-6 pt-5 sm:px-6 lg:px-8 xl:min-h-0 xl:pb-0">
        {/* Compact workspace header */}
        <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-(--border-color) pb-3">
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 className="text-base font-semibold tracking-[-0.02em] text-(--text-primary)">
              Playground
            </h1>
            <span className="hidden text-xs text-(--text-muted) sm:inline">
              Browser Fetch workspace · <kbd className="font-mono">⌘↵</kbd> to
              send
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void handleShareUrl()}
              title="Copy shareable link"
              className="h-7 px-2.5 text-xs font-medium text-(--text-secondary)"
            >
              {sharedCopied ? (
                <Check className="size-3.5 text-(--success)" />
              ) : (
                <Share2 className="size-3.5" />
              )}
              <span>{sharedCopied ? 'Copied' : 'Share'}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void handleSaveToCollection()}
              title="Save request to local collection"
              className="h-7 px-2.5 text-xs font-medium text-(--text-secondary)"
            >
              {savedToCol ? (
                <Check className="size-3.5 text-(--success)" />
              ) : (
                <FolderPlus className="size-3.5" />
              )}
              <span>{savedToCol ? 'Saved' : 'Save'}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setHistoryOpen(true)}
              className="h-7 px-2.5 text-xs font-medium text-(--text-secondary)"
            >
              <History className="size-3.5" />
              <span>History</span>
            </Button>
          </div>
        </header>

        {shareFailed && (
          <p role="status" className="mb-3 shrink-0 text-xs text-(--warning)">
            Unable to copy the link. Check your browser clipboard permissions.
          </p>
        )}

        {/* Fixed-height two-pane workbench with independent internal scrolling */}
        <div className="grid flex-1 gap-6 xl:min-h-0 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] xl:gap-0 xl:overflow-hidden">
          <section
            aria-label="Request Builder"
            className="flex min-w-0 flex-col xl:min-h-0 xl:overflow-y-auto xl:pb-6 xl:pr-6"
          >
            <div className="mb-3 flex shrink-0 items-center justify-between border-b border-(--border-subtle) pb-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-(--text-muted)">
                Request
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-(--text-muted)">
                {config.method}
              </span>
            </div>

            <RequestBuilder
              config={config}
              isLoading={isLoading}
              onChange={handleConfigChange}
              onSend={() => void executeRequest()}
              onCancel={handleCancelRequest}
              onReset={handleReset}
              activeTab={requestTab}
              onChangeTab={handleTabChange}
            />
          </section>

          <section
            aria-label="Response Inspector"
            aria-busy={isLoading}
            className="flex min-w-0 flex-col border-t border-(--border-color) pt-6 xl:min-h-0 xl:overflow-y-auto xl:border-l xl:border-t-0 xl:pb-6 xl:pl-6 xl:pt-0"
          >
            <div className="mb-3 flex shrink-0 items-center justify-between border-b border-(--border-subtle) pb-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-(--text-muted)">
                Response
              </h2>
              <span
                role="status"
                aria-live="polite"
                className={`font-mono text-[11px] tabular-nums ${
                  response
                    ? 'text-(--success)'
                    : error
                      ? error.kind === 'abort'
                        ? 'text-(--warning)'
                        : 'text-(--danger)'
                      : 'text-(--text-muted)'
                }`}
              >
                {responseStatusLabel}
              </span>
            </div>

            <ResponseViewer
              response={response}
              error={error}
              isLoading={isLoading}
              activeTab={responseTab}
              onChangeTab={handleRespTabChange}
            />
          </section>
        </div>
      </div>

      <HistoryPanel
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onSelect={handleLoadFromHistory}
      />
    </div>
  )
}
