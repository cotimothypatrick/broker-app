const $ = id => document.getElementById(id);
const MAX = 30 * 1024 * 1024;
let link = null;      // { url, key }
let photos = [];
let busy = false;
let batch = null;    // { id, title, folder } of a group that is not finished yet
const state = {};     // photo id -> status text
const thumbs = {};    // photo id -> object URL

const say = (el, text, bad) => { el.textContent = text; el.classList.toggle('bad', !!bad); };
const count = n => n === 1 ? '1 photo' : n + ' photos';

// Takes a code copied from another device, or the web app address right after setup on this one.
function readCode(text, newKey) {
  text = text.replace(/\s+/g, '');
  try {
    const o = text.startsWith('https:') ? { url: text, key: newKey } : JSON.parse(atob(text));
    const u = new URL(o.url);
    if (u.protocol === 'https:' && u.hostname === 'script.google.com' && u.pathname.endsWith('/exec') && o.key) return { url: u.href, key: o.key };
  } catch {}
  return null;
}

// Plain text keeps this a "simple" request, which Google scripts can answer.
async function call(body, to = link) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 120000);
  try {
    const r = await fetch(to.url, { method: 'POST', body: JSON.stringify({ key: to.key, ...body }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal });
    const o = await r.json();
    if (!o.ok) throw new Error(o.error || 'Google refused');
    return o;
  } finally { clearTimeout(timer); }
}

const base64 = buf => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => no(r.error);
  r.readAsDataURL(new Blob([buf]));
});

function draw() {
  $('connect').hidden = !!link;
  $('home').hidden = !link;
  $('grid').replaceChildren(...photos.map(p => {
    const d = document.createElement('div'); d.className = 'ph';
    const img = document.createElement('img');
    img.alt = p.name;
    img.src = thumbs[p.id] ??= URL.createObjectURL(new Blob([p.data], { type: p.type }));
    d.append(img);
    if (state[p.id]) { const s = document.createElement('div'); s.className = 'st'; s.textContent = state[p.id]; d.append(s); }
    if (!busy) {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Remove ' + p.name);
      const i = document.createElement('i'); i.textContent = '×'; b.append(i);
      b.onclick = () => drop([p.id]);
      d.append(b);
    }
    return d;
  }));
  $('pick').classList.toggle('small', photos.length > 0);
  $('pick').hidden = busy;
  $('save-box').hidden = !photos.length;
  $('save').disabled = $('clear').disabled = busy;
  $('name').disabled = busy || !!batch?.folder;
  $('save').textContent = busy ? 'Saving…' : 'Save ' + count(photos.length);
}

async function drop(ids) {
  for (const id of ids) {
    await Store.removePhoto(id);
    if (thumbs[id]) URL.revokeObjectURL(thumbs[id]);
    delete thumbs[id]; delete state[id];
  }
  photos = photos.filter(p => !ids.includes(p.id));
  if (!photos.length) { batch = null; await Store.set('batch', undefined); }
  draw();
}

async function add(files) {
  if (busy) return;
  const all = [...files], good = all.filter(f => f.type.startsWith('image/') && f.size && f.size <= MAX);
  say($('msg'), '');
  let failed = 0, n = 0;
  for (const f of good) { try { photos.push(await Store.addPhoto(f, n++)); } catch { failed++; } }
  const skipped = all.length - good.length + failed;
  if (skipped) say($('msg'), count(skipped) + ' could not be added. Only pictures under 30 MB work.', true);
  draw();
}

