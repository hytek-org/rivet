import * as React from 'react'
import { CheckCircle2, AlertCircle, Wand2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { validateJsonBody } from '@/lib/http/client'
import type { HttpMethod, BodyType } from '@/lib/http/types'

interface BodyEditorProps {
  method: HttpMethod
  bodyType: BodyType
  body: string
  onChangeType: (type: BodyType) => void
  onChangeBody: (body: string) => void
}

export function BodyEditor({
  method,
  bodyType,
  body,
  onChangeType,
  onChangeBody,
}: BodyEditorProps) {
  const isBodySupported = ['POST', 'PUT', 'PATCH'].includes(method)

  const validation = React.useMemo(() => {
    if (!isBodySupported || bodyType !== 'json') return { valid: true }
    return validateJsonBody(body)
  }, [body, bodyType, isBodySupported])

  const handlePrettify = () => {
    const trimmed = body.trim()
    if (!trimmed) return
    try {
      const parsed: unknown = JSON.parse(trimmed)
      onChangeBody(JSON.stringify(parsed, null, 2))
    } catch {
      // Keep as-is if invalid
    }
  }

  const handleClear = () => {
    onChangeBody('')
  }

  const handleLoadSample = () => {
    const sample = JSON.stringify(
      {
        title: 'New API resource',
        description: 'Testing request payload sent via Rivet',
        active: true,
        priority: 1,
      },
      null,
      2,
    )
    onChangeBody(sample)
    if (bodyType !== 'json') {
      onChangeType('json')
    }
  }

  if (!isBodySupported) {
    return (
      <div className="border-y border-(--border-subtle) py-6 text-center text-xs text-(--text-muted)">
        <code className="font-mono">{method}</code> requests do not send a
        request body in browser <code className="font-mono">fetch</code>.
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      {/* Body format bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Request body format"
          className="inline-flex items-center rounded-sm border border-(--border-color) bg-(--bg-app) p-0.5"
        >
          {(
            [
              { id: 'json', label: 'JSON' },
              { id: 'text', label: 'Raw Text' },
              { id: 'none', label: 'None' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChangeType(mode.id)}
              className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-colors ${
                bodyType === mode.id
                  ? 'bg-(--bg-surface) font-semibold text-(--text-primary) shadow-2xs'
                  : 'text-(--text-muted) hover:text-(--text-primary)'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {bodyType !== 'none' && (
          <div className="flex items-center gap-1.5">
            {bodyType === 'json' && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={handlePrettify}
                disabled={!validation.valid || !body.trim()}
              >
                <Wand2 className="size-3" />
                <span>Format</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handleLoadSample}
            >
              Sample
            </Button>
            {body.trim() && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleClear}
                className="text-(--text-muted) hover:text-(--danger)"
              >
                <Trash2 className="size-3" />
                <span>Clear</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {bodyType === 'none' ? (
        <div className="border-y border-(--border-subtle) py-6 text-center text-xs text-(--text-muted)">
          No request body will be sent with this {method} request.{' '}
          <button
            type="button"
            onClick={() => onChangeType('json')}
            className="ml-1 font-medium text-(--accent) hover:underline"
          >
            Add JSON body
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div
            className={`overflow-hidden rounded-sm border bg-(--bg-surface) transition-colors ${
              bodyType === 'json' && body.trim() && !validation.valid
                ? 'border-(--danger) focus-within:border-(--danger)'
                : 'border-(--border-color) focus-within:border-(--accent)'
            }`}
          >
            <textarea
              aria-label={
                bodyType === 'json' ? 'JSON request body' : 'Raw request body'
              }
              value={body}
              onChange={(e) => onChangeBody(e.target.value)}
              placeholder={
                bodyType === 'json'
                  ? '{\n  "key": "value"\n}'
                  : 'Enter raw request text...'
              }
              rows={9}
              spellCheck={false}
              className="w-full resize-y bg-transparent p-3 font-mono text-xs leading-relaxed text-(--text-primary) placeholder:text-(--text-muted) outline-none"
            />
          </div>

          {bodyType === 'json' && body.trim() && (
            <div
              role="status"
              className={`flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 font-mono text-[11px] ${
                validation.valid
                  ? 'border-(--success)/25 bg-(--success-surface) text-(--success)'
                  : 'border-(--danger)/25 bg-(--danger-surface) text-(--danger)'
              }`}
            >
              {validation.valid ? (
                <>
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  <span>Valid JSON · Content-Type: application/json</span>
                </>
              ) : (
                <>
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>
                    Invalid JSON
                    {validation.line && validation.column
                      ? ` (line ${validation.line}, col ${validation.column})`
                      : ''}
                    : {validation.error}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
