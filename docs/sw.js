importScripts('store.js?v=12', 'parse.js?v=12', 'data.js?v=12');
const CACHE = 'broker-12';
const SHELL = ['./', 'setup.html', 'style.css', 'store.js', 'parse.js', 'data.js', 'ai.js', 'app.js', 'manifest.webmanifest', 'icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('broker-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Android calls this when there is internet, even if the app has been put away.
self.addEventListener('sync', e => {
  if (e.tag !== 'send') return;
  e.waitUntil((async () => {
    const link = await Store.get('link');
    if (!link) return;
    await Data.start(link);
    await Data.sync();
    if (Data.status.sync === 'error') throw new Error('Try again later');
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
  return Response.redirect('./' + (bad ? '?missed=' + bad : '?shared=' + n) + '#add', 303);
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) return e.respondWith(takeShared(e.request));
  if (e.request.method !== 'GET') return;
  // Newest version first. The saved copy is used offline, or when the internet is too slow.
  e.respondWith((async () => {
    const saved = () => caches.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(async r => {
      if (r.ok) { const copy = r.clone(); const c = await caches.open(CACHE); await c.put(url.origin + url.pathname, copy); }
      return r;
    });
    const slow = new Promise(ok => setTimeout(ok, 3000)).then(saved);
    try { return await Promise.race([net, slow.then(r => r || net)]); }
    catch (err) { const hit = await saved(); if (hit) return hit; throw err; }
  })());
});
