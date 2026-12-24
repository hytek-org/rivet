import * as React from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  FileJson,
  Search,
  WrapText,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export interface JsonViewerProps {
  value: unknown
  className?: string
  defaultExpandDepth?: number
  maxHeightClassName?: string
  showToolbar?: boolean
  title?: string
}

type JsonPrimitive = string | number | boolean | null

interface MatchEntry {
  path: string
  keyText?: string
  valueText?: string
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function formatPath(segments: Array<string | number>): string {
  if (segments.length === 0) return '$'
  return segments.reduce<string>((acc, seg) => {
    if (typeof seg === 'number') return `${acc}[${seg}]`
    return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(seg)
      ? `${acc}.${seg}`
      : `${acc}[${JSON.stringify(seg)}]`
  }, '$')
}

function collectMatches(
  value: unknown,
  query: string,
  segments: Array<string | number>,
  out: MatchEntry[],
  limit = 250,
) {
  if (!query || out.length >= limit) return
  const q = query.toLowerCase()
  const path = formatPath(segments)

  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      collectMatches(item, query, [...segments, idx], out, limit)
    })
    return
  }

  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (out.length >= limit) return
      if (k.toLowerCase().includes(q)) {
        out.push({ path: formatPath([...segments, k]), keyText: k })
      }
      collectMatches(v, query, [...segments, k], out, limit)
    }
    return
  }

  const text = value === null ? 'null' : String(value)
  if (text.toLowerCase().includes(q)) {
    out.push({ path, valueText: text })
  }
}

function HighlightedText({
  text,
  query,
  activePath,
  path,
  className,
  style,
}: {
  text: string
  query: string
  activePath?: string
  path: string
  className?: string
  style?: React.CSSProperties
}) {
  if (!query) {
    return (
      <span className={className} style={style}>
        {text}
      </span>
    )
  }

  const lower = text.toLowerCase()
  const q = query.toLowerCase()
  const idx = lower.indexOf(q)
  if (idx === -1) {
    return (
      <span className={className} style={style}>
        {text}
      </span>
    )
  }

  const before = text.slice(0, idx)
  const hit = text.slice(idx, idx + query.length)
  const after = text.slice(idx + query.length)
  const isActive = activePath === path

  return (
    <span className={className} style={style}>
      {before}
      <mark
        className={cn(
          'px-0.5 font-medium',
          isActive ? 'rivet-json-match-active' : 'rivet-json-match',
        )}
      >
        {hit}
      </mark>
      {after}
    </span>
  )
}

function PrimitiveNode({
  value,
  query,
  activePath,
  path,
}: {
  value: JsonPrimitive
  query: string
  activePath?: string
  path: string
}) {
  if (value === null) {
    return (
      <HighlightedText
        text="null"
        query={query}
        activePath={activePath}
        path={path}
        className="italic"
        style={{ color: 'var(--json-null)' }}
      />
    )
  }
  if (typeof value === 'boolean') {
    return (
      <HighlightedText
        text={String(value)}
        query={query}
        activePath={activePath}
        path={path}
        className="font-medium"
        style={{ color: 'var(--json-boolean)' }}
      />
    )
  }
  if (typeof value === 'number') {
    return (
      <HighlightedText
        text={String(value)}
        query={query}
        activePath={activePath}
        path={path}
        className="tabular-nums"
        style={{ color: 'var(--json-number)' }}
      />
    )
  }
  return (
    <HighlightedText
      text={JSON.stringify(value)}
      query={query}
      activePath={activePath}
      path={path}
      style={{ color: 'var(--json-string)' }}
    />
  )
}

