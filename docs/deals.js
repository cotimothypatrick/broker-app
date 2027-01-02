// Transactions: a deal from the first offer to the new title. Loaded before app.js, and uses its building blocks.
// A record of its own kind, "deal". Inside the app the word "DEALS" already means for sale or for rent, so names here start with "deal".
// Each step: a short key that never changes, the words, and who it waits on.
const DEAL_PATH = [
  ['Offer', 'Offer to Purchase or LOI', [['offer', 'Offer Made', 'the buyer'], ['accept', 'Seller Accepts the Offer', 'the seller']]],
  ['Contract', 'Contract to Sell or Earnest Money', [['terms', 'Settle the Terms', 'both sides'], ['cdraft', 'Contract Drafted and Reviewed', 'the lawyers'], ['csign', 'Contract Signed', 'both sides'], ['down', 'Down Payment or Earnest Money Paid', 'the buyer']]],
  ['Deed', 'Deed of Absolute Sale', [['ddraft', 'Deed Drafted and Reviewed', 'the lawyers'], ['notary', 'Deed Signed and Notarized', 'both sides'], ['full', 'Full Payment, Less Any Retention', 'the buyer']]],
  ['Transfer', 'Transfer of Title', [['dst', 'Pay DST at the BIR', 'the buyer'], ['cgt', 'Pay CGT at the BIR', 'the seller'], ['ecar', 'Get the eCAR From the BIR', 'the BIR'], ['ttax', 'Pay Transfer Tax at the City Treasurer', 'the City Treasurer'], ['rd', 'New Title at the Registry of Deeds', 'the Registry of Deeds'], ['td', 'New Tax Declaration at the City Assessor', 'the City Assessor']]],
];
const DEAL_KEYS = DEAL_PATH.flatMap(s => s[2].map(x => x[0]));
// Where a deal can start, and the first step that is not done yet.
const DEAL_SPOTS = [['Offer Made', 'accept'], ['Working on the Contract', 'terms'], ['Contract Signed', 'ddraft'], ['At the BIR', 'dst'], ['At the City Treasurer', 'ttax'], ['At the Registry of Deeds', 'rd'], ['At the City Assessor', 'td']];
const DEAL_BEFORE = ['Before the Offer', 'Before the Contract', 'Before the Deed', 'Before the Transfer', 'Anytime'];
const DEAL_KINDS = {
  'Unpaid Property Tax': [2, ['Get the Amount Due From the City', 'Agree Who Pays', 'Paid, Receipt Kept']],
  'Tax Clearance': [3, ['Ask the City Treasurer', 'Clearance Received']],
  'Annotation on Title': [2, ['Read What the Annotation Says', 'Get the Papers to Cancel It', 'Cancelled at the Registry of Deeds']],
  'EJS': [2, ['List All Heirs', 'All Heirs Sign the EJS', 'Publish Once a Week for 3 Weeks', 'Pay Estate Tax and Get Its eCAR']],
  'Tenant or Occupant': [2, ['Agree on a Move-Out Date', 'Property Is Empty']],
  'Retention': [4, ['New Title Is Out', 'Buyer Releases the Balance']],
  'Something Else': [4, ['Settled']],
};
const DEAL_PAYDAY = ['At the Deed and Full Payment', 'When the Retention Is Released', 'After the Full Transfer', 'When the eCAR Is Out'];
const DEAL_WAIT = 3;

const dealOpen = d => !d.closed, dealSettled = x => x.steps.every(s => s.at);
const dealNewItem = (kind, title) => ({ id: crypto.randomUUID(), title: title || kind, kind, before: DEAL_KINDS[kind][0], steps: DEAL_KINDS[kind][1].map(t => ({ t, at: 0 })) });
// Dates that come from the notarization of the deed. DST: the 5th of the next month. CGT: 30 days. Withholding tax: the 10th of the next month. Transfer tax: 60 days.
function dealTaxDates(d) {
  if (!d.notary) return [];
  const [y, m, n] = d.notary.split('-').map(Number), on = (...a) => AI.day(new Date(...a, 12));
  return [{ key: 'dst', what: 'Pay DST', date: on(y, m, 5) }, d.cwt ? { key: 'cgt', what: 'Pay Withholding Tax', date: on(y, m, 10) } : { key: 'cgt', what: 'Pay CGT', date: on(y, m - 1, n + 30) }, { key: 'ttax', what: 'Pay Transfer Tax', date: on(y, m - 1, n + 60) }];
}
// Everything a screen needs to know about a deal, worked out from what was ticked.
function dealLook(d) {
  const ticks = d.ticks || {}, steps = DEAL_PATH.flatMap(([, , list], k) => list.map(([key, name, who]) => ({ key, k, who, name: key === 'cgt' && d.cwt ? 'Pay Withholding Tax at the BIR' : name, on: ticks[key] || 0, skip: !!d.skip && k === 1 })));
  const first = steps.find(x => !x.on && !x.skip), next = first && d.waiting?.step === first.key ? { ...first, who: d.waiting.on } : first, at = next ? next.k : 4, items = d.items || [], left = items.filter(x => !dealSettled(x)), all = k => steps.filter(x => x.k === k).every(x => x.on);
  const dates = [...dealTaxDates(d).map(x => ({ ...x, done: !!ticks[x.key] })), ...(d.dates || []).map(x => ({ ...x, own: true, done: !!x.at }))].sort((a, b) => a.date.localeCompare(b.date)), due = dates.find(x => !x.done);
  const held = items.find(x => x.kind === 'Retention'), pay = d.payday || 0, ready = !d.paid && (pay === 0 ? all(2) : pay === 1 ? all(2) && (held ? dealSettled(held) : !next) : pay === 2 ? !next : !!ticks.ecar);
  return { steps, next, at, items, left, dates, due, ready, stage: next ? `Step ${at + 1} of 4: ${DEAL_PATH[at][0]}` : 'All Steps Done' };
}
const dealName = d => d.title || 'Deal', dealPrice = d => d.offers?.length ? d.offers[d.offers.length - 1] : null;
const dealWho = d => [personName(d.person) && 'Buyer: ' + personName(d.person), !d.person && d.broker && personName(d.broker) + '’s Buyer', personName(d.seller) && 'Seller: ' + personName(d.seller)].filter(Boolean).join(', ');
const dealNear = x => x.date < inDays(0) ? 'Late' : dayText(x.date);

