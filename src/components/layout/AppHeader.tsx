import * as React from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  BookOpen,
  Command,
  Compass,
  FolderKanban,
  History as HistoryIcon,
  Menu,
  Moon,
  Search,
  Sun,
  Terminal,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useTheme } from '@/lib/theme/useTheme'
import { RivetLogo } from './brand/RivetLogo'

interface AppHeaderProps {
  onOpenCommandPalette: () => void
}

const navigation = [
  { label: 'Playground', to: '/playground', icon: Terminal },
  { label: 'Collections', to: '/collections', icon: FolderKanban },
  { label: 'Explore', to: '/explore', icon: Compass },
  { label: 'History', to: '/history', icon: HistoryIcon },
  { label: 'Docs', to: '/docs', icon: BookOpen },
] as const

export function AppHeader({ onOpenCommandPalette }: AppHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const [theme, setTheme] = useTheme()
  const currentPath = useRouterState({
    select: (state) => state.location.pathname,
  })

  const toggleTheme = React.useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [setTheme])

  React.useEffect(() => {
    setMobileMenuOpen(false)
  }, [currentPath])

  React.useEffect(() => {
    if (!mobileMenuOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileMenuOpen])

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--bg-surface)_86%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand & navigation */}
        <div className="flex min-w-0 items-center gap-6">
          <Link
            to="/"
            aria-label="Rivet home"
            className="inline-flex shrink-0 items-center rounded-[var(--radius-control)] py-1 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <RivetLogo size={22} showLabel />
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-0.5 md:flex"
          >
            {navigation.map((item) => {
              const Icon = item.icon
              const active =
                currentPath === item.to || currentPath.startsWith(`${item.to}/`)

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`group inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                    active
                      ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)] shadow-[inset_0_0_0_1px_var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    aria-hidden="true"
                    className={`size-3.5 transition-colors ${
                      active
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                    }`}
                    strokeWidth={1.8}
                  />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Utilities */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open search and command palette"
            className="group inline-flex h-8 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-color)] bg-[var(--bg-app)]/80 px-2.5 text-[12px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] sm:w-44 sm:justify-between"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="size-3.5" strokeWidth={1.8} />
              <span className="hidden sm:inline">Jump to...</span>
            </span>
            <kbd className="hidden items-center gap-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--text-muted)] sm:inline-flex">
              <Command className="size-2.5" />K
            </kbd>
          </button>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="size-8 rounded-[var(--radius-control)] border border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? (
              <Sun className="size-3.5" strokeWidth={1.8} />
            ) : (
              <Moon className="size-3.5" strokeWidth={1.8} />
            )}
          </Button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-controls="rivet-mobile-navigation"
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            className="inline-flex size-8 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-raised)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="size-4" strokeWidth={1.8} />
            ) : (
              <Menu className="size-4" strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div
          id="rivet-mobile-navigation"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pb-4 pt-2.5 md:hidden sm:px-6"
        >
          <nav aria-label="Mobile navigation" className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon
              const active =
                currentPath === item.to || currentPath.startsWith(`${item.to}/`)

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-10 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    className={`size-4 ${
                      active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                    }`}
                    strokeWidth={1.8}
                  />
                  <span>{item.label === 'Docs' ? 'Documentation' : item.label}</span>
                  {active && (
                    <span className="ml-auto size-1.5 rounded-full bg-[var(--accent)]" />
                  )}
                </Link>
              )
            })}
          </nav>

          <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false)
                onOpenCommandPalette()
              }}
              className="flex h-10 w-full items-center gap-3 rounded-[var(--radius-control)] px-3 text-[12.5px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <Search className="size-4" />
              <span>Command palette</span>
              <kbd className="ml-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 font-mono text-[10px]">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>
      )}
    </header>
  )
}