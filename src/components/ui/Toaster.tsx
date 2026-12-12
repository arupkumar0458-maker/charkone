import { AnimatePresence, motion } from 'motion/react'
import { useToast } from '@/context/ToastContext'

export default function Toaster() {
  const { toastMsg } = useToast()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex justify-center px-4 md:bottom-8" role="status" aria-live="polite">
      <AnimatePresence>
        {toastMsg && (
          <motion.div key={toastMsg.id} initial={{ opacity: 0, y: 16, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} className="rounded-full bg-ink-900 px-5 py-3 text-sm font-semibold text-white shadow-lift">
            {toastMsg.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