// Every change pushes the next check-in three days ahead, and can be undone.
async function dealSave(id, fn, say, more = []) {
  const was = Data.get(id); if (!was) return; let patch = {};
  await Data.save({ id }, now => patch = { follow: inDays(DEAL_WAIT), ...fn(now) });
  if (say) toast(say, ...more, 'Undo', async () => { await Data.save({ id, ...Object.fromEntries(Object.keys(patch).map(k => [k, was[k]])) }); render(); });
  render();
}
function dealTick(id, key, on) {
  const d = Data.get(id), x = dealLook(d).steps.find(s => s.key === key);
  if (key === 'notary' && on) return dealNotary(id);
  return dealSave(id, now => ({ ticks: { ...now.ticks, [key]: on ? Date.now() : 0 } }), on ? 'Done: ' + x.name + '.' : 'Not done: ' + x.name + '.');
}
// The day the deed was notarized fills in the tax dates.
function dealNotary(id) {
  const d = Data.get(id), save = date => { closeSheet(); return dealSave(id, now => ({ notary: date || undefined, ticks: { ...now.ticks, notary: now.ticks?.notary || Date.now() } }), date ? 'Tax dates filled in.' : 'Done: Deed Signed and Notarized.'); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'When Was the Deed Notarized?'), monthPick(d.notary || inDays(0), save), btn('I Don’t Know Yet', () => save(d.notary || ''), 'soft'), btn('Cancel', closeSheet, 'plain'));
}
function dealOffer(id) {
  let by = dealPrice(Data.get(id))?.by === 'Buyer' ? 'Seller' : 'Buyer'; const amount = h('input', { type: 'text', inputmode: 'text', autocomplete: 'off', placeholder: '90M' });
  const chips = h('div', { class: 'chips wrap' }), draw = () => chips.replaceChildren(...['Buyer', 'Seller'].map(n => h('button', { type: 'button', 'aria-pressed': String(by === n), onclick: () => { by = n; draw(); } }, 'From the ' + n))); draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Add an Offer'), chips, field('Amount', amount), btn('Save', () => { const n = Parse.amount(amount.value); if (!n) return toast('Type the amount, like 90M.'); closeSheet(); dealSave(id, now => ({ offers: [...(now.offers || []), { by, amount: n, at: Date.now() }], ticks: { ...now.ticks, offer: now.ticks?.offer || Date.now() } }), 'Offer saved.'); }), btn('Cancel', closeSheet, 'plain'));
}
function dealAddItem(id) {
  const name = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Missing tax receipt' }), add = (kind, title) => { closeSheet(); dealOpened.add('settle'); dealSave(id, now => ({ items: [...(now.items || []), dealNewItem(kind, title)] }), (title || kind) + ' added.'); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'What Needs Settling?'), h('div', { class: 'chips wrap' }, Object.keys(DEAL_KINDS).slice(0, -1).map(k => h('button', { type: 'button', onclick: () => add(k) }, k))), field('Something Else', name), btn('Add', () => name.value.trim() ? add('Something Else', caps(name.value.trim())) : toast('Tap one above, or type it.')), btn('Cancel', closeSheet, 'plain'));
}
// One step on each line. A step whose words stay the same keeps its tick.
function dealSteps(id, item) {
  const x = Data.get(id).items.find(y => y.id === item), box = h('textarea', { rows: 4, class: 'long' }); box.value = x.steps.map(s => s.t).join('\n');
  sheet(h('h2', { tabindex: -1, autofocus: true }, x.title), field('Steps, One on Each Line', box), btn('Save', () => { const list = box.value.split('\n').map(t => t.trim()).filter(Boolean); if (!list.length) return toast('Add at least one step.'); closeSheet(); dealSave(id, now => ({ items: now.items.map(y => y.id === item ? { ...y, steps: list.map(t => y.steps.find(s => s.t === t) || { t: caps(t), at: 0 }) } : y) }), 'Steps saved.'); }), btn('Cancel', closeSheet, 'plain'));
}
function dealAddDate(id) {
  const what = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Tenant moves out' });
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Add a Date'), field('What Happens', what), monthPick('', date => { const text = what.value.trim(); if (!text) { toast('Type what happens first.'); return what.focus(); } closeSheet(); dealSave(id, now => ({ dates: [...(now.dates || []), { id: crypto.randomUUID(), what: caps(text), date, at: 0 }] }), 'Date added.'); }, inDays(0)), btn('Cancel', closeSheet, 'plain'));
}
async function dealClose(id) {
  const d = Data.get(id), l = d.listing && Data.get(d.listing), end = async (how, say) => {
    closeSheet(); const was = l && l.status; await Data.save({ id, closed: how, closedAt: Date.now() }); if (how === 'done' && l && listed(l)) await setStatus(l.id, 'sold'); else if (how === 'fell' && l && !active(l) && l.status === 'sold') await setStatus(l.id, 'active');
    go('deals'); toast(say, 'Undo', async () => { await Data.save({ id, closed: undefined, closedAt: undefined }); if (l) await Data.save({ id: l.id, status: was }); go('deal-' + id); });
  };
  const v = dealLook(d), open = [v.next && 'some steps are not done', v.left.length && plural(v.left.length, 'thing') + ' to settle', !d.paid && 'the commission is not collected'].filter(Boolean);
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Close This Deal?'), open.length > 0 && h('p', { class: 'mut' }, `Still open: ${and(open)}.`), btn(l && listed(l) ? 'Done, Mark the Listing Sold' : 'Done', () => end('done', 'Deal closed. Well done!'), open.length ? 'soft' : 'main'), btn('It Fell Through', () => end('fell', l ? 'Deal closed. The listing stays active.' : 'Deal closed.'), 'soft'), btn('Cancel', closeSheet, 'plain'));
}
function dealEdit(id) {
  const d = Data.get(id), input = (value, o = {}) => h('input', { type: 'text', autocomplete: 'off', value: value || '', ...o }), people = { 'data-people': 'on', placeholder: 'Name' };
  const name = input(d.title, { 'data-form-type': 'other' }), buyer = input(personName(d.person), people), seller = input(personName(d.seller), people); let cwt = !!d.cwt;
  const tax = h('div', { class: 'chips wrap' }), draw = () => tax.replaceChildren(...[[false, 'CGT'], [true, 'Withholding Tax']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(cwt === v), onclick: () => { cwt = v; draw(); } }, n))); draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Edit Deal'), field('Property', name), field('Buyer (Optional)', buyer), field('Seller (Optional)', seller), h('h3', {}, 'Seller’s Tax'), tax,
    btn('Save', async () => { if (!name.value.trim()) return toast('Add the property first.'); const p = await personFor(buyer.value, 'Buyer'), s = await personFor(seller.value, 'Seller'); closeSheet(); dealSave(id, now => ({ title: name.value.trim(), person: p?.id || '', seller: s?.id || '', cwt, follow: now.follow }), 'Saved.'); }),
    d.listing && Data.get(d.listing) && btn('Open Listing', () => { closeSheet(); go('l-' + d.listing); }, 'soft'),
    btn('Delete Deal', () => sheet(h('h2', { tabindex: -1, autofocus: true }, 'Delete This Deal?'), h('p', { class: 'mut' }, 'Use this for a mistake or a test. A deal that did not push through is better closed, so you keep its history.'), btn('Delete', async () => { closeSheet(); await Data.remove(id); go('deals'); toast('Deleted.', 'Undo', async () => { await Data.restore(id); go('deal-' + id); }); }, 'soft bad'), btn('Cancel', closeSheet, 'plain')), 'plain bad'), btn('Cancel', closeSheet, 'plain'));
}

