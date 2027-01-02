// A pretend Google: the real Code.gs, plus the parts of the Drive API the app uses.
const fs = require('fs'), vm = require('vm'), http = require('http'), path = require('path'), crypto = require('crypto');
module.exports = function google({ version = 3 } = {}) {
  const files = []; let n = 0, rev = 0; const calls = [];
  const match = (q, f) => { if (f.trashed) return false; for (const m of q.matchAll(/appProperties has \{ key='(\w+)' and value='([^']+)' \}/g)) if ((f.appProperties || {})[m[1]] !== m[2]) return false; const p = q.match(/'([^']+)' in parents/); return !p || (f.parents || []).includes(p[1]); };
  const g = vm.createContext({ console, ScriptApp: { getOAuthToken: () => 'TOKEN2' },
    Drive: { Files: { list: o => ({ files: files.filter(f => match(o.q, f)).reverse().slice(0, o.pageSize) }), create: (m, b) => { const f = { ...m, id: 'f' + ++n, bytes: b && b.bytes, size: b ? String(b.bytes.length) : undefined }; files.push(f); return f; } } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => G.props[k] || null, setProperty: (k, v) => { G.props[k] = v; } }) },
    Calendar: { Calendars: { insert: c => { const id = 'cal' + ++n; G.cals[id] = {}; return { ...c, id }; } }, Events: {
      update: (b, c, id) => { if (!G.cals[c]?.[id]) throw new Error('API call to calendar.events.update failed with error: Not Found'); G.cals[c][id] = { ...b }; },
      insert: (b, c) => { if (!G.cals[c]) throw new Error('API call to calendar.events.insert failed with error: Not Found'); if (G.cals[c][b.id]) throw new Error('The requested identifier already exists.'); G.cals[c][b.id] = { ...b }; },
      remove: (c, id) => { if (!G.cals[c]?.[id] || G.cals[c][id].status === 'cancelled') throw new Error('Resource has been deleted'); G.cals[c][id].status = 'cancelled'; } } },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, Utilities: { base64Decode: s => Buffer.from(s, 'base64'), newBlob: b => ({ bytes: b }), formatDate: d => new Date(d.getTime() + 8 * 36e5).toISOString().slice(0, 10) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) } });
  const load = src => vm.runInContext('{' + src.replace(/^const /gm, 'var ').replace(/^function (\w+)/gm, 'globalThis.$1 = function $1') + '}', g);
  const source = fs.readFileSync(__dirname + '/../docs/script/Code.gs', 'utf8'), two = s => s.replace(', calendar: true', '').replace(/.*q\.action === 'event'.*\n/, ''), old = s => two(s).replace(/.*q\.action === 'token'.*\n/, '');
  const G = { props: {}, cals: {}, events: () => Object.values(G.cals).flatMap(c => Object.values(c)).filter(e => e.status !== 'cancelled'), files, calls, mode: 'ok', lose: 0, version, load: s => load(G.version === 1 ? old(s) : G.version === 2 ? two(s) : s), source, photos: () => files.filter(f => f.appProperties?.photo), records: () => { const f = files.find(f => f.appProperties?.kind === 'records'); return f && JSON.parse(f.bytes).records; } };
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  G.route = async rt => {
    const q = rt.request(), u = new URL(q.url()), m = q.method(); if (G.mode === 'down') return rt.abort();
    const say = (o, status = 200) => rt.fulfill({ status, headers: { ...cors, 'Content-Type': 'application/json' }, body: Buffer.isBuffer(o) ? o : JSON.stringify(o) });
    if (m === 'OPTIONS') return rt.fulfill({ status: 204, headers: cors });
    if (u.hostname === 'script.google.com') { const b = q.postData(); calls.push('script:' + JSON.parse(b).action); if (G.lostEvent && JSON.parse(b).action === 'event') { G.lostEvent--; g.doPost({ postData: { contents: b } }); return rt.abort(); } return rt.fulfill({ headers: cors, contentType: 'application/json', body: g.doPost({ postData: { contents: b } }).t }); }
    if (u.hostname === 'generativelanguage.googleapis.com') { calls.push('ai'); G.prompt = q.postDataJSON().contents[0].parts[0].text; if (G.wait) await G.wait; if (G.spent && u.pathname.includes(G.spent)) return rt.fulfill({ status: 429, body: JSON.stringify({ error: { code: 429, details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '15' }] }] } }) }); if (G.once) { const s = G.once; G.once = 0; return rt.fulfill({ status: s, body: '{}' }); } if (G.down) return rt.fulfill({ status: G.down, body: '{}' }); return say({ candidates: [{ content: { parts: [{ text: JSON.stringify(/^Read this property/.test(G.prompt) ? (G.listing ? G.listing(G.prompt) : {}) : /^This is a screenshot/.test(G.prompt) ? G.chat() : /^Read these papers/.test(G.prompt) ? (G.sent = q.postDataJSON().contents[0].parts.slice(1), G.papers()) : /^These/.test(G.prompt) ? { kinds: G.kinds(q.postDataJSON().contents[0].parts.length - 1) } : (x => Array.isArray(x) ? { updates: x } : x)(G.answer(G.prompt))) }] } }] }); }
    if (q.headers().authorization !== 'Bearer TOKEN2') return say({}, 401);
    calls.push(m + ' ' + u.pathname);
    if (u.pathname.endsWith('/generateIds')) return say({ ids: Array.from({ length: 50 }, () => 'g' + ++n) });
    const up = u.pathname.startsWith('/upload/'), id = u.pathname.replace(/^(\/upload)?\/drive\/v3\/files\/?/, ''), f = files.find(x => x.id === id);
    if (m === 'GET' && !id) { const all = files.filter(x => match(u.searchParams.get('q'), x)); return say({ files: (/desc/.test(u.searchParams.get('orderBy')) ? all.reverse() : all).slice(0, 1) }); }
    if (m === 'GET') return !f ? say({}, 404) : u.searchParams.get('alt') === 'media' ? say(f.bytes) : say(f);
    let meta, bytes;
    if (up) { const buf = q.postDataBuffer(), b = q.headers()['content-type'].split('boundary=')[1], parts = []; let i = buf.indexOf('--' + b); while (true) { const j = buf.indexOf('--' + b, i + 5); if (j < 0) break; parts.push(buf.subarray(buf.indexOf('\r\n\r\n', i) + 4, j - 2)); i = j; } meta = JSON.parse(parts[0]); bytes = Buffer.from(parts[1]); } else meta = q.postDataJSON();
    if (m === 'PATCH' && !up && meta.trashed !== undefined) { if (!f) return say({}, 404); f.trashed = meta.trashed; return say(f); }
    if (m === 'PATCH' && !up) { f.parents = f.parents.filter(x => x !== u.searchParams.get('removeParents')).concat(u.searchParams.get('addParents')); return say(f); }
    if (m === 'PATCH') { Object.assign(f, { bytes, size: String(bytes.length), headRevisionId: 'r' + ++rev }); return say(f); }
    if (meta.id && files.some(x => x.id === meta.id)) return say({}, 409);
    const made = { id: 'f' + ++n, ...meta, bytes, size: bytes && String(bytes.length), headRevisionId: 'r' + ++rev }; files.push(made);
    if (G.lose && meta.appProperties?.photo) { G.lose--; return rt.abort(); }
    say(made);
  };
  return G;
};
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', webmanifest: 'application/manifest+json', gz: 'application/gzip', gs: 'text/plain', json: 'application/json' };
module.exports.serve = port => new Promise(ok => { const s = http.createServer((q, r) => { const f = path.join(__dirname, '../docs', q.url.split('?')[0].replace('/broker/', '') || 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(port, () => ok(s)); });
// Picks a day on the month and a time on the wheels, the way a finger would.
module.exports.setDay = async (S, iso) => { await S.page().evaluate(() => document.activeElement?.blur()); await S.getByRole('button', { name: /^Date: / }).click(); for (let i = 0; i < 24 && !await S.locator(`.month button:not(.out)[data-day="${iso}"]`).count(); i++) await S.getByRole('button', { name: iso > await S.locator('.month button:not(.out)').last().getAttribute('data-day') ? 'Later Month' : 'Earlier Month' }).click(); await S.locator(`[data-day="${iso}"]`).click(); };
module.exports.setTime = async (S, t) => { const [h, m] = t.split(':').map(Number); await S.getByRole('button', { name: /^Time: / }).click(); for (const [n, want] of [['Hour', h % 12], ['Minute', m], ['AM or PM', h < 12 ? 0 : 1]]) { const w = S.getByRole('spinbutton', { name: n }); for (let i = 0; i < 60 && +await w.getAttribute('aria-valuenow') !== want; i++) { const was = await w.getAttribute('aria-valuenow'); await w.press(n === 'AM or PM' && want === 0 ? 'ArrowUp' : 'ArrowDown'); for (let j = 0; j < 20 && await w.getAttribute('aria-valuenow') === was; j++) await new Promise(r => setTimeout(r, 20)); } } await S.getByRole('button', { name: /^Time: / }).click(); };
