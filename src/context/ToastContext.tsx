import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

export interface ToastMsg { msg: string; id: number }
interface ToastCtx { toastMsg: ToastMsg | null; toast: (msg: string) => void }

const Ctx = createContext<ToastCtx | null>(null)

/** Toasts live in their own context: showing one re-renders only the Toaster, not the whole app. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toastMsg, setToastMsg] = useState<ToastMsg | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const toast = useCallback((msg: string) => {
    setToastMsg({ msg, id: Date.now() })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToastMsg(null), 2400)
  }, [])
  const value = useMemo(() => ({ toastMsg, toast }), [toastMsg, toast])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useToast(): ToastCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useToast must be used inside <ToastProvider>')
  return c
}