// ---- In Today ----
// A date that is near, a commission that is ready, and a check-in when nothing was heard for three days.
function dealsToday() {
  const soon = inDays(7), now = inDays(0), out = [];
  for (const d of Data.list('deal').filter(dealOpen)) {
    const v = dealLook(d), open = () => go('deal-' + d.id), x = v.due && v.due.date <= soon ? v.due : null, base = { open, act: 'Open the Deal' };
    if (x) out.push({ ...base, title: x.what, sub: dealName(d), day: dealNear(x), late: x.date < now, rank: 2, at: x.date, tick: () => x.own ? dealDate(d.id, x.id, true) : dealTick(d.id, x.key, true) });
    if (v.ready) out.push({ ...base, title: 'Collect Your Commission', sub: dealName(d), day: '', late: false, rank: 2, at: now, tick: () => dealPaid(d.id, true) });
    if (!x && (d.follow || '') <= now && (v.next || !v.ready)) out.push({ ...base, title: v.next ? 'Check On ' + dealName(d) : 'Close ' + dealName(d), sub: v.next ? `${v.next.name}. Waiting on ${v.next.who}.` : 'All steps are done.', day: '', late: false, rank: 3, at: now, tick: () => dealSave(d.id, () => ({}), remindText(inDays(DEAL_WAIT))) });
  }
  return out;
}
const dealDate = (id, date, on) => dealSave(id, now => ({ dates: now.dates.map(x => x.id === date ? { ...x, at: on ? Date.now() : 0 } : x) }), on ? 'Done.' : 'Not done.');
const dealPaid = (id, on) => dealSave(id, () => ({ paid: on ? Date.now() : 0 }), on ? 'Commission collected.' : 'Not collected yet.');

// ---- Starting a deal ----
let dealDraft = null;
const dealOn = (listing, person, broker) => Data.list('deal').find(d => dealOpen(d) && d.listing === listing && (!(person || broker) || !(d.person || d.broker) || (person ? d.person === person : d.broker === broker)));
const dealTaxOf = l => !!l && (l.taxKind === 'CWT' || l.titleHolder === 'Corporation');
// A buyer marked Offered starts a deal by itself. Its own reminder ends, because the deal reminds you from here.
async function dealFromLead(id) {
  const x = Data.get(id), l = x && Data.get(x.listing); if (!l || !sells(l) || x.stage !== 'Offered' || dealOn(l.id, x.person, x.broker)) return false;
  const t = leadTask(id), d = await Data.make('deal', { listing: l.id, title: titled(l), person: x.person || '', broker: x.broker || '', lead: id, cwt: dealTaxOf(l), ticks: { offer: Date.now() }, items: [], follow: t?.date || inDays(DEAL_WAIT) });
  if (t) await Data.save({ id: t.id, done: Date.now() });
  toast('Deal started.', 'Open', () => go('deal-' + d.id), 'Undo', async () => { await Data.remove(d.id); if (t) await Data.save({ id: t.id, done: 0 }); render(); }); return true;
}
function dealStart(l) { const x = l && leadsOf(x => x.listing === l.id && x.stage === 'Offered')[0]; dealDraft = l ? { listing: l.id, name: titled(l), buyer: x ? personName(x.person) : '', lead: x?.id, broker: x?.broker } : null; go('dealnew'); }
function viewNewDeal() {
  const f = dealDraft ||= { name: '' }; f.spot ??= 0; f.kinds ??= [];
  const input = (k, o) => h('input', { type: 'text', autocomplete: 'off', value: f[k] || '', ...o, oninput: e => { f[k] = e.target.value; if (k === 'name') { f.listing = ''; find(); } } });
  const name = input('name', { placeholder: 'Address or listing' }), buyer = input('buyer', { 'data-people': 'on', placeholder: 'Name', onchange: e => { f.buyer = e.target.value; } }), seller = input('seller', { 'data-people': 'on', placeholder: 'Name', onchange: e => { f.seller = e.target.value; } });
  const hits = h('div', { class: 'chips wrap' }), find = () => { const w = Parse.flat(f.name).split(' ').filter(Boolean), got = f.listing || !w.length ? [] : listings().filter(l => sells(l) && w.every(x => Parse.flat(titled(l)).includes(x))).slice(0, 4); hits.hidden = !got.length; hits.replaceChildren(...got.map(l => h('button', { type: 'button', onclick: () => { f.listing = l.id; f.name = name.value = titled(l); const x = leadsOf(x => x.listing === l.id && x.stage === 'Offered')[0]; if (x && !f.buyer) { f.buyer = buyer.value = personName(x.person); f.broker = x.broker; f.lead = x.id; } find(); } }, titled(l)))); };
  const spots_ = h('div', { class: 'chips wrap' }), kinds = h('div', { class: 'chips wrap' }), more = h('div');
  const draw = () => {
    spots_.replaceChildren(...DEAL_SPOTS.map(([n], i) => h('button', { type: 'button', 'aria-pressed': String(f.spot === i), onclick: () => { f.spot = i; draw(); } }, n)));
    kinds.replaceChildren(...Object.keys(DEAL_KINDS).slice(0, -1).map(k => h('button', { type: 'button', 'aria-pressed': String(f.kinds.includes(k)), onclick: () => { f.kinds = f.kinds.includes(k) ? f.kinds.filter(x => x !== k) : [...f.kinds, k]; draw(); } }, k)));
    const taxes = f.spot === 3 || f.spot === 4, paid = h('input', { type: 'checkbox', checked: !!f.paid, onchange: () => { f.paid = paid.checked; } });
    more.replaceChildren(...[taxes && h('div', { class: 'field' }, h('span', {}, 'Deed Notarized On'), h('button', { type: 'button', class: 'face', 'aria-label': 'Deed Notarized On: ' + (f.notary ? dayText(f.notary) : 'None'), 'aria-expanded': String(!!f.pick), onclick: () => { f.pick = !f.pick; draw(); } }, f.notary ? dayText(f.notary) : h('span', { class: 'mut' }, 'Choose'))), taxes && f.pick && monthPick(f.notary || '', x => { f.notary = x; f.pick = false; draw(); }), f.spot > 2 && h('label', { class: 'check' }, paid, h('span', {}, 'Commission Already Collected'))].filter(Boolean));
  };
  draw(); find();
  const start = async () => {
    if (!f.name.trim()) { toast('Add the property first.'); return name.focus(); }
    const l = f.listing && Data.get(f.listing), old = l && dealOn(l.id, person(f.buyer)?.id, f.broker); if (old) { toast('This listing already has a deal.', 'Open', () => go('deal-' + old.id)); return; }
    const p = await personFor(f.buyer, 'Buyer'), s = await personFor(f.seller, 'Seller'), cut = DEAL_KEYS.indexOf(DEAL_SPOTS[f.spot][1]), at = Date.now(), t = f.lead && leadTask(f.lead);
    const d = await Data.make('deal', { listing: l ? l.id : '', title: f.name.trim(), person: p?.id || '', seller: s?.id || '', broker: f.broker || '', lead: f.lead || '', cwt: dealTaxOf(l), ticks: Object.fromEntries(DEAL_KEYS.slice(0, cut).map(k => [k, at])), notary: (f.spot === 3 || f.spot === 4) && f.notary || undefined, paid: f.spot > 2 && f.paid ? at : 0, items: f.kinds.map(k => { const x = dealNewItem(k); return { ...x, before: Math.max(x.before, f.spot > 2 ? 3 : 0) }; }), follow: inDays(DEAL_WAIT) });
    if (t) await Data.save({ id: t.id, done: Date.now() }); dealDraft = null; history.replaceState(history.state, '', '#deal-' + d.id); render(); toast('Deal started.');
  };
  return [bar('New Deal', btn('Clear', () => { dealDraft = null; render(); }, 'small')), field('Property', name), hits, h('div', { class: 'pair' }, field('Buyer (Optional)', buyer), field('Seller (Optional)', seller)), h('h2', {}, 'Where Is It Now?'), spots_, more, h('h2', {}, 'Anything to Settle?'), kinds, h('div', { class: 'foot' }, btn('Start Deal', start))];
}

