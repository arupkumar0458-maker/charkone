import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { spring } from '@/constants/motion'

/** Bottom sheet on phones, centred dialog on larger screens. Esc closes, focus moves in and is restored. */
interface Props { open: boolean; onClose: () => void; title: string; children?: ReactNode; wide?: boolean }

export default function Sheet({ open, onClose, title, children, wide = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return undefined
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])

  if (typeof document === 'undefined') return null
  // Portal to <body>: the sticky header uses backdrop-filter, which would otherwise trap a fixed dialog inside the header.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4 print:static print:block print:p-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-950/60 print:hidden" onClick={onClose} aria-hidden="true" />
          <motion.div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`relative max-h-[92vh] w-full ${wide ? 'max-w-2xl' : 'max-w-md'} overflow-auto print:max-h-none print:max-w-none print:overflow-visible print:shadow-none rounded-t-3xl bg-cream-50 p-5 shadow-lift sm:rounded-3xl`}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={spring}
          >
            <div className="mb-3 flex items-center justify-between gap-3 print:hidden">
              <h2 className="text-xl font-bold">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full hover:bg-saffron-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
