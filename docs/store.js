// Photos wait here (on this device only) until Drive confirms each one.
// Used by both the page and the service worker.
const Store = (() => {
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('broker', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('photos', { keyPath: 'id' });
      r.result.createObjectStore('settings');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  const run = async (name, mode, fn) => {
    const db = await open();
    try {
      return await new Promise((ok, no) => {
        const tx = db.transaction(name, mode);
        const req = fn(tx.objectStore(name));
        tx.oncomplete = () => ok(req && req.result);
        tx.onerror = tx.onabort = () => no(tx.error);
      });
    } finally { db.close(); }
  };
  return {
    // Keeps the bytes, not the File, because a shared File can stop being readable later.
    async addPhoto(file, order = 0, more) {
      const p = {
        id: crypto.randomUUID(), at: Date.now() + order / 1000,
        name: file.name || 'photo.jpg', type: file.type || 'image/jpeg', data: await file.arrayBuffer(), ...more,
      };
      await run('photos', 'readwrite', s => s.put(p));
      return p;
    },
    photos: async () => (await run('photos', 'readonly', s => s.getAll())).sort((a, b) => a.at - b.at),
    photo: id => run('photos', 'readonly', s => s.get(id)),
    putPhoto: p => run('photos', 'readwrite', s => s.put(p)),
    async setListing(id, listing) { const p = await this.photo(id); if (p) await this.putPhoto({ ...p, listing }); },
    removePhoto: id => run('photos', 'readwrite', s => s.delete(id)),
    get: k => run('settings', 'readonly', s => s.get(k)),
    set: (k, v) => run('settings', 'readwrite', s => v === undefined ? s.delete(k) : s.put(v, k)),
  };
})();