// ---- The list ----
const dealBars = v => h('span', { class: 'bars', 'aria-hidden': 'true' }, DEAL_PATH.map((_, k) => h('i', { class: k < v.at ? 'full' : k === v.at ? 'now' : '' })));
function dealCard(d) {
  const v = dealLook(d), soon = v.due && v.due.date <= inDays(30);
  return h('button', { type: 'button', class: 'dealcard', onclick: () => go('deal-' + d.id) }, h('b', {}, dealName(d)), h('small', {}, v.stage), dealBars(v), h('span', {}, v.next ? v.next.name : 'Ready to Close'),
    h('span', { class: 'pills' }, v.ready && h('em', { class: 'warn' }, 'Commission Ready'), soon && h('em', { class: 'warn' }, `${v.due.what}: ${dealNear(v.due)}`), v.next && h('em', {}, 'Waiting on ' + v.next.who), v.left.length > 0 && h('em', { class: 'quiet' }, v.left.length + ' to Settle')));
}
function viewDeals() {
  const all = Data.list('deal'), open = all.filter(dealOpen), key = d => dealLook(d).due?.date || '9', shut = all.filter(d => d.closed).sort((a, b) => b.closedAt - a.closedAt);
  return [head('Transactions', open.length > 0 && iconBtn('plus', 'New Deal', () => dealStart())), !open.length && [h('p', { class: 'mut' }, 'No open deals.'), btn('New Deal', () => dealStart(), 'main', 'plus')], ...open.sort((a, b) => key(a).localeCompare(key(b)) || b.updated - a.updated).map(dealCard),
    shut.length > 0 && fold('Closed', shut.length, h('ul', { class: 'rows' }, shut.map(d => h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => go('deal-' + d.id) }, h('b', {}, dealName(d)), h('small', {}, `${d.closed === 'done' ? 'Done' : 'Fell Through'}, ${when(d.closedAt)}`))))))];
}

