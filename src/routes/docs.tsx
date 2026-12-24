import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Database,
  FolderKanban,
  Keyboard,
  Lock,
  Menu,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MethodBadge } from '@/components/ui/Badge'

export const Route = createFileRoute('/docs')({ component: DocsPage })

const sections = [
  { id: 'introduction', n: '01', title: 'Introduction' },
  { id: 'http-methods', n: '02', title: 'HTTP methods' },
  { id: 'query-params', n: '03', title: 'Query parameters' },
  { id: 'headers', n: '04', title: 'Request headers' },
  { id: 'body-editor', n: '05', title: 'Request body' },
  { id: 'authentication', n: '06', title: 'Authentication' },
  { id: 'execution', n: '07', title: 'Timeouts & cURL' },
  { id: 'responses', n: '08', title: 'Responses' },
  { id: 'cors', n: '09', title: 'Errors & CORS' },
  { id: 'history', n: '10', title: 'Request history' },
  { id: 'collections', n: '11', title: 'Collections' },
  { id: 'catalogue-shortcuts', n: '12', title: 'Explore & shortcuts' },
] as const

function Heading({ n, children }: { n: string; children: ReactNode }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="mt-0.5 inline-flex h-6 min-w-7 items-center justify-center rounded-sm border border-(--border-color) bg-(--bg-surface-raised) px-1.5 font-mono text-[10px] tabular-nums text-(--text-muted)">
        {n}
      </span>
      <h2 className="text-lg font-semibold tracking-[-0.025em] text-(--text-primary) sm:text-xl">
        {children}
      </h2>
    </div>
  )
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-sm border border-(--border-color) bg-(--bg-surface-raised) px-1.5 py-0.5 font-mono text-[0.86em] text-(--text-primary)">
      {children}
    </code>
  )
}

function Note({
  icon,
  title,
  children,
  warning = false,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
  warning?: boolean
}) {
  return (
    <aside
      className={`my-6 rounded-sm border border-l-[3px] p-4 ${
        warning
          ? 'border-amber-500/30 border-l-amber-500 bg-amber-500/5'
          : 'border-(--border-color) border-l-(--accent) bg-(--bg-surface-raised)'
      }`}
    >
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-(--text-primary)">
        <span className={warning ? 'text-amber-500' : 'text-(--accent)'}>
          {icon}
        </span>
        {title}
      </div>
      <div className="space-y-2 text-[13px] leading-6 text-(--text-secondary)">
        {children}
      </div>
    </aside>
  )
}

