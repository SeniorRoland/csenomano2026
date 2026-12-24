// Offline működés. A verziót és a fájllistát a build tölti ki (vite.config.js).
const PREFIX = 'csenomano-', CACHE = PREFIX + '__VERSION__', FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// a github.io címen más oldalak gyorsítótára is lehet: csak a sajátunkat töröljük
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
/** Az oldal: ha van net, mindig a friss; ha nincs vagy 4 mp-ig nem felel, a mentett. */
async function page(e) {
  const c = await caches.open(CACHE), saved = await c.match('./');
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put('./', r.clone()); return r; });
  e.waitUntil(net.catch(() => {})); if (!saved) return net;
  const r = await Promise.race([net.catch(() => null), new Promise(f => setTimeout(f, 4000, null))]); return r?.ok ? r : saved;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope); if (e.request.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  if (e.request.mode === 'navigate') { if (u.pathname === scope.pathname || u.pathname === scope.pathname + 'index.html') e.respondWith(page(e)); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
});
