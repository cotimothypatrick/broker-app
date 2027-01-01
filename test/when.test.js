// The month and the time wheels, by tap, swipe and keyboard.
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), google = require('./fake.js');
(async () => {
  const PORT = 8137, HOME = `http://localhost:${PORT}/broker/`, shots = process.env.SHOTS, W = +process.env.W || 390, H = +process.env.H || 844, n = process.env.N || ''; await google.serve(PORT); const G = google(), key = 'k'.repeat(64); G.load(G.source.replace('PASTE-KEY', key));
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, timezoneId: 'Asia/Manila', colorScheme: process.env.DARK ? 'dark' : 'light' }); c.setDefaultTimeout(8000); await c.route(/script\.google\.com|googleapis\.com/, G.route); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.setFixedTime(new Date('2027-01-29T09:00:00+08:00'));
  const S = p.locator('#sheet'), tap = x => S.getByRole('button', { name: x, exact: true }).click(), fits = async x => { await p.waitForTimeout(200); assert(await p.evaluate(() => $('sheet').scrollWidth <= $('sheet').clientWidth), 'too wide: ' + x); if (shots) await p.screenshot({ path: `${shots}/w-${x}${n}.png` }); }, last = () => p.evaluate(() => Data.list('task').sort((a, b) => b.created - a.created)[0]);
  await p.goto(HOME); await p.fill('#code', Buffer.from(JSON.stringify({ url: 'https://script.google.com/macros/s/T/exec', key })).toString('base64')); await p.click('#connect-btn'); await p.locator('h1', { hasText: 'Today' }).waitFor();

  // An appointment: nothing is picked for the time until you open it
  await p.evaluate(() => editTask({ type: 'viewing', meet: true })); await S.getByLabel('Who You Are Meeting').fill('Ana Sample'); await p.evaluate(() => document.activeElement.blur()); await fits('form');
  await tap('Date: Today'); assert.equal(await S.locator('.month b').innerText(), 'January 2027'); await fits('month'); await tap('Later Month'); await tap('Later Month'); await tap('Earlier Month'); assert.equal(await S.locator('.month b').innerText(), 'February 2027');
  await p.evaluate(() => { const m = document.querySelector('.month'), go = (t, x) => { const o = new Touch({ identifier: 1, target: m, clientX: x, clientY: 300 }); m.dispatchEvent(new TouchEvent(t, { touches: t === 'touchend' ? [] : [o], changedTouches: [o], bubbles: true, cancelable: true })); }; go('touchstart', 250); go('touchend', 100); }); assert.equal(await S.locator('.month b').innerText(), 'March 2027');
  await S.locator('[data-day="2027-03-01"]').focus(); await p.keyboard.press('ArrowLeft'); assert.equal(await S.locator('.month b').innerText(), 'February 2027'); await p.keyboard.press('Enter'); await S.getByRole('button', { name: 'Date: Feb 28' }).waitFor(); assert.equal(await S.locator('.month').count(), 0);
  await tap('Time: None'); await S.getByRole('button', { name: 'Time: 10:00 AM' }).waitFor(); await p.waitForTimeout(1200); await fits('wheel');
  await S.locator('.wheel .on').nth(1).evaluate(x => x.nextElementSibling.click()); await S.getByRole('button', { name: 'Time: 10:05 AM' }).waitFor(); await S.getByText('PM', { exact: true }).click(); await S.getByRole('button', { name: 'Time: 10:05 PM' }).waitFor();
  await S.getByRole('spinbutton', { name: 'Hour' }).evaluate(x => x.scrollBy({ top: 96 })); await S.getByRole('button', { name: 'Time: 12:05 PM' }).waitFor(); await tap('Viewing'); await tap('Meeting'); await tap('Save Appointment'); await p.waitForURL(/#ap-/); let t = await last(); assert.deepEqual([t.date, t.time], ['2027-02-28', '12:05']);

  // A time like 2:07 that came from a note is kept, and the time can be taken out
  await p.evaluate(id => Data.save({ id, time: '14:07' }), t.id); await p.evaluate(id => editTask(Data.get(id)), t.id); await tap('Time: 2:07 PM'); assert.deepEqual(await S.locator('.wheel .on').allInnerTexts(), ['2', '07', 'PM']); await tap('No Time'); await S.getByRole('button', { name: 'Time: None' }).waitFor(); await tap('Save Appointment'); await p.waitForFunction(id => Data.get(id).time === '', t.id); console.log('ok  an appointment day and time');

  // A reminder: quick days first, the month when you need it, and no day that has passed
  await p.evaluate(() => editTask({ type: 'followup' })); await S.getByLabel('What to Remember').fill('Call the bank'); await tap('Pick a Date'); assert(await S.locator('[data-day="2027-01-28"]').isDisabled()); assert(await S.getByRole('button', { name: 'Earlier Month' }).isDisabled()); await fits('remind');
  await tap('Later Month'); await S.locator('[data-day="2027-02-12"]').click(); await S.getByRole('button', { name: 'Feb 12' }).waitFor(); await fits('picked'); await tap('Save Reminder'); await p.waitForFunction(() => Data.list('task').some(t => t.date === '2027-02-12')); console.log('ok  a reminder day');
  assert.deepEqual(errs, []); console.log('all passed'); await b.close(); process.exit();
})().catch(e => { console.error('FAILED', e.message, e.stack.split('\n').find(l => /test\.js/.test(l))); process.exit(1); });
