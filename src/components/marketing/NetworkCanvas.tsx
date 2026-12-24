import * as React from 'react'

interface NetworkCanvasProps {
  className?: string
  density?: 'hero' | 'section'
}

/**
 * Bespoke cinematic signal-contour background with volumetric horizon lighting
 * and subtle physical film grain. Designed specifically for Rivet's HTTP workspace:
 * smooth optical wave strata inspired by precision telemetry instruments rather
 * than generic square grids.
 */
export function NetworkCanvas({
  className = '',
  density = 'hero',
}: NetworkCanvasProps) {
  const wrapperRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)

  React.useEffect(() => {
    const wrapper = wrapperRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: true })
    if (!wrapper || !canvas || !ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    // Build a tiny tileable offscreen grain texture once
    const grainCanvas = document.createElement('canvas')
    grainCanvas.width = 128
    grainCanvas.height = 128
    const gctx = grainCanvas.getContext('2d')
    let grainPatternDark: CanvasPattern | null = null
    let grainPatternLight: CanvasPattern | null = null

    if (gctx) {
      const imgDark = gctx.createImageData(128, 128)
      const imgLight = gctx.createImageData(128, 128)
      for (let i = 0; i < imgDark.data.length; i += 4) {
        const v = Math.floor(Math.random() * 255)
        imgDark.data[i] = v
        imgDark.data[i + 1] = v
        imgDark.data[i + 2] = v
        imgDark.data[i + 3] = 8 // ~3% subtle analog grain

        imgLight.data[i] = 23
        imgLight.data[i + 1] = 25
        imgLight.data[i + 2] = 29
        imgLight.data[i + 3] = Math.random() > 0.5 ? 5 : 0
      }
      gctx.putImageData(imgDark, 0, 0)
      grainPatternDark = ctx.createPattern(grainCanvas, 'repeat')

      gctx.putImageData(imgLight, 0, 0)
      grainPatternLight = ctx.createPattern(grainCanvas, 'repeat')
    }

    let width = 0
    let height = 0
    let rafId = 0
    let elapsed = 0
    let lastTs = 0
    let visible = true

    const isDarkTheme = () =>
      document.documentElement.classList.contains('dark') ||
      document.documentElement.dataset.theme === 'dark'

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height)
      const dark = isDarkTheme()

      // 1. Volumetric studio stage lighting (creates crisp foreground/background depth)
      if (density === 'hero') {
        // Key light behind the product workspace frame
        const keyLight = ctx.createRadialGradient(
          width * 0.74,
          height * 0.48,
          0,
          width * 0.74,
          height * 0.48,
          Math.max(width * 0.46, 380),
        )
        keyLight.addColorStop(
          0,
          dark ? 'rgba(92, 148, 210, 0.22)' : 'rgba(63, 111, 159, 0.13)',
        )
        keyLight.addColorStop(
          0.42,
          dark ? 'rgba(54, 88, 132, 0.08)' : 'rgba(63, 111, 159, 0.05)',
        )
        keyLight.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = keyLight
        ctx.fillRect(0, 0, width, height)

        // Subtle cool horizon rim light sweeping from upper left behind typography
        const rimLight = ctx.createRadialGradient(
          width * 0.22,
          height * 0.14,
          0,
          width * 0.22,
          height * 0.14,
          Math.max(width * 0.42, 320),
        )
        rimLight.addColorStop(
          0,
          dark ? 'rgba(180, 208, 238, 0.09)' : 'rgba(255, 255, 255, 0.75)',
        )
        rimLight.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = rimLight
        ctx.fillRect(0, 0, width, height)

        // Deep lower-edge anchor vignette for grounded contrast
        const baseVignette = ctx.createLinearGradient(0, height * 0.65, 0, height)
        baseVignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
        baseVignette.addColorStop(
          1,
          dark ? 'rgba(10, 12, 15, 0.55)' : 'rgba(235, 236, 233, 0.45)',
        )
        ctx.fillStyle = baseVignette
        ctx.fillRect(0, height * 0.65, width, height * 0.35)
      }

      // 2. Sculpted optical contour ribbons (harmonic wave strata)
      const ribbonCount = density === 'hero' ? 18 : 10
      const stepX = Math.max(24, Math.floor(width / 48))

      for (let i = 0; i < ribbonCount; i += 1) {
        const norm = i / Math.max(1, ribbonCount - 1) // 0..1
        const isFocal = i === 5 || i === 11
        const baseY =
          density === 'hero'
            ? height * (0.28 + norm * 0.68)
            : height * (0.18 + norm * 0.72)

        const amp1 = (density === 'hero' ? 36 : 20) * (0.55 + Math.sin(norm * Math.PI) * 0.7)
        const amp2 = (density === 'hero' ? 18 : 10) * (0.5 + norm * 0.5)
        const freq1 = 0.0026 + norm * 0.00055
        const freq2 = 0.0052 - norm * 0.0004
        const phase = time * 0.22 + i * 0.34

        ctx.beginPath()
        for (let x = -stepX; x <= width + stepX; x += stepX) {
          const diagonalSlope = (x / width - 0.5) * (height * -0.18)
          const wave =
            Math.sin(x * freq1 + phase) * amp1 +
            Math.cos(x * freq2 - phase * 0.72 + i * 0.18) * amp2
          const y = baseY + diagonalSlope + wave
          if (x === -stepX) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }

        // Tapered horizontal opacity so contours breathe gently behind text
        const strokeGrad = ctx.createLinearGradient(0, 0, width, 0)
        const peakAlpha = dark
          ? isFocal
            ? 0.28
            : 0.055 + Math.sin(norm * Math.PI) * 0.085
          : isFocal
            ? 0.19
            : 0.035 + Math.sin(norm * Math.PI) * 0.055
        const rgb = dark
          ? isFocal
            ? '158, 200, 242'
            : '132, 168, 206'
          : isFocal
            ? '53, 98, 145'
            : '23, 25, 29'

        strokeGrad.addColorStop(0, `rgba(${rgb}, 0)`)
        strokeGrad.addColorStop(0.28, `rgba(${rgb}, ${peakAlpha * 0.45})`)
        strokeGrad.addColorStop(0.66, `rgba(${rgb}, ${peakAlpha})`)
        strokeGrad.addColorStop(1, `rgba(${rgb}, ${peakAlpha * 0.18})`)

        ctx.strokeStyle = strokeGrad
        ctx.lineWidth = isFocal ? 1.25 : 0.85
        ctx.stroke()
      }

      // 3. Soft diagonal specular sheen across the upper-right focal zone
      if (density === 'hero') {
        const sweepProgress = (Math.sin(time * 0.28) + 1) * 0.5
        const sheenX = width * (0.42 + sweepProgress * 0.36)
        const sheenGrad = ctx.createLinearGradient(
          sheenX - 220,
          0,
          sheenX + 220,
          height,
        )
        sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
        sheenGrad.addColorStop(
          0.5,
          dark ? 'rgba(155, 198, 242, 0.045)' : 'rgba(255, 255, 255, 0.28)',
        )
        sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
        ctx.fillStyle = sheenGrad
        ctx.fillRect(0, 0, width, height)
      }

      // 4. Tactile analog film grain overlay
      const pattern = dark ? grainPatternDark : grainPatternLight
      if (pattern) {
        ctx.fillStyle = pattern
        ctx.fillRect(0, 0, width, height)
      }
    }

    const resize = () => {
      const bounds = wrapper.getBoundingClientRect()
      width = Math.max(1, bounds.width)
      height = Math.max(1, bounds.height)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw(elapsed)
    }

    const animate = (now: number) => {
      if (!visible || reducedMotion.matches) return
      if (lastTs > 0) {
        elapsed += Math.min((now - lastTs) / 1000, 0.05)
      }
      lastTs = now
      draw(elapsed)
      rafId = window.requestAnimationFrame(animate)
    }

    const start = () => {
      if (rafId || !visible || reducedMotion.matches) return
      lastTs = 0
      rafId = window.requestAnimationFrame(animate)
    }

    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      lastTs = 0
    }

    const onMotionChange = () => {
      stop()
      draw(elapsed)
      if (!reducedMotion.matches) start()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(wrapper)

    const intersection = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry.isIntersecting)
        if (visible) start()
        else stop()
      },
      { threshold: 0.01 },
    )
    intersection.observe(wrapper)

    const mutationObserver = new MutationObserver(() => draw(elapsed))
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    })

    reducedMotion.addEventListener('change', onMotionChange)
    resize()
    if (!reducedMotion.matches) start()

    return () => {
      stop()
      resizeObserver.disconnect()
      intersection.disconnect()
      mutationObserver.disconnect()
      reducedMotion.removeEventListener('change', onMotionChange)
    }
  }, [density])

  return (
    <div
      ref={wrapperRef}
      className={`rivet-network-canvas ${className}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} />
    </div>
  )
}
