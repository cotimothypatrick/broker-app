// The add, edit and send screens with a real-looking message, and listings saved by the first version.
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), google = require('./fake.js');
const PORT = 8125, HOME = `http://localhost:${PORT}/broker/`, shots = process.env.SHOTS;
const RAW = "929-D Sample St., Addition Hills, Mandaluyong City\n- Newly Renovated\n- Lot Area: 63sqm\n- Floor Area: 180sqm\n- 3 Bedrooms\n- 3 Toilet & Bath\n- 2 Car Garage\n- Maid's Room w/ own T&B\n- Price: 28M negotiable*\n*Currently tenanted until August 1, 2030\n- Pet friendly";
(async () => {
  await google.serve(PORT); const G = google(), key = 'k'.repeat(64); G.load(G.source.replace('PASTE-KEY', key));
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), errs = []; c.setDefaultTimeout(8000); await c.route(/script\.google\.com|googleapis\.com/, G.route);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  const tap = t => p.getByRole('button', { name: t, exact: true }).first().click(), val = l => p.getByLabel(l, { exact: true }).first().inputValue(), shot = (n, fullPage) => shots && p.screenshot({ path: `${shots}/${n}.png`, fullPage });
  await p.goto(HOME); await p.fill('#code', Buffer.from(JSON.stringify({ url: 'https://script.google.com/macros/s/T/exec', key })).toString('base64')); await p.click('#connect-btn'); await p.locator('h1', { hasText: 'Today' }).waitFor();

  await p.goto(HOME + '#add'); await p.getByLabel('Message', { exact: true }).fill(RAW);
  assert.deepEqual([await val('Unit'), await val('Street Address'), await val('Barangay'), await val('Village'), await val('City'), await val('Occupancy'), await p.locator('main select').first().inputValue()], ['Unit D', '929 Sample St.', 'Addition Hills', '', 'Mandaluyong', 'Tenanted until August 1, 2030', '']);
  assert(await p.getByLabel('Price is negotiable').isChecked()); await p.getByText('Not filled in: “Pet friendly”').waitFor(); await shot('n-add', true);
  await tap('Save listing'); await p.getByText('What type of property is it?').waitFor(); await tap('Townhouse');
  await p.getByLabel('Name', { exact: true }).fill('Sample Agent'); await p.getByLabel('Where You Talk').selectOption('Viber'); await tap('Save listing'); await p.locator('h1.price').waitFor();
  const page = await p.locator('main').innerText(); for (const t of ['Townhouse, Addition Hills, Mandaluyong', 'Newly Renovated', 'Toilet & Bath', 'Parking', '2 Cars', 'Negotiable', 'Unit D', '929 Sample St.', 'Sample Agent on Viber', 'Tenanted until August 1, 2030']) assert(page.includes(t), t + '\n' + page); await shot('n-listing', true);
  await tap('Send'); const m = p.getByLabel('Message', { exact: true }), text = await m.inputValue(); assert(text.startsWith('FOR SALE: Townhouse\nAddition Hills, Mandaluyong') && text.includes('Condition: Newly Renovated') && text.includes('Parking: 2 Cars') && text.includes('negotiable') && !/Sample|Viber/.test(text), text); await tap('Full Address'); assert((await m.inputValue()).includes('Unit D, 929 Sample St., Addition Hills, Mandaluyong')); await shot('n-send', true);
  // Papers: filed apart, private, and only sent when ticked
  const png = { name: 'scan.png', mimeType: 'image/png', buffer: require('fs').readFileSync(__dirname + '/../docs/icon-192.png') }, pdf = { name: 'tax.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 sample') };
  await p.evaluate(() => { navigator.canShare = () => true; navigator.share = async o => { window.shared = (o.files || []).map(f => f.name + ' ' + f.type); }; });
  await p.goBack(); await p.locator('h1.price').waitFor(); await p.locator('#docs').setInputFiles([png, pdf]); await p.locator('.docs li').nth(1).waitFor(); await p.getByLabel('Kind of document: scan.png').selectOption('TCT'); await p.getByLabel('Kind of document: tax.pdf').selectOption('Tax Declaration');
  await p.waitForFunction(() => Data.list('listing')[0].docs.every(d => d.file && d.kind)); const folder = G.files.find(f => f.name === 'Documents'), home = G.files.find(f => f.id === folder.parents[0]); assert.equal(home.name, '929-D Sample St.'); assert.equal(G.files.filter(f => f.parents?.[0] === folder.id && f.appProperties.photo).length, 2); assert.equal(await p.evaluate(() => Data.list('listing')[0].photos.length), 0); await shot('n-docs', true);
  await tap('Edit'); await p.getByText('Land title and private details').click(); await p.getByLabel('Whose name is the TCT under?').selectOption('Corporation'); await tap('Save changes'); await p.getByText('Under a corporation').waitFor(); assert.equal(await p.locator('.docs li').count(), 2);
  await tap('Send'); assert(!/corporation|TCT/.test(await m.inputValue())); await p.getByRole('button', { name: 'Share', exact: true }).click(); await p.waitForFunction(() => window.shared); assert.deepEqual(await p.evaluate(() => window.shared), []);
  await p.getByLabel('TCT', { exact: true }).check(); await p.getByRole('button', { name: 'Share with 1 file' }).click(); await p.waitForFunction(() => window.shared.length); assert.deepEqual(await p.evaluate(() => window.shared), ['scan.png image/png']); await p.getByLabel('Land Title', { exact: true }).check(); assert((await m.inputValue()).includes('Title: Under a corporation')); await shot('n-docsend', true); console.log('ok  documents are filed apart and stay private');
  await p.goto(HOME + '#listings'); await p.getByText('929-D Sample St.').waitFor(); await shot('n-list'); console.log('ok  reads, asks, saves and sends');

  // What the first version saved
  const id = await p.evaluate(async raw => (await Data.make('listing', { type: 'House and lot', area: 'Addition Hills', city: 'Mandaluyong', address: '12-D Sample St., Brgy. Addition Hills, Mandaluyong City', lot: 70, floors: 3, status: 'active', photos: [], raw })).id, RAW);
  await p.waitForFunction(id => Data.get(id).v === 2, id); const l = await p.evaluate(id => Data.get(id), id);
  assert.deepEqual([l.unit, l.address, l.brgy, l.area, l.type, l.floors, l.nego, l.tenants], ['Unit D', '12 Sample St.', 'Addition Hills', undefined, undefined, 3, true, 'Tenanted until August 1, 2030']);
  await p.goto(HOME + '#l-' + id); await tap('Set the type'); await tap('Townhouse'); await tap('Save changes'); await p.locator('.lead', { hasText: 'Townhouse, Addition Hills' }).waitFor(); await p.reload(); await p.locator('.lead', { hasText: 'Townhouse, Addition Hills' }).waitFor(); console.log('ok  older listings are updated once');
  assert.deepEqual(errs, []); console.log('all passed'); process.exit(0);
})().catch(e => { console.error('FAILED', e.message.slice(0, 1200), e.stack.split('\n').filter(x => x.includes('listing.test')).join('\n')); process.exit(1); });
