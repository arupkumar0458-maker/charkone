import { createRoot } from 'react-dom/client'
import App from '@/app/App'
import Providers from '@/app/providers'
import '@/styles/index.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root element missing from index.html')

createRoot(root).render(
  <Providers>
    <App />
  </Providers>
)

// Installable app (Add to Home screen). Production only, so local development is never affected.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