async function save() {
  if (busy || !photos.length) return;
  busy = true; say($('msg'), ''); draw();
  const started = performance.now(), todo = [...photos], done = [];
  let lastError = '';
  // One batch id per group, kept until it is finished, so a retry lands in the same folder.
  batch ??= { id: crypto.randomUUID() };
  if (!batch.folder) batch.title = $('name').value.trim();
  await Store.set('batch', batch);
  const one = async p => {
    state[p.id] = 'Saving'; draw();
    for (let tries = 0; tries < 3; tries++) {
      try {
        const r = await call({ action: 'photo', id: p.id, batch: batch.id, title: batch.title, folder: batch.folder, name: p.name, type: p.type, data: await base64(p.data) });
        if (Number(r.size) !== p.data.byteLength) throw new Error('Drive got an incomplete photo');
        if (!batch.folder) { batch.folder = r.folder; await Store.set('batch', batch); }
        done.push(p.id); state[p.id] = 'Saved'; draw();
        return true;
      } catch (e) {
        lastError = e.name === 'AbortError' ? 'Google took too long' : e instanceof TypeError ? 'No connection to Google' : e.message;
        if (/code/.test(lastError)) break;
        await new Promise(r => setTimeout(r, 1000 * (tries + 1)));
      }
    }
    state[p.id] = 'Not saved'; draw();
    return false;
  };
  // The first photo makes the folder. The rest go three at a time.
  if (await one(todo.shift())) {
    await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(todo.shift()); }));
  }
  busy = false;
  const secs = Math.max(1, Math.round((performance.now() - started) / 1000));
  await drop(done);
  if (photos.length) say($('msg'), `${count(done.length)} saved, ${photos.length} not saved. ${lastError}. They are still here, so tap Save to try again.`, true);
  else { $('name').value = ''; say($('msg'), `${count(done.length)} saved in ${secs} second${secs === 1 ? "" : "s"}.`); }
  recent();
}

async function recent() {
  let list;
  try { list = (await call({ action: 'recent' })).folders; } catch { return; }
  $('recent-h').hidden = !list.length;
  $('recent').replaceChildren(...list.map(f => {
    const a = document.createElement('a');
    a.href = 'https://drive.google.com/drive/folders/' + encodeURIComponent(f.id); a.target = '_blank'; a.rel = 'noopener';
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = f.name; s.textContent = count(f.count);
    a.append(b, s);
    return a;
  }));
}

$('connect-form').onsubmit = async e => {
  e.preventDefault();
  const got = readCode($('code').value, await Store.get('newKey')), msg = $('connect-msg');
  if (!got) return say(msg, $('code').value.includes('script.google.com') ? 'Use the address that ends with /exec, on the same device you did the setup on.' : 'That is not complete. Copy all of it and paste again.', true);
  $('connect-btn').disabled = true; say(msg, 'Checking…');
  try {
    await call({ action: 'hello' }, got);
    await Store.set('link', got);
    link = got; $('code').value = ''; say(msg, ''); draw(); recent();
  } catch (err) {
    say(msg, err.message === 'Wrong connection code'
      ? 'Your Google script answered, but its code was not copied for this app. Tap “Start the Google setup” above, tap Copy the code, and paste it over everything in Code.gs. Save. Then choose Deploy, Manage deployments, the pencil, New version, Deploy. Come back and tap Connect again with the same address.'
      : 'Google did not answer correctly. Check that the web app is set to run as you, with access for Anyone. (' + err.message + ')', true);
  }
  $('connect-btn').disabled = false;
};
$('files').onchange = async e => { await add(e.target.files); e.target.value = ''; };
$('save').onclick = save;
$('clear').onclick = () => drop(photos.map(p => p.id));
$('copy-code').onclick = async () => {
  try { await navigator.clipboard.writeText(btoa(JSON.stringify(link))); say($('dev-msg'), 'Copied. Keep this code private. It lets a device add photos to your Drive.'); }
  catch { say($('dev-msg'), 'Copying was blocked on this device.', true); }
};
$('disconnect').onclick = async () => { if (busy) return; await Store.set('newKey', link.key); await Store.set('link', undefined); link = null; draw(); };

for (const t of ['dragover', 'drop', 'dragleave']) addEventListener(t, e => {
  e.preventDefault();
  $('pick').classList.toggle('over', t === 'dragover');
  if (t === 'drop' && link && e.dataTransfer.files.length) add(e.dataTransfer.files);
});
addEventListener('beforeunload', e => { if (busy) e.preventDefault(); });

(async () => {
  $('pick-hint').textContent = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'or drag them here' : 'or share them from your Gallery';
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  link = await Store.get('link') || null;
  photos = await Store.photos();
  batch = await Store.get('batch') || null;
  if (batch) $('name').value = batch.title || '';
  const missed = new URLSearchParams(location.search).get('missed');
  history.replaceState(null, '', './');
  draw();
  if (missed) say($('msg'), 'Some shared photos did not arrive. Please share them again, or use Choose photos.', true);
  if (link) recent();
  navigator.storage?.persist?.();
})();
