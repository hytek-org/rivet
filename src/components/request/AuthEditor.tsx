import * as React from 'react'
import { ShieldCheck, Eye, EyeOff } from 'lucide-react'
import type { AuthConfig } from '@/lib/http/types'

interface AuthEditorProps {
  auth: AuthConfig
  onChange: (auth: AuthConfig) => void
}

export function AuthEditor({ auth, onChange }: AuthEditorProps) {
  const [showSecret, setShowSecret] = React.useState(false)

  const handleTypeChange = (type: 'none' | 'bearer' | 'basic') => {
    setShowSecret(false)
    if (type === 'none') {
      onChange({ type: 'none' })
    } else if (type === 'bearer') {
      onChange({ type: 'bearer', token: '' })
    } else {
      onChange({ type: 'basic', username: '', password: '' })
    }
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-(--text-secondary)">
          Authentication
        </span>

        <div
          role="group"
          aria-label="Authentication method"
          className="inline-flex items-center rounded-sm border border-(--border-color) bg-(--bg-app) p-0.5"
        >
          {(
            [
              { id: 'none', label: 'None' },
              { id: 'bearer', label: 'Bearer' },
              { id: 'basic', label: 'Basic' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => handleTypeChange(mode.id)}
              className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-colors ${
                auth.type === mode.id
                  ? 'bg-(--bg-surface) font-semibold text-(--text-primary) shadow-2xs'
                  : 'text-(--text-muted) hover:text-(--text-primary)'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {auth.type === 'none' && (
        <div className="border-y border-(--border-subtle) py-6 text-center text-xs text-(--text-muted)">
          No authorization header will be attached to this request.
        </div>
      )}

      {auth.type === 'bearer' && (
        <div className="space-y-2 border-t border-(--border-subtle) pt-3">
          <label
            htmlFor="rivet-bearer-token"
            className="block font-mono text-[11px] font-medium text-(--text-secondary)"
          >
            Bearer Token
          </label>
          <div className="relative flex items-center">
            <input
              id="rivet-bearer-token"
              type={showSecret ? 'text' : 'password'}
              value={auth.token}
              onChange={(e) =>
                onChange({ type: 'bearer', token: e.target.value })
              }
              placeholder="eyJh..."
              autoComplete="off"
              className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-surface) px-3 pr-9 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:border-(--accent)"
            />
            <button
              type="button"
              onClick={() => setShowSecret((prev) => !prev)}
              className="absolute right-2 rounded-sm p-1 text-(--text-muted) hover:text-(--text-primary)"
              aria-label={showSecret ? 'Hide token' : 'Show token'}
            >
              {showSecret ? (
                <EyeOff className="size-3.5" />
              ) : (
                <Eye className="size-3.5" />
              )}
            </button>
          </div>
          <p className="text-[11px] text-(--text-muted)">
            Sent as{' '}
            <code className="font-mono text-(--text-secondary)">
              Authorization: Bearer &lt;token&gt;
            </code>
          </p>
        </div>
      )}

      {auth.type === 'basic' && (
        <div className="space-y-2.5 border-t border-(--border-subtle) pt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rivet-basic-username"
                className="mb-1 block font-mono text-[11px] font-medium text-(--text-secondary)"
              >
                Username
              </label>
              <input
                id="rivet-basic-username"
                type="text"
                value={auth.username}
                onChange={(e) =>
                  onChange({ ...auth, username: e.target.value })
                }
                placeholder="admin"
                autoComplete="off"
                className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-surface) px-3 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:border-(--accent)"
              />
            </div>
            <div>
              <label
                htmlFor="rivet-basic-password"
                className="mb-1 block font-mono text-[11px] font-medium text-(--text-secondary)"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="rivet-basic-password"
                  type={showSecret ? 'text' : 'password'}
                  value={auth.password}
                  onChange={(e) =>
                    onChange({ ...auth, password: e.target.value })
                  }
                  placeholder="••••••••"
                  autoComplete="off"
                  className="h-8 w-full rounded-sm border border-(--border-color) bg-(--bg-surface) px-3 pr-9 font-mono text-xs text-(--text-primary) placeholder:text-(--text-muted) outline-none focus:border-(--accent)"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((prev) => !prev)}
                  className="absolute right-2 rounded-sm p-1 text-(--text-muted) hover:text-(--text-primary)"
                  aria-label={showSecret ? 'Hide password' : 'Show password'}
                >
                  {showSecret ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-(--text-muted)">
            UTF-8 Base64 encoded as{' '}
            <code className="font-mono text-(--text-secondary)">
              Authorization: Basic &lt;base64&gt;
            </code>
          </p>
        </div>
      )}

      <div className="flex items-start gap-2 border-l-2 border-(--border-strong) pl-2.5 text-[11px] leading-relaxed text-(--text-muted)">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-(--accent)" />
        <span>
          Credentials are sent directly to your target endpoint and are never
          saved in local history, URLs, or copied cURL commands.
        </span>
      </div>
    </div>
  )
}