function DocsPage() {
  const [active, setActive] = useState<string>('introduction')
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if (hash && sections.some((s) => s.id === hash)) {
      setActive(hash)
      document.getElementById(hash)?.scrollIntoView({ block: 'start' })
    }
  }, [])

  useEffect(() => {
    const nodes = sections
      .map((s) => document.getElementById(s.id))
      .filter((node): node is HTMLElement => Boolean(node))
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        const current = visible.at(0)
        if (current) {
          setActive(current.target.id)
        }
      },
      { rootMargin: '-18% 0px -68% 0px' },
    )
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [])

  const goTo = (id: string) => {
    setActive(id)
    setMobileOpen(false)
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
      block: 'start',
    })
    window.history.replaceState(null, '', `#${id}`)
  }

  const nav = () => (
    <nav aria-label="Documentation sections" className="space-y-0.5">
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => goTo(s.id)}
          aria-current={active === s.id ? 'location' : undefined}
          className={`flex w-full items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-left text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent) ${
            active === s.id
              ? 'bg-(--bg-surface-raised) font-medium text-(--text-primary)'
              : 'text-(--text-secondary) hover:bg-(--bg-surface-raised) hover:text-(--text-primary)'
          }`}
        >
          <span
            className={`w-5 font-mono text-[10px] tabular-nums ${
              active === s.id ? 'text-(--accent)' : 'text-(--text-muted)'
            }`}
          >
            {s.n}
          </span>
          <span className="truncate">{s.title}</span>
          {active === s.id && (
            <span className="ml-auto size-1.5 shrink-0 rounded-full bg-(--accent)" />
          )}
        </button>
      ))}
    </nav>
  )

  return (
    <div className="min-h-full bg-(--bg-app) text-(--text-primary)">
      <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-10">
        <div className="mb-6 flex items-center justify-between border-b border-(--border-color) pb-4 lg:hidden">
          <div className="flex items-center gap-2 text-xs font-semibold text-(--text-secondary)">
            <BookOpen size={14} className="text-(--accent)" />
            <span>Documentation Sections</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Toggle documentation navigation"
            className="inline-flex size-9 items-center justify-center rounded-sm border border-(--border-color) text-(--text-secondary) hover:bg-(--bg-surface-raised) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)"
          >
            <Menu size={16} />
          </button>
        </div>

        {mobileOpen && (
          <div className="mb-6 rounded-sm border border-(--border-color) bg-(--bg-surface) p-2 lg:hidden">
            {nav()}
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[215px_minmax(0,740px)] lg:gap-12 xl:grid-cols-[220px_minmax(0,740px)_185px] xl:gap-14">
          <aside className="hidden lg:block">
            <div className="sticky top-20">
              <div className="mb-3 flex items-center gap-2 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-(--text-muted)">
                <BookOpen size={12} /> Documentation
              </div>
              <div className="mb-3 border-t border-(--border-color)" />
              {nav()}
              <div className="mt-6 space-y-1.5 border-t border-(--border-color) pt-4">
                <Link
                  to="/collections"
                  className="flex items-center gap-2 px-2 text-[11px] text-(--text-muted) hover:text-(--text-primary)"
                >
                  Collections <ArrowUpRight size={11} className="ml-auto" />
                </Link>
                <Link
                  to="/explore"
                  className="flex items-center gap-2 px-2 text-[11px] text-(--text-muted) hover:text-(--text-primary)"
                >
                  Explore APIs <ArrowUpRight size={11} className="ml-auto" />
                </Link>
              </div>
            </div>
          </aside>

          <main className="min-w-0">
            <header className="mb-12 border-b border-(--border-color) pb-9 sm:mb-14 sm:pb-10">
              <div className="mb-4 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-(--accent)">
                <span className="size-1.5 rounded-full bg-(--accent)" />
                Technical reference
              </div>
              <h1 className="text-[32px] font-semibold leading-[1.12] tracking-[-0.045em] text-(--text-primary) sm:text-[40px]">
                Rivet Documentation
              </h1>
              <p className="mt-4 max-w-[620px] text-[14px] leading-7 text-(--text-secondary) sm:text-[15px]">
                An accurate technical guide to Rivet&apos;s browser-native HTTP
                engine, response inspector, redacted history, private local
                collections, and public API catalogue.
              </p>
              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 border-t border-(--border-color) pt-4 text-[11px] text-(--text-muted)">
                <span className="inline-flex items-center gap-2">
                  <Terminal size={13} /> Native Fetch · Zero proxy
                </span>
                <span className="inline-flex items-center gap-2">
                  <Database size={13} /> IndexedDB Collections
                </span>
                <span className="inline-flex items-center gap-2">
                  <Lock size={13} /> Privacy by default
                </span>
              </div>
            </header>

            <div className="space-y-12 sm:space-y-14">
              {/* 01 */}
              <section id="introduction" className="scroll-mt-20">
                <Heading n="01">Introduction &amp; Architecture</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    Rivet is a minimal, browser-native HTTP workspace built for
                    developers who want to construct requests, inspect real
                    responses, organize private API collections, and explore
                    public REST endpoints without desktop installers, accounts,
                    or remote proxy servers.
                  </p>
                  <p>
                    Every request executes directly from your browser using{' '}
                    <Code>window.fetch</Code> with{' '}
                    <Code>cache: &apos;no-cache&apos;</Code> and{' '}
                    <Code>AbortController</Code>. Rivet never simulates
                    responses, never routes traffic through an intermediary
                    server, and never uploads your collections, environments, or
                    credentials.
                  </p>
                </div>

                <div className="mt-6 overflow-x-auto rounded-sm border border-(--border-color)">
                  <table className="w-full min-w-[460px] text-left text-[12px]">
                    <thead className="border-b border-(--border-color) bg-(--bg-surface-raised) text-[11px] font-semibold text-(--text-muted)">
                      <tr>
                        <th className="px-3.5 py-2.5">Data</th>
                        <th className="px-3.5 py-2.5">Storage</th>
                        <th className="px-3.5 py-2.5">Key / Database</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-(--border-color) text-(--text-secondary)">
                      <tr>
                        <td className="px-3.5 py-2.5 font-medium text-(--text-primary)">
                          Collections, folders, requests &amp; environments
                        </td>
                        <td className="px-3.5 py-2.5">IndexedDB (local)</td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px]">
                          rivet_collections_db
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-medium text-(--text-primary)">
                          Request history (max 50, redacted)
                        </td>
                        <td className="px-3.5 py-2.5">localStorage</td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px]">
                          rivet_request_history
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-medium text-(--text-primary)">
                          Explore layout preference
                        </td>
                        <td className="px-3.5 py-2.5">localStorage</td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px]">
                          rivet_explore_view
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-medium text-(--text-primary)">
                          Playground Auth credentials
                        </td>
                        <td className="px-3.5 py-2.5">Memory only</td>
                        <td className="px-3.5 py-2.5 text-(--text-muted)">
                          Never persisted
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 02 */}
              <section id="http-methods" className="scroll-mt-20">
                <Heading n="02">Supported HTTP Methods</Heading>
                <p className="mb-5 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  Rivet supports the five primary REST HTTP verbs. Request
                  bodies are attached only for <Code>POST</Code>,{' '}
                  <Code>PUT</Code>, and <Code>PATCH</Code> when body mode is not{' '}
                  <Code>none</Code> and the payload is non-empty.
                </p>
                <div className="overflow-hidden rounded-sm border border-(--border-color)">
                  {(
                    [
                      [
                        'GET',
                        'Retrieves a resource representation. Request bodies are excluded by the Fetch standard.',
                      ],
                      [
                        'POST',
                        'Submits a JSON or text payload to create a resource or trigger an action.',
                      ],
                      [
                        'PUT',
                        'Replaces an existing resource representation with the supplied request body.',
                      ],
                      [
                        'PATCH',
                        'Applies partial updates to an existing resource.',
                      ],
                      [
                        'DELETE',
                        'Requests deletion of the target resource. Request bodies are omitted.',
                      ],
                    ] as const
                  ).map(([method, description], i) => (
                    <div
                      key={method}
                      className={`grid grid-cols-[76px_minmax(0,1fr)] items-center gap-4 px-4 py-3 sm:grid-cols-[88px_minmax(0,1fr)] ${
                        i ? 'border-t border-(--border-color)' : ''
                      }`}
                    >
                      <MethodBadge method={method} size="sm" />
                      <p className="text-[12px] leading-6 text-(--text-secondary) sm:text-[13px]">
                        {description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 03 */}
              <section id="query-params" className="scroll-mt-20">
                <Heading n="03">Query Parameters &amp; URL Sync</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    The Playground maintains bidirectional synchronization
                    between the URL bar and the structured Params editor. You
                    can add, edit, duplicate, toggle, or remove individual rows
                    without mutating disabled entries.
                  </p>
                  <ul className="list-disc space-y-2 pl-5 marker:text-(--accent)">
                    <li>
                      <strong className="text-(--text-primary)">
                        Standard encoding:
                      </strong>{' '}
                      Enabled rows with non-empty keys are compiled via{' '}
                      <Code>URLSearchParams.append()</Code>, preserving
                      duplicate parameter names and properly encoding special
                      characters.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Existing URL queries:
                      </strong>{' '}
                      When the Params table is empty, any query string already
                      present on the base URL is preserved untouched.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Effective URL preview:
                      </strong>{' '}
                      The request composer displays the live compiled URL with a
                      one-click copy control before dispatch.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        URL validation:
                      </strong>{' '}
                      Only absolute <Code>http://</Code> and{' '}
                      <Code>https://</Code> URLs are accepted.
                    </li>
                  </ul>
                </div>
              </section>

              {/* 04 */}
              <section id="headers" className="scroll-mt-20">
                <Heading n="04">Request Headers &amp; Browser Restrictions</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    You can add, edit, duplicate, toggle, or remove custom
                    request headers. Headers are applied with{' '}
                    <Code>Headers.append()</Code>, and invalid HTTP header
                    names or non-ISO-8859-1 values are caught and reported as{' '}
                    <Code>invalid_header</Code> errors before sending.
                  </p>
                  <p>
                    Because Rivet runs natively inside the browser, the W3C
                    Fetch specification forbids JavaScript from setting certain
                    headers. Rivet skips these headers during dispatch instead
                    of claiming they were sent:
                  </p>
                </div>
                <Note
                  warning
                  icon={<AlertCircle size={15} />}
                  title="Forbidden Fetch headers"
                >
                  <p className="font-mono text-[11px] leading-6 text-(--text-primary)">
                    Accept-Charset, Accept-Encoding,
                    Access-Control-Request-Headers,
                    Access-Control-Request-Method, Connection, Content-Length,
                    Cookie, Cookie2, Date, DNT, Expect, Host, Keep-Alive,
                    Origin, Referer, Set-Cookie, Set-Cookie2, TE, Trailer,
                    Transfer-Encoding, Upgrade, Via, Sec-*, Proxy-*
                  </p>
                  <p>
                    Rivet flags these directly in the Headers editor with a
                    reason explaining why the browser controls them.
                  </p>
                </Note>
              </section>

              {/* 05 */}
              <section id="body-editor" className="scroll-mt-20">
                <Heading n="05">Request Body &amp; Validation</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    For <Code>POST</Code>, <Code>PUT</Code>, and{' '}
                    <Code>PATCH</Code> requests, Rivet supports three body
                    modes: <Code>none</Code>, <Code>json</Code>, and{' '}
                    <Code>text</Code>. Your raw payload is never silently
                    rewritten before dispatch.
                  </p>
                  <ul className="list-disc space-y-2 pl-5 marker:text-(--accent)">
                    <li>
                      <strong className="text-(--text-primary)">
                        Real-time JSON validation:
                      </strong>{' '}
                      Syntax errors are detected as you type with line and
                      column diagnostics when reported by the JavaScript engine.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Prettify action:
                      </strong>{' '}
                      Formats valid JSON with 2-space indentation.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Automatic Content-Type:
                      </strong>{' '}
                      Attaches{' '}
                      <Code>application/json; charset=utf-8</Code> for non-empty
                      JSON bodies unless you already enabled a custom{' '}
                      <Code>Content-Type</Code> header.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Tab preservation:
                      </strong>{' '}
                      Switching between Params, Headers, Body, and Auth keeps
                      your draft body intact.
                    </li>
                  </ul>
                </div>
              </section>

              {/* 06 */}
              <section id="authentication" className="scroll-mt-20">
                <Heading n="06">Authentication &amp; Credential Safety</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    Rivet supports <Code>Bearer Token</Code> and{' '}
                    <Code>Basic Auth</Code> via the Auth tab. When active, the
                    generated <Code>Authorization</Code> header automatically
                    overrides any manual <Code>Authorization</Code> row in the
                    Headers tab.
                  </p>
                  <ul className="list-disc space-y-2 pl-5 marker:text-(--accent)">
                    <li>
                      <strong className="text-(--text-primary)">
                        Bearer Token:
                      </strong>{' '}
                      Sends <Code>Authorization: Bearer &lt;token&gt;</Code>{' '}
                      (trimmed).
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Basic Auth:
                      </strong>{' '}
                      Encodes <Code>username:password</Code> using UTF-8-safe
                      Base64 (<Code>TextEncoder</Code> + <Code>btoa</Code>),
                      supporting non-Latin1 characters.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Masked inputs:
                      </strong>{' '}
                      Secret values are masked by default with accessible
                      show/hide toggles.
                    </li>
                  </ul>
                  <Note
                    icon={<ShieldCheck size={15} />}
                    title="Privacy-first credential handling"
                  >
                    <p>
                      Playground credentials exist only in memory for the active
                      session and are never written to{' '}
                      <Code>localStorage</Code>, route query parameters, request
                      history, or copied cURL snippets.
                    </p>
                  </Note>
                </div>
              </section>

              {/* 07 */}
              <section id="execution" className="scroll-mt-20">
                <Heading n="07">Timeouts, Cancellation &amp; cURL Copy</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    The request composer gives you direct control over request
                    lifecycle and sharing:
                  </p>
                  <ul className="list-disc space-y-2 pl-5 marker:text-(--accent)">
                    <li>
                      <strong className="text-(--text-primary)">
                        Selectable timeouts:
                      </strong>{' '}
                      Choose <Code>10s</Code>, <Code>30s</Code> (default),{' '}
                      <Code>60s</Code>, or <Code>120s</Code>. Requests exceeding
                      the timeout are aborted via <Code>AbortController</Code>{' '}
                      and reported as <Code>timeout</Code>.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        In-flight cancellation:
                      </strong>{' '}
                      Click <strong>Cancel</strong> while a request is running
                      to abort it immediately. Cancelled requests are classified
                      as <Code>abort</Code> rather than server failures.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Redacted cURL copy:
                      </strong>{' '}
                      The Copy cURL action skips restricted browser headers and
                      replaces sensitive header values (<Code>Authorization</Code>
                      , <Code>Cookie</Code>, <Code>X-API-Key</Code>,{' '}
                      <Code>X-Auth-Token</Code>, etc.) and auth secrets with{' '}
                      <Code>&lt;redacted&gt;</Code>.
                    </li>
                  </ul>
                </div>
              </section>

              {/* 08 */}
              <section id="responses" className="scroll-mt-20">
                <Heading n="08">Response Inspection</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    Every response is measured with{' '}
                    <Code>performance.now()</Code> latency timing and inspected
                    across three tabs: <strong>Body</strong>,{' '}
                    <strong>Headers</strong>, and <strong>Metadata</strong>.
                  </p>
                  <ul className="list-disc space-y-2 pl-5 marker:text-(--accent)">
                    <li>
                      <strong className="text-(--text-primary)">
                        Interactive JSON viewer:
                      </strong>{' '}
                      Supports expand/collapse all, text search across keys and
                      values (up to 250 matches), JSONPath copy, line wrap
                      toggle, and line numbers in Raw view.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Large-payload guard:
                      </strong>{' '}
                      Bodies larger than <Code>200,000</Code> characters are
                      truncated in the renderer to keep the UI responsive while
                      preserving clipboard copy.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Empty &amp; no-body statuses:
                      </strong>{' '}
                      HTTP <Code>204</Code>, <Code>205</Code>, and{' '}
                      <Code>304</Code> responses render an explicit empty-body
                      state.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Binary &amp; invalid JSON:
                      </strong>{' '}
                      Binary content types (images, PDF, audio, video, archives,{' '}
                      <Code>application/octet-stream</Code>) are read via{' '}
                      <Code>arrayBuffer()</Code> and summarized by byte size.
                      Malformed JSON payloads stay inspectable as raw text with
                      the parse error surfaced.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Size transparency:
                      </strong>{' '}
                      For text responses, byte size reflects the decoded UTF-8
                      payload (not compressed wire transfer size, which browsers
                      do not reliably expose across CORS).
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Response headers:
                      </strong>{' '}
                      Only headers exposed by the remote server (including{' '}
                      <Code>Access-Control-Expose-Headers</Code>) are visible to
                      browser JavaScript.
                    </li>
                  </ul>
                </div>
              </section>

              {/* 09 */}
              <section id="cors" className="scroll-mt-20">
                <Heading n="09">Error Classification &amp; Browser CORS</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    Rivet classifies failed requests into explicit kinds:{' '}
                    <Code>invalid_url</Code>, <Code>invalid_header</Code>,{' '}
                    <Code>timeout</Code>, <Code>abort</Code>,{' '}
                    <Code>mixed_content</Code>, <Code>network</Code>, and{' '}
                    <Code>unknown</Code>.
                  </p>
                </div>
                <Note
                  icon={<AlertCircle size={15} />}
                  title="Why browser Fetch errors can look ambiguous"
                >
                  <ul className="list-disc space-y-2 pl-4">
                    <li>
                      <strong className="text-(--text-primary)">
                        Opaque rejections:
                      </strong>{' '}
                      When <Code>fetch()</Code> throws a network{' '}
                      <Code>TypeError</Code>, browsers intentionally hide
                      whether the cause was a CORS block, DNS failure, TLS
                      certificate issue, or connection reset. Rivet states this
                      honestly instead of guessing.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Missing CORS headers:
                      </strong>{' '}
                      The target API must return{' '}
                      <Code>Access-Control-Allow-Origin</Code> allowing your
                      origin (and handle preflight <Code>OPTIONS</Code> requests
                      for custom headers or non-simple methods).
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Mixed content:
                      </strong>{' '}
                      HTTPS origins block plain <Code>http://</Code> requests.
                      Target an <Code>https://</Code> endpoint or run Rivet
                      locally over HTTP.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Offline detection:
                      </strong>{' '}
                      When <Code>navigator.onLine === false</Code>, Rivet
                      reports that the browser appears offline.
                    </li>
                  </ul>
                </Note>
              </section>

              {/* 10 */}
              <section id="history" className="scroll-mt-20">
                <Heading n="10">Request History</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    Rivet keeps a bounded local history of your latest{' '}
                    <strong>50</strong> requests in <Code>localStorage</Code>{' '}
                    under <Code>rivet_request_history</Code>.
                  </p>
                  <ul className="list-disc space-y-2 pl-5 marker:text-(--accent)">
                    <li>
                      <strong className="text-(--text-primary)">
                        Automatic secret redaction:
                      </strong>{' '}
                      URL userinfo, sensitive query and OAuth fragment
                      parameters, sensitive headers, and secret-like JSON body
                      keys are redacted before storage.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Unstructured bodies &amp; error text:
                      </strong>{' '}
                      Plain <Code>text</Code> bodies are omitted from history,
                      and failed entries store only a generic{' '}
                      <Code>Request failed</Code> marker so raw exception
                      strings cannot leak secrets.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Validation &amp; migration:
                      </strong>{' '}
                      On load, history entries are runtime-validated and
                      re-sanitized automatically. You can delete individual
                      entries or clear the entire history at any time.
                    </li>
                  </ul>
                </div>
              </section>

              {/* 11 */}
              <section id="collections" className="scroll-mt-20">
                <Heading n="11">Private Collections &amp; Environments</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    The{' '}
                    <Link
                      to="/collections"
                      className="font-medium text-(--accent) hover:underline"
                    >
                      Collections workspace
                    </Link>{' '}
                    lets you organize APIs into collections and nested folders,
                    edit and execute requests using the same HTTP engine as the
                    Playground, and persist everything privately in your
                    browser&apos;s IndexedDB (<Code>rivet_collections_db</Code>).
                  </p>
                  <ul className="list-disc space-y-2 pl-5 marker:text-(--accent)">
                    <li>
                      <strong className="text-(--text-primary)">
                        Environments &amp; variables:
                      </strong>{' '}
                      Define reusable environments (e.g., Local, Staging,
                      Production) with <Code>{'{{variable}}'}</Code>{' '}
                      substitution at execution time, masked secret variables,
                      and unresolved-variable warnings without mutating saved
                      requests.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Import formats:
                      </strong>{' '}
                      Rivet Collection JSON, Postman Collection v2.1 JSON,
                      OpenAPI 3.x JSON, OpenAPI 3.x YAML, and cURL commands,
                      with import preview and duplicate strategies (skip, keep
                      both, replace).
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Export formats:
                      </strong>{' '}
                      Export single requests, folders, individual collections,
                      selected collections, or the full workspace as Rivet JSON,
                      Postman v2.1 JSON, OpenAPI 3.x JSON, or cURL. Multi-collection
                      and workspace exports bundle into a downloadable ZIP.
                      Secrets are redacted by default unless you explicitly opt
                      in.
                    </li>
                    <li>
                      <strong className="text-(--text-primary)">
                        Flexible workspace:
                      </strong>{' '}
                      The Collections sidebar is collapsible and resizable to
                      fit your screen.
                    </li>
                  </ul>
                  <Note
                    icon={<FolderKanban size={15} />}
                    title="Local-only storage notice"
                  >
                    <p>
                      Collections are never synced to Rivet servers. Clearing
                      browser storage, switching browsers/devices, or using
                      private browsing may remove local data. Export backups
                      regularly to protect your workspace.
                    </p>
                  </Note>
                </div>
              </section>

              {/* 12 */}
              <section id="catalogue-shortcuts" className="scroll-mt-20">
                <Heading n="12">Explore Catalogue &amp; Keyboard Shortcuts</Heading>
                <div className="space-y-4 text-[13px] leading-7 text-(--text-secondary) sm:text-[14px]">
                  <p>
                    The{' '}
                    <Link
                      to="/explore"
                      className="font-medium text-(--accent) hover:underline"
                    >
                      Explore catalogue
                    </Link>{' '}
                    is a static, reviewable registry committed in{' '}
                    <Code>src/lib/catalogue/registry.json</Code>. Filter by
                    search query, category, or auth requirement, and toggle
                    between <strong>Cards</strong> and <strong>List</strong>{' '}
                    views (persisted in <Code>localStorage</Code> under{' '}
                    <Code>rivet_explore_view</Code>).
                  </p>
                  <p>
                    To contribute a public endpoint, validate your entry offline
                    with <Code>npm run validate:catalogue</Code> and open a pull
                    request.
                  </p>
                </div>

                <div className="mt-6 overflow-hidden rounded-sm border border-(--border-color)">
                  <div className="flex items-center gap-2 border-b border-(--border-color) bg-(--bg-surface-raised) px-4 py-2 text-[11px] font-semibold text-(--text-muted)">
                    <Keyboard size={13} /> Keyboard shortcuts
                  </div>
                  {(
                    [
                      ['⌘ K / Ctrl K', 'Open the command palette'],
                      ['⌘ ↵ / Ctrl ↵', 'Send request (in Playground / Collections)'],
                      ['↑ / ↓ / ↵', 'Navigate and select results in command palette'],
                      ['Esc', 'Close modals, menus, or command palette'],
                    ] as const
                  ).map(([shortcut, action], i) => (
                    <div
                      key={shortcut}
                      className={`grid grid-cols-[120px_minmax(0,1fr)] items-center gap-4 px-4 py-2.5 text-[12px] sm:grid-cols-[140px_minmax(0,1fr)] ${
                        i ? 'border-t border-(--border-color)' : ''
                      }`}
                    >
                      <kbd className="w-fit rounded-sm border border-(--border-color) bg-(--bg-surface-raised) px-2 py-0.5 font-mono text-[11px] text-(--text-primary)">
                        {shortcut}
                      </kbd>
                      <span className="text-(--text-secondary)">{action}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <footer className="mt-16 border-t border-(--border-color) pt-8 sm:mt-20">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-md">
                  <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-(--text-muted)">
                    <Terminal size={12} /> Continue building
                  </div>
                  <h3 className="text-lg font-semibold tracking-[-0.03em]">
                    Ready to send a request?
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-6 text-(--text-secondary)">
                    Open the Playground for quick inspection or Collections for
                    organized local APIs.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" asChild>
                    <Link
                      to="/playground"
                      search={{
                        url: 'https://jsonplaceholder.typicode.com/posts/1',
                        method: 'GET',
                        tab: 'params',
                      }}
                    >
                      <Terminal className="mr-1.5 size-3.5" /> Open Playground{' '}
                      <ArrowUpRight className="ml-1.5 size-3.5" />
                    </Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/collections">Collections</Link>
                  </Button>
                </div>
              </div>

              <div className="mt-9 flex flex-col gap-3 border-t border-(--border-color) pt-4 text-[10px] text-(--text-muted) sm:flex-row sm:items-center sm:justify-between">
                <span>Rivet · Browser-native HTTP workspace</span>
                <div className="flex items-center gap-4">
                  <a
                    href="https://github.com/hytek-org/rivet"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-(--text-secondary) transition-colors hover:text-(--text-primary)"
                  >
                    <svg
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        fillRule="evenodd"
                        d="M12.006 2a9.847 9.847 0 0 0-6.484 2.44 10.32 10.32 0 0 0-3.393 6.17 10.48 10.48 0 0 0 1.317 6.955 10.045 10.045 0 0 0 5.4 4.418c.504.095.683-.223.683-.494 0-.245-.01-1.052-.014-1.908-2.78.62-3.366-1.21-3.366-1.21a2.711 2.711 0 0 0-1.11-1.5c-.907-.637.07-.621.07-.621.317.044.62.163.885.346.266.183.487.426.647.71.135.253.318.476.538.655a2.079 2.079 0 0 0 2.37.196c.045-.52.27-1.006.635-1.37-2.219-.259-4.554-1.138-4.554-5.07a4.022 4.022 0 0 1 1.031-2.75 3.77 3.77 0 0 1 .096-2.713s.839-.275 2.749 1.05a9.26 9.26 0 0 1 5.004 0c1.906-1.325 2.74-1.05 2.74-1.05.37.858.406 1.828.101 2.713a4.017 4.017 0 0 1 1.029 2.75c0 3.939-2.339 4.805-4.564 5.058a2.471 2.471 0 0 1 .679 1.897c0 1.372-.012 2.477-.012 2.814 0 .272.18.592.687.492a10.05 10.05 0 0 0 5.388-4.421 10.473 10.473 0 0 0 1.313-6.948 10.32 10.32 0 0 0-3.39-6.165A9.847 9.847 0 0 0 12.007 2Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Star on GitHub</span>
                  </a>
                  <Link
                    to="/"
                    className="w-fit transition-colors hover:text-(--text-primary)"
                  >
                    Back to home <ArrowUpRight className="inline size-3" />
                  </Link>
                </div>
              </div>
            </footer>
          </main>

          <aside className="hidden xl:block">
            <div className="sticky top-20 pl-2">
              <div className="mb-4 text-[10px] font-semibold uppercase tracking-[0.13em] text-(--text-muted)">
                On this page
              </div>
              <nav
                aria-label="On this page"
                className="space-y-0.5 border-l border-(--border-color)"
              >
                {sections.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goTo(s.id)}
                    aria-current={active === s.id ? 'location' : undefined}
                    className={`-ml-px block w-full border-l-2 py-1 pl-3 text-left text-[11px] leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent) ${
                      active === s.id
                        ? 'border-(--accent) font-medium text-(--text-primary)'
                        : 'border-transparent text-(--text-muted) hover:text-(--text-primary)'
                    }`}
                  >
                    {s.title}
                  </button>
                ))}
              </nav>
              <div className="mt-8 rounded-sm border border-(--border-color) p-3.5">
                <div className="mb-2 text-[11px] font-medium">
                  Need a test endpoint?
                </div>
                <p className="text-[11px] leading-5 text-(--text-muted)">
                  Browse the curated catalogue or save your own private APIs in
                  Collections.
                </p>
                <Link
                  to="/explore"
                  className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-(--accent) hover:opacity-80"
                >
                  Explore APIs <ArrowUpRight size={11} />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
