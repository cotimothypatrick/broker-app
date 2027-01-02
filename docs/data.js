// Records live on the device first, so saving is instant. They are then copied to Drive in the background.
const DB = (() => {
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('broker-data', 1);
    r.onupgradeneeded = () => { for (const s of ['records', 'pics']) r.result.createObjectStore(s, s === 'records' ? { keyPath: 'id' } : undefined); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  let db;
  const run = async (s, mode, fn) => {
    db ??= await open();
    return new Promise((ok, no) => { const tx = db.transaction(s, mode), q = fn(tx.objectStore(s)); tx.oncomplete = () => ok(q && q.result); tx.onerror = tx.onabort = () => no(tx.error); });
  };
  return {
    all: () => run('records', 'readonly', s => s.getAll()),
    // Reads and writes in one step, so the app and its background helper cannot undo each other.
    async update(id, fn) {
      db ??= await open();
      return new Promise((ok, no) => {
        const tx = db.transaction('records', 'readwrite'), s = tx.objectStore('records'); let out;
        s.get(id).onsuccess = e => { out = fn(e.target.result); if (out) s.put(out); };
        tx.oncomplete = () => ok(out); tx.onerror = tx.onabort = () => no(tx.error);
      });
    },
    async updateAll(ids, fn) {
      db ??= await open();
      return new Promise((ok, no) => {
        const tx = db.transaction('records', 'readwrite'), s = tx.objectStore('records'), now = []; let saved = 0;
        for (const id of ids) s.get(id).onsuccess = e => { const was = e.target.result, out = fn(was); if (out) { s.put(out); saved++; } if (out || was) now.push(out || was); };
        tx.oncomplete = () => ok({ now, saved }); tx.onerror = tx.onabort = () => no(tx.error);
      });
    },
    put: list => run('records', 'readwrite', s => { for (const r of list) s.put(r); }),
    pic: id => run('pics', 'readonly', s => s.get(id)),
    putPic: (id, blob) => run('pics', 'readwrite', s => s.put(blob, id)),
  };
})();

const Data = (() => {
  let recs = new Map(), listeners = [], link = null;
  const changed = () => listeners.forEach(f => f());
  const list = kind => [...recs.values()].filter(r => r.kind === kind && !r.deleted);
  const status = { sync: 'idle', old: false, error: '', left: 0, calendar: undefined, calError: '' };

  async function save(rec, fn) {
    const id = rec.id || crypto.randomUUID();
    const r = await DB.update(id, old => ({ created: Date.now(), ...old, ...rec, ...(fn && fn(old || {})), id, updated: Math.max(Date.now(), (old?.updated || 0) + 1) }));
    recs.set(id, r); changed(); later();
    return r;
  }
  // Many records in one step, with one notice at the end. fn gives what changes in a record, or nothing.
  async function change(ids, fn) {
    const all = await DB.updateAll(ids, old => { const o = old && fn(old); return o && { ...old, ...o, id: old.id, updated: Math.max(Date.now(), (old.updated || 0) + 1) }; });
    for (const r of all.now) if (r.updated > (recs.get(r.id)?.updated || 0)) recs.set(r.id, r);
    if (all.saved) { changed(); later(); }
  }
  const make = (kind, o) => save({ id: crypto.randomUUID(), kind, ...o });
  const remove = id => save({ id, deleted: true, deletedAt: Date.now() });
  const restore = id => save({ id, deleted: undefined, deletedAt: undefined, restored: Date.now() });
  // A deleted record stays deleted, even if another device changed it later without knowing. Only Undo brings it back.
  const gone = (a, b) => !!a?.deletedAt && !b.deleted && a.deletedAt > (b.restored || 0);
  // For two minutes after deleting, pictures that were not sent yet are kept, so Undo loses nothing.
  const resting = l => l?.deleted && Date.now() - (l.deletedAt || 0) < 120000;

  // ---- Google ----
  async function script(body, to = link) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 120000);
    try {
      const r = await fetch(to.url, { method: 'POST', body: JSON.stringify({ key: to.key, ...body }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal });
      const o = await r.json();
      if (!o.ok) throw new Error(o.error || 'Google refused');
      return o;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Google took too long');
      if (e instanceof TypeError || e instanceof SyntaxError) throw new Error('No connection to Google');
      throw e;
    } finally { clearTimeout(t); }
  }
  let pass = null, asking = null;
  function token(fresh) {
    if (fresh) pass = null;
    if (pass && pass.until > Date.now()) return pass.token;
    return asking ??= script({ action: 'token' }).then(o => {
      status.old = false; status.calendar = !!o.calendar; pass = { token: o.token, until: Date.now() + 25 * 60000 }; return o.token;
    }, e => { if (e.message === 'Unknown request') status.old = true; throw e; }).finally(() => { asking = null; });
  }
  async function drive(path, o = {}, retry = true) {
    const t = await token();
    let r;
    try { r = await fetch('https://www.googleapis.com/' + path, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + t } }); }
    catch { throw new Error('No connection to Google'); }
    if (r.status === 401 && retry) { await token(true); return drive(path, o, false); }
    if ((r.status === 429 || r.status >= 500) && retry) { await new Promise(f => setTimeout(f, 1500)); return drive(path, o, false); }
    if (!r.ok) { const e = new Error('Drive said no (' + r.status + ')'); e.status = r.status; throw e; }
    return r;
  }
  const json = (path, o) => drive(path, o).then(r => r.json());
  const send = (path, method, body) => json(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const FOLDER = 'application/vnd.google-apps.folder';
  const find = async (k, v, fields = 'id') => (await json('drive/v3/files?' + new URLSearchParams({ q: `trashed = false and appProperties has { key='${k}' and value='${v}' }`, orderBy: 'createdTime', pageSize: 1, fields: `files(${fields})` }))).files[0];
  function upload(meta, blob, method = 'POST', id = '') {
    const b = 'broker' + crypto.randomUUID();
    const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type || 'application/octet-stream'}\r\n\r\n`, blob, `\r\n--${b}--`]);
    return json(`upload/drive/v3/files${id ? '/' + id : ''}?uploadType=multipart&fields=id,size,headRevisionId`, { method, headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
  }
  // Ids made in advance mean a retry can never create a second copy.
  let ids = [], getting = null;
  async function newId() {
    while (!ids.length) await (getting ??= json('drive/v3/files/generateIds?count=50').then(o => { ids.push(...o.ids); }).finally(() => { getting = null; }));
    return ids.pop();
  }
  let rootAsk = null;
  const root = () => rootAsk ??= (async () => (await find('folder', 'root')) || send('drive/v3/files?fields=id', 'POST', { name: 'Broker app photos', mimeType: FOLDER, appProperties: { folder: 'root', kind: 'root' } }))().then(f => f.id).catch(e => { rootAsk = null; throw e; });

  const folders = {};
  function folderFor(l) {
    if (l.folder) return l.folder;
    return folders[l.id] ??= (async () => {
      const f = (await find('folder', l.id)) || await send('drive/v3/files?fields=id', 'POST', { name: (l.kind === 'deal' ? 'Deal, ' : '') + title(l), mimeType: FOLDER, parents: [await root()], appProperties: { folder: l.id, kind: 'batch' } });
      await save({ id: l.id, folder: f.id });
      return f.id;
    })().finally(() => { delete folders[l.id]; });
  }

  // ---- photos ----
  async function small(blob, fit = b => 720 / Math.max(b.width, b.height)) {
    const bmp = await createImageBitmap(blob), k = Math.min(1, fit(bmp));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    return new Promise(ok => c.toBlob(ok, 'image/jpeg', .82));
  }
  // Photos go in the listing's folder. Papers such as the TCT go in a Documents folder inside it.
  const docFolders = {};
  function docsFor(l) {
    if (l.docFolder) return l.docFolder;
    return docFolders[l.id] ??= (async () => {
      const parent = await folderFor(l), f = (await find('folder', 'docs-' + l.id)) || await send('drive/v3/files?fields=id', 'POST', { name: 'Documents', mimeType: FOLDER, parents: [parent], appProperties: { folder: 'docs-' + l.id, kind: 'docs' } });
      await save({ id: l.id, docFolder: f.id }); return f.id;
    })().finally(() => { delete docFolders[l.id]; });
  }
  async function attach(listing, waiting, key = 'photos') {
    for (const p of waiting) { try { await DB.putPic(p.id, await small(new Blob([p.data], { type: p.type }))); } catch {} if (key === 'docs') await Store.putPhoto({ ...p, doc: true, listing: listing.id }); else await Store.setListing(p.id, listing.id); }
    await save({ id: listing.id }, l => { const have = new Set((l[key] || []).map(p => p.id)); return { [key]: [...(l[key] || []), ...waiting.filter(p => !have.has(p.id)).map(p => ({ id: p.id, name: p.name, ...(key === 'docs' ? { type: p.type, kind: p.kind, check: p.check || undefined } : {}) }))] }; });
    wake();
  }
  // Moves a picture between the property photos and the documents, in the app and in Drive.
  async function move(id, photoId, to) {
    const from = to === 'docs' ? 'photos' : 'docs', l = recs.get(id), p = (l[from] || []).find(x => x.id === photoId); if (!p) return;
    if (p.file) { const a = await (from === 'docs' ? docsFor(l) : folderFor(l)), b = await (to === 'docs' ? docsFor(l) : folderFor(l)); await drive(`drive/v3/files/${p.file}?addParents=${b}&removeParents=${a}&fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' }); }
    else { const w = await Store.photo(photoId); if (w) await Store.putPhoto({ ...w, doc: to === 'docs' }); }
    await save({ id }, now => { const x = (now[from] || []).find(y => y.id === photoId); return x ? { [from]: now[from].filter(y => y !== x), [to]: [...(now[to] || []), { ...x, check: undefined }] } : {}; });
  }
  async function original(photo) {
    const w = await Store.photo(photo.id);
    if (w) return new File([w.data], w.name, { type: w.type });
    // It may have reached Drive after this screen was drawn.
    if (!photo.file) photo = [...recs.values()].flatMap(r => [...(r.photos || []), ...(r.docs || [])]).find(p => p.id === photo.id && p.file) || photo;
    if (!photo.file) throw new Error('It is still on your other device');
    const b = await (await drive('drive/v3/files/' + photo.file + '?alt=media')).blob();
    return new File([b], photo.name || 'photo.jpg', { type: photo.type || (/^(image|application\/pdf)/.test(b.type) ? b.type : 'image/jpeg') });
  }
  const urls = {}, fetching = {};
  function picture(photo) {
    if (urls[photo.id]) return Promise.resolve(urls[photo.id]);
    return fetching[photo.id] ??= (async () => {
      let b = await DB.pic(photo.id);
      if (!b) { b = await small(await original(photo)); await DB.putPic(photo.id, b); }
      return urls[photo.id] = URL.createObjectURL(b);
    })().finally(() => { delete fetching[photo.id]; });
  }
  const b64 = buf => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([buf])); });

  async function sendPhoto(w) {
    const l = recs.get(w.listing), key = w.doc ? 'docs' : 'photos';
    if (resting(l)) return;
    if (!l || l.deleted || !(l[key] || []).some(p => p.id === w.id)) return Store.removePhoto(w.id);
    let id, size;
    let direct = true;
    try { await token(); } catch (e) { if (!status.old) throw e; direct = false; }
    if (direct) {
      const folder = await (w.doc ? docsFor(l) : folderFor(l));
      if (!w.file) { w.file = await newId(); await Store.putPhoto(w); }
      id = w.file;
      try { size = (await upload({ id, name: w.name, parents: [folder], appProperties: { photo: w.id } }, new Blob([w.data], { type: w.type }))).size; }
      catch (e) { if (e.status !== 409) throw e; size = (await json('drive/v3/files/' + id + '?fields=size')).size; }
    } else {
      const r = await script({ action: 'photo', id: w.id, batch: l.id, title: title(l), folder: l.folder, name: w.name, type: w.type, data: await b64(w.data) });
      id = r.id; size = r.size;
      if (!recs.get(l.id).folder) await save({ id: l.id, folder: r.folder });
    }
    if (Number(size) !== w.data.byteLength) throw new Error('Drive got an incomplete photo');
    await save({ id: l.id }, now => Object.fromEntries(['photos', 'docs'].filter(k => now[k]).map(k => [k, now[k].map(p => p.id === w.id ? { ...p, file: id } : p)])));
    await Store.removePhoto(w.id);
  }
  async function sendPhotos() {
    let quick = true; try { await token(); } catch (e) { if (!status.old) throw e; quick = false; }
    // Documents wait for the Google update, because the first script cannot file them apart from photos.
    const todo = (await Store.photos()).filter(p => p.listing && (quick || !p.doc) && !resting(recs.get(p.listing)));
    status.left = todo.length; if (!todo.length) return;
    changed();
    const go = async w => { await sendPhoto(w); status.left--; changed(); };
    // One photo per listing goes first because it makes the folder. The rest go together.
    const first = todo.filter((w, i) => !recs.get(w.listing)?.folder && todo.findIndex(x => x.listing === w.listing) === i);
    if (!quick) for (const w of first) await go(w);
    const rest = quick ? todo : todo.filter(w => !first.includes(w));
    const errs = [];
    await Promise.all(Array.from({ length: quick ? 5 : 3 }, async () => { while (rest.length) { const w = rest.shift(); try { await go(w); } catch (e) { errs.push(e); } } }));
    if (errs.length) throw errs[0];
  }

  // The Drive folder of a deleted listing goes to Drive's trash, where it stays for 30 days. Undo takes it out again.
  async function sendTrash() {
    for (const l of [...recs.values()].filter(r => r.kind === 'listing' && !!r.deleted !== !!r.trashed)) {
      const out = !!l.deleted; if (out && !l.deletedAt) continue;
      try {
        const folder = l.folder || (await find('folder', l.id))?.id;
        // Only a folder that belongs to this listing is ever touched.
        if (folder && (await json('drive/v3/files/' + folder + '?fields=id,appProperties')).appProperties?.folder === l.id) await send('drive/v3/files/' + folder + '?fields=id', 'PATCH', { trashed: out });
      } catch (e) { if (e.status !== 404 && e.status !== 403) throw e; }
      await save({ id: l.id, trashed: out || undefined });
    }
  }

  // ---- Google Calendar ----
  // The name of an appointment, in the app and in the calendar.
  // Everyone in an appointment. t.person is always the first one, and t.with has them all when there are several.
  const guests = t => (t.with?.length ? t.with : [t.person]).map(id => recs.get(id)).filter(p => p && !p.deleted);
  const withWhom = t => { const n = guests(t).map(p => p.name), two = n.join(' and '); return n.length < 2 || (n.length === 2 && two.length < 40) ? two : `${n[0]} and ${n.length - 1} More`; };
  const visitName = t => {
    const l = t.listing && recs.get(t.listing), who = withWhom(t);
    const more = l && t.listings?.length > 1 ? ', and ' + (t.listings.length - 1) + ' More' : '';
    if (t.meet) return who ? 'Meeting With ' + who : t.what ? 'Meeting: ' + gist(t.what) : l ? 'Meeting About ' + title(l) : 'Meeting';
    return l ? (l.address || l.block ? 'Viewing at ' : 'Viewing of ') + title(l) + more : who ? 'Viewing With ' + who : t.what ? 'Viewing: ' + gist(t.what) : 'Viewing';
  };
  const gist = x => { const line = (x || '').trim().split('\n')[0]; return line.length > 60 ? line.slice(0, 60).replace(/\s+\S*$/, '') + '…' : line; };
  const whereIs = l => { const at = []; for (const x of [Parse.numbered(l) ? '' : l.block, Parse.whole(l), l.village || l.brgy, l.city]) if (x && !Parse.flat(at.join(' ')).includes(Parse.flat(x))) at.push(x); return at.join(', '); };
  // In the calendar the time comes first: "10AM Meeting with Ana", "10:30AM Viewing at 12 Sample St."
  const calName = t => { const [a, b] = (t.time || '').split(':'), name = visitName(t).replace(/^(Meeting|Viewing) (With|About)\b/, x => x[0] + x.slice(1).toLowerCase()); return t.time ? `${a % 12 || 12}${+b ? ':' + b : ''}${a < 12 ? 'AM' : 'PM'} ${name}` : name; };
  function eventOf(t) {
    const l = t.listing && recs.get(t.listing), stops = (t.listings || []).length > 1 ? t.listings.map(id => recs.get(id)).filter(Boolean) : [];
    return { title: calName(t), date: t.date, time: t.time || '', place: l && !t.meet ? whereIs(l) : '', notes: [...guests(t).map(p => [p.name, p.phone].filter(Boolean).join(', ')), ...(stops.length ? stops.map((x, i) => [`${i + 1}. ${whereIs(x) || title(x)}`, x.pin].filter(Boolean).join('\n')) : [l && t.meet && title(l), l?.pin]), t.what].filter(Boolean).join('\n') };
  }
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  // What the calendar should show, or empty when it should show nothing. The last one that got there is kept in t.inCal.
  const wanted = t => t.cal && !t.deleted ? JSON.stringify(eventOf(t)) : '';
  const calWaits = t => wanted(t) !== (t.inCal || '') && (!wanted(t) || !!t.inCal || (!t.done && t.date >= today()));
  // Each appointment has one event id made from its own id, so sending twice never makes a second event.
  async function sendEvents() {
    status.calError = ''; if (!status.calendar) return;
    for (const t of [...recs.values()].filter(r => r.kind === 'task' && r.type === 'viewing' && calWaits(r))) {
      const now = wanted(t);
      try { await script({ action: 'event', id: t.id, ...(now ? JSON.parse(now) : { remove: true }) }); } catch (e) { status.calError = e.message; return; }
      await save({ id: t.id, inCal: now || undefined });
    }
    // Reminders on a deal. Each has an id of its own, and the deal keeps what got there.
    for (const d of [...recs.values()].filter(r => r.kind === 'deal' && (r.plan || r.calSent))) {
      const sent = { ...d.calSent }, want = {}; let moved = false;
      if (!d.deleted && !d.closed) for (const x of d.plan.flatMap(s => s.items)) if (x.cal && x.rem && x.due && (!x.at || x.due < today())) want[x.cal] = x.at ? sent[x.cal] : JSON.stringify({ title: x.title + ', ' + (d.title || 'Deal'), date: x.due, time: x.time || '', place: '', notes: [x.who !== 'Me' && x.who, x.note].filter(Boolean).join('\n') });
      for (const id of new Set([...Object.keys(sent), ...Object.keys(want)])) {
        const now = want[id]; if (now === sent[id] || now && !sent[id] && JSON.parse(now).date < today()) continue;
        try { await script({ action: 'event', id, ...(now ? JSON.parse(now) : { remove: true }) }); } catch (e) { status.calError = e.message; break; }
        if (now) sent[id] = now; else delete sent[id]; moved = true;
      }
      if (moved) await save({ id: d.id, calSent: sent }); if (status.calError) return;
    }
  }

  // ---- records ----
  let fileId = null, seen = null;
  async function sendRecords() {
    fileId ??= (await find('kind', 'records'))?.id || null;
    let remote = [], fresh = true;
    if (fileId) {
      const version = (await json('drive/v3/files/' + fileId + '?fields=headRevisionId')).headRevisionId;
      if (version && version === seen) fresh = false;
      else {
        const o = await (await drive('drive/v3/files/' + fileId + '?alt=media')).json();
        if (!Array.isArray(o.records)) throw new Error('The records file in Drive could not be read');
        remote = o.records; seen = version;
      }
    }
    if (fresh) {
      const news = remote.filter(r => r.id).map(r => {
        const mine = recs.get(r.id), next = Math.max(r.updated, mine?.updated || 0) + 1;
        if (mine && gone(mine, r) && r.updated > mine.updated) return { ...r, deleted: true, deletedAt: mine.deletedAt, updated: next };
        if (mine && gone(r, mine)) return { ...(r.updated > mine.updated ? r : mine), deleted: true, deletedAt: r.deletedAt, updated: r.updated > mine.updated ? r.updated : next };
        return r.updated > (mine?.updated || 0) ? r : null;
      }).filter(Boolean);
      if (news.length) { news.forEach(r => recs.set(r.id, r)); await DB.put(news); changed(); }
      const theirs = new Map(remote.map(r => [r.id, r.updated]));
      dirty = behind = [...recs.values()].some(r => r.updated > (theirs.get(r.id) || 0));
    }
    if (!behind && !dirty) return;
    dirty = false; behind = false;
    const blob = new Blob([JSON.stringify({ app: 'broker', saved: new Date().toISOString(), records: [...recs.values()] })], { type: 'application/json' });
    try {
      let f;
      if (fileId) f = await upload({}, blob, 'PATCH', fileId);
      else fileId = (f = await upload({ name: 'Broker records.json', parents: [await root()], appProperties: { kind: 'records' } }, blob)).id;
      seen = f.headRevisionId;
    } catch (e) { dirty = true; if (e.status === 404) { fileId = null; seen = null; } throw e; }
  }
  // A dated copy of the records every week, in its own folder in Drive. Copies are never changed or removed by the app.
  let copied = '';
  async function sendCopy() {
    const now = today(), due = d => !d || (new Date(now) - new Date(d)) / 864e5 >= 7;
    if (!due(copied) || !recs.size) return;
    const last = (await json('drive/v3/files?' + new URLSearchParams({ q: "trashed = false and appProperties has { key='kind' and value='backup' }", orderBy: 'createdTime desc', pageSize: 1, fields: 'files(appProperties)' }))).files[0]?.appProperties?.day || '';
    if (due(last)) {
      const folder = (await find('folder', 'backups'))?.id || (await send('drive/v3/files?fields=id', 'POST', { name: 'Broker Backups', mimeType: FOLDER, parents: [await root()], appProperties: { folder: 'backups', kind: 'backups' } })).id;
      await upload({ name: `Broker backup ${now}.json`, parents: [folder], appProperties: { kind: 'backup', day: now } }, new Blob([JSON.stringify({ app: 'broker', saved: new Date().toISOString(), records: [...recs.values()] })], { type: 'application/json' }));
      copied = now;
    } else copied = last;
    status.copied = copied;
  }
  let dirty = true, behind = false, running = null, again = false, timer = 0;
  function later() { dirty = true; clearTimeout(timer); timer = setTimeout(sync, 1200); }
  function sync() {
    if (!link) return Promise.resolve();
    if (running) { again = true; return running; }
    clearTimeout(timer); status.sync = 'busy'; status.error = '';
    const work = async () => {
      try {
        await reload();
        await sendPhotos();
        try { await token(); } catch (e) { if (!status.old) throw e; }
        if (!status.old) { await sendRecords(); await sendTrash(); await sendEvents(); if (dirty) await sendRecords(); await sendCopy().catch(() => {}); }
        status.sync = status.old ? 'old' : 'done'; status.left = (await Store.photos()).filter(p => p.listing && !resting(recs.get(p.listing))).length;
      } catch (e) { status.sync = 'error'; status.error = e.message; }
      running = null; changed();
      if (status.sync === 'error') wake();
      if (again) { again = false; if (status.sync !== 'error') later(); }
    };
    // Only one of the app, another tab, or the background helper sends at a time.
    return running = navigator.locks ? navigator.locks.request('broker-send', work) : work();
  }
  async function reload() {
    for (const r of await DB.all()) if (r.updated > (recs.get(r.id)?.updated || 0)) recs.set(r.id, r);
    changed();
  }
  // Asks Android to finish sending even if the app is put away.
  function wake() { if (typeof document !== 'undefined') navigator.serviceWorker?.ready.then(r => r.sync?.register('send')).catch(() => {}); }

  // The short name you see in the app: "123 Sample St., Valle Verde 1" with a street, or else "Townhouse in Valle Verde 1". The barangay stands in when there is no village.
  // It is never put in a message. What goes out always follows the Location choice.
  const title = (l, word) => {
    const road = Parse.whole(l).split(',')[0].trim(), street = Parse.numbered(l) ? road : [l.block, road].filter(Boolean).join(', '), unit = (l.unit || '').replace(/^unit\s*/i, ''), area = l.village || l.brgy || l.area || l.city;
    if (street) return [!unit ? street : /^#?\d+\s/.test(street) && /^[a-z]$/i.test(unit) ? street.replace(/^(#?\d+)\s+/, `$1-${unit} `) : `Unit ${unit}, ${street}`, area].filter(Boolean).join(', ');
    return l.title || [word || (l.type === 'House and lot' ? 'House & Lot' : l.type === 'Lot' && l.class ? l.class + ' Lot' : l.type || 'Property'), area].filter(Boolean).join(' in ');
  };
  return {
    status, visitName, guests, withWhom, gist, calWaits, renew: () => { pass = null; }, save, change, make, remove, restore, any: id => recs.get(id) || null, list, sync, script, attach, move, small, picture, original, title, get: id => { const r = recs.get(id); return r && !r.deleted ? r : null; },
    onChange: f => listeners.push(f),
    connect(l) { link = l; pass = null; fileId = null; seen = null; rootAsk = null; ids = []; return l ? sync() : null; },
    async start(l) { link = l; recs = new Map((await DB.all()).map(r => [r.id, r])); if (l && typeof document !== 'undefined') sync(); }, reload,
  };
})();
