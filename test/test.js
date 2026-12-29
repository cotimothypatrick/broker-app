// Runs the real app in a browser against the real Code.gs with a pretend Drive.
const { chromium } = require(process.env.PW || 'playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const files = []; let n = 0;
const match = (q, f) => {
  for (const m of q.matchAll(/appProperties has \{ key='(\w+)' and value='([^']+)' \}/g)) if ((f.appProperties || {})[m[1]] !== m[2]) return false;
  const p = q.match(/'([^']+)' in parents/); return !p || (f.parents || []).includes(p[1]);
};
const g = vm.createContext({ console,
  Drive: { Files: { list: o => ({ files: files.filter(f => match(o.q, f)).reverse().slice(0, o.pageSize) }),
    create: (m, blob) => { const f = { ...m, id: 'f' + ++n, bytes: blob && blob.bytes, size: blob ? String(blob.bytes.length) : undefined }; files.push(f); return f; } } },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { getUuid: () => crypto.randomUUID(), base64Decode: s => Buffer.from(s, 'base64'), newBlob: b => ({ bytes: b }), formatDate: () => '2027-01-12 3.00 PM' },
  ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) } });
const source = fs.readFileSync(__dirname + '/../docs/script/Code.gs', 'utf8');
const load = src => vm.runInContext('{' + src.replace(/^const /gm, 'var ').replace(/^function (\w+)/gm, 'globalThis.$1 = function $1') + '}', g);
load(source);
assert.match(g.doPost({ postData: { contents: JSON.stringify({ key: 'PASTE-KEY', action: 'hello' }) } }).t, /Wrong/);
const URL_ = 'https://script.google.com/macros/s/TEST/exec';
const root = __dirname + '/../docs', types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json', gs: 'text/plain', json: 'application/json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0].replace('/broker/', '') || 'index.html'; const f = path.join(root, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[f.split('.').pop()] }); r.end(fs.readFileSync(f)); });
const pic = i => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: Buffer.concat([fs.readFileSync(root + '/icon-192.png'), Buffer.from('x'.repeat(i))]) });
const shots = process.env.SHOTS;
(async () => {
  await new Promise(r => srv.listen(8123, r));
  const b = await chromium.launch(), c = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: 390, height: 844 } }), p = await c.newPage(); c.setDefaultTimeout(8000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  let mode = 'ok', drop = 0;
  const answer = async rt => {
    if (mode === 'down') return rt.abort();
    const out = g.doPost({ postData: { contents: rt.request().postData() } }).t;
    if (drop && JSON.parse(rt.request().postData()).action === 'photo') { drop--; return rt.abort(); } // saved, but the answer is lost
    rt.fulfill({ body: out, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } });
  };
  await c.route('https://script.google.com/**', answer);
  const pics = () => files.filter(f => f.bytes), step = s => console.log('ok  ' + s), msg = re => p.locator('#msg', { hasText: re }).waitFor({ timeout: 30000 });
  await p.goto('http://localhost:8123/broker/'); await p.locator('#code').waitFor();
  await p.fill('#code', 'nonsense'); await p.click('#connect-btn'); await p.locator('#connect-msg', { hasText: /not complete/ }).waitFor({ timeout: 5000 }); step('bad code refused');
  await p.fill('#code', Buffer.from(JSON.stringify({ url: URL_, key: 'wrong' })).toString('base64')); await p.click('#connect-btn'); await p.locator('#connect-msg', { hasText: 'not copied for this app' }).waitFor(); step('wrong key refused');
  await p.fill('#code', URL_); await p.click('#connect-btn'); await p.locator('#connect-msg', { hasText: /same device/ }).waitFor({ timeout: 5000 }); step('address without setup is explained');
  await p.click('a.button'); await p.waitForFunction(() => !document.getElementById('copy-code').disabled);
  if (shots) await p.screenshot({ path: shots + '/0.png', fullPage: true });
  const clip = () => p.evaluate(() => navigator.clipboard.readText());
  await p.click('#copy-manifest'); await p.locator('#msg-manifest', { hasText: 'Copied' }).waitFor(); assert.deepEqual(JSON.parse(await clip()).oauthScopes, ['https://www.googleapis.com/auth/drive.file']);
  await p.click('#copy-code'); await p.locator('#msg-code', { hasText: 'Copied' }).waitFor(); const src = await clip(); assert(!src.includes('PASTE-KEY')); load(src);
  await p.reload(); await p.waitForFunction(() => !document.getElementById('copy-code').disabled); await p.click('#copy-code'); await p.locator('#msg-code', { hasText: 'Copied' }).waitFor(); assert.equal(await clip(), src); step('setup page copies the script, with one lasting private key');
  const inc = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'] }); await inc.route('https://script.google.com/**', answer); const ip = await inc.newPage();
  await ip.goto('http://localhost:8123/broker/setup.html'); await ip.waitForFunction(() => !document.getElementById('copy-code').disabled);
  await ip.fill('#address', URL_); await ip.click('#connect'); await ip.locator('#msg-connect', { hasText: 'different code' }).waitFor(); step('setup page explains a key mismatch');
  await ip.click('#copy-code'); await ip.locator('#msg-code', { hasText: 'Copied' }).waitFor(); load(await ip.evaluate(() => navigator.clipboard.readText()));
  await ip.click('#connect'); await ip.locator('#msg-connect', { hasText: 'Connected' }).waitFor(); const carried = await ip.evaluate(() => navigator.clipboard.readText());
  await p.click('#open-app'); await p.locator('#code').waitFor(); await p.fill('#code', carried); await p.click('#connect-btn'); await p.locator('#pick').waitFor(); step('setup done in Incognito still connects the app');
  await p.click('summary'); await p.click('#disconnect'); await p.locator('#code').waitFor(); await p.goto('http://localhost:8123/broker/setup.html'); await p.waitForFunction(() => !document.getElementById('copy-code').disabled); await p.click('#copy-code'); await p.locator('#msg-code', { hasText: 'Copied' }).waitFor(); load(await clip());
  await inc.close(); await p.click('#open-app'); await p.locator('#code').waitFor(); await p.fill('#code', URL_); await p.click('#connect-btn'); await p.locator('#pick').waitFor(); step('connects');
  if (shots) await p.screenshot({ path: shots + '/1.png' });
  await p.setInputFiles('#files', [1, 2, 3, 4, 5].map(pic)); await p.locator('.ph').nth(4).waitFor(); await p.fill('#name', 'Corner lot'); 
  if (shots) await p.screenshot({ path: shots + '/2.png' });
  await p.click('#save'); await msg(/5 photos saved/);
  assert.equal(pics().length, 5); assert.equal(new Set(pics().map(f => f.parents[0])).size, 1); assert(pics().every(f => [1, 2, 3, 4, 5].some(i => pic(i).buffer.equals(f.bytes)))); step('5 photos, one folder, bytes identical');
  await p.locator('#recent a').first().waitFor(); assert.match(await p.textContent('#recent'), /Corner lot5 photos/); step('shows what is in Drive');
  if (shots) await p.screenshot({ path: shots + '/3.png' });
  drop = 2; await p.setInputFiles('#files', [6, 7].map(pic)); await p.locator('.ph').nth(1).waitFor(); await p.click('#save'); await msg(/2 photos saved/); assert.equal(pics().length, 7); step('lost answers do not make doubles');
  mode = 'down'; await p.setInputFiles('#files', [8, 9].map(pic)); await p.locator('.ph').nth(1).waitFor(); await p.click('#save'); await msg(/not saved/); await p.reload(); await p.locator('.ph').nth(1).waitFor(); step('offline photos survive a reload');
  mode = 'ok'; await p.click('#save'); await msg(/2 photos saved/); assert.equal(pics().length, 9); step('retry works');
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.evaluate(async () => { const dt = new DataTransfer(), bytes = await (await fetch('icon-192.png')).arrayBuffer(); for (const x of 'abc') dt.items.add(new File([bytes], x + '.png', { type: 'image/png' }));
    const f = document.createElement('form'); f.method = 'post'; f.enctype = 'multipart/form-data'; f.action = './share'; const i = document.createElement('input'); i.type = 'file'; i.name = 'photos'; i.multiple = true; i.files = dt.files; f.append(i); document.body.append(f); f.submit(); });
  await p.locator('.ph').nth(2).waitFor(); assert(!p.url().includes('share')); await p.click('#save'); await msg(/3 photos saved/); assert.equal(pics().length, 12); step('photos arriving through Share are saved');
  await p.setInputFiles('#files', [{ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') }]); await msg(/could not be added/); step('non-pictures refused');
  await c.setOffline(true); await p.reload(); await p.locator('#pick').waitFor(); step('opens with no internet');
  assert.deepEqual(errs, []); await b.close(); srv.close(); console.log('all passed');
})().catch(e => { console.error('FAILED', e); process.exit(1); });
