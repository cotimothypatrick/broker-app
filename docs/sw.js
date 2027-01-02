importScripts('store.js?v=86', 'places.js?v=86', 'parse.js?v=86', 'data.js?v=86');
const CACHE = 'broker-86';
// The text reader is big and never changes, so it is kept after the first use.
const OCR = 'broker-ocr-1';
const SHELL = ['./', 'setup.html', 'style.css', 'store.js', 'places.js', 'parse.js', 'read.js', 'data.js', 'ai.js', 'samples.js', 'sheet.js', 'deals.js', 'card.js', 'app.js', 'manifest.webmanifest', 'butler.svg', 'penguin.svg', 'figtree.woff2', 'butler-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('broker-') && k !== CACHE && k !== OCR) await caches.delete(k);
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
  if (e.request.method !== 'GET' || url.searchParams.has('now')) return;
  if (url.pathname.includes('/ocr/')) return e.respondWith((async () => {
    const c = await caches.open(OCR), hit = await c.match(url.pathname); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok) await c.put(url.pathname, r.clone()); return r;
  })());
  // Newest version first. The saved copy is used offline, or when the internet is too slow.
  e.respondWith((async () => {
    const saved = () => caches.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(async r => {
      if (r.ok) { const copy = r.clone(); const c = await caches.open(CACHE); await c.put(url.origin + url.pathname, copy); }
      return r;
    });
    const slow = new Promise(ok => setTimeout(ok, 3000)).then(() => { const v = url.searchParams.get('v'); return v && 'broker-' + v !== CACHE ? null : saved(); });
    try { return await Promise.race([net, slow.then(r => r || net)]); }
    catch (err) { const hit = await saved(); if (hit) return hit; throw err; }
  })());
});