// ---- One deal ----
const dealOpened = new Set(); let dealAt = '';
// A part that opens in place, and stays open while you work on it.
function dealPart(key, title, count, kids, sub) {
  const on = dealOpened.has(key);
  return h('section', { class: 'part' + (key.includes('/') ? ' inner' : '') }, h('button', { type: 'button', class: 'parthead', 'aria-expanded': String(on), onclick: () => { if (on) dealOpened.delete(key); else dealOpened.add(key); render(); } }, h('span', {}, h('b', {}, title), sub && h('small', {}, sub)), count && h('small', {}, count)), on && h('div', { class: 'partbody' }, kids()));
}
const dealLine = (name, on, act, sub, right) => h('li', { class: on ? 'off own' : '' }, h('button', { type: 'button', class: 'tick' + (on ? ' on' : ''), 'aria-pressed': String(!!on), 'aria-label': name, onclick: act }, h('i', {}, !!on && ic('check'))), h('button', { type: 'button', class: 'body', tabindex: -1, 'aria-hidden': 'true', onclick: act }, h('b', {}, name), sub && h('small', {}, sub)), right);
function viewDeal(id) {
  const d = Data.get(id); if (!d || d.kind !== 'deal') return [bar('Deal'), h('p', { class: 'mut' }, 'This deal is not here any more.')];
  const v = dealLook(d); if (dealAt !== id) { dealAt = id; dealOpened.clear(); dealOpened.add('path/' + v.at); }
  const setItem = (x, fn, say) => dealSave(id, now => ({ items: now.items.map(y => y.id === x.id ? { ...y, ...fn(y) } : y) }), say), last = dealPrice(d), money = x => `${x.by === 'Buyer' ? 'Offer' : 'Counteroffer'} ${short(x.amount)}`;
  const item = x => { const done = dealSettled(x), todo = x.steps.find(s => !s.at), when_ = choose(DEAL_BEFORE.map((n, i) => [String(i), n]), String(x.before)); when_.setAttribute('aria-label', 'Settle It'); when_.onchange = () => setItem(x, () => ({ before: +when_.value }), 'Saved.');
    return dealPart('settle/' + x.id, x.title, done ? 'Settled' : DEAL_BEFORE[x.before], () => [h('ul', { class: 'rows steps_' }, x.steps.map((s, i) => dealLine(s.t, s.at, () => setItem(x, y => ({ steps: y.steps.map((z, n) => n === i ? { ...z, at: z.at ? 0 : Date.now() } : z) }), s.at ? 'Not done: ' + s.t + '.' : 'Done: ' + s.t + '.')))), when_, btn('Edit Steps', () => dealSteps(id, x.id), 'plain'), btn('Remove', () => dealSave(id, now => ({ items: now.items.filter(y => y.id !== x.id) }), 'Removed.'), 'plain bad')], done ? '' : 'Next: ' + todo.t); };
  const stage = ([, title], k) => { const mine = v.steps.filter(x => x.k === k), off = k === 1 && d.skip, need = v.left.filter(x => x.before === k).length;
    return dealPart('path/' + k, title, off ? 'Skipped' : `${mine.filter(x => x.on).length} of ${mine.length}`, () => [!off && h('ul', { class: 'rows steps_' }, mine.map(x => dealLine(x.name, x.on, () => dealTick(id, x.key, !x.on), x.key === 'notary' && d.notary ? dayText(d.notary) : ''))),
      k === 0 && [d.offers?.length > 0 && h('ul', { class: 'rows' }, [...d.offers].reverse().map(x => h('li', {}, h('div', { class: 'body' }, h('b', {}, money(x)), h('small', {}, `From the ${x.by}, ${when(x.at)}`)), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + money(x), onclick: () => dealSave(id, now => ({ offers: now.offers.filter(y => y.at !== x.at) }), 'Removed.') }, '×')))), btn('Add an Offer', () => dealOffer(id), 'plain add', 'plus')],
      k === 1 && !mine.every(x => x.on) && btn(off ? 'Use a Contract After All' : 'Skip, Straight to the Deed', () => dealSave(id, () => ({ skip: !off }), off ? 'The contract is back.' : 'Contract skipped.'), 'soft')], need && k >= v.at ? need + ' to settle first' : ''); };
  const dateRow = x => x.done || x.own ? dealLine(x.what, x.done, () => x.own ? dealDate(id, x.id, !x.done) : dealTick(id, x.key, false), '', [h('span', { class: !x.done && x.date < inDays(0) ? 'late' : 'day' }, x.done ? 'Done' : dealNear(x)), x.own && h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + x.what, onclick: () => dealSave(id, now => ({ dates: now.dates.filter(y => y.id !== x.id) }), 'Removed.') }, '×')]) : dealLine(x.what, false, () => dealTick(id, x.key, true), '', h('span', { class: x.date < inDays(0) ? 'late' : 'day' }, dealNear(x)));
  const taxOpen = v.steps.some(x => ['dst', 'cgt', 'ttax'].includes(x.key) && !x.on), pay = choose(DEAL_PAYDAY.map((n, i) => [String(i), n]), String(d.payday || 0)); pay.setAttribute('aria-label', 'When It Is Due'); pay.onchange = () => dealSave(id, () => ({ payday: +pay.value }), 'Saved.');
  const files = d.docs || [], log = [...(d.log || [])].reverse(), near = v.due && v.due.date <= inDays(30) ? v.due : null;
  return [bar('Deal', btn('Edit', () => dealEdit(id), 'small')), h('h1', { class: 'dealname' }, dealName(d)), h('p', { class: 'mut under' }, [dealWho(d), last && money(last)].filter(Boolean).join('. ')), dealBars(v), h('small', { class: 'mut' }, d.closed ? (d.closed === 'done' ? 'Closed, Done ' : 'Fell Through ') + when(d.closedAt) : v.stage),
    d.closed ? btn('Open It Again', () => dealSave(id, () => ({ closed: undefined, closedAt: undefined }), 'The deal is open again.'), 'soft') : h('div', { class: 'next' }, h('small', {}, 'Next'), h('p', { class: 'big' }, v.next ? v.next.name : v.ready ? 'Collect Your Commission' : 'Close the Deal'), v.next && h('p', {}, 'Waiting on ' + v.next.who), near && h('p', { class: near.date < inDays(0) ? 'late' : 'warn' }, `${near.what}: ${dealNear(near)}`),
      v.next ? btn('Done', () => dealTick(id, v.next.key, true)) : v.ready ? btn('Collected', () => dealPaid(id, true)) : btn('Close the Deal', () => dealClose(id))),
    !d.closed && btn('Bring It Up to Date', () => dealStand(), 'plain add', 'spark'),
    dealPart('settle', 'Things to Settle', v.left.length ? String(v.left.length) : v.items.length ? 'Settled' : 'None', () => [v.items.map(item), btn('Add Something', () => dealAddItem(id), 'plain add', 'plus')]),
    dealPart('path', 'Steps', `${v.steps.filter(x => x.on || x.skip).length} of ${v.steps.length}`, () => DEAL_PATH.map(stage)),
    dealPart('dates', 'Dates', v.due ? dealNear(v.due) : '', () => [v.dates.length > 0 && h('ul', { class: 'rows steps_' }, v.dates.map(dateRow)), taxOpen && (d.notary ? h('p', { class: 'mut' }, 'Tax dates are a guide. Confirm them with the BIR and the city.') : !d.ticks?.notary && h('p', { class: 'mut' }, 'Tax dates appear once the deed is notarized.')), d.ticks?.notary && taxOpen && btn(d.notary ? 'Change the Notarization Date' : 'Add the Notarization Date', () => dealNotary(id), 'plain add', d.notary ? undefined : 'plus'), btn('Add a Date', () => dealAddDate(id), 'plain add', 'plus')]),
    dealPart('pay', 'Your Commission', d.paid ? 'Collected' : v.ready ? 'Ready' : 'Not Yet Due', () => [h('ul', { class: 'rows steps_' }, dealLine('Commission Collected', d.paid, () => dealPaid(id, !d.paid))), !d.paid && pay]),
    dealPart('files', 'Files', files.length ? String(files.length) : 'None', () => [files.length > 0 && h('ul', { class: 'rows docs' }, files.map(x => dealFile(d, x))), d.folder && h('a', { class: 'link', href: 'https://drive.google.com/drive/folders/' + encodeURIComponent(d.folder), target: '_blank', rel: 'noopener' }, 'Open the Folder in Drive'), files.length < 1 && h('p', { class: 'mut' }, 'Add files with + below.'), !d.closed && files.some(dealReads) && (dealBusy.has(id) ? h('p', { class: 'reading mut' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), 'Reading…') : btn('Read with AI', () => dealReadFiles(id), 'plain add', 'spark'))]),
    log.length > 0 && dealPart('log', 'Notes', String(log.length), () => h('ul', { class: 'rows' }, log.map(x => h('li', {}, h('div', { class: 'body' }, h('b', { class: 'note_' }, x.text), h('small', {}, stamp(x.at))), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove this note', onclick: () => dealSave(id, now => ({ log: now.log.filter(y => y.at !== x.at), follow: now.follow }), 'Removed.') }, '×'))))),
    !d.closed && v.next && btn('Close This Deal', () => dealClose(id), 'plain'), !d.closed && dealComposer(id)];
}
// A contract or any paper on the deal, read only after a tap. Text goes without the names saved on the deal. A PDF or a photo goes as it is.
const dealExt = n => (String(n).match(/\.(\w{1,5})$/)?.[1] || '').toLowerCase(), DEAL_TEXT = ['md', 'txt', 'csv'], dealBusy = new Set();
const dealReads = x => [...DEAL_TEXT, 'pdf', 'docx'].includes(dealExt(x.name)) || /^(?:image\/|text\/|application\/pdf)/.test(x.type || '') && !['doc', 'xls', 'xlsx'].includes(dealExt(x.name));
// A Word file is a zip. Its words are in word/document.xml.
async function dealWord(file) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  for (let i = e < 0 ? 0 : v.getUint16(e + 10, true), at = e < 0 ? 0 : v.getUint32(e + 16, true); i > 0; i--) {
    const n = v.getUint16(at + 28, true), name = new TextDecoder().decode(b.subarray(at + 46, at + 46 + n));
    if (name === 'word/document.xml') {
      const o = v.getUint32(at + 42, true), from = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), part = new Blob([b.subarray(from, from + v.getUint32(at + 20, true))]);
      const xml = await new Response(v.getUint16(at + 10, true) ? part.stream().pipeThrough(new DecompressionStream('deflate-raw')) : part).text();
      return [...new DOMParser().parseFromString(xml, 'text/xml').getElementsByTagName('w:p')].map(p => [...p.getElementsByTagName('w:t')].map(t => t.textContent).join('')).join('\n');
    }
    at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  throw new Error('This Word file could not be opened. Save it as a PDF and add that');
}
async function dealParts(d, docs) {
  const out = []; let size_ = 0;
  for (const x of docs) {
    let f = await Promise.race([Data.original(x), new Promise((_, no) => setTimeout(() => no(new Error('The file took too long to load')), 60000))]); const ext = dealExt(x.name);
    if (ext === 'docx' || DEAL_TEXT.includes(ext) || /^text\//.test(f.type)) { const text = (ext === 'docx' ? await dealWord(f) : await f.text()).trim(); if (!text) throw new Error(x.name + ' is empty'); if (text.length > 2e5) throw new Error(x.name + ' is too long to read'); out.push({ text: dealHide(d, text) }); continue; }
    if (ext !== 'pdf' && f.type.startsWith('image/')) try { f = await Data.small(f, i => 2200 / Math.max(i.width, i.height)); } catch {}
    if ((size_ += f.size) > 14e6) throw new Error('The files are too big to read together'); out.push({ type: ext === 'pdf' ? 'application/pdf' : f.type || 'image/jpeg', data: await base64(f) });
  }
  return out;
}
function dealReadFiles(id, ids) {
  if (!aiKey) return go('ai'); const docs = (Data.get(id).docs || []).filter(dealReads); if (!ids && docs.length < 2) ids = docs.map(x => x.id); if (ids) return dealRead(docs.filter(x => ids.includes(x.id)));
  const rows = [...docs].reverse().map((x, i) => [x, h('input', { type: 'checkbox', checked: !i })]);
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Read Which Files?'), h('ul', { class: 'rows' }, rows.map(([x, c]) => h('li', {}, h('label', { class: 'check tall' }, c, h('span', {}, x.name))))), btn('Continue', () => { const on = rows.filter(r => r[1].checked).map(r => r[0]).reverse(); if (!on.length) return toast('Tick a file first.'); closeSheet(); dealRead(on); }, 'main', 'spark'), btn('Cancel', closeSheet, 'plain'));
}
const dealFile = (d, x) => { const name = x.type?.startsWith('image/') ? 'JPG' : (x.name.match(/\.(\w{1,4})$/)?.[1] || 'File').toUpperCase(), see = x.file ? h('a', { class: 'doc', href: `https://drive.google.com/file/d/${encodeURIComponent(x.file)}/view`, target: '_blank', rel: 'noopener', 'aria-label': 'Open ' + x.name }) : h('span', { class: 'doc' }); see.append(name === 'JPG' ? photo(x, x.name) : name);
  return h('li', {}, see, h('div', { class: 'body' }, h('b', { class: 'note_' }, x.name), !x.file && h('small', {}, 'Saving to Drive…')), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + x.name, onclick: () => dealSave(d.id, now => ({ docs: now.docs.filter(y => y.id !== x.id), follow: now.follow }), x.file ? 'Removed. The file is still in Drive.' : 'Removed.') }, '×')); };

// ---- Typed updates ----
// The box is built once for each deal, so your words stay while the page changes. The sparkle reads them, the arrow keeps them as a note.
let dealBox = { id: '' }; const dealWords = new Map();
let dealStand = () => {}, dealRead = () => {};
function dealComposer(id) {
  if (dealBox.id === id) { dealBox.el.querySelector('.picker').hidden = !aiKey; return dealBox.el; }
  let busy = false; const box = h('textarea', { rows: 1, value: dealWords.get(id) || '', placeholder: 'What’s the latest?', 'aria-label': 'Update', oninput: () => { dealWords.set(id, box.value); tell(); } });
  dealStand = () => { if (!aiKey) return go('ai'); const text = box.value.trim(); dealAsk('Bring It Up to Date', dealOpening(Data.get(id)), async told => { const o = await ask(text, told); if ($('sheet').open) show(text, o, told); }); };
  const write = t => { box.value = t; dealWords.set(id, t); tell(); }, tell = () => { const none = !box.value.trim(); keep.disabled = read.disabled = none || busy; read.setAttribute('aria-label', busy ? 'Reading your update' : 'Read with AI'); read.replaceChildren(busy ? h('i', { class: 'spin', 'aria-hidden': 'true' }) : ic('spark')); };
  const note = text => now => ({ log: [...(now.log || []), { at: Date.now(), text }] }), lines = told => told.map(x => `${x.q}${/\?$/.test(x.q) ? '' : ':'} ${x.a}`);
  const ask = async (text, told, last, files) => { const want = modelNow(true), d = Data.get(id), o = await AI.deal(dealHide(d, text), aiKey, want.id, { ...d, look: dealLook(d) }, told.map(x => ({ q: x.q, a: dealHide(d, x.a) })), last, files); return { ...o, by: readBy(want) }; };
  // Two rounds of questions at most. After that it works with what it knows.
  const show = (text, o, told = [], round = 1, files, from, pasted) => {
    const end = () => dealSuggest(id, o.updates, o.by, () => { if (box.value.trim() === (pasted || text)) write(''); }, on => note([from ? 'From ' + from : text, ...on.flatMap(u => u.list || []), ...lines(told)].filter(Boolean).join('\n')));
    return o.ask.length && round < 3 ? dealAsk(o.ask.length > 1 ? 'A Few Questions' : 'One Question', o.ask, async more => { const all = [...told, ...more], next = await ask(text, all, round === 2, files); if ($('sheet').open) show(text, next, all, round + 1, files, from, pasted); }, end) : end();
  };
  dealRead = async docs => {
    if (!docs.length || dealBusy.has(id)) return; if (!aiKey) return go('ai'); dealBusy.add(id); dealOpened.add('files'); render();
    try { const files = await dealParts(Data.get(id), docs), o = await ask('', [], false, files); dealBusy.delete(id); render(); show('', o, [], 1, files, and(docs.map(x => x.name))); } catch (e) { dealBusy.delete(id); render(); toast(e.message + '. The file is still on the deal.', 'Try Again', () => dealReadFiles(id, docs.map(x => x.id))); }
  };
  const keep = h('button', { type: 'button', class: 'round go dark', 'aria-label': 'Save as a Note', onclick: async () => { const text = box.value.trim(); if (!text) return; write(''); box.blur(); await dealSave(id, note(text), 'Note saved.'); } }, ic('go'));
  const read = arrowButton(async () => {
    const text = box.value.trim(); if (!text || busy) return; if (!aiKey) return go('ai'); busy = true; tell(); box.blur();
    // A long paste is read like a paper: its key terms are kept, not all of its words.
    const paper = text.length > 800 && [{ text: dealHide(Data.get(id), text) }];
    try { const o = await (paper ? ask('', [], false, paper) : ask(text, [])); busy = false; tell(); show(paper ? '' : text, o, [], 1, paper || undefined, paper ? 'what you pasted' : '', text); } catch (e) { toast(e.message + '. Your words are still here.', 'Try Again', () => read.click()); }
    busy = false; tell();
  });
  const models = modelPicker(null, true), add = adder('deal-files', 'Add files', async f => {
    const kept = []; for (let x of f.filter(x => x.size && x.size <= MAX)) { if (!x.type) x = new File([x], x.name, { type: DEAL_TEXT.includes(dealExt(x.name)) ? 'text/plain' : dealExt(x.name) === 'pdf' ? 'application/pdf' : 'application/octet-stream' }); try { kept.push(await Store.addPhoto(x, kept.length)); } catch {} }
    if (kept.length) { dealOpened.add('files'); await Data.attach(Data.get(id), kept.map(x => ({ ...x, kind: '' })), 'docs'); render(); } toast(kept.length < f.length ? plural(f.length - kept.length, 'file') + ' could not be added. Files under 30 MB work.' : 'Added. Saving to Drive in the background.', ...(aiKey && kept.some(dealReads) ? ['Read with AI', () => dealRead(kept.filter(dealReads))] : []));
  }, '', true); models.hidden = !aiKey; tell();
  dealBox = { id, el: h('div', { class: 'dock' }, h('div', { class: 'composer note' }, box, h('div', { class: 'tools' }, add, models, h('i', { class: 'gap' }), read, keep))) }; return dealBox.el;
}
function dealDescribe(d, u) {
  const v = dealLook(d), x = u.item && v.items.find(i => i.id === u.item);
  return { at: () => [u.step === 'end' ? 'All Steps Done' : 'Now At: ' + v.steps.find(s => s.key === u.step).name, u.keys.length > 1 ? `${u.keys.length} earlier steps marked done` : 'Done: ' + v.steps.find(s => s.key === u.keys[0]).name], untick: () => ['Not Done: ' + v.steps.find(s => s.key === u.step).name, ''],
    skip: () => ['No Contract, Straight to the Deed', ''], payday: () => ['Commission Due', DEAL_PAYDAY[u.when]], withholding: () => ['Seller Pays Withholding Tax', 'In place of CGT'],
    tick: () => ['Done: ' + v.steps.find(s => s.key === u.step).name, ''], notarized: () => ['Deed Signed and Notarized', dayText(u.date)], offer: () => [`${u.by === 'Buyer' ? 'Offer' : 'Counteroffer'} ${short(u.amount)}`, 'From the ' + u.by], settle: () => ['To Settle: ' + (u.title || u.kind), (n => n ? 'Next: ' + n.t : 'Settled')(dealItemOf(u, 1).steps.find(s => !s.at))],
    settled: () => [u.step === undefined ? 'Settled: ' + x.title : 'Done: ' + x.steps[u.step].t, u.step === undefined ? '' : x.title], date: () => [u.what, u.date ? dayText(u.date) + (u.months ? `, ${plural(u.months, 'month')} after the deed` : '') : `${plural(u.months, 'month')} after the deed. Add the deed’s date first.`], steps: () => [x.title, 'Steps: ' + u.steps.join(', ')], waiting: () => ['Waiting on ' + u.on, ''], collected: () => ['Commission Collected', ''], terms: () => ['Save the Key Terms in Notes', u.list.join('\n')] }[u.do]();
}
const dealItemOf = (u, at) => { const x = dealNewItem(u.kind, u.title); if (u.steps.length) x.steps = u.steps.map(t => ({ t, at: 0 })); return { ...x, steps: x.steps.map((s, i) => u.done.includes(i) ? { ...s, at } : s) }; };
// The buyer, seller and cobroker on this deal go to the AI as what they are, not by name.
function dealHide(d, text) {
  const word = s => new RegExp(`(?<![\\p{L}\\p{N}])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, 'giu'), who = [[d.person, 'the buyer'], [d.seller, 'the seller'], [d.broker, 'the cobroker']].map(([id, as]) => [personName(id).trim(), as]).filter(x => x[0]);
  const parts = who.map(([n, as]) => [n.split(/\s+/).filter(w => w.length > 2 && !/^(?:sps|mrs|atty|engr|arch|the|and|may|buyer|seller|broker|cobroker|inc|corp|dela|delos|del)\b/i.test(w)), as]), low = w => w.toLowerCase();
  for (const [n, as] of who) text = text.replace(word(n), as);
  for (const [list, as] of parts) for (const w of list) { const shared = parts.some(x => x[1] !== as && x[0].some(y => low(y) === low(w))); text = text.replace(word(w), m => m === low(m) ? m : shared ? 'the family' : as); }
  return text;
}
// The same opening questions for every deal. What is different about a deal comes out in the answers, and in what the AI asks after that.
function dealOpening(d) {
  const v = dealLook(d), at = v.next ? DEAL_KEYS.indexOf(v.next.key) : 99, kinds = Object.keys(DEAL_KINDS).slice(0, -1).filter(k => !v.left.some(x => x.kind === k));
  return [{ q: 'Where Is It Now?', a: DEAL_SPOTS.map(x => x[0]), on: DEAL_SPOTS.filter(x => DEAL_KEYS.indexOf(x[1]) <= at).pop()?.[0] || DEAL_SPOTS[0][0] }, { q: 'Who Is It Waiting On?', a: ['Me', 'The Buyer', 'The Seller', 'The Lawyers', 'A Government Office'], many: true }, { q: 'What Still Needs Settling?', a: kinds, many: true }, { q: 'Dates, Money Due or Other News', a: [], hint: 'Seller moves out Feb 15. 2M retention.' }];
}
// Answers are tapped, or typed when none fits. Nothing is sent until you tap Continue.
function dealAsk(title, list, send, skip) {
  const rows = list.map(x => {
    const r = { q: x.q, on: new Set(x.on ? [x.on] : []), type: !x.a.length }, chips = h('div', { class: 'chips wrap' }), input = h('textarea', { rows: 1, class: 'grow', 'aria-label': x.q, placeholder: x.hint || 'Type your answer', oninput: () => ready() });
    r.answer = () => [...r.on, r.type && input.value.trim()].filter(Boolean).join(', ');
    const pick = a => { const was = a ? r.on.has(a) : r.type; if (!x.many) { r.on.clear(); r.type = false; } if (a) was ? r.on.delete(a) : r.on.add(a); else r.type = !was; draw(); ready(); if (!a && r.type) input.focus(); };
    const draw = () => { input.hidden = !r.type; chips.hidden = !x.a.length; chips.replaceChildren(...[...x.a, ''].map(a => { const b = h('button', { type: 'button', 'aria-pressed': String(a ? r.on.has(a) : r.type), onclick: () => pick(a) }); b.textContent = a || 'Something Else'; return b; })); };
    draw(); r.el = h('div', { class: 'askrow' }, h('b', {}, x.q), chips, input); return r;
  });
  const next = btn('Continue', async () => { const say = t => { next.querySelector('span').textContent = t; }; next.disabled = true; say('Reading…'); try { await send(rows.filter(r => r.answer()).map(r => ({ q: r.q, a: r.answer() }))); } catch (e) { toast(e.message + '. Your answers are still here.'); say('Continue'); ready(); } }, 'main', 'spark'), ready = () => { next.disabled = !rows.some(r => r.answer()); }; ready();
  sheet(h('h2', { tabindex: -1, autofocus: true }, title), rows.map(r => r.el), next, skip ? btn('Skip', skip, 'plain') : btn('Cancel', closeSheet, 'plain'));
}
// All the changes you ticked are put together, so they are saved and undone as one.
const dealApply = ups => now => { const at = Date.now(), o = {}, get = k => o[k] ?? now[k];
  for (const u of ups) {
    if (u.do === 'tick') o.ticks = { ...get('ticks'), [u.step]: at };
    if (u.do === 'at') o.ticks = { ...get('ticks'), ...Object.fromEntries(u.keys.map(k => [k, at])) };
    if (u.do === 'untick') { o.ticks = { ...get('ticks'), [u.step]: 0 }; if (u.step === 'notary') o.notary = undefined; }
    if (u.do === 'skip') o.skip = true;
    if (u.do === 'payday') o.payday = u.when;
    if (u.do === 'withholding') o.cwt = true;
    if (u.do === 'notarized') { o.notary = u.date; o.ticks = { ...get('ticks'), notary: at }; }
    if (u.do === 'offer') { o.offers = [...(get('offers') || []), { by: u.by, amount: u.amount, at: at + (get('offers')?.length || 0) }]; o.ticks = { ...get('ticks'), offer: get('ticks')?.offer || at }; }
    if (u.do === 'steps') o.items = get('items').map(x => x.id === u.item ? { ...x, steps: u.steps.map((t, i) => ({ t, at: u.done.includes(i) ? at : 0 })) } : x);
    if (u.do === 'settle') o.items = [...(get('items') || []), dealItemOf(u, at)];
    if (u.do === 'settled') o.items = get('items').map(x => x.id === u.item ? { ...x, steps: x.steps.map((s, i) => u.step === undefined || u.step === i ? { ...s, at: s.at || at } : s) } : x);
    if (u.do === 'date') o.dates = [...(get('dates') || []), { id: crypto.randomUUID(), what: u.what, date: u.date, at: 0 }];
    if (u.do === 'collected') o.paid = at;
  }
  const wait = ups.find(u => u.do === 'waiting'), next = wait && dealLook({ ...now, ...o }).next; if (next) o.waiting = { step: next.key, on: wait.on };
  return o; };
function dealSuggest(id, ups, by, done, note) {
  const d = Data.get(id); if (!d) return; if (!ups.length) { closeSheet(); return toast('No change to the deal was found.', 'Save as a Note', async () => { done(); await dealSave(id, note([]), 'Note saved.'); }); }
  const rows = ups.map(u => [u, h('input', { type: 'checkbox', checked: u.do !== 'date' || !!u.date, disabled: u.do === 'date' && !u.date })]);
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Is This Right?'), h('ul', { class: 'rows' }, rows.map(([u, c]) => { const [a, b] = dealDescribe(d, u); return h('li', {}, h('label', { class: 'check tall' }, c, h('span', {}, h('b', {}, a), b && h('small', {}, b)))); })), h('p', { class: 'mut by' }, by),
    btn('Save', async () => { const on = rows.filter(r => r[1].checked).map(r => r[0]); closeSheet(); done(); await dealSave(id, now => ({ ...dealApply(on)(now), ...note(on)(now) }), on.length ? plural(on.length, 'update') + ' saved.' : 'Saved as a note.'); }), btn('Cancel', closeSheet, 'plain'));
}
