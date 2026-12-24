import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  FolderKanban,
  Globe2,
  Lock,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MethodBadge } from '@/components/ui/Badge'
import { RequestWorkspacePreview } from '@/components/home/RequestWorkspacePreview'
import { LiveRequestDemo } from '@/components/marketing/LiveRequestDemo'
import { HowItWorks } from '@/components/marketing/HowItWorks'
import { NetworkCanvas } from '@/components/marketing/NetworkCanvas'
import { RivetAppIcon } from '@/components/layout/brand/RivetLogo'

export const Route = createFileRoute('/')({
  component: IndexPage,
})

const quickStartEndpoints = [
  {
    method: 'GET' as const,
    name: 'Fetch a single post',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
  },
  {
    method: 'POST' as const,
    name: 'Create a post payload',
    url: 'https://jsonplaceholder.typicode.com/posts',
  },
  {
    method: 'GET' as const,
    name: 'Open-Meteo weather forecast',
    url: 'https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current=temperature_2m',
  },
]

const toolkitItems = [
  'GET · POST · PUT · PATCH · DELETE',
  'Query parameters',
  'Custom headers',
  'Bearer and Basic auth',
  'JSON and text bodies',
  'Cancellation and timeouts',
  'Response headers and metadata',
  'Private local collections',
  'Local request history',
  'Keyboard command palette',
]

const specifications = [
  { label: 'HTTP Methods', value: 'GET, POST, PUT, PATCH, DELETE' },
  {
    label: 'Request Authoring',
    value: 'Query params, headers, JSON syntax validation, cURL export',
  },
  {
    label: 'Private Collections',
    value: 'IndexedDB storage, nested folders, Postman & OpenAPI import/export',
  },
  {
    label: 'Environments',
    value: '{{variable}} substitution with masked secret variables',
  },
  {
    label: 'Authentication',
    value: 'Bearer token & UTF-8 Basic auth (never persisted)',
  },
  {
    label: 'Lifecycle & Safety',
    value: 'AbortController cancellation, selectable timeouts, ⌘K / ⌘↵',
  },
]

function Eyebrow({ children }: { children: string }) {
  return (
    <p className="rivet-eyebrow flex items-center gap-2">
      <span
        aria-hidden="true"
        className="inline-block h-3 w-[2px] bg-(--accent)"
      />
      <span>{children}</span>
    </p>
  )
}

