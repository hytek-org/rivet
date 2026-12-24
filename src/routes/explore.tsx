import * as React from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  LayoutGrid,
  List,
  Lock,
  Search,
  X,
} from 'lucide-react'

import {
  CURATED_ENDPOINTS,
  CATALOGUE_CATEGORIES,
} from '@/lib/catalogue/endpoints'
import type {
  ApiCatalogueItem,
  CatalogueAuth,
} from '@/lib/catalogue/endpoints'
import { MethodBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

interface ExploreSearch {
  q?: string
  category?: string
  auth?: string
  page?: number
}

const PAGE_SIZE = 9
const VIEW_STORAGE_KEY = 'rivet_explore_view'
type ExploreViewMode = 'cards' | 'list'

function getInitialViewMode(): ExploreViewMode {
  if (typeof window === 'undefined') return 'cards'
  try {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY)
    return stored === 'list' ? 'list' : 'cards'
  } catch {
    return 'cards'
  }
}

const AUTH_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Any auth' },
  { id: 'none', label: 'No auth' },
  { id: 'api-key', label: 'API key' },
  { id: 'bearer', label: 'Bearer' },
  { id: 'basic', label: 'Basic' },
  { id: 'unknown', label: 'Unknown' },
]

const AUTH_LABELS: Record<CatalogueAuth, string> = {
  none: 'No auth',
  'api-key': 'API key',
  bearer: 'Bearer',
  basic: 'Basic',
  unknown: 'Auth unknown',
}

export const Route = createFileRoute('/explore')({
  validateSearch: (search: Record<string, unknown>): ExploreSearch => {
    const validCategories = CATALOGUE_CATEGORIES.map((category) => category.id)
    const validAuth = AUTH_OPTIONS.map((opt) => opt.id)
    const requestedCategory =
      typeof search.category === 'string' ? search.category : 'all'
    const requestedAuth = typeof search.auth === 'string' ? search.auth : 'all'

    return {
      q: typeof search.q === 'string' ? search.q : '',
      category: (validCategories as string[]).includes(requestedCategory)
        ? requestedCategory
        : 'all',
      auth: validAuth.includes(requestedAuth) ? requestedAuth : 'all',
      page:
        typeof search.page === 'number' &&
        Number.isFinite(search.page) &&
        search.page > 0
          ? Math.floor(search.page)
          : 1,
    }
  },
  component: ExplorePage,
})

function splitEndpointUrl(rawUrl: string): { host: string; path: string } {
  try {
    const parsed = new URL(rawUrl)
    return {
      host: parsed.host,
      path: `${parsed.pathname}${parsed.search}`,
    }
  } catch {
    return { host: rawUrl, path: '' }
  }
}

function buildPlaygroundUrl(item: ApiCatalogueItem): string {
  const enabledParams = item.sampleParams?.filter((p) => p.enabled) ?? []
  if (enabledParams.length === 0) return item.url

  const params = new URLSearchParams()
  for (const param of enabledParams) {
    params.append(param.key, param.value)
  }
  const separator = item.url.includes('?') ? '&' : '?'
  return `${item.url}${separator}${params.toString()}`
}

