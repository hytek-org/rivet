import * as React from 'react'
import {
  ArrowRight,
  Braces,
  Check,
  Clock3,
  Globe2,
  Link2,
  Lock,
  Pause,
  Play,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { NetworkCanvas } from './NetworkCanvas'

interface WorkflowStep {
  number: string
  label: string
  title: string
  description: string
  icon: React.ComponentType<{
    className?: string
    size?: number
    strokeWidth?: number
  }>
  signal: string
  tag: string
}

const steps: WorkflowStep[] = [
  {
    number: '01',
    label: 'Connect',
    title: 'Start with an endpoint.',
    description:
      'Paste any REST URL or bring an endpoint in from Explore or your local Collections. Rivet validates protocols and preserves query parameters automatically.',
    icon: Link2,
    signal: 'ENDPOINT READY',
    tag: 'URL',
  },
  {
    number: '02',
    label: 'Configure',
    title: 'Shape every detail.',
    description:
      'Pick a method, toggle query params and headers, attach Bearer or UTF-8 Basic auth, and validate JSON bodies with exact line and column diagnostics.',
    icon: Braces,
    signal: 'REQUEST CONFIGURED',
    tag: 'SPEC',
  },
  {
    number: '03',
    label: 'Execute',
    title: 'Send straight from your browser.',
    description:
      'Rivet invokes native Fetch with AbortController cancellation and selectable timeouts—zero proxy hop, zero synthetic responses.',
    icon: Send,
    signal: 'NATIVE FETCH',
    tag: 'DIRECT',
  },
  {
    number: '04',
    label: 'Inspect',
    title: 'Read the real response.',
    description:
      'Explore status codes, latency, decoded byte size, exposed headers, and a searchable JSON tree with line-numbered raw view and redacted local history.',
    icon: ShieldCheck,
    signal: 'RESPONSE INSPECTOR',
    tag: '200 OK',
  },
]

function StepStageVisual({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="space-y-3 font-mono text-xs">
        <div className="flex items-center gap-2 rounded-sm border border-(--border-color) bg-(--bg-app)/80 px-3 py-2.5">
          <span className="rounded-sm bg-(--method-get)/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-(--method-get)">
            GET
          </span>
          <span className="min-w-0 flex-1 truncate text-(--text-primary)">
            https://api.example.com/v1/posts
          </span>
          <Check className="size-3.5 shrink-0 text-(--success)" />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-(--text-muted)">
          <span>Protocol: HTTPS</span>
          <span>Effective params synced</span>
          <span className="text-(--accent)">Ready to send</span>
        </div>
      </div>
    )
  }

  if (index === 1) {
    return (
      <div className="divide-y divide-(--border-subtle) rounded-sm border border-(--border-color) bg-(--bg-app)/80 font-mono text-[11.5px]">
        <div className="grid grid-cols-[100px_1fr] gap-2 px-3 py-2">
          <span className="text-(--text-muted)">Accept</span>
          <span className="text-(--text-primary)">application/json</span>
        </div>
        <div className="grid grid-cols-[100px_1fr] gap-2 px-3 py-2">
          <span className="text-(--text-muted)">Query</span>
          <span className="text-(--json-string)">_limit=10&amp;_page=1</span>
        </div>
        <div className="grid grid-cols-[100px_1fr] gap-2 px-3 py-2">
          <span className="text-(--text-muted)">Auth</span>
          <span className="inline-flex items-center gap-1.5 text-(--accent)">
            <Lock className="size-3" />
            Bearer ••••••••
          </span>
        </div>
      </div>
    )
  }

  if (index === 2) {
    return (
      <div className="rounded-sm border border-(--border-color) bg-(--bg-app)/80 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col items-start">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-(--text-muted)">
              Client
            </span>
            <span className="mt-0.5 text-xs font-semibold text-(--text-primary)">
              Browser Fetch
            </span>
          </div>

          <div className="relative flex flex-1 items-center">
            <div className="h-px w-full bg-linear-to-r from-(--accent) via-(--border-strong) to-(--success)" />
            <ArrowRight className="size-3.5 shrink-0 text-(--success)" />
            <span
              aria-hidden="true"
              className="rivet-home-boundary-packet"
            />
          </div>

          <div className="flex flex-col items-end">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-(--text-muted)">
              Origin
            </span>
            <span className="mt-0.5 text-xs font-semibold text-(--text-primary)">
              API Server
            </span>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-(--border-subtle) pt-2.5 font-mono text-[10.5px] text-(--text-muted)">
          <span>Timeout: 30s</span>
          <span>AbortController armed</span>
          <span className="text-(--success)">Zero proxy</span>
        </div>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-sm border border-(--border-color) bg-(--bg-app)/80 font-mono text-[11.5px]">
      <div className="flex items-center gap-3 border-b border-(--border-subtle) px-3 py-2 text-[10.5px]">
        <span className="font-semibold text-(--success)">200 OK</span>
        <span className="tabular-nums text-(--text-secondary)">142 ms</span>
        <span className="tabular-nums text-(--text-muted)">1.2 KB</span>
        <span className="ml-auto text-(--text-muted)">JSON Tree</span>
      </div>
      <div className="space-y-0.5 p-3 leading-relaxed">
        <div>
          <span className="text-(--text-muted)">{'{'}</span>
        </div>
        <div className="pl-4">
          <span className="text-(--json-key)">&quot;id&quot;</span>
          <span className="text-(--text-muted)">: </span>
          <span className="tabular-nums text-(--json-number)">1</span>
          <span className="text-(--text-muted)">,</span>
        </div>
        <div className="pl-4">
          <span className="text-(--json-key)">&quot;status&quot;</span>
          <span className="text-(--text-muted)">: </span>
          <span className="text-(--json-string)">&quot;verified&quot;</span>
          <span className="text-(--text-muted)">,</span>
        </div>
        <div className="pl-4">
          <span className="text-(--json-key)">&quot;proxied&quot;</span>
          <span className="text-(--text-muted)">: </span>
          <span className="text-(--json-boolean)">false</span>
        </div>
        <div>
          <span className="text-(--text-muted)">{'}'}</span>
        </div>
      </div>
    </div>
  )
}

export function HowItWorks() {
  const sectionRef = React.useRef<HTMLElement>(null)
  const [activeStep, setActiveStep] = React.useState(0)
  const [isVisible, setIsVisible] = React.useState(false)
  const [reducedMotion, setReducedMotion] = React.useState(false)
  const [pausedByUser, setPausedByUser] = React.useState(false)

  React.useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  React.useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting)
      },
      { threshold: 0.2 },
    )
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    if (!isVisible || reducedMotion || pausedByUser) return

    const timer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % steps.length)
    }, 3600)
    return () => window.clearInterval(timer)
  }, [isVisible, reducedMotion, pausedByUser])

  const selectStep = React.useCallback((index: number) => {
    setActiveStep(index)
    setPausedByUser(true)
  }, [])

  const current = steps.at(activeStep) ?? steps[0]
  const progressEndX = 125 + activeStep * 250

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="rivet-section rivet-workflow-section scroll-mt-24"
    >
      <div className="rivet-section-heading">
        <div>
          <p className="rivet-eyebrow flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-3 w-0.5 bg-(--accent)"
            />
            <span>The workflow</span>
          </p>
          <h2 className="rivet-section-title">
            From endpoint to insight.
            <br />
            <span>In four deliberate steps.</span>
          </h2>
        </div>
        <p className="rivet-section-intro">
          A clear path from the first URL to a response you can actually
          understand. No proxy layer. No mystery results.
        </p>
      </div>

      {/* Step Rail */}
      <div className="rivet-flow-rail" aria-label="Rivet workflow steps">
        <svg
          className="rivet-flow-line"
          viewBox="0 0 1000 56"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="rivet-flow-track" d="M125 28 H875" />
          <path
            className="rivet-flow-progress"
            d={`M125 28 H${String(progressEndX)}`}
          />
          <path className="rivet-flow-packet-path" d="M125 28 H875" />
        </svg>

        <div className="rivet-flow-steps">
          {steps.map((step, index) => {
            const Icon = step.icon
            const isActive = activeStep === index
            const isComplete = index < activeStep

            return (
              <button
                key={step.number}
                type="button"
                className={cn(
                  'rivet-flow-step',
                  isActive && 'is-active',
                  isComplete && 'is-complete',
                )}
                aria-pressed={isActive}
                onClick={() => selectStep(index)}
              >
                <span className="rivet-flow-node">
                  <Icon size={17} strokeWidth={1.8} />
                </span>
                <span className="rivet-flow-step-meta">
                  <span className="font-mono tabular-nums">{step.number}</span>
                  <span>{step.label}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Cinematic Active Step Stage */}
      <div className="rivet-flow-detail relative" aria-live="off">
        <NetworkCanvas
          density="section"
          className="opacity-45"
        />

        <div className="rivet-flow-detail-copy relative z-10">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-(--text-muted)">
            <span className="text-(--accent)">STEP {current.number}</span>
            <span aria-hidden="true">/</span>
            <span className="border-l-2 border-(--accent) pl-2 text-(--text-secondary)">
              {current.signal}
            </span>
          </div>

          <h3>{current.title}</h3>
          <p>{current.description}</p>

          <div className="mt-6 flex items-center gap-4">
            <div
              className="rivet-flow-pagination mt-0!"
              role="group"
              aria-label="Choose workflow step"
            >
              {steps.map((step, index) => (
                <button
                  key={step.number}
                  type="button"
                  aria-label={`Show step ${step.number}: ${step.label}`}
                  aria-pressed={activeStep === index}
                  onClick={() => selectStep(index)}
                />
              ))}
            </div>

            {!reducedMotion && (
              <button
                type="button"
                onClick={() => setPausedByUser((p) => !p)}
                aria-label={pausedByUser ? 'Resume slideshow' : 'Pause slideshow'}
                className="inline-flex items-center gap-1 rounded-sm border border-(--border-color) bg-(--bg-surface)/70 px-2 py-1 font-mono text-[10px] text-(--text-muted) transition-colors hover:text-(--text-primary)"
              >
                {pausedByUser ? (
                  <>
                    <Play className="size-2.5" />
                    <span>Play</span>
                  </>
                ) : (
                  <>
                    <Pause className="size-2.5" />
                    <span>Pause</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="rivet-flow-visual relative z-10">
          <div className="rivet-flow-visual-top mb-4">
            <span className="inline-flex items-center gap-2 font-mono text-[11px]">
              <span className="text-(--accent)" aria-hidden="true">
                //
              </span>
              RIVET / {current.label.toUpperCase()}
            </span>
            <span className="rivet-flow-visual-state font-mono tabular-nums">
              {current.tag} · {current.signal}
            </span>
          </div>

          <div key={current.number} className="py-2 animate-[rivet-flow-content-in_380ms_ease_both]">
            <StepStageVisual index={activeStep} />
          </div>

          <div className="rivet-flow-visual-footer mt-4">
            <span>
              <Globe2 size={12} /> Browser-native
            </span>
            <span>
              <Clock3 size={12} /> Real timing
            </span>
            <span>
              <Lock size={12} /> Redacted history
            </span>
          </div>

          <div className="rivet-flow-visual-beam" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
