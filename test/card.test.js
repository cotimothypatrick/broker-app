// Checks the Listing Card: off until ticked, goes first in the share, and never shows a detail that is hidden. Everything here is made up.
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), fs = require('fs'), google = require('./fake.js');
(async () => {
  const PORT = 8141, HOME = `http://localhost:${PORT}/broker/`, shots = process.env.SHOTS, srv = await google.serve(PORT), G = google(), key = 'k'.repeat(64); G.load(G.source.replace('PASTE-KEY', key));
  const b = await chromium.launch(), c = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: 390, height: 844 } }); c.setDefaultTimeout(8000); await c.route(/script\.google\.com|googleapis\.com/, G.route);
  await c.addInitScript(() => { window.sharedFiles = []; navigator.canShare = () => true; navigator.share = async o => { sharedFiles.push((o.files || []).map(f => f.name)); }; });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(HOME); await p.fill('#code', Buffer.from(JSON.stringify({ url: 'https://script.google.com/macros/s/T/exec', key })).toString('base64')); await p.click('#connect-btn'); await p.locator('h1', { hasText: 'Today' }).waitFor();
  const open = async (o, photos = 0) => {
    const id = await p.evaluate(async ([o, n]) => { const l = await Data.make('listing', { v: 8, status: 'active', deal: 'sale', photos: Array.from({ length: n }, (_, i) => ({ id: 'pic' + i, name: `pic${i}.jpg`, ...(i === 0 && o.hide ? { look: 'Private' } : {}) })), ...o.l }); return l.id; }, [o, photos]);
    await p.evaluate(() => {
      const was = Card.make; if (!Card.spied) { Card.spied = true; window.cards = []; Card.make = async a => { const f = await was(a); cards.push({ ...a, photo: a.photo?.name || null }); window.lastCard = f; return f; }; }
      const pic = async photo => { const s = document.createElement('canvas'), x = s.getContext('2d'), n = +photo.id.slice(3); s.width = 1600; s.height = 1200; const sky = x.createLinearGradient(0, 0, 0, 800); sky.addColorStop(0, '#7fb0e0'); sky.addColorStop(1, '#dfeaf5'); x.fillStyle = sky; x.fillRect(0, 0, 1600, 1200); x.fillStyle = '#6f9a5b'; x.fillRect(0, 820, 1600, 380); x.fillStyle = '#f2ede2'; x.fillRect(360, 420, 880, 460); x.fillStyle = '#8a5a44'; x.beginPath(); x.moveTo(300, 430); x.lineTo(800, 170); x.lineTo(1300, 430); x.fill(); x.fillStyle = '#41526e'; for (const k of [440, 660, 980]) x.fillRect(k, 540, 150, 150); x.fillStyle = '#5b3a29'; x.fillRect(840, 620, 110, 260); return new File([await new Promise(ok => s.toBlob(ok, 'image/jpeg'))], photo.name, { type: 'image/jpeg' }); };
      Data.original = pic; Data.photo = async () => null;
    });
    await p.evaluate(id => { location.hash = '#send-' + id; }, id); await p.getByText('What should they see?').waitFor(); return id;
  };
  const last = () => p.evaluate(() => cards.at(-1)), count = () => p.evaluate(() => cards.length), tick = async (n, on) => { const k = await count(); await p.locator('#part-' + n).setChecked(on); if (await p.locator('#part-card').isChecked()) await p.waitForFunction(k => cards.length > k, k); }, share = p.getByRole('button', { name: /^Share/ }).last();
  const save = async n => shots && fs.writeFileSync(`${shots}/${n}.jpg`, Buffer.from(await p.evaluate(async () => { const r = new Uint8Array(await lastCard.arrayBuffer()); let s = ''; for (const x of r) s += String.fromCharCode(x); return btoa(s); }), 'base64'));

  await p.evaluate(() => Data.save({ id: 'me', sign: 'Sample Broker\nLicensed Real Estate Broker\n0900 000 0000' }, x => x).catch(() => 0)); if (!await p.evaluate(() => me().sign)) await p.evaluate(() => { me = () => ({ sign: 'Sample Broker\nLicensed Real Estate Broker\n0900 000 0000' }); });
  await open({ l: { type: 'House and lot', house: '12', address: 'Hidden St.', village: 'Sample Village', city: 'Pasig', price: 85000000, basis: 'gross', nego: true, lot: 300, floor: 350, beds: 4, baths: 4, cars: 3, remarks: 'Owner is in a hurry' } }, 12);
  assert(!await p.locator('#part-card').isChecked(), 'off by default'); assert.equal(await count(), 0); await p.waitForFunction(() => /^Share 10/.test([...document.querySelectorAll('.foot button')].at(-1).textContent));
  await tick('card', true); await p.locator('.cardpic').waitFor(); let a = await last(); await save('card-photo');
  assert.deepEqual([a.tag, a.prices, a.sign.length], ['FOR SALE', [['₱85,000,000', 'Gross, Negotiable']], 3]); assert.equal(a.facts.length, 4); assert(a.photo); assert(a.title.includes('Sample Village')); assert(!/12|Hidden|hurry/.test(JSON.stringify({ ...a, photo: '', sign: '' })), JSON.stringify(a)); assert(!/butler/i.test(JSON.stringify(a)));
  // Ten files at most, the card included, and the card goes first
  await p.waitForFunction(() => !/Getting/.test([...document.querySelectorAll('.foot button')].at(-1).textContent)); if (shots) { await p.locator('.cardpic').scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await p.screenshot({ path: `${shots}/card-send.png` }); }
  await tick('price', false); assert.deepEqual((await last()).prices, []); await tick('beds', false); assert(!/Bed/.test(JSON.stringify((await last()).facts))); await tick('price', true);
  let k = await count(); await p.getByRole('button', { name: 'City Only' }).click(); await p.waitForFunction(k => cards.length > k, k); assert(!/Sample Village/.test((await last()).title));
  await tick('photos', false); assert.equal((await last()).photo, null, 'hidden photos stay off the card'); await tick('photos', true);
  await p.waitForFunction(() => !/Getting/.test([...document.querySelectorAll('.foot button')].at(-1).textContent)); await share.click(); await p.waitForFunction(() => sharedFiles.length); const sent = await p.evaluate(() => sharedFiles[0]); assert.equal(sent.length, 10); assert.equal(sent[0], 'listing-card.jpg'); assert.equal(sent.filter(x => /card/.test(x)).length, 1); await p.evaluate(() => closeSheet());
  // A lot without photos, and a rental
  await open({ l: { type: 'Lot', village: 'Sample Village', city: 'Mandaluyong', price: 210000000, basis: 'net', lot: 605 } }); assert(!await p.locator('#part-card').isChecked(), 'off again'); await tick('card', true); a = await last(); await save('card-lot'); assert.deepEqual([a.photo, a.facts.length], [null, 1]);
  await open({ l: { type: 'Condo', deal: 'rent', village: 'A Very Long Sample Residences Name at the Far End', city: 'San Juan', rent: 180000, floor: 120, beds: 2, baths: 2, cars: 1 } }, 1); await tick('card', true); a = await last(); await save('card-rent'); assert.equal(a.tag, 'FOR RENT'); assert(/a month/.test(a.prices[0][1]), JSON.stringify(a.prices));
  // Several listings together have no card
  const two = await p.evaluate(() => Data.list('listing').slice(0, 2).map(l => l.id).join(',')); await p.evaluate(x => { location.hash = '#send-' + x; }, two); await p.getByText('Send 2 listings').or(p.getByText('Send 2 Listings')).waitFor(); assert.equal(await p.locator('#part-card').count(), 0);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(errs, []); console.log('all passed'); await b.close(); srv.close(); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
