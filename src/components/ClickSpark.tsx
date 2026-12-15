import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

export interface ClickSparkProps {
  children: ReactNode
  sparkColor?: string
  sparkSize?: number
  sparkRadius?: number
  sparkCount?: number
  duration?: number
  disabled?: boolean
  className?: string
}

interface Burst {
  id: number
  x: number
  y: number
}

/**
 * Subtle golden spark burst on pointer click without causing layout shifts or blocking clicks.
 */
export default function ClickSpark({
  children,
  sparkColor = '#FFC629',
  sparkSize = 9,
  sparkRadius = 22,
  sparkCount = 8,
  duration = 420,
  disabled = false,
  className = '',
}: ClickSparkProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [bursts, setBursts] = useState<Burst[]>([])
  const idRef = useRef(0)
  const timersRef = useRef<number[]>([])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [])

  const trigger = useCallback(
    (clientX: number, clientY: number) => {
      if (disabled) return
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return
      }
      const el = wrapRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const id = ++idRef.current
      const x = clientX ? clientX - rect.left : rect.width / 2
      const y = clientY ? clientY - rect.top : rect.height / 2
      setBursts((prev) => [...prev.slice(-3), { id, x, y }])
      const timer = window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id))
      }, duration)
      timersRef.current.push(timer)
    },
    [disabled, duration]
  )

  const angles = Array.from({ length: sparkCount }, (_, i) => (i * 360) / sparkCount)

  return (
    <div
      ref={wrapRef}
      className={`relative inline-flex ${className}`}
      onPointerDown={(e) => trigger(e.clientX, e.clientY)}
    >
      {children}
      {bursts.map((b) => (
        <span
          key={b.id}
          aria-hidden="true"
          className="pointer-events-none absolute z-30 h-0 w-0"
          style={{ left: b.x, top: b.y }}
        >
          {angles.map((deg) => (
            <span
              key={deg}
              className="rc-spark-ray"
              style={
                {
                  '--spark-angle': `${deg}deg`,
                  '--spark-dist': `${sparkRadius}px`,
                  '--spark-len': `${sparkSize}px`,
                  '--spark-color': sparkColor,
                  '--spark-dur': `${duration}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      ))}
    </div>
  )
}
