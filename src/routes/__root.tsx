import {
  Link,
  Outlet,
  createRootRoute,
  useRouterState,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { ArrowLeft, ArrowUpRight, Terminal } from 'lucide-react'

import '../styles.css'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/Button'

export const Route = createRootRoute({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
})

function NotFoundComponent() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  return (
    <section className="flex min-h-[calc(100vh-8rem)] items-center justify-center bg-(--bg-app) px-4 py-16 text-(--text-primary) sm:px-6">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-(--text-muted)">
          <span className="inline-flex items-center rounded-sm border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-500 tabular-nums">
            404
          </span>
          <span>Route not found</span>
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-[-0.035em] text-(--text-primary) sm:text-3xl">
          This endpoint doesn&apos;t exist.
        </h1>

        <p className="mt-3 text-sm leading-6 text-(--text-secondary)">
          No route matched{' '}
          <code className="rounded-sm border border-(--border-color) bg-(--bg-surface-raised) px-1.5 py-0.5 font-mono text-[12px] text-(--text-primary) wrap-break-word">
            {pathname}
          </code>
          . Check the address or jump back into the workspace.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-2.5">
          <Button size="sm" asChild>
            <Link
              to="/playground"
              search={{
                url: 'https://jsonplaceholder.typicode.com/posts/1',
                method: 'GET',
                tab: 'params',
              }}
            >
              <Terminal className="mr-1.5 size-3.5" />
              Open Playground
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/">
              <ArrowLeft className="mr-1.5 size-3.5" />
              Back to Home
            </Link>
          </Button>
        </div>

        <nav
          aria-label="Workspace shortcuts"
          className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-(--border-color) pt-5 text-xs text-(--text-muted)"
        >
          <Link
            to="/collections"
            className="inline-flex items-center gap-1 transition-colors hover:text-(--text-primary)"
          >
            Collections <ArrowUpRight className="size-3" />
          </Link>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 transition-colors hover:text-(--text-primary)"
          >
            Explore APIs <ArrowUpRight className="size-3" />
          </Link>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 transition-colors hover:text-(--text-primary)"
          >
            History <ArrowUpRight className="size-3" />
          </Link>
          <Link
            to="/docs"
            className="inline-flex items-center gap-1 transition-colors hover:text-(--text-primary)"
          >
            Docs <ArrowUpRight className="size-3" />
          </Link>
        </nav>
      </div>
    </section>
  )
}

function RootComponent() {
  return (
    <AppLayout>
      <Outlet />

      <TanStackDevtools
        config={{
          position: 'bottom-right',
        }}
        plugins={[
          {
            name: 'TanStack Router',
            render: <TanStackRouterDevtoolsPanel />,
          },
        ]}
      />
    </AppLayout>
  )
}
