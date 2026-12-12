import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props { children: ReactNode }
interface State { failed: boolean }

/** Last-resort screen if a page crashes, instead of a blank white page. Uses the existing theme classes. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('RestoCafe crashed', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <h1 className="mb-2 text-2xl font-bold">Something went wrong</h1>
        <p className="mb-4 text-sm text-chai-500">Please reload the page. Your cart and running bill are kept.</p>
        <button onClick={() => location.reload()} className="min-h-11 rounded-full bg-ink-900 px-5 font-semibold text-white">Reload</button>
      </div>
    )
  }
}
