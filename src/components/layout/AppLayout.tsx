import * as React from 'react'
import { Command, ShieldCheck } from 'lucide-react'
import { AppHeader } from './AppHeader'
import { CommandPalette } from '@/components/ui/CommandPalette'
import { RivetLogo } from './brand/RivetLogo'

interface AppLayoutProps {
  children: React.ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false)

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === 'k' &&
        !event.repeat &&
        !event.isComposing
      ) {
        event.preventDefault()
        setCommandPaletteOpen((isOpen) => !isOpen)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const openCommandPalette = React.useCallback(() => {
    setCommandPaletteOpen(true)
  }, [])

  const closeCommandPalette = React.useCallback(() => {
    setCommandPaletteOpen(false)
  }, [])

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[var(--bg-app)] text-[var(--text-primary)] antialiased">
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-[var(--radius-control)] bg-[var(--bg-surface-raised)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] shadow-lg focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <AppHeader onOpenCommandPalette={openCommandPalette} />

      <main id="main-content" className="relative flex-1">
        {children}
      </main>

      <footer className="mt-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/70">
        <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-3.5 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <RivetLogo size={18} />
            <span
              aria-hidden="true"
              className="hidden h-3.5 w-px bg-[var(--border-subtle)] sm:block"
            />
            <p className="text-xs text-[var(--text-muted)]">
              Browser-native HTTP inspection &amp; API workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-[var(--text-muted)]">
            <span className="font-mono text-[11px]">Fetch API</span>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" strokeWidth={1.8} />
              Local-only history
            </span>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              ·
            </span>
            <button
              type="button"
              onClick={openCommandPalette}
              className="inline-flex items-center gap-1.5 rounded px-1 py-0.5 transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              aria-label="Open command palette"
            >
              <Command className="size-3" strokeWidth={1.8} />
              <span>Palette</span>
              <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1 py-0.2 font-mono text-[10px] text-[var(--text-secondary)]">
                ⌘K
              </kbd>
            </button>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              ·
            </span>
            <a
              href="https://github.com/hytek-org/rivet"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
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
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </footer>

      <CommandPalette open={commandPaletteOpen} onClose={closeCommandPalette} />
    </div>
  )
}