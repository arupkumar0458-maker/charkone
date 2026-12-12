// Minimal service worker: lets phones "Add to Home screen" / install the app.
// It does NOT cache anything, so customers and staff always get the latest menu, prices and orders.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
