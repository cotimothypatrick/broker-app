// Reads made-up chat screenshots with the real on-device text reader.
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), google = require('./fake.js');
const PORT = 8126, HOME = `http://localhost:${PORT}/broker/`, shots = process.env.SHOTS;
const chat = (name, msgs, dark) => `<body style="margin:0;font:22px/28px Arial;background:${dark ? '#111;color:#eee' : '#eee;color:#222'}"><div style="background:${dark ? '#222' : '#fff'};padding:20px 60px"><b>${name}</b><br><small>Last seen today at 9:52 PM</small></div>${msgs.map(([d, t, at]) => `<div style="text-align:center;margin:20px;font-size:16px">${d}</div><div style="background:${dark ? '#2a2a2a' : '#fff'};width:360px;margin:0 16px;padding:14px;border-radius:18px;white-space:pre-line">${t}<div style="text-align:right;font-size:15px;color:#888">${at}</div></div>`).join('')}`;
const NEW = "For Sale\nValle Verde 9\nHouse built in the 80's and renovated around 3 years ago\nLA 500 sqm\nFA 200-260 sqm\n4 bedrooms and 3 t&b all in the second floor. 2 car garage but can be transformed to 5 cars\nP100k /sqm\nBuyer also pays seller's tax";
const OLD = 'Hi Ana, I have direct to seller Valle Verde 9 for sale. With house and occupant till Mid 2031. Pls let me know if you have a buyer?';
(async () => {
  await google.serve(PORT); const G = google(), key = 'k'.repeat(64); G.load(G.source.replace('PASTE-KEY', key));
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), errs = [], hosts = new Set(); c.setDefaultTimeout(20000); await c.route(/script\.google\.com|googleapis\.com/, G.route);
  const art = await b.newPage({ viewport: { width: 540, height: 1000 }, deviceScaleFactor: 2 }), shoot = async html => { await art.setContent(html); return { name: 'chat.png', mimeType: 'image/png', buffer: await art.screenshot() }; };
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); c.on('request', r => { if (r.url().startsWith('http')) hosts.add(new URL(r.url()).host); });
  const tap = t => p.getByRole('button', { name: t, exact: true }).first().click(), val = l => p.getByLabel(l, { exact: true }).first().inputValue();
  await p.goto(HOME); await p.fill('#code', Buffer.from(JSON.stringify({ url: 'https://script.google.com/macros/s/T/exec', key })).toString('base64')); await p.click('#connect-btn'); await p.locator('h1', { hasText: 'Today' }).waitFor();
  for (const dark of [false, true]) {
    const pic = await shoot(chat('Sample Agent, 2031', [['Mon, 21 Dec', OLD, '11:09 AM'], ['Wed, 23 Dec', 'Blessed Christmas to you and your family, Ana!', '10:57 AM'], ['Today, 29 Dec', NEW, '8:37 AM']], dark));
    await p.goto(HOME + '#today'); await p.goto(HOME + '#add'); await p.locator('#shots').setInputFiles([pic]); await p.getByText('Check the numbers against').waitFor();
    const got = {}; for (const k of ['Village', 'Lot Area, sqm', 'Floor Area, sqm', 'Price', 'Bedrooms', 'Parking', 'Parking Note', 'Taxes', 'Occupancy', 'Condition', 'Name']) got[k] = await val(k);
    if (!got.Price) console.log(dark, await p.getByLabel('Message', { exact: true }).inputValue());
    assert.deepEqual(got, { Village: 'Valle Verde 9', 'Lot Area, sqm': '500', 'Floor Area, sqm': '200-260', Price: '50,000,000', Bedrooms: '4', Parking: '2', 'Parking Note': 'Can be transformed to 5 cars', Taxes: "Buyer also pays seller's tax", Occupancy: 'Occupant till Mid 2031', Condition: "Built in the 80's and renovated around 3 years ago", Name: 'Sample Agent' });
    const raw = await p.getByLabel('Message', { exact: true }).inputValue(); assert(!/Christmas|Last seen|AM/.test(raw), raw); assert(!await p.getByText('Not filled in').isVisible());
    if (shots) await p.screenshot({ path: `${shots}/read-${dark ? 'dark' : 'light'}.png`, fullPage: true });
    if (!dark) { await tap('Save listing'); await p.locator('h1.price').waitFor(); assert((await p.locator('main').innerText()).includes('200-260 sqm')); await tap('Edit'); assert.equal(await val('Floor Area, sqm'), '200-260'); await tap('Save changes'); await p.locator('h1.price').waitFor(); await tap('Send'); const t = await val('Message'); assert(t.includes('Floor Area: 200-260 sqm') && t.includes("Taxes: Buyer also pays") && !/Direct|Agent/.test(t), t); }
    console.log('ok  reads a ' + (dark ? 'dark' : 'light') + ' chat, combines messages and skips greetings');
  }
  // Two properties in one picture
  await p.reload(); await p.goto(HOME + '#add'); await p.locator('#shots').setInputFiles([await shoot(chat('Sample Agent', [['Mon, 21 Dec', 'Vacant lot Little Baguio San Juan 280 sqm 60M', '11:09 AM'], ['Today, 29 Dec', 'Townhouse Mandaluyong lot area 90 sqm 3BR 32M', '8:37 AM']]))]);
  await p.getByText('I see more than one listing').waitFor(); await p.locator('#sheet .body', { hasText: 'Little Baguio' }).click(); assert.equal(await val('Lot Area, sqm'), '280'); console.log('ok  asks when there are two properties');
  // Shared from the Gallery: used for details, then kept out of the photos. Works offline after the first time.
  await p.reload(); await p.goto(HOME + '#add'); await p.waitForFunction(() => navigator.serviceWorker.controller); const pic = await shoot(chat('Sample Agent', [['Today, 29 Dec', NEW, '8:37 AM']]));
  await p.locator('#shots').setInputFiles([pic]); await p.getByText('Check the numbers against').waitFor(); await c.setOffline(true); await p.reload(); await p.goto(HOME + '#add'); await p.locator('#files').setInputFiles([pic]); await p.locator('.thumb img').waitFor(); await tap('Take the details from these pictures'); await p.getByText('kept out of the photos').waitFor(); assert.equal(await p.locator('.thumb img').count(), 0); assert.equal(await val('Village'), 'Valle Verde 9'); console.log('ok  uses a shared screenshot, offline too');
  assert.deepEqual([...hosts].filter(h => !/^localhost|^script\.google\.com|^www\.googleapis\.com/.test(h)), []); assert(!G.calls.includes('ai')); assert.deepEqual(errs, []); console.log('all passed'); process.exit(0);
})().catch(e => { console.error('FAILED', e.message.slice(0, 1500), e.stack.split('\n').filter(x => x.includes('read.test')).join('\n')); process.exit(1); });