function IndexPage() {
  return (
    <div className="rivet-home">
      {/* Hero */}
      <section className="rivet-home-hero">
        <NetworkCanvas className="rivet-home-hero-canvas" density="hero" />
        <div
          aria-hidden="true"
          className="rivet-home-hero-glow rivet-home-hero-glow-a"
        />
        <div
          aria-hidden="true"
          className="rivet-home-hero-glow rivet-home-hero-glow-b"
        />

        <div className="rivet-home-container">
          <div className="rivet-home-hero-grid">
            <div className="rivet-home-hero-copy">
              <div className="rivet-home-eyebrow">
                <Terminal className="size-3.5 text-(--accent)" strokeWidth={2} />
                <span>Browser-native</span>
                <span className="rivet-home-eyebrow-divider" aria-hidden="true" />
                <span>HTTP Workspace</span>
              </div>

              <h1 className="rivet-home-title">
                Make every request <span>inspectable.</span>
              </h1>

              <p className="rivet-home-lede">
                Build HTTP requests, organize private local API collections, and
                debug real responses directly in your browser—with no proxy and
                no account required.
              </p>

              <div className="rivet-home-actions">
                <Button size="lg" className="rivet-home-primary-button" asChild>
                  <Link
                    to="/playground"
                    search={{
                      url: 'https://jsonplaceholder.typicode.com/posts/1',
                      method: 'GET',
                      tab: 'params',
                    }}
                  >
                    <Terminal className="size-4" />
                    <span>Open Playground</span>
                    <ArrowUpRight className="size-4" />
                  </Link>
                </Button>

                <Link to="/collections" className="rivet-home-secondary-action">
                  <FolderKanban className="size-4" />
                  <span>Collections</span>
                </Link>

                <Link
                  to="/explore"
                  search={{ q: '', category: 'all', page: 1 }}
                  className="rivet-home-secondary-action"
                >
                  <Compass className="size-4" />
                  <span>Explore APIs</span>
                </Link>
              </div>

              <div className="rivet-home-proofline">
                <span>
                  <Globe2 className="size-3.5" />
                  Native Fetch API
                </span>
                <i aria-hidden="true" />
                <span>
                  <Lock className="size-3.5" />
                  IndexedDB Collections
                </span>
                <i aria-hidden="true" />
                <span>
                  <ShieldCheck className="size-3.5" />
                  Zero Secret Persistence
                </span>
              </div>
            </div>

            <div className="rivet-home-hero-product">
              <div className="rivet-home-product-frame">
                <div className="rivet-home-product-frame-top">
                  <div className="rivet-home-window-controls" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="rivet-home-product-breadcrumb">
                    rivet <span>/</span> playground
                  </div>
                  <div className="rivet-home-product-live font-mono tabular-nums">
                    200 OK · 142 ms
                  </div>
                </div>

                <RequestWorkspacePreview />

                <div className="rivet-home-product-caption">
                  <span>ABORTS · TIMEOUTS · JSON TREE</span>
                  <span>
                    <Zap className="size-3 text-(--accent)" />
                    Direct browser execution · Credentials redacted
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="rivet-home-container">
        {/* Signal Strip */}
        <div className="rivet-home-signal-strip">
          <div className="rivet-home-signal-lead">
            <span className="font-mono text-(--accent)" aria-hidden="true">
              //
            </span>
            EXECUTION GUARANTEES
          </div>
          <div className="rivet-home-signal-item">
            <span>01</span>
            Real browser Fetch (no proxy)
          </div>
          <div className="rivet-home-signal-item">
            <span>02</span>
            Private IndexedDB Collections
          </div>
          <div className="rivet-home-signal-item">
            <span>03</span>
            Postman &amp; OpenAPI Import/Export
          </div>
        </div>

        {/* Full-Width Live Request Workbench */}
        <section className="rivet-section" aria-label="Live request workbench">
          <div className="rivet-section-heading">
            <div>
              <Eyebrow>Interactive Workbench</Eyebrow>
              <h2 className="rivet-section-title">
                One workspace. <span>A real request.</span>
              </h2>
            </div>
            <p className="rivet-section-intro">
              Send a live request directly from your browser. This workbench
              runs Rivet&apos;s actual RequestBuilder, Fetch engine, and
              ResponseViewer—never canned mock data.
            </p>
          </div>

          <LiveRequestDemo />
        </section>

        {/* Animated 4-Step Workflow */}
        <HowItWorks />

        {/* Capabilities */}
        <section className="rivet-section rivet-home-capabilities">
          <div className="rivet-section-heading">
            <div>
              <Eyebrow>Architecture</Eyebrow>
              <h2 className="rivet-section-title">
                Engineered for <span>signal over chrome.</span>
              </h2>
            </div>
            <p className="rivet-section-intro">
              Every surface is built for daily API debugging—fast keyboard
              navigation, honest error classification, and zero account lock-in.
            </p>
          </div>

          <div className="rivet-home-capability-grid">
            <article className="rivet-home-capability">
              <div className="rivet-home-capability-top">
                <Terminal className="size-4" />
                <span>01</span>
              </div>
              <h3>Unified Request Composer</h3>
              <p>
                Bidirectional URL and query param sync, restricted Fetch header
                detection, JSON validation with line/column errors, and redacted
                cURL copy.
              </p>
              <span className="rivet-home-capability-rule" aria-hidden="true" />
            </article>

            <article className="rivet-home-capability">
              <div className="rivet-home-capability-top">
                <FolderKanban className="size-4" />
                <span>02</span>
              </div>
              <h3>Private Local Collections</h3>
              <p>
                Organize endpoints in nested folders, switch environments with{' '}
                <code className="font-mono">{'{{variables}}'}</code>, and bulk
                import/export ZIP bundles—all stored locally in IndexedDB.
              </p>
              <span className="rivet-home-capability-rule" aria-hidden="true" />
            </article>

            <article className="rivet-home-capability">
              <div className="rivet-home-capability-top">
                <ShieldCheck className="size-4" />
                <span>03</span>
              </div>
              <h3>Honest Diagnostics</h3>
              <p>
                Distinguishes timeouts, user cancellations, mixed content, and
                opaque CORS/network rejections without fabricating status codes
                or sizes.
              </p>
              <span className="rivet-home-capability-rule" aria-hidden="true" />
            </article>
          </div>
        </section>

        {/* Essentials & Open Source Contribution */}
        <section className="grid gap-10 border-y border-(--border-color) py-12 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:py-16">
          <div>
            <p className="rivet-kicker">The essentials</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.045em] text-(--text-primary) sm:text-3xl">
              A capable HTTP toolkit.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-(--text-secondary)">
              The controls developers reach for every day, organized around the
              request and its response.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {toolkitItems.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-2 rounded-sm border border-(--border-color) bg-(--bg-surface) px-2.5 py-1.5 text-[11px] text-(--text-secondary)"
                >
                  <Check size={12} className="text-(--success)" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="border-t border-(--border-color) pt-8 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <p className="rivet-kicker">Open source, not open-ended</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.045em] text-(--text-primary) sm:text-3xl">
              Help make the catalogue better.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-(--text-secondary)">
              Add public APIs through a reviewed pull request. Each entry is
              structured, checked for duplicates and metadata quality, and kept
              in version control. Reachability is not treated as a substitute
              for a browser CORS test.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button variant="outline" size="sm" className="font-semibold" asChild>
                <a
                  href="https://github.com/hytek-org/rivet/blob/main/CONTRIBUTING.md#adding-an-api"
                  target="_blank"
                  rel="noreferrer"
                >
                  <BookOpen size={14} /> Contribution guide{' '}
                  <ArrowUpRight size={13} />
                </a>
              </Button>
              <Button variant="ghost" size="sm" className="font-semibold" asChild>
                <a
                  href="https://github.com/hytek-org/rivet"
                  target="_blank"
                  rel="noreferrer"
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
                  </svg>{' '}
                  View source
                </a>
              </Button>
            </div>
          </div>
        </section>

        {/* Quick Starts & Explore */}
        <section className="rivet-section rivet-home-explore-section">
          <div className="rivet-home-explore-copy">
            <Eyebrow>Public API Directory</Eyebrow>
            <h2 className="rivet-section-title">
              Test verified APIs <span>in one click.</span>
            </h2>
            <p className="rivet-section-intro">
              Jump straight into the Playground with curated CORS-enabled REST
              endpoints, or browse the full directory by category.
            </p>

            <div className="rivet-home-inline-facts">
              <span>
                <Zap className="size-3.5" />
                Pre-populated query params and sample JSON bodies
              </span>
              <span>
                <Globe2 className="size-3.5" />
                Verified public CORS support
              </span>
            </div>

            <Link
              to="/explore"
              search={{ q: '', category: 'all', page: 1 }}
              className="rivet-home-text-link"
            >
              <span>Browse API directory</span>
              <ArrowUpRight className="size-4" />
            </Link>
          </div>

          <div className="rivet-home-catalogue-visual">
            <div className="rivet-home-catalogue-top">
              <div>
                <div className="rivet-home-catalogue-mark">
                  <Compass className="size-4" />
                </div>
                <div>
                  <strong>PUBLIC DIRECTORY</strong>
                  <small>CORS-ENABLED ENDPOINTS</small>
                </div>
              </div>
              <span className="rivet-home-catalogue-count">3 QUICK STARTS</span>
            </div>

            <div className="rivet-home-catalogue-list">
              {quickStartEndpoints.map((ep) => (
                <Link
                  key={ep.url}
                  to="/playground"
                  search={{
                    url: ep.url,
                    method: ep.method,
                    tab: 'params',
                  }}
                  className="rivet-home-catalogue-row"
                >
                  <MethodBadge method={ep.method} size="sm" />
                  <div className="rivet-home-catalogue-endpoint">
                    <strong>{ep.name}</strong>
                    <small>{ep.url}</small>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0" />
                </Link>
              ))}
            </div>

            <div className="rivet-home-catalogue-bottom">
              <span>Opens directly in Playground</span>
              <span>Save to any Collection</span>
            </div>
          </div>
        </section>

        {/* Local-first Privacy & Specifications */}
        <section className="rivet-section rivet-home-local-section">
          <div className="rivet-home-local-copy">
            <Eyebrow>Privacy Architecture</Eyebrow>
            <h2 className="rivet-section-title">
              Your API data stays <span>in your browser.</span>
            </h2>
            <p className="rivet-section-intro">
              Rivet never proxies your traffic or uploads your collections,
              environments, or credentials to a backend server.
            </p>

            <div className="rivet-home-privacy-points">
              <div>
                <Lock className="size-4" />
                <div>
                  <strong>IndexedDB Collections &amp; Redacted History</strong>
                  <small>
                    Bearer tokens, Basic credentials, and sensitive headers are
                    stripped from history and redacted by default in exports.
                  </small>
                </div>
              </div>
              <div>
                <ShieldCheck className="size-4" />
                <div>
                  <strong>Direct Browser-to-API Boundary</strong>
                  <small>
                    Requests travel straight from your browser to the target
                    API endpoint via native Fetch.
                  </small>
                </div>
              </div>
            </div>

            <Link to="/docs" className="rivet-home-text-link">
              <span>Read security &amp; browser runtime docs</span>
              <ArrowUpRight className="size-4" />
            </Link>
          </div>

          <div className="rivet-home-boundary-visual relative overflow-hidden">
            <div className="relative z-10 flex flex-col justify-between gap-10">
              {/* Top editorial header */}
              <div className="flex items-center justify-between border-b border-(--border-subtle) pb-3.5">
                <span className="font-mono text-[10.5px] tracking-[0.14em] uppercase text-(--text-muted)">
                  Architecture · Request Path
                </span>
                <span className="font-mono text-[10.5px] tracking-[0.08em] text-(--success)">
                  ● Direct connection
                </span>
              </div>

              {/* Clean floating optical path (no nested card boxes) */}
              <div className="relative flex flex-col items-stretch gap-6 py-4 sm:flex-row sm:items-center sm:gap-0">
                {/* Browser endpoint */}
                <div className="flex items-center gap-3.5 sm:flex-col sm:items-start sm:gap-2">
                  <div className="relative flex size-12 items-center justify-center rounded-full border border-(--accent)/35 bg-(--accent)/10 text-(--accent) shadow-[0_0_32px_-8px_var(--accent)]">
                    <Terminal className="size-5" strokeWidth={1.6} />
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold tracking-[-0.02em] text-(--text-primary)">
                      Your Browser
                    </div>
                    <div className="font-mono text-[11px] text-(--text-muted)">
                      IndexedDB · Native Fetch
                    </div>
                  </div>
                </div>

                {/* Luminous optical fiber trace */}
                <div className="relative mx-0 flex flex-1 flex-col items-center px-4 sm:mx-6">
                  <span className="mb-2 font-mono text-[10px] tracking-[0.14em] uppercase text-(--text-secondary)">
                    TLS · No Intermediary
                  </span>
                  <div className="relative h-px w-full bg-linear-to-r from-(--accent) via-(--border-strong) to-(--success)">
                    <span
                      aria-hidden="true"
                      className="rivet-home-boundary-packet"
                    />
                  </div>
                  <span className="mt-2 font-mono text-[10px] text-(--text-muted)">
                    Zero Rivet proxy hops
                  </span>
                </div>

                {/* Target API endpoint */}
                <div className="flex items-center gap-3.5 sm:flex-col sm:items-end sm:gap-2 sm:text-right">
                  <div className="relative flex size-12 items-center justify-center rounded-full border border-(--success)/35 bg-(--success-surface) text-(--success) shadow-[0_0_32px_-8px_var(--success)]">
                    <Globe2 className="size-5" strokeWidth={1.6} />
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold tracking-[-0.02em] text-(--text-primary)">
                      Target API
                    </div>
                    <div className="font-mono text-[11px] text-(--text-muted)">
                      Origin · CORS-governed
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean architectural metrics strip */}
              <dl className="grid grid-cols-3 gap-4 border-t border-(--border-subtle) pt-4 font-mono text-[11px]">
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-(--text-muted)">
                    Proxy Hops
                  </dt>
                  <dd className="mt-1 text-base font-semibold tabular-nums text-(--text-primary)">
                    0
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-(--text-muted)">
                    Cloud Sync
                  </dt>
                  <dd className="mt-1 text-base font-semibold text-(--text-primary)">
                    None
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-(--text-muted)">
                    Secrets Saved
                  </dt>
                  <dd className="mt-1 text-base font-semibold tabular-nums text-(--success)">
                    0
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Specifications */}
        <section className="rivet-section rivet-home-specs">
          <div className="rivet-home-specs-heading">
            <Eyebrow>Specifications</Eyebrow>
            <h2 className="rivet-section-title">
              Built for daily <span>API engineering.</span>
            </h2>
          </div>

          <div className="rivet-home-specs-content">
            <dl className="rivet-home-specs-list">
              {specifications.map((spec) => (
                <div key={spec.label}>
                  <dt>{spec.label}</dt>
                  <dd>{spec.value}</dd>
                </div>
              ))}
            </dl>

            <div className="rivet-home-docs-link-row">
              <span>
                <BookOpen className="size-3.5" />
                Full technical reference &amp; browser CORS guide
              </span>
              <Link to="/docs" className="rivet-home-text-link">
                <span>Read Documentation</span>
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Final CTA featuring the Rivet Logo */}
        <section className="rivet-home-final-cta" aria-label="Launch Rivet">
          <div className="rivet-home-final-content">
            <div className="inline-flex items-center gap-2.5">
              <RivetAppIcon size={32} />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-(--text-muted)">
                RIVET HTTP WORKSPACE
              </span>
            </div>

            <h2 className="mt-5">
              Get straight to <span>the response.</span>
            </h2>
            <p>
              Open the Playground to inspect a live endpoint, or organize your
              private APIs inside local Collections.
            </p>

            <div className="rivet-home-actions">
              <Button size="lg" className="rivet-home-primary-button" asChild>
                <Link
                  to="/playground"
                  search={{
                    url: 'https://jsonplaceholder.typicode.com/posts/1',
                    method: 'GET',
                    tab: 'params',
                  }}
                >
                  <Terminal className="size-4" />
                  <span>Launch Rivet</span>
                  <ArrowUpRight className="size-4" />
                </Link>
              </Button>

              <Link to="/collections" className="rivet-home-secondary-action">
                <FolderKanban className="size-4" />
                <span>Open Collections</span>
              </Link>
            </div>
          </div>

          <div className="rivet-home-final-panel">
            <div className="flex items-center justify-between border-b border-(--border-subtle) px-4 py-2.5 font-mono text-[11px] text-(--text-muted)">
              <span>WORKSPACE READY</span>
              <span className="border-l-2 border-(--success) pl-2 text-(--success)">
                LOCAL
              </span>
            </div>
            <div className="divide-y divide-(--border-subtle)">
              {quickStartEndpoints.map((ep) => (
                <Link
                  key={ep.url}
                  to="/playground"
                  search={{ url: ep.url, method: ep.method, tab: 'params' }}
                  className="group flex items-center gap-3 px-4 py-3 text-xs transition-colors hover:bg-(--bg-hover)"
                >
                  <MethodBadge method={ep.method} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-medium text-(--text-primary) group-hover:text-(--accent)">
                    {ep.name}
                  </span>
                  <ArrowUpRight className="size-3.5 shrink-0 text-(--text-muted) transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-(--accent)" />
                </Link>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-(--border-subtle) bg-(--bg-app)/60 px-4 py-2 font-mono text-[10.5px] text-(--text-muted)">
              <span>⌘K Command palette</span>
              <span>⌘↵ Send</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}