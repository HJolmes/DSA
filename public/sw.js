/* Service Worker: macht die App offline nutzbar. Nur gleiche Herkunft wird gecacht;
   GitHub-Abrufe (Regeldaten) laufen immer direkt ins Netz. */
const CACHE = 'dsa41-v1'
const KERN = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(KERN)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return
  if (r.mode === 'navigate') {
    // Seite: erst Netz (neueste Version), sonst Cache
    e.respondWith(fetch(r).then(res => { const k = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', k)); return res })
      .catch(() => caches.match('./index.html').then(m => m || caches.match('./'))))
    return
  }
  // OCR-Dateien (mehrere MB, ändern sich nicht): einmal laden, danach nur aus dem Cache
  if (new URL(r.url).pathname.includes('/ocr/')) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const k = res.clone(); caches.open(CACHE).then(c => c.put(r, k)) } return res })))
    return
  }
  // Dateien (gehashte Assets, Icons): Cache zuerst, im Hintergrund aktualisieren
  e.respondWith(caches.match(r).then(m => {
    const netz = fetch(r).then(res => { if (res.ok) { const k = res.clone(); caches.open(CACHE).then(c => c.put(r, k)) } return res }).catch(() => m)
    return m || netz
  }))
})