function ExplorePage() {
  const navigate = useNavigate({ from: Route.fullPath })
  const search = Route.useSearch()

  const [searchInput, setSearchInput] = React.useState(search.q || '')
  const [viewMode, setViewMode] =
    React.useState<ExploreViewMode>(getInitialViewMode)

  const handleViewChange = (mode: ExploreViewMode) => {
    setViewMode(mode)
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, mode)
    } catch {
      // storage unavailable
    }
  }

  React.useEffect(() => {
    setSearchInput(search.q || '')
  }, [search.q])

  React.useEffect(() => {
    const normalizedInput = searchInput.trim()
    const currentQuery = search.q || ''
    if (normalizedInput === currentQuery) return

    const timer = window.setTimeout(() => {
      void navigate({
        search: (old) => ({
          ...old,
          q: normalizedInput || undefined,
          page: 1,
        }),
        replace: true,
      })
    }, 220)

    return () => window.clearTimeout(timer)
  }, [searchInput, search.q, navigate])

  const activeCategory = search.category || 'all'
  const activeAuth = search.auth || 'all'

  const filteredEndpoints = React.useMemo(() => {
    const query = (search.q || '').toLowerCase().trim()

    return CURATED_ENDPOINTS.filter((endpoint) => {
      const matchesCategory =
        activeCategory === 'all' || endpoint.category === activeCategory
      const matchesAuth = activeAuth === 'all' || endpoint.auth === activeAuth

      const matchesQuery =
        !query ||
        endpoint.name.toLowerCase().includes(query) ||
        endpoint.url.toLowerCase().includes(query) ||
        endpoint.description.toLowerCase().includes(query) ||
        endpoint.tags.some((tag) => tag.toLowerCase().includes(query)) ||
        endpoint.auth.toLowerCase().includes(query)

      return matchesCategory && matchesAuth && matchesQuery
    })
  }, [search.q, activeCategory, activeAuth])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEndpoints.length / PAGE_SIZE),
  )
  const currentPage = Math.min(Math.max(1, search.page || 1), totalPages)

  const paginatedEndpoints = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredEndpoints.slice(start, start + PAGE_SIZE)
  }, [filteredEndpoints, currentPage])

  const hasActiveFilters =
    Boolean(search.q) || activeCategory !== 'all' || activeAuth !== 'all'
  const resultStart = filteredEndpoints.length
    ? (currentPage - 1) * PAGE_SIZE + 1
    : 0
  const resultEnd = Math.min(currentPage * PAGE_SIZE, filteredEndpoints.length)

  const handleCategoryChange = (category: string) => {
    void navigate({
      search: (old) => ({ ...old, category, page: 1 }),
      replace: true,
    })
  }

  const handleAuthChange = (auth: string) => {
    void navigate({
      search: (old) => ({ ...old, auth, page: 1 }),
      replace: true,
    })
  }

  const handlePageChange = (newPage: number) => {
    void navigate({
      search: (old) => ({
        ...old,
        page: Math.max(1, Math.min(totalPages, newPage)),
      }),
      replace: true,
    })
  }

  const handleClearFilters = () => {
    setSearchInput('')
    void navigate({
      search: () => ({ category: 'all', auth: 'all', page: 1 }),
      replace: true,
    })
  }

  return (
    <div className="min-h-[calc(100vh-3.75rem)] bg-(--bg-app)">
      <div className="mx-auto w-full max-w-[1360px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-baseline gap-3">
                <h1 className="text-2xl font-semibold tracking-[-0.03em] text-(--text-primary)">
                  Explore APIs
                </h1>
                <span className="font-mono text-xs tabular-nums text-(--text-muted)">
                  {String(CURATED_ENDPOINTS.length)} endpoints
                </span>
              </div>
              <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-(--text-secondary)">
                Curated, version-controlled public REST endpoints. Open any
                entry in the Playground to test live from your browser.
              </p>
            </div>

            <a
              href="https://github.com/hytek-org/rivet/blob/main/CONTRIBUTING.md"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-(--border-color) bg-(--bg-surface) px-3 text-xs font-medium text-(--text-primary) transition-colors hover:border-(--border-strong) hover:bg-(--bg-hover)"
            >
              <BookOpen className="size-3.5 text-(--accent)" />
              <span>Contribute API</span>
              <ArrowUpRight className="size-3.5 text-(--text-muted)" />
            </a>
          </div>

          {/* Search & Auth toolbar */}
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-(--text-muted)" />
              <input
                type="search"
                aria-label="Search public APIs"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search endpoints by name, URL, description, tag, or auth…"
                className="h-9 w-full rounded-sm border border-(--border-color) bg-(--bg-surface) pl-9 pr-9 text-xs text-(--text-primary) outline-none transition-colors placeholder:text-(--text-muted) focus:border-(--accent)"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-(--text-muted) hover:text-(--text-primary)"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter by authentication type"
              value={activeAuth}
              onChange={(e) => handleAuthChange(e.target.value)}
              className="h-9 shrink-0 rounded-sm border border-(--border-color) bg-(--bg-surface) px-3 text-xs text-(--text-primary) outline-none focus:border-(--accent)"
            >
              {AUTH_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            {/* View mode toggle: Cards / List */}
            <div
              role="group"
              aria-label="View layout"
              className="inline-flex h-9 shrink-0 items-center rounded-sm border border-(--border-color) bg-(--bg-surface) p-0.5"
            >
              <button
                type="button"
                aria-label="Card view"
                aria-pressed={viewMode === 'cards'}
                title="Card view"
                onClick={() => handleViewChange('cards')}
                className={`inline-flex h-full items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-(--bg-surface-raised) text-(--text-primary)'
                    : 'text-(--text-muted) hover:text-(--text-primary)'
                }`}
              >
                <LayoutGrid className="size-3.5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                title="List view"
                onClick={() => handleViewChange('list')}
                className={`inline-flex h-full items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors ${
                  viewMode === 'list'
                    ? 'bg-(--bg-surface-raised) text-(--text-primary)'
                    : 'text-(--text-muted) hover:text-(--text-primary)'
                }`}
              >
                <List className="size-3.5" />
                <span className="hidden sm:inline">List</span>
              </button>
            </div>
          </div>

          {/* Clean underline category tabs */}
          <nav
            aria-label="Filter APIs by category"
            className="mt-5 flex gap-6 overflow-x-auto border-b border-(--border-color)"
          >
            {CATALOGUE_CATEGORIES.map((category) => {
              const isActive = activeCategory === category.id
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleCategoryChange(category.id)}
                  className={`-mb-px shrink-0 border-b-2 pb-2.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border-(--accent) text-(--text-primary)'
                      : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
                  }`}
                >
                  {category.label}
                </button>
              )
            })}
          </nav>
        </header>

        {/* Results */}
        <section className="mt-6" aria-live="polite">
          <div className="mb-4 flex items-center justify-between gap-3 text-xs text-(--text-muted)">
            <p className="font-mono tabular-nums">
              {filteredEndpoints.length === 0
                ? '0 results'
                : `Showing ${String(resultStart)}–${String(resultEnd)} of ${String(filteredEndpoints.length)}`}
            </p>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 font-medium text-(--accent) hover:underline"
              >
                <span>Clear filters</span>
                <X className="size-3" />
              </button>
            )}
          </div>

          {paginatedEndpoints.length === 0 ? (
            <div className="rounded-md border border-dashed border-(--border-color) bg-(--bg-surface) py-16 text-center">
              <Search className="mx-auto mb-2.5 size-5 text-(--text-muted)" />
              <h2 className="text-sm font-medium text-(--text-primary)">
                No APIs match your filters
              </h2>
              <p className="mt-1 text-xs text-(--text-muted)">
                Try a different keyword, category, or authentication filter.
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleClearFilters}
                className="mt-4"
              >
                Reset filters
              </Button>
            </div>
          ) : viewMode === 'list' ? (
            <div className="divide-y divide-(--border-subtle) rounded-md border border-(--border-color) bg-(--bg-surface)">
              {paginatedEndpoints.map((item) => {
                const { host, path } = splitEndpointUrl(item.url)
                const playgroundUrl = buildPlaygroundUrl(item)
                const isCorsVerified =
                  item.corsSupport === 'browser-tested' ||
                  item.verification?.status === 'browser-tested'

                return (
                    <article
                      key={item.id}
                      className="group grid gap-4 px-5 py-4 transition-colors hover:bg-(--bg-hover) lg:grid-cols-[minmax(0,1.75fr)_minmax(0,0.85fr)_auto] lg:items-center lg:gap-6"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <MethodBadge method={item.method} size="sm" />
                          <h2 className="text-sm font-semibold text-(--text-primary)">
                            {item.name}
                          </h2>
                          <span className="font-mono text-[11px] capitalize text-(--text-muted)">
                            {item.category}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-(--text-secondary)">
                          {item.description}
                        </p>
                        <div
                          title={item.url}
                          className="mt-1.5 truncate font-mono text-xs"
                        >
                          <span className="font-medium text-(--text-primary)">
                            {host}
                          </span>
                          <span className="text-(--text-muted)">{path}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs">
                        <span className="inline-flex items-center gap-1.5 text-(--text-secondary)">
                          <Lock className="size-3.5 text-(--text-muted)" />
                          {AUTH_LABELS[item.auth]}
                        </span>
                        <span
                          title={
                            item.verification?.note ??
                            (isCorsVerified
                              ? 'Recorded as browser-tested in the registry'
                              : 'CORS is verified when you run a request in the Playground')
                          }
                          className={`inline-flex items-center gap-1.5 ${
                            isCorsVerified
                              ? 'text-(--success)'
                              : 'text-(--text-muted)'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`size-1.5 rounded-full ${
                              isCorsVerified
                                ? 'bg-(--success)'
                                : 'bg-(--border-strong)'
                            }`}
                          />
                          {isCorsVerified
                            ? 'Browser tested'
                            : 'Test in browser'}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 lg:justify-end">
                        {item.docsUrl && (
                          <Button variant="outline" size="sm" asChild>
                            <a
                              href={item.docsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${item.name} documentation`}
                            >
                              <span>Docs</span>
                              <ExternalLink className="size-3.5" />
                            </a>
                          </Button>
                        )}
                        <Button variant="default" size="sm" asChild>
                          <Link
                            to="/playground"
                            search={{
                              url: playgroundUrl,
                              method: item.method,
                              tab: item.sampleBody ? 'body' : 'params',
                              example: item.id,
                            }}
                          >
                            <span>Open</span>
                            <ArrowUpRight className="size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </article>
                )
              })}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {paginatedEndpoints.map((item) => {
                const { host, path } = splitEndpointUrl(item.url)
                const playgroundUrl = buildPlaygroundUrl(item)
                const isCorsVerified =
                  item.corsSupport === 'browser-tested' ||
                  item.verification?.status === 'browser-tested'

                return (
                  <article
                    key={item.id}
                    className="group flex min-w-0 flex-col justify-between rounded-md border border-(--border-color) bg-(--bg-surface) p-4 transition-colors hover:border-(--border-strong)"
                  >
                    <div>
                      {/* Top bar: Method + Category | Auth + CORS */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MethodBadge method={item.method} size="sm" />
                          <span className="font-mono text-[10.5px] capitalize text-(--text-muted)">
                            {item.category}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 font-mono text-[10.5px]">
                          <span className="inline-flex items-center gap-1 text-(--text-muted)">
                            <Lock className="size-3" />
                            {AUTH_LABELS[item.auth]}
                          </span>
                          <span
                            title={
                              item.verification?.note ??
                              (isCorsVerified
                                ? 'Recorded as browser-tested in the registry'
                                : 'CORS is verified when you run a request in the Playground')
                            }
                            className={`inline-flex items-center gap-1 ${
                              isCorsVerified
                                ? 'text-(--success)'
                                : 'text-(--text-muted)'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`size-1.5 rounded-full ${
                                isCorsVerified
                                  ? 'bg-(--success)'
                                  : 'bg-(--border-strong)'
                              }`}
                            />
                            {isCorsVerified
                              ? 'Browser tested'
                              : 'Test in browser'}
                          </span>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h2 className="mt-3.5 text-[14px] font-semibold tracking-[-0.015em] text-(--text-primary)">
                        {item.name}
                      </h2>
                      <p className="mt-1 line-clamp-2 min-h-[38px] text-xs leading-[1.6] text-(--text-secondary)">
                        {item.description}
                      </p>

                      {/* URL bar */}
                      <div
                        title={item.url}
                        className="mt-3 truncate rounded-sm border border-(--border-subtle) bg-(--bg-app) px-2.5 py-1.5 font-mono text-[11px]"
                      >
                        <span className="font-medium text-(--text-primary)">
                          {host}
                        </span>
                        <span className="text-(--text-muted)">{path}</span>
                      </div>
                    </div>

                    {/* Footer: Tags + Actions */}
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-(--border-subtle) pt-3">
                      <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
                        {item.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="truncate rounded-sm bg-(--bg-surface-raised) px-1.5 py-0.5 font-mono text-[10px] text-(--text-muted)"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {item.docsUrl && (
                          <a
                            href={item.docsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${item.name} documentation`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-(--text-muted) transition-colors hover:text-(--text-primary)"
                          >
                            <span>Docs</span>
                            <ExternalLink className="size-3" />
                          </a>
                        )}

                        <Link
                          to="/playground"
                          search={{
                            url: playgroundUrl,
                            method: item.method,
                            tab: item.sampleBody ? 'body' : 'params',
                            example: item.id,
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-(--accent) transition-colors hover:text-(--accent-hover)"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <nav
              aria-label="API catalogue pagination"
              className="mt-8 flex items-center justify-between gap-3 border-t border-(--border-color) pt-4 text-xs text-(--text-muted)"
            >
              <span className="font-mono tabular-nums">
                Page {String(currentPage)} of {String(totalPages)}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1}
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                >
                  <span>Next</span>
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            </nav>
          )}
        </section>

        {/* Honest registry note */}
        <p className="mt-10 border-l-2 border-(--border-strong) pl-3 text-xs leading-relaxed text-(--text-muted)">
          This catalogue is a static, version-controlled registry. Rivet sends
          requests directly from your browser—endpoints marked{' '}
          <code className="font-mono">Test in browser</code> have not been
          pre-verified for CORS.
        </p>
      </div>
    </div>
  )
}
