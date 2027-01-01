// Many listings at once: updates save each one once, a weekly copy reaches Drive, Today stays short, and Undo works over an open sheet.
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), google = require('./fake.js');
const PORT = 8131, HOME = `http://localhost:${PORT}/broker/`, shots = process.env.SHOTS;
async function until(f, what) { for (let i = 0; i < 80; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error('Never happened: ' + what); }
(async () => {
  const srv = await google.serve(PORT), b = await chromium.launch(), G = google(), key = 'k'.repeat(64), errs = []; G.load(G.source.replace('PASTE-KEY', key));
  const c = await b.newContext({ viewport: { width: +process.env.W || 390, height: +process.env.H || 844 }, colorScheme: process.env.DARK ? 'dark' : 'light' }); c.setDefaultTimeout(8000); await c.route(/script\.google\.com|googleapis\.com/, G.route);
  const p = await c.newPage(); p.on('pageerror', e => { errs.push(e.message); console.log('page error', e.message); });
  await p.goto(HOME); await p.fill('#code', Buffer.from(JSON.stringify({ url: 'https://script.google.com/macros/s/T/exec', key })).toString('base64')); await p.click('#connect-btn'); await p.locator('h1', { hasText: 'Today' }).waitFor();

  // Fifty listings from the very first version, brought up to date in one go
  await p.evaluate(() => DB.put(Array.from({ length: 50 }, (_, i) => ({ id: 'x' + i, kind: 'listing', updated: 1, created: 1, status: 'active', photos: [], type: 'Townhouse', gross: i % 2 === 0, address: `${i + 1} Pine St.`, area: 'Addition Hills', city: 'San Juan', lot: 100 + i, price: 1e7 }))));
  await p.addInitScript(() => { window.puts = 0; const o = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'records') window.puts++; return o.apply(this, a); }; });
  await p.reload(); await p.waitForFunction(() => Data.list('listing').length === 50 && Data.list('listing').every(l => l.v === 8)); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => puts), 50); const one = await p.evaluate(() => Data.get('x0')); assert.deepEqual([one.house, one.address, one.basis, one.gross, one.area], ['1', 'Pine St.', 'gross', undefined, undefined]); console.log('ok  an update saves each listing once');

  // One line in Today
  await p.locator('b', { hasText: '50 Listings Need Details' }).waitFor(); assert.equal(await p.locator('#main .rows li').count(), 1); if (shots) await p.screenshot({ path: shots + '/k-today.png' });
  await p.getByRole('button', { name: 'See the Listings' }).click(); await p.locator('#sheet h2', { hasText: 'Listings That Need Details' }).waitFor(); assert.equal(await p.locator('#sheet li').count(), 50); if (shots) await p.screenshot({ path: shots + '/k-sheet.png' });
  await p.locator('#sheet .body').first().click(); await p.locator('header', { hasText: 'Resolve' }).waitFor(); assert(!await p.evaluate(() => $('sheet').open)); console.log('ok  listings with missing details share one line');

  // The weekly copy
  const copies = () => G.files.filter(f => f.appProperties?.kind === 'backup'), sync = () => p.evaluate(() => Data.sync()); await until(async () => { await sync(); return copies().length; }, 'copy'); assert.equal(JSON.parse(copies()[0].bytes).records.filter(r => r.kind === 'listing').length, 50);
  assert.equal(G.files.find(f => f.id === copies()[0].parents[0]).name, 'Broker Backups'); await sync(); await p.reload(); await p.locator('#tabs a').first().waitFor(); await sync(); await sync(); assert.equal(copies().length, 1);
  copies()[0].appProperties.day = '2020-01-01'; await p.reload(); await p.locator('#tabs a').first().waitFor(); await until(async () => { await sync(); return copies().length === 2; }, 'second copy'); assert(G.records().length >= 50); await p.goto(HOME + '#settings'); await p.getByText(/Last weekly copy: /).waitFor(); console.log('ok  a dated copy every week, and the older one stays');

  // Undo over an open sheet
  await p.evaluate(() => { window.undone = 0; sheet(h('h2', {}, 'Sample'), btn('Close', closeSheet, 'plain')); toast('Saved.', 'Undo', () => { window.undone++; }); }); if (shots) await p.screenshot({ path: shots + '/k-undo.png' });
  await p.getByRole('button', { name: 'Undo' }).click(); assert.equal(await p.evaluate(() => undone), 1);
  await p.evaluate(() => { toast('Again.', 'Undo', () => { window.undone++; }); sheet(h('h2', {}, 'Other'), btn('Close', closeSheet, 'plain')); }); await p.locator('#sheet').getByRole('button', { name: 'Close' }).click(); await p.getByRole('button', { name: 'Undo' }).click(); assert.equal(await p.evaluate(() => undone), 2);
  await p.evaluate(() => { sheet(h('h2', {}, 'Third')); toast('Once more.', 'Undo', () => { window.undone++; }); sheet(h('h2', {}, 'Fourth')); }); await p.locator('#sheet').getByRole('button', { name: 'Undo' }).click(); assert.equal(await p.evaluate(() => undone), 3); console.log('ok  Undo can be tapped while a sheet is open');
  assert.deepEqual(errs, []); console.log('all passed'); await b.close(); srv.close(); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
