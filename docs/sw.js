importScripts('store.js');
const CACHE = 'broker-1';
const SHELL = ['./', 'style.css', 'store.js', 'app.js', 'manifest.webmanifest', 'icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('broker-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function takeShared(request) {
  let bad = 0, n = 0;
  try {
    const form = await request.formData();
    for (const f of form.getAll('photos')) {
      if (!(f instanceof File) || !f.size) { bad++; continue; }
      try { await Store.addPhoto(f, n++); } catch { bad++; }
    }
  } catch { bad = 1; }
  return Response.redirect('./' + (bad ? '?missed=' + bad : '?shared=' + n), 303);
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) return e.respondWith(takeShared(e.request));
  if (e.request.method !== 'GET') return;
  // Newest version first; the saved copy only when offline.
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request);
      if (r.ok) { const c = await caches.open(CACHE); c.put(e.request, r.clone()); }
      return r;
    } catch (err) {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
