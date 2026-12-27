/* Network-first Service Worker for HTTPS web/PWA shell (never caches /api/ or cross-origin requests; prunes old hashed JS) */
const CACHE_NAME = 'ainotes-mini-shell-v5'

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  )
})

function pruneOldAssets(cache, currentUrl) {
  if (!/\/assets\/index-[^/]+\.js$/i.test(new URL(currentUrl).pathname)) return
  cache.keys().then((reqs) => {
    for (let i = 0; i < reqs.length; i++) {
      const r = reqs[i]
      if (r.url !== currentUrl && /\/assets\/index-[^/]+\.js$/i.test(new URL(r.url).pathname)) {
        cache.delete(r).catch(() => {})
      }
    }
  }).catch(() => {})
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.includes('/api/')) return
  if (/\/version\.json$/i.test(url.pathname) || /\.apk$/i.test(url.pathname)) return

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone()
          caches.open(CACHE_NAME).then((c) => {
            c.put(req, copy).then(() => pruneOldAssets(c, req.url)).catch(() => {})
          }).catch(() => {})
        }
        return res
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  )
})
