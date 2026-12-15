import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props { children: ReactNode; fullPage?: boolean }
interface State { failed: boolean; message: string; stack: string }

/**
 * Catches render/effect errors so one page cannot blank the whole app.
 * "Try Again" resets the boundary and remounts the page in place (no browser reload);
 * "Reload Page" remains only as a last resort (e.g. a stale chunk after a deploy).
 * Log the technical details instead of hiding them.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, message: '', stack: '' }

  static getDerivedStateFromError(error: Error): State {
    return { failed: true, message: error.message || 'Unexpected error', stack: error.stack || '' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('RestoCafe crashed', error, info.componentStack)
  }

  reset = () => this.setState({ failed: false, message: '', stack: '' })

  render() {
    if (!this.state.failed) return this.props.children
    const { fullPage = true } = this.props
    return (
      <div className={fullPage ? 'mx-auto max-w-md px-4 py-16' : 'mx-auto max-w-md px-4 py-10'} role="alert">
        <div className="rounded-3xl border border-saffron-200 bg-[#FFF8E8] p-8 text-center shadow-soft">
          <span aria-hidden className="mx-auto mb-3 block h-1.5 w-14 rounded-full bg-gradient-to-r from-[#FFC629] to-[#F47700]" />
          <h1 className="font-display text-2xl font-bold text-[#101D40]">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-chai-500">
            This page could not be displayed. Your cart, table and bill are safe — try again, or open another tab.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={this.reset}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#FFC629] px-6 text-sm font-bold text-[#101D40] shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101D40] active:scale-[0.98]"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => location.reload()}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-saffron-300 bg-white/80 px-5 text-sm font-semibold text-[#101D40] transition hover:border-[#FFC629]"
            >
              Reload Page
            </button>
          </div>
          <details className="mt-5 text-left">
            <summary className="cursor-pointer text-xs font-semibold text-chai-500">Technical details</summary>
            <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-ink-900 p-3 text-left text-[11px] leading-relaxed text-white/80">{this.state.message}{this.state.stack ? `\n\n${this.state.stack}` : ''}</pre>
          </details>
        </div>
      </div>
    )
  }
}
