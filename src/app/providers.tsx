import { StrictMode, type ReactNode } from 'react'
import { BrowserRouter } from 'react-router'
import { MotionConfig } from 'motion/react'
import { StoreProvider } from '@/context/StoreProvider'
import ErrorBoundary from '@/components/common/ErrorBoundary'

/** Every app-wide provider in one place: router, data store (includes toasts), motion settings. */
export default function Providers({ children }: { children: ReactNode }) {
  return (
    <StrictMode>
      <ErrorBoundary>
        <BrowserRouter>
          <StoreProvider>
            <MotionConfig reducedMotion="user">{children}</MotionConfig>
          </StoreProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </StrictMode>
  )
}