export function JsonViewer({
  value,
  className,
  defaultExpandDepth = 2,
  maxHeightClassName = 'max-h-[460px]',
  showToolbar = true,
  title = 'application/json',
}: JsonViewerProps) {
  const [viewMode, setViewMode] = React.useState<'tree' | 'raw'>('tree')
  const [wrapLines, setWrapLines] = React.useState(true)
  const [query, setQuery] = React.useState('')
  const [matchIndex, setMatchIndex] = React.useState(0)
  const [collapsedPaths, setCollapsedPaths] = React.useState<Set<string>>(() => new Set())
  const [expandedOverrides, setExpandedOverrides] = React.useState<Set<string>>(() => new Set())
  const [forceExpandAll, setForceExpandAll] = React.useState<boolean | null>(null)
  const [copiedKey, setCopiedKey] = React.useState<'all' | 'path' | null>(null)
  const [selectedPath, setSelectedPath] = React.useState<string>('$')

  const searchInputRef = React.useRef<HTMLInputElement>(null)

  const normalizedValue = React.useMemo(() => {
    if (typeof value === 'string') {
      try {
        return JSON.parse(value) as unknown
      } catch {
        return value
      }
    }
    return value
  }, [value])

  const formattedRaw = React.useMemo(() => {
    if (typeof normalizedValue === 'string') return normalizedValue
    try {
      return JSON.stringify(normalizedValue, null, 2)
    } catch {
      return String(normalizedValue)
    }
  }, [normalizedValue])

  const matches = React.useMemo(() => {
    const out: MatchEntry[] = []
    if (query.trim()) {
      collectMatches(normalizedValue, query.trim(), [], out)
    }
    return out
  }, [normalizedValue, query])

  React.useEffect(() => {
    setMatchIndex(0)
    if (matches[0]) {
      setSelectedPath(matches[0].path)
    }
  }, [matches])

  const activeMatchPath = matches[matchIndex]?.path ?? selectedPath

  const checkCollapsed = React.useCallback(
    (path: string, depth: number) => {
      if (query.trim()) return false
      if (forceExpandAll === true) return false
      if (forceExpandAll === false) return depth > 0
      if (expandedOverrides.has(path)) return false
      if (collapsedPaths.has(path)) return true
      return depth >= defaultExpandDepth
    },
    [collapsedPaths, defaultExpandDepth, expandedOverrides, forceExpandAll, query],
  )

  const handleToggleNode = React.useCallback(
    (path: string, depth: number) => {
      setForceExpandAll(null)
      const currentlyCollapsed = checkCollapsed(path, depth)
      if (currentlyCollapsed) {
        setExpandedOverrides((prev) => new Set(prev).add(path))
        setCollapsedPaths((prev) => {
          const next = new Set(prev)
          next.delete(path)
          return next
        })
      } else {
        setCollapsedPaths((prev) => new Set(prev).add(path))
        setExpandedOverrides((prev) => {
          const next = new Set(prev)
          next.delete(path)
          return next
        })
      }
    },
    [checkCollapsed],
  )

  const copyText = React.useCallback((text: string, kind: 'all' | 'path') => {
    void navigator.clipboard.writeText(text)
    setCopiedKey(kind)
    window.setTimeout(() => setCopiedKey(null), 1300)
  }, [])

  const stepMatch = React.useCallback(
    (delta: number) => {
      if (matches.length === 0) return
      const next = (matchIndex + delta + matches.length) % matches.length
      setMatchIndex(next)
      setSelectedPath(matches[next].path)
    },
    [matchIndex, matches],
  )

  const handleExpandAll = React.useCallback(() => {
    setCollapsedPaths(new Set())
    setExpandedOverrides(new Set())
    setForceExpandAll(true)
  }, [])

  const handleCollapseAll = React.useCallback(() => {
    setCollapsedPaths(new Set())
    setExpandedOverrides(new Set())
    setForceExpandAll(false)
  }, [])

  const rawLines = React.useMemo(() => formattedRaw.split('\n'), [formattedRaw])

  const byteSize = React.useMemo(() => {
    try {
      return new TextEncoder().encode(formattedRaw).length
    } catch {
      return formattedRaw.length
    }
  }, [formattedRaw])

  const renderNode = (
    node: unknown,
    segments: Array<string | number>,
    depth: number,
    propKey?: string,
    hasTrailingComma = false,
  ): React.ReactNode => {
    const path = formatPath(segments)
    const isContainer = Array.isArray(node) || isPlainObject(node)
    const isSelected = activeMatchPath === path

    const keyLabel =
      propKey !== undefined ? (
        <>
          <HighlightedText
            text={JSON.stringify(propKey)}
            query={query.trim()}
            activePath={activeMatchPath}
            path={path}
            style={{ color: 'var(--json-key)' }}
          />
          <span className="mr-1.5 text-(--text-muted)">:</span>
        </>
      ) : null

    if (!isContainer) {
      return (
        <div
          key={path}
          onClick={(e) => {
            e.stopPropagation()
            setSelectedPath(path)
          }}
          className={cn(
            'group flex items-baseline gap-1.5 rounded-sm py-0.5 pr-2 font-mono text-[12px] leading-[1.65]',
            isSelected && 'bg-(--accent)/9',
            'hover:bg-(--bg-hover)',
          )}
          style={{ paddingLeft: `${depth * 16 + 22}px` }}
        >
          {keyLabel}
          <PrimitiveNode
            value={node as JsonPrimitive}
            query={query.trim()}
            activePath={activeMatchPath}
            path={path}
          />
          {hasTrailingComma && <span className="text-(--text-muted)">,</span>}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              copyText(path, 'path')
            }}
            title={`Copy path ${path}`}
            className="ml-auto hidden rounded px-1 py-0.5 font-sans text-[10px] text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary) group-hover:inline-flex"
          >
            path
          </button>
        </div>
      )
    }

    const isArray = Array.isArray(node)
    const entries: Array<[string | number, unknown]> = isArray
      ? node.map((v, i) => [i, v])
      : Object.entries(node)

    const openBrace = isArray ? '[' : '{'
    const closeBrace = isArray ? ']' : '}'
    const collapsed = checkCollapsed(path, depth)
    const summaryLabel = isArray
      ? `${entries.length} ${entries.length === 1 ? 'item' : 'items'}`
      : `${entries.length} ${entries.length === 1 ? 'key' : 'keys'}`

    return (
      <div key={path} className="relative">
        <div
          onClick={() => setSelectedPath(path)}
          className={cn(
            'group flex items-center gap-1 rounded-sm py-0.5 pr-2 font-mono text-[12px] leading-[1.65]',
            isSelected && 'bg-(--accent)/8',
            'hover:bg-(--bg-hover)',
          )}
          style={{ paddingLeft: `${depth * 16 + 2}px` }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handleToggleNode(path, depth)
            }}
            aria-label={collapsed ? `Expand ${path}` : `Collapse ${path}`}
            className="inline-flex size-4 shrink-0 items-center justify-center rounded text-(--text-muted) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
          >
            {collapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </button>

          {keyLabel}
          <span className="text-(--text-muted)">{openBrace}</span>

          {collapsed && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleToggleNode(path, depth)
                }}
                className="mx-1 rounded bg-(--bg-surface-raised) px-1.5 py-0.5 font-sans text-[10.5px] font-medium text-(--text-secondary) hover:text-(--text-primary)"
              >
                {summaryLabel}
              </button>
              <span className="text-(--text-muted)">{closeBrace}</span>
              {hasTrailingComma && <span className="text-(--text-muted)">,</span>}
            </>
          )}
        </div>

        {!collapsed && (
          <>
            <div className="relative">
              <span
                aria-hidden="true"
                className="rivet-json-guide pointer-events-none absolute bottom-1 top-0"
                style={{ left: `${depth * 16 + 9}px` }}
              />
              {entries.map(([k, v], i) =>
                renderNode(
                  v,
                  [...segments, k],
                  depth + 1,
                  isArray ? undefined : String(k),
                  i < entries.length - 1,
                ),
              )}
            </div>

            <div
              className="font-mono text-[12px] leading-[1.65] text-(--text-muted)"
              style={{ paddingLeft: `${depth * 16 + 22}px` }}
            >
              {closeBrace}
              {hasTrailingComma && <span>,</span>}
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-(--radius-panel) border border-(--border-color) bg-(--bg-app)',
        className,
      )}
    >
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--border-subtle) bg-(--bg-surface) px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileJson className="size-3.5 shrink-0 text-(--accent)" strokeWidth={1.8} />
            <span className="font-mono text-[11px] font-medium text-(--text-secondary)">
              {title}
            </span>
            <span className="font-mono text-[10.5px] text-(--text-muted) tabular-nums">
              {byteSize < 1024 ? `${byteSize} B` : `${(byteSize / 1024).toFixed(1)} KB`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Search */}
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2 size-3 text-(--text-muted)" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    stepMatch(e.shiftKey ? -1 : 1)
                  }
                }}
                placeholder="Filter keys or values..."
                aria-label="Filter JSON keys or values"
                className="h-7 w-40 rounded-[5px] border border-(--border-color) bg-(--bg-app) pl-6 pr-12 font-mono text-[11px] text-(--text-primary) placeholder:font-sans focus:border-(--accent) focus:outline-none sm:w-48"
              />
              {query && (
                <div className="absolute right-1.5 flex items-center gap-1 font-mono text-[10px] text-(--text-muted) tabular-nums">
                  <span>
                    {matches.length > 0 ? `${matchIndex + 1}/${matches.length}` : '0'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear JSON filter"
                    className="rounded hover:text-(--text-primary)"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Tree / Raw toggle */}
            <div
              role="group"
              aria-label="JSON view mode"
              className="inline-flex rounded-[5px] border border-(--border-color) bg-(--bg-app) p-0.5"
            >
              {(['tree', 'raw'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    'rounded-sm px-2 py-0.5 text-[11px] font-medium capitalize transition-colors',
                    viewMode === mode
                      ? 'bg-(--bg-surface) text-(--text-primary) shadow-[0_1px_1px_rgb(0_0_0/0.06)]'
                      : 'text-(--text-muted) hover:text-(--text-primary)',
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>

            {viewMode === 'tree' ? (
              <>
                <button
                  type="button"
                  onClick={handleExpandAll}
                  title="Expand all nodes"
                  className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-(--border-color) bg-(--bg-surface) px-2 text-[11px] text-(--text-secondary) hover:border-(--border-strong) hover:text-(--text-primary)"
                >
                  <ChevronsUpDown className="size-3" />
                  <span className="hidden sm:inline">Expand</span>
                </button>
                <button
                  type="button"
                  onClick={handleCollapseAll}
                  title="Collapse nested nodes"
                  className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-(--border-color) bg-(--bg-surface) px-2 text-[11px] text-(--text-secondary) hover:border-(--border-strong) hover:text-(--text-primary)"
                >
                  <ChevronsDownUp className="size-3" />
                  <span className="hidden sm:inline">Collapse</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setWrapLines((w) => !w)}
                title="Toggle line wrap"
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-[5px] border px-2 text-[11px] transition-colors',
                  wrapLines
                    ? 'border-(--accent)/40 bg-(--accent)/10 text-(--accent)'
                    : 'border-(--border-color) bg-(--bg-surface) text-(--text-secondary)',
                )}
              >
                <WrapText className="size-3" />
                <span>Wrap</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => copyText(formattedRaw, 'all')}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-(--border-color) bg-(--bg-surface) px-2 text-[11px] font-medium text-(--text-secondary) hover:border-(--border-strong) hover:text-(--text-primary)"
            >
              {copiedKey === 'all' ? (
                <>
                  <Check className="size-3 text-(--success)" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      <div className={cn('overflow-auto p-3', maxHeightClassName)}>
        {viewMode === 'raw' ? (
          <div className="font-mono text-[12px] leading-[1.65] text-(--text-primary)">
            {rawLines.map((line, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="w-8 shrink-0 select-none text-right tabular-nums text-(--text-muted)/60"
                >
                  {idx + 1}
                </span>
                <span
                  className={cn(
                    'min-w-0 flex-1',
                    wrapLines
                      ? 'whitespace-pre-wrap wrap-break-word'
                      : 'whitespace-pre',
                  )}
                >
                  {line || ' '}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div role="tree" aria-label="JSON response tree">
            {renderNode(normalizedValue, [], 0)}
          </div>
        )}
      </div>

      {/* Path inspector footer */}
      <div className="flex items-center justify-between gap-3 border-t border-(--border-subtle) bg-(--bg-surface) px-3 py-1.5 text-[11px] text-(--text-muted)">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 font-sans text-[10px] uppercase tracking-[0.08em]">
            Path
          </span>
          <code className="truncate text-[11px] text-(--text-primary)">
            {selectedPath}
          </code>
        </div>
        <button
          type="button"
          onClick={() => copyText(selectedPath, 'path')}
          className="shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-(--text-secondary) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)"
        >
          {copiedKey === 'path' ? 'Path copied' : 'Copy path'}
        </button>
      </div>
    </div>
  )
}