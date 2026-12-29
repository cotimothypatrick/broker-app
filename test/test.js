// Runs the real app in a browser against a pretend Google.
const { chromium } = require(process.env.PW || 'playwright'), fs = require('fs'), assert = require('assert'), google = require('./fake.js');
const PORT = 8123, HOME = `http://localhost:${PORT}/broker/`, EXEC = 'https://script.google.com/macros/s/TEST/exec', shots = process.env.SHOTS;
const pic = i => ({ name: `p${i}.png`, mimeType: 'image/png', buffer: Buffer.concat([fs.readFileSync(__dirname + '/../docs/icon-192.png'), Buffer.from('x'.repeat(i))]) });
const step = s => console.log('ok  ' + s);
async function until(f, what) { for (let i = 0; i < 80; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error('Never happened: ' + what); }
(async () => {
  const srv = await google.serve(PORT), b = await chromium.launch(), errs = [];
  const open = async (G, o = {}) => { const c = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: 390, height: 844 }, ...o }); c.setDefaultTimeout(8000); await c.route(/script\.google\.com|googleapis\.com/, G.route); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); return [c, p]; };
  const G = google({ version: 1 }); let [c, p] = await open(G);
  const tap = (t, o = {}) => p.getByRole('button', { name: new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'), ...o }).first().click(), clip = () => p.evaluate(() => navigator.clipboard.readText()), shot = async n => shots && p.screenshot({ path: `${shots}/${n}.png` }), see = t => p.getByText(t).first().waitFor();
  const pics = page => page.locator('#files');

  // Setup and connection
  G.load(G.source); await p.goto(HOME); await p.fill('#code', 'nonsense'); await tap('Connect'); await see('That is not complete');
  await p.click('a.button'); await p.waitForFunction(() => !document.getElementById('copy-code').disabled); await p.click('#copy-manifest'); await see('Copied'); assert.deepEqual(JSON.parse(await clip()).oauthScopes, ['https://www.googleapis.com/auth/drive.file']);
  await p.fill('#address', EXEC); await p.click('#connect'); await see('different code from this page'); await p.click('#copy-code'); await p.locator('#msg-code', { hasText: 'Copied' }).waitFor(); const src = await clip(); assert(!src.includes('PASTE-KEY')); G.load(src);
  await p.click('#connect'); await see('Connected. Open the app'); await p.click('#open-app'); await p.locator('h1', { hasText: 'Today' }).waitFor(); step('setup and connection');

  // The old Google script still works until T updates it
  await p.locator('#sync', { hasText: 'One Google update needed' }).waitFor(); await p.click('#tabs .plus');
  await p.getByLabel('Message').fill('FS H&L san juan lot 350 fl 420 4br 5tb 3car gar 85M nego direct to owner'); assert.equal(await p.getByLabel('Price', { exact: true }).inputValue(), '85,000,000'); assert.equal(await p.getByLabel('Lot Area, sqm').inputValue(), '350');
  await pics(p).setInputFiles([1, 2, 3].map(pic)); await p.locator('.thumb img').nth(2).waitFor(); await shot('add'); await tap('Save listing'); await p.locator('h1.price', { hasText: '₱85,000,000' }).waitFor();
  await until(() => G.photos().length === 3, 'old way photos'); assert.equal(new Set(G.photos().map(f => f.parents[0])).size, 1); assert(!G.records()); step('listing from a messy message, photos saved with the old script');
  await p.click('#sync'); await tap('Copy the new code'); await until(async () => (await clip()).includes('getOAuthToken'), 'new code copied'); G.version = 2; G.load(await clip()); await tap('Check now'); await see('Everything is saved in Drive'); await until(() => G.records()?.length === 1, 'records in Drive'); assert.equal(G.records()[0].price, 85e6); step('update keeps the key, and records reach Drive');

  // Direct photos: faster, exact, no doubles
  await p.goto(HOME + '#add'); G.lose = 2; G.calls.length = 0; await p.getByLabel('Message').fill('Corner lot Addition Hills, San Juan\nLot area 412 sqm\n₱98,000,000\n231 Sample St.'); await pics(p).setInputFiles([4, 5, 6, 7, 8].map(pic)); await p.locator('.thumb img').nth(4).waitFor(); await tap('Save listing'); await p.locator('h1.price').waitFor(); await shot('listing');
  await p.waitForTimeout(500); await until(async () => { if (G.photos().length < 8) { await p.locator('#sync').click({ timeout: 300 }).catch(() => {}); return false; } return true; }, 'direct photos'); 
  await until(async () => { await p.evaluate(() => Data.sync()); return (await p.evaluate(() => Store.photos())).length === 0; }, 'queue empty'); assert.equal(G.photos().length, 8); for (let i = 1; i <= 8; i++) assert(G.photos().some(f => pic(i).buffer.equals(f.bytes)), 'photo ' + i); assert(!G.calls.includes('script:photo')); step('direct photos are exact, with no doubles after lost answers');

  // Duplicate warning
  await p.goto(HOME + '#add'); await p.getByLabel('Message').fill('lot addition hills san juan 412sqm 97M'); await see('You may already have this one'); await shot('dup'); await p.getByLabel('Message').fill('lot addition hills san juan 300sqm 70M'); await until(async () => !(await p.locator('.warnbox').count()), 'warning gone'); await tap('Save listing'); await see('₱70,000,000'); step('warns about a listing already saved');

  // People, matching, sending
  await p.goto(HOME + '#pe-new'); await p.getByLabel('Name', { exact: true }).fill('Marco L.'); await p.getByLabel('Areas').fill('Addition Hills'); await p.getByLabel('Highest price').fill('100M'); await p.getByLabel('Smallest lot, sqm').fill('400'); await p.getByLabel('Lot', { exact: true }).check(); await tap('Save'); await see('Listings that fit'); await p.goto(HOME + '#buyers'); await see('Send 1 listing'); await shot('people');
  await tap('Send 1 listing'); const msg = p.getByLabel('Message', { exact: true }); let text = await msg.inputValue(); assert(text.includes('₱98,000,000') && text.includes('Lot Area: 412 sqm')); assert(!/Sample St|owner/i.test(text), text); await shot('send');
  await p.getByLabel('Price', { exact: true }).uncheck(); assert(!/98,000|237,864|₱/.test(await msg.inputValue())); await tap('Street Only'); let t2 = await msg.inputValue(); assert(t2.includes('Sample St., Addition Hills, San Juan') && !t2.includes('231'), t2); await tap('City Only'); assert(!/Addition|Sample/.test(await msg.inputValue())); await tap('Full Address'); assert((await msg.inputValue()).includes('231 Sample St., Addition Hills')); await tap('Short'); assert((await msg.inputValue()).includes('Lot Area: 412 sqm |') || (await msg.inputValue()).includes('Lot Area: 412 sqm')); await tap('Copy text'); await see('I will remind you in 2 days'); assert.equal(await clip(), await msg.inputValue());
  await p.goto(HOME + '#settings'); await p.getByLabel('Your name, number and license').fill('Sample Broker\n+63 900 000 0000\nPRC 00000'); await tap('Save'); await until(() => G.records().some(r => r.id === 'me' && r.sign.includes('PRC 00000')), 'sign-off in Drive');
  await p.goto(HOME + '#listings'); await tap('Pick several'); for (const i of [0, 1]) await p.locator('.card').nth(i).click(); await tap('Send 2 listings'); text = await msg.inputValue(); assert(/1\. /.test(text) && /2\. /.test(text) && !/Sample St/.test(text) && text.endsWith('schedule a viewing.\n\nSample Broker\n+63 900 000 0000\nPRC 00000'), text); step('sends only the chosen details, and hidden ones start hidden every time');
  await shot('several'); await p.goto(HOME + '#listings'); await p.locator('.card img[src]').first().waitFor(); await shot('listings');

  // Notes
  await p.goto(HOME + '#ai'); await p.locator('main input').fill('AIzaTEST-key-1234567890'); await tap('Save the key'); await p.locator('h1', { hasText: 'Note' }).waitFor(); const lid = G.records().find(r => r.lot === 412).id;
  G.answer = () => [{ do: 'followup', who: 'Marco L.', what: 'Call him.', date: '2020-01-01' }, { do: 'wants', who: 'Marco L.', text: 'Bigger garden', max: 9e7 }, { do: 'listing', listing: lid, field: 'lastPrice', value: '92M' }, { do: 'listing', listing: 'made-up', field: 'price', value: 1 }, { do: 'viewing', who: 'Anna <b>V</b>', listing: lid, date: '2099-01-01', time: '15:00' }];
  await p.getByLabel('Note', { exact: true }).fill('marco wants bigger garden max 90'); await tap('Turn into updates'); await see('Suggested updates'); assert.equal(await p.locator('.rows li').count(), 4); assert(!/231 Sample|owner/i.test(G.prompt)); await shot('note'); await tap('Save the ticked ones'); await p.locator('h1', { hasText: 'Today' }).waitFor(); await see('Late'); await see('With Anna <b>V</b>'); await shot('today');
  await until(() => G.records().find(r => r.id === lid).lastPrice === 92e6, 'note reached Drive'); assert.equal(G.records().find(r => r.name === 'Marco L.').wants.areas, 'Addition Hills'); await p.goto(HOME + '#send-' + lid); assert(!/92/.test(await msg.inputValue())); step('messy note becomes approved updates, and the last price stays private');
  await p.goto(HOME + '#today'); await p.locator('.tick').first().click(); await tap('In 3 days'); await see('I will remind you'); step('finishing a follow-up asks for the next one');

  // A second device sees everything, and both keep each other's changes
  await p.goto(HOME + '#settings'); await tap('Copy code for another device'); const code = await clip(), [c2, p2] = await open(G, { colorScheme: 'dark', viewport: { width: 1280, height: 800 } }); await p2.goto(HOME); await p2.fill('#code', code); await p2.click('#connect-btn'); await p2.locator('h1', { hasText: 'Today' }).waitFor(); await p2.goto(HOME + '#listings'); await p2.locator('.card').nth(2).waitFor(); await p2.locator('.card img[src]').nth(1).waitFor(); if (shots) await p2.screenshot({ path: shots + '/pc.png' });
  await p2.evaluate(id => Data.save({ id, remarks: 'from pc' }), lid); await p.evaluate(() => Data.make('person', { name: 'Phone Person', role: 'Owner' })); await until(async () => { await p.evaluate(() => Data.sync()); await p2.evaluate(() => Data.sync()); return (await p.evaluate(id => Data.get(id).remarks, lid)) === 'from pc' && await p2.evaluate(() => Data.list('person').some(x => x.name === 'Phone Person')); }, 'both devices agree'); await c2.close(); step('two devices share records and photos');

  // Offline, reload, Share menu
  G.mode = 'down'; await p.goto(HOME + '#add'); await p.getByLabel('Message').fill('townhouse mandaluyong 3br 32M'); await pics(p).setInputFiles([pic(20)]); await p.locator('.thumb img').waitFor(); await tap('Save listing'); await see('₱32,000,000'); await p.locator('#sync', { hasText: 'Not in Drive yet' }).waitFor(); await p.reload(); await see('₱32,000,000'); G.mode = 'ok'; await until(async () => { await p.evaluate(() => Data.sync()); return G.photos().length === 9 && G.records().some(r => r.price === 32e6); }, 'catches up'); step('works offline and catches up later');
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.evaluate(async () => { const dt = new DataTransfer(), x = await (await fetch('icon-192.png')).arrayBuffer(); for (const n of 'abc') dt.items.add(new File([x], n + '.png', { type: 'image/png' })); const f = document.createElement('form'); f.method = 'post'; f.enctype = 'multipart/form-data'; f.action = './share'; const i = document.createElement('input'); i.type = 'file'; i.name = 'photos'; i.multiple = true; i.files = dt.files; f.append(i); document.body.append(f); f.submit(); });
  await p.locator('.thumb img').nth(2).waitFor(); await tap('Add these to a listing I already have'); await p.locator('#sheet .body').first().click(); await p.locator('h1.price').waitFor(); await until(async () => { await p.evaluate(() => Data.sync()); return G.photos().length === 12; }, 'shared photos saved'); step('photos from the Share menu can join a listing');
  await c.setOffline(true); await p.reload(); await p.locator('h1').first().waitFor(); step('opens with no internet');
  assert.deepEqual(errs, []); await b.close(); srv.close(); console.log('all passed'); process.exit(0);
})().catch(e => { console.error('FAILED', e.message.slice(0, 900), e.stack.split('\n').filter(l => l.includes('test.js')).join('\n')); process.exit(1); });
