import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  Check,
  History,
  Share2,
} from 'lucide-react'

import type {
  HttpMethod,
  HttpRequestConfig,
  HttpResponse,
  HttpError,
} from '@/lib/http/types'
import {
  DEFAULT_TIMEOUT_MS,
  executeHttpRequest,
  isValidUrl,
  parseQueryParamsFromUrl,
} from '@/lib/http/client'
import { CURATED_ENDPOINTS } from '@/lib/catalogue/endpoints'
import { getHistoryItemById, recordRequestHistory } from '@/lib/history/storage'
import type { HistoryItem } from '@/lib/history/types'
import { RequestBuilder } from '@/components/request/RequestBuilder'
import { ResponseViewer } from '@/components/response/ResponseViewer'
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

    const initialUrl = search.url ?? DEFAULT_URL

    return {
      url: initialUrl,
      method: search.method || DEFAULT_METHOD,
      params: parseQueryParamsFromUrl(initialUrl),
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

      return {
        ...previous,
        url: nextUrl,
        method: search.method || previous.method,
        params:
          urlChanged || search.q
            ? parseQueryParamsFromUrl(nextUrl)
            : previous.params,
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
    setConfig((previous) => ({ ...previous, ...patch }))

    if (patch.url !== undefined || patch.method !== undefined) {
      navigate({
        search: (old) => ({
          ...old,
          ...(patch.url !== undefined ? { url: patch.url } : {}),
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

  return (
    <div className="min-h-[calc(100vh-3.75rem)] bg-[var(--bg-app)]">
      <div className="mx-auto w-full max-w-[1440px] px-4 pb-12 pt-6 sm:px-6 lg:px-8">
        {/* Compact workspace header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
              Playground
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Direct browser HTTP workspace · <kbd className="font-mono">⌘↵</kbd>{' '}
              to send
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleShareUrl}
              title="Copy shareable link"
              className="h-8 px-2.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              {sharedCopied ? (
                <Check className="size-3.5 text-[var(--success)]" />
              ) : (
                <Share2 className="size-3.5" />
              )}
              <span>{sharedCopied ? 'Copied' : 'Share'}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setHistoryOpen(true)}
              className="h-8 px-2.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              <History className="size-3.5" />
              <span>History</span>
            </Button>
          </div>
        </header>

        {shareFailed && (
          <p
            role="status"
            className="mb-4 text-xs text-[var(--warning)]"
          >
            Unable to copy the link. Check your browser clipboard permissions.
          </p>
        )}

        {/* Open two-pane workspace separated by a hairline divider */}
        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] xl:gap-0">
          <section
            aria-label="Request Builder"
            className="min-w-0 xl:pr-7"
          >
            <RequestBuilder
              config={config}
              isLoading={isLoading}
              onChange={handleConfigChange}
              onSend={executeRequest}
              onCancel={handleCancelRequest}
              activeTab={requestTab}
              onChangeTab={handleTabChange}
            />
          </section>

          <section
            aria-label="Response Inspector"
            aria-busy={isLoading}
            className="min-w-0 border-t border-[var(--border-color)] pt-7 xl:border-l xl:border-t-0 xl:pl-7 xl:pt-0"
          >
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
