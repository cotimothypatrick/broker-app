// Transactions: a deal from the first offer to the new title. Loaded before app.js, and uses its building blocks.
// A record of its own kind, "deal". Inside the app the word "DEALS" already means for sale or for rent, so names here start with "deal".
// Each step: a short key that never changes, the words, and who it waits on.
const DEAL_PATH = [
  ['Offer', 'Offer to Purchase or LOI', [['offer', 'Offer Made', 'the buyer'], ['accept', 'Seller Accepts the Offer', 'the seller']]],
  ['Contract', 'Contract to Sell or Earnest Money', [['terms', 'Settle the Terms', 'both sides'], ['cdraft', 'Contract Drafted and Reviewed', 'the lawyers'], ['csign', 'Contract Signed', 'both sides'], ['down', 'Down Payment or Earnest Money Paid', 'the buyer']]],
  ['Conveyance', 'Deed of Absolute Sale', [['ddraft', 'Deed Drafted and Reviewed', 'the lawyers'], ['notary', 'Deed Signed and Notarized', 'both sides'], ['full', 'Full Payment, Less Any Retention', 'the buyer']]],
  ['Transfer', 'Transfer of Title', [['dst', 'Pay DST at the BIR', 'the buyer'], ['cgt', 'Pay CGT at the BIR', 'the seller'], ['ecar', 'Get the eCAR From the BIR', 'the BIR'], ['ttax', 'Pay Transfer Tax at the City Treasurer', 'the City Treasurer'], ['rd', 'New Title at the Registry of Deeds', 'the Registry of Deeds'], ['td', 'New Tax Declaration at the City Assessor', 'the City Assessor']]],
  ['Turnover', 'Turnover', []],
  ['Due Diligence', 'Due Diligence', [['ctitle', 'Check the Title at the Registry of Deeds', 'you'], ['ctax', 'Check Unpaid Taxes and Dues', 'you'], ['cauth', 'Check the Seller’s Papers and Authority', 'you']]],
];
// A stage is saved by its place in the list above, so new ones go at the end. This is the order they happen in.
const DEAL_ORDER = [0, 5, 1, 2, 3, 4];
const DEAL_KEYS = DEAL_ORDER.flatMap(k => DEAL_PATH[k][2].map(x => x[0]));
// Where a deal can start, and the first step that is not done yet.
const DEAL_SPOTS = [['Offer Made', 'accept'], ['Due Diligence', 'ctitle'], ['Working on the Contract', 'terms'], ['Contract Signed', 'ddraft'], ['At the BIR', 'dst'], ['At the City Treasurer', 'ttax'], ['At the Registry of Deeds', 'rd'], ['At the City Assessor', 'td']];
// The headers are the same for every deal, in the same order. What is under them changes. Turnover shows only when a deal has something for it.
const DEAL_STAGES = DEAL_PATH.map(s => s[0]);
// The stages in the order this deal takes them. Two that happen at the same time share one header.
const dealOrder = d => { const all = DEAL_ORDER, got = Array.isArray(d.order) ? d.order.map(g => [].concat(g)) : []; return got.length && got.flat().length === all.length && all.every(k => got.flat().includes(k)) ? got : all.map(k => [k]); };
// Any stage can be skipped. Older deals could skip only the contract.
const dealSkips = d => d.skips || (d.skip ? [1] : []);
const dealOpenAt = (id, k) => dealOpened.set('path/' + dealOrder(Data.get(id)).find(g => g.includes(k))[0], true);
const DEAL_KINDS = {
  'Unpaid Property Tax': [2, ['Get the Amount Due From the City', 'Agree Who Pays', 'Paid, Receipt Kept']],
  'Tax Clearance': [3, ['Ask the City Treasurer', 'Clearance Received']],
  'Annotation on Title': [2, ['Read What the Annotation Says', 'Get the Papers to Cancel It', 'Cancelled at the Registry of Deeds']],
  'EJS': [2, ['List All Heirs', 'All Heirs Sign the EJS', 'Publish Once a Week for 3 Weeks', 'Pay Estate Tax and Get Its eCAR']],
  'Tenant or Occupant': [2, ['Agree on a Move-Out Date', 'Property Is Empty']],
  'Retention': [4, ['New Title Is Out', 'Buyer Releases the Balance']],
  'Something Else': [4, []],
};
const DEAL_PAYDAY = ['At the Deed and Full Payment', 'When the Retention Is Released', 'After the Full Transfer', 'When the eCAR Is Out'];
const DEAL_WAIT = 3;

const dealOpen = d => !d.closed, dealSettled = x => x.steps.length ? x.steps.every(s => s.at) : !!x.at;
const dealNewItem = (kind, title) => ({ id: crypto.randomUUID(), title: title || kind, kind, before: DEAL_KINDS[kind][0], steps: DEAL_KINDS[kind][1].map(t => ({ t, at: 0 })) });
// Everything on the checklist besides the fixed steps. "before" is the stage it belongs to. Dates and single-step items saved by older versions are read the same way.
const dealItems = d => [...(d.items || []).map(x => x.steps.length === 1 && x.steps[0].t === 'Settled' ? { ...x, steps: [], at: x.steps[0].at } : x), ...(d.dates || []).map(x => ({ id: x.id, title: x.what, kind: 'Something Else', before: 4, steps: [], due: x.date, at: x.at }))];
const dealMonths = (iso, n) => { const [y, m, d] = iso.split('-').map(Number), last = new Date(y, m + n, 0).getDate(); return AI.day(new Date(y, m - 1 + n, Math.min(d, last), 12)); };
const dealDue = (d, x) => x.due || (x.months && d.notary ? dealMonths(d.notary, x.months) : '');
// Dates that come from the notarization of the deed. DST: the 5th of the next month. CGT: 30 days. Withholding tax: the 10th of the next month. Transfer tax: 60 days.
function dealTaxDates(d) {
  if (!d.notary) return [];
  const [y, m, n] = d.notary.split('-').map(Number), on = (...a) => AI.day(new Date(...a, 12));
  return [{ key: 'dst', what: 'Pay DST', date: on(y, m, 5) }, d.cwt ? { key: 'cgt', what: 'Pay Withholding Tax', date: on(y, m, 10) } : { key: 'cgt', what: 'Pay CGT', date: on(y, m - 1, n + 30) }, { key: 'ttax', what: 'Pay Transfer Tax', date: on(y, m - 1, n + 60) }];
}
// A deal from before Due Diligence was a stage (no v) does not get its fixed steps, so it does not go back.
// Everything a screen needs to know about a deal, worked out from what was ticked.
function dealLook(d) {
  const ticks = d.ticks || {}, more = d.details || {}, order = dealOrder(d), skips = dealSkips(d), off = d.off || [], steps = order.flat().flatMap(k => (k === 5 && !(d.v > 1) ? [] : DEAL_PATH[k][2]).map(([key, name, who]) => ({ key, k, who, name: key === 'cgt' && d.cwt ? 'Pay Withholding Tax at the BIR' : name, on: ticks[key] || 0, skip: skips.includes(k) || off.includes(key), off: off.includes(key), subs: more[key]?.steps || [], months: more[key]?.months, due: more[key] ? dealDue(d, more[key]) : '' })));
  const items = dealItems(d), rows = items.map(x => ({ item: x.id, k: x.before, name: x.title, on: dealSettled(x), subs: x.steps, months: x.months, due: dealDue(d, x) })), left = items.filter(x => !dealSettled(x)), all = k => steps.filter(x => x.k === k).every(x => x.on || x.skip);
  const parts = order.map(ks => { const list = ks.flatMap(k => [...steps.filter(x => x.k === k && !x.skip), ...rows.filter(x => x.k === k)]), done = list.filter(x => x.on).length; return { ks, name: (a => (a.length ? a : ks).map(k => DEAL_STAGES[k]).join(' + '))(ks.filter(k => !skips.includes(k) || rows.some(x => x.k === k))), rows: list, done, skip: !list.length && ks.every(k => skips.includes(k)), full: done === list.length }; }).filter(x => x.ks.length > 1 || x.rows.length || x.skip || ![4, 5].includes(x.ks[0]));
  // The fixed steps lead, in the order of this deal. What is under Turnover has its turn too. Last comes whatever is still open on the list.
  const step = steps.find(x => !x.on && !x.skip), lead = order.findIndex(g => step && g.includes(step.k)), turn = order.findIndex(g => g.includes(4)), open_ = a => a.find(x => !x.on), item = step ? turn < lead && open_(rows.filter(x => x.k === 4)) : open_(parts.flatMap(x => x.rows)), sub = item && item.subs.findIndex(x => !x.at);
  const first = !item ? step : { item: item.item, sub: sub < 0 ? undefined : sub, k: item.k, key: `${item.item}/${sub}`, name: sub < 0 ? item.name : item.subs[sub].t, of: sub < 0 ? '' : item.name, who: '' }, next = first && d.waiting?.step === first.key ? { ...first, who: d.waiting.on } : first || undefined, at = next ? next.k : -1;
  const tax = dealTaxDates(d), dates = [...tax.filter(x => !more[x.key]?.due).map(x => ({ ...x, done: !!ticks[x.key] })), ...[...steps.filter(x => !x.skip), ...rows].filter(x => x.due && !(x.key && !more[x.key].due && tax.some(t => t.key === x.key))).map(x => ({ key: x.key, item: x.item, what: x.name, date: x.due, done: !!x.on }))].sort((a, b) => a.date.localeCompare(b.date)), due = dates.find(x => !x.done);
  const held = items.find(x => x.kind === 'Retention'), pay = d.payday || 0, ready = !d.paid && (pay === 0 ? all(2) : pay === 1 ? all(2) && (held ? dealSettled(held) : !step) : pay === 2 ? !step : !!ticks.ecar);
  return { steps, step, next, at, items, left, parts, dates, due, ready, done: parts.reduce((n, x) => n + x.done, 0), total: parts.reduce((n, x) => n + x.rows.length, 0), stage: next ? (i => `Stage ${i + 1} of ${parts.length}: ${parts[i].name}`)(parts.findIndex(x => x.ks.includes(at))) : 'All Steps Done' };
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
// A fixed step is known by its key, anything else by its id.
const dealSet = (id, ref, fn, say) => dealSave(id, now => ref.item ? { items: dealItems(now).map(x => x.id === ref.item ? { ...x, ...fn(x) } : x), dates: [] } : { details: { ...now.details, [ref.key]: (x => ({ ...x, ...fn(x) }))(now.details?.[ref.key] || { steps: [] }) } }, say);
const dealSettle = (id, x, on) => x.item ? dealSet(id, x, y => ({ at: on ? Date.now() : 0, steps: y.steps.map(s => ({ ...s, at: on ? s.at || Date.now() : 0 })) }), (on ? 'Done: ' : 'Not done: ') + (x.name || x.what) + '.') : dealTick(id, x.key, on);
const dealSub = (id, x, i) => { const s = x.subs[i]; return dealSet(id, x, y => ({ steps: y.steps.map((z, n) => n === i ? { ...z, at: z.at ? 0 : Date.now() } : z) }), (s.at ? 'Not done: ' : 'Done: ') + s.t + '.'); };
const dealNext = (id, n) => n.item ? n.sub === undefined ? dealSettle(id, n, true) : dealSub(id, dealLook(Data.get(id)).parts.flatMap(x => x.rows).find(x => x.item === n.item), n.sub) : dealTick(id, n.key, true);
function dealAddItem(id) {
  const add = kind => { closeSheet(); dealOpenAt(id, DEAL_KINDS[kind][0]); dealSave(id, now => ({ items: [...dealItems(now), dealNewItem(kind)], dates: [] }), kind + ' added.'); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Add to the Checklist'), h('div', { class: 'chips wrap' }, Object.keys(DEAL_KINDS).map(k => h('button', { type: 'button', onclick: () => k === 'Something Else' ? dealItemEdit(id, {}) : add(k) }, k))), btn('Cancel', closeSheet, 'plain'));
}
// One place to change an item: its name, its details, its stage and its date. A detail whose words stay the same keeps its tick.
function dealItemEdit(id, ref) {
  const d = Data.get(id), fixed = !!ref.key && !ref.item, x = fixed ? { steps: [], ...d.details?.[ref.key] } : ref.item ? dealItems(d).find(y => y.id === ref.item) : { ...dealNewItem('Something Else', ' '), title: '', before: (k => k < 0 ? 4 : k)(dealLook(d).at) };
  let due = dealDue(d, x), moved = false, pick = false; const name = h('input', { type: 'text', autocomplete: 'off', value: x.title || '', placeholder: 'Collect the keys' }), list = h('textarea', { rows: 2, class: 'long' }), stage = choose(DEAL_ORDER.map(k => [String(k), DEAL_STAGES[k]]), String(x.before ?? 0)), when_ = h('div'); list.value = x.steps.map(s => s.t).join('\n');
  const draw = () => when_.replaceChildren(...[h('div', { class: 'field' }, h('span', {}, 'Date (Optional)'), h('button', { type: 'button', class: 'face', 'aria-label': 'Date: ' + (due ? dayText(due) : 'None'), 'aria-expanded': String(pick), onclick: () => { pick = !pick; draw(); } }, due ? dayText(due) : h('span', { class: 'mut' }, x.months ? `${plural(x.months, 'Month')} After the Deed` : 'Choose'))), pick && monthPick(due, v => { due = v; moved = true; pick = false; draw(); }), pick && due && btn('No Date', () => { due = ''; moved = true; pick = false; draw(); }, 'plain')].filter(Boolean)); draw();
  const save = () => { const title = name.value.trim(); if (!fixed && !title) { toast('Type what has to be done.'); return name.focus(); } const lines = list.value.split('\n').map(t => t.trim()).filter(Boolean), fn = y => ({ steps: lines.map(t => y.steps.find(s => s.t === t) || { t: t[0].toUpperCase() + t.slice(1), at: dealSettled(y) && y.steps.length ? Date.now() : 0 }), ...(moved ? { due, months: undefined } : {}), ...(fixed ? {} : { title: caps(title), before: +stage.value }) }); closeSheet();
    if (!fixed) dealOpenAt(id, +stage.value); return ref.item || fixed ? dealSet(id, ref, fn, 'Saved.') : dealSave(id, now => ({ items: [...dealItems(now), { ...x, ...fn(x) }], dates: [] }), caps(title) + ' added.'); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, fixed ? ref.name : ref.item ? 'Edit Item' : 'Add to the Checklist'), !fixed && field('What Has to Be Done', name), field('Details, One on Each Line (Optional)', list), !fixed && field('Stage', stage), when_, btn('Save', save),
    ref.item && btn('Remove', () => { closeSheet(); dealSave(id, now => ({ items: dealItems(now).filter(y => y.id !== ref.item), dates: [] }), 'Removed.'); }, 'plain bad'), btn('Cancel', closeSheet, 'plain'));
}
async function dealClose(id) {
  const d = Data.get(id), l = d.listing && Data.get(d.listing), end = async (how, say) => {
    closeSheet(); const was = l && l.status; await Data.save({ id, closed: how, closedAt: Date.now() }); if (how === 'done' && l && listed(l)) await setStatus(l.id, 'sold'); else if (how === 'fell' && l && !active(l) && l.status === 'sold') await setStatus(l.id, 'active');
    go('deals'); toast(say, 'Undo', async () => { await Data.save({ id, closed: undefined, closedAt: undefined }); if (l) await Data.save({ id: l.id, status: was }); go('deal-' + id); });
  };
  const v = dealLook(d), open = [v.next && plural(v.total - v.done, 'item') + ' on the checklist', !d.paid && 'the commission is not collected'].filter(Boolean);
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Close This Deal?'), open.length > 0 && h('p', { class: 'mut' }, `Still open: ${and(open)}.`), btn(l && listed(l) ? 'Done, Mark the Listing Sold' : 'Done', () => end('done', 'Deal closed. Well done!'), open.length ? 'soft' : 'main'), btn('It Fell Through', () => end('fell', l ? 'Deal closed. The listing stays active.' : 'Deal closed.'), 'soft'), btn('Cancel', closeSheet, 'plain'));
}
// Each stage can move up, be skipped, or share a header with the one above it when both happen at the same time.
function dealStages(id) {
  const list = dealOrder(Data.get(id)).flatMap(g => g.map((k, i) => ({ k, with: i > 0, skip: dealSkips(Data.get(id)).includes(k) }))), ul = h('ul', { class: 'rows order' });
  const chip = (text, name, on, act) => h('button', { type: 'button', 'aria-label': name, 'aria-pressed': String(!!on), onclick: () => { act(); draw(); } }, text);
  const draw = () => { list[0].with = false; ul.replaceChildren(...list.map((x, i) => h('li', {}, h('span', { class: 'body' }, h('b', {}, DEAL_STAGES[x.k]), h('span', { class: 'chips wrap' }, chip('Skip', 'Skip ' + DEAL_STAGES[x.k], x.skip, () => { x.skip = !x.skip; }), i > 0 && !x.skip && !list[i - 1].skip && chip('Same Time as Above', `${DEAL_STAGES[x.k]} at the same time as ${DEAL_STAGES[list[i - 1].k]}`, x.with, () => { x.with = !x.with; }))), i > 0 && h('button', { type: 'button', class: 'icon', 'aria-label': 'Move up: ' + DEAL_STAGES[x.k], onclick: () => { list.splice(i - 1, 0, ...list.splice(i, 1)); x.with = false; if (list[i]) list[i].with = false; draw(); } }, '↑')))); }; draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Order of Stages'), ul, btn('Save', () => { const order = []; for (const x of list) if (x.with && !x.skip) order[order.length - 1].push(x.k); else order.push([x.k]); closeSheet(); dealSave(id, now => ({ order, skip: undefined, skips: list.filter(x => x.skip).map(x => x.k), follow: now.follow }), 'Order saved.'); }), btn('Cancel', closeSheet, 'plain'));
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
    const v = dealLook(d), open = () => go('deal-' + d.id), near = v.dates.filter(x => !x.done && x.date <= soon), base = { open, act: 'Open the Deal' };
    for (const x of near) out.push({ ...base, title: x.what, sub: dealName(d), day: dealNear(x), late: x.date < now, rank: 2, at: x.date, tick: () => dealSettle(d.id, x, true) });
    if (v.ready) out.push({ ...base, title: 'Collect Your Commission', sub: dealName(d), day: '', late: false, rank: 2, at: now, tick: () => dealPaid(d.id, true) });
    if (!near.length && (d.follow || '') <= now && (v.next || !v.ready)) out.push({ ...base, title: v.next ? 'Check On ' + dealName(d) : 'Close ' + dealName(d), sub: v.next ? `${v.next.name}.${v.next.who ? ` Waiting on ${v.next.who}.` : ''}` : 'All steps are done.', day: '', late: false, rank: 3, at: now, tick: () => dealSave(d.id, () => ({}), remindText(inDays(DEAL_WAIT))) });
  }
  return out;
}
const dealPaid = (id, on) => dealSave(id, () => ({ paid: on ? Date.now() : 0 }), on ? 'Commission collected.' : 'Not collected yet.');

// ---- Starting a deal ----
let dealDraft = null;
const dealOn = (listing, person, broker) => Data.list('deal').find(d => dealOpen(d) && d.listing === listing && (!(person || broker) || !(d.person || d.broker) || (person ? d.person === person : d.broker === broker)));
const dealTaxOf = l => !!l && (l.taxKind === 'CWT' || l.titleHolder === 'Corporation');
// A buyer marked Offered starts a deal by itself. Its own reminder ends, because the deal reminds you from here.
async function dealFromLead(id) {
  const x = Data.get(id), l = x && Data.get(x.listing); if (!l || !sells(l) || x.stage !== 'Offered' || dealOn(l.id, x.person, x.broker)) return false;
  const t = leadTask(id), d = await Data.make('deal', { v: 2, listing: l.id, title: titled(l), person: x.person || '', broker: x.broker || '', lead: id, cwt: dealTaxOf(l), ticks: { offer: Date.now() }, items: [], follow: t?.date || inDays(DEAL_WAIT) });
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
    const taxes = f.spot === 4 || f.spot === 5, paid = h('input', { type: 'checkbox', checked: !!f.paid, onchange: () => { f.paid = paid.checked; } });
    more.replaceChildren(...[taxes && h('div', { class: 'field' }, h('span', {}, 'Deed Notarized On'), h('button', { type: 'button', class: 'face', 'aria-label': 'Deed Notarized On: ' + (f.notary ? dayText(f.notary) : 'None'), 'aria-expanded': String(!!f.pick), onclick: () => { f.pick = !f.pick; draw(); } }, f.notary ? dayText(f.notary) : h('span', { class: 'mut' }, 'Choose'))), taxes && f.pick && monthPick(f.notary || '', x => { f.notary = x; f.pick = false; draw(); }), f.spot > 3 && h('label', { class: 'check' }, paid, h('span', {}, 'Commission Already Collected'))].filter(Boolean));
  };
  draw(); find();
  const start = async () => {
    if (!f.name.trim()) { toast('Add the property first.'); return name.focus(); }
    const l = f.listing && Data.get(f.listing), old = l && dealOn(l.id, person(f.buyer)?.id, f.broker); if (old) { toast('This listing already has a deal.', 'Open', () => go('deal-' + old.id)); return; }
    const p = await personFor(f.buyer, 'Buyer'), s = await personFor(f.seller, 'Seller'), cut = DEAL_KEYS.indexOf(DEAL_SPOTS[f.spot][1]), at = Date.now(), t = f.lead && leadTask(f.lead);
    const d = await Data.make('deal', { v: 2, listing: l ? l.id : '', title: f.name.trim(), person: p?.id || '', seller: s?.id || '', broker: f.broker || '', lead: f.lead || '', cwt: dealTaxOf(l), ticks: Object.fromEntries(DEAL_KEYS.slice(0, cut).map(k => [k, at])), notary: (f.spot === 4 || f.spot === 5) && f.notary || undefined, paid: f.spot > 3 && f.paid ? at : 0, items: f.kinds.map(k => { const x = dealNewItem(k); return { ...x, before: Math.max(x.before, f.spot > 3 ? 3 : 0) }; }), follow: inDays(DEAL_WAIT) });
    if (t) await Data.save({ id: t.id, done: Date.now() }); dealDraft = null; history.replaceState(history.state, '', '#deal-' + d.id); render(); toast('Deal started.');
  };
  return [bar('New Deal', btn('Clear', () => { dealDraft = null; render(); }, 'small')), field('Property', name), hits, h('div', { class: 'pair' }, field('Buyer (Optional)', buyer), field('Seller (Optional)', seller)), h('h2', {}, 'Where Is It Now?'), spots_, more, h('h2', {}, 'Anything to Settle?'), kinds, h('div', { class: 'foot' }, btn('Start Deal', start))];
}

// ---- The list ----
const dealBars = v => h('span', { class: 'bars', 'aria-hidden': 'true' }, v.parts.map(x => h('i', { class: x.skip || x.full ? 'full' : x.ks.includes(v.at) || x.done ? 'now' : '' })));
function dealCard(d) {
  const v = dealLook(d), soon = v.due && v.due.date <= inDays(30);
  return h('button', { type: 'button', class: 'dealcard', onclick: () => go('deal-' + d.id) }, h('b', {}, dealName(d)), h('small', {}, v.stage), dealBars(v), h('span', {}, v.next ? v.next.name : 'Ready to Close'),
    h('span', { class: 'pills' }, v.ready && h('em', { class: 'warn' }, 'Commission Ready'), soon && h('em', { class: 'warn' }, `${v.due.what}: ${dealNear(v.due)}`), v.next?.who && h('em', {}, 'Waiting on ' + v.next.who), h('em', { class: 'quiet' }, `${v.done} of ${v.total} Done`)));
}
function viewDeals() {
  const all = Data.list('deal'), open = all.filter(dealOpen), key = d => dealLook(d).due?.date || '9', shut = all.filter(d => d.closed).sort((a, b) => b.closedAt - a.closedAt);
  return [head('Transactions', open.length > 0 && iconBtn('plus', 'New Deal', () => dealStart())), !open.length && [h('p', { class: 'mut' }, 'No open deals.'), btn('New Deal', () => dealStart(), 'main', 'plus')], ...open.sort((a, b) => key(a).localeCompare(key(b)) || b.updated - a.updated).map(dealCard),
    shut.length > 0 && fold('Closed', shut.length, h('ul', { class: 'rows' }, shut.map(d => h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => go('deal-' + d.id) }, h('b', {}, dealName(d)), h('small', {}, `${d.closed === 'done' ? 'Done' : 'Fell Through'}, ${when(d.closedAt)}`))))))];
}

// ---- One deal ----
const dealOpened = new Map(); let dealAt = '';
// A part that opens in place, and stays open while you work on it.
function dealPart(key, title, count, kids, open, done) {
  const on = dealOpened.get(key) ?? !!open;
  return h('section', { class: 'part' }, h('button', { type: 'button', class: 'parthead', 'aria-expanded': String(on), onclick: () => { dealOpened.set(key, !on); render(); } }, done && h('i', { class: 'full' }, ic('check')), h('span', {}, h('b', {}, title)), count && h('small', {}, count)), on && h('div', { class: 'partbody' }, kids()));
}
const dealLine = (name, on, act, sub, right) => h('li', { class: on ? 'off own' : '' }, h('button', { type: 'button', class: 'tick' + (on ? ' on' : ''), 'aria-pressed': String(!!on), 'aria-label': name, onclick: act }, h('i', {}, !!on && ic('check'))), h('button', { type: 'button', class: 'body', tabindex: -1, 'aria-hidden': 'true', onclick: act }, h('b', {}, name), sub && h('small', {}, sub)), right);
function viewDeal(id) {
  const d = Data.get(id); if (!d || d.kind !== 'deal') return [bar('Deal'), h('p', { class: 'mut' }, 'This deal is not here any more.')];
  const v = dealLook(d); if (dealAt !== id) { dealAt = id; dealOpened.clear(); }
  const last = dealPrice(d), money = x => `${x.by === 'Buyer' ? 'Offer' : 'Counteroffer'} ${short(x.amount)}`;
  // The circle ticks it. The name opens its details.
  const line = x => {
    const key = 'row/' + (x.item || x.key), on = dealOpened.get(key), open = x.subs.filter(s => !s.at).length, due = x.due || !x.on && v.dates.find(y => y.key && y.key === x.key)?.date, who = v.next && !v.next.item && v.next.key === x.key ? v.next.who : '';
    const hint = x.key === 'notary' && d.notary ? dayText(d.notary) : on ? '' : x.subs.length === 1 ? x.subs[0].t : x.subs.length ? x.on || open === x.subs.length ? plural(x.subs.length, 'detail') : `${x.subs.length - open} of ${x.subs.length} done` : x.months && !due ? `${plural(x.months, 'month')} after the deed` : '';
    return [h('li', { class: x.on ? 'off own' : '' }, h('button', { type: 'button', class: 'tick' + (x.on ? ' on' : ''), 'aria-pressed': String(!!x.on), 'aria-label': x.name, onclick: () => dealSettle(id, x, !x.on) }, h('i', {}, !!x.on && ic('check'))), h('button', { type: 'button', class: 'body', 'aria-expanded': String(!!on), 'aria-label': 'Details: ' + x.name, onclick: () => { dealOpened.set(key, !on); render(); } }, h('b', {}, x.name), hint && h('small', {}, hint)), due && !x.on ? h('span', { class: due < inDays(0) ? 'late' : 'day' }, dealNear({ date: due })) : who.length > 0 && who.length < 4 && h('span', { class: 'day' }, caps(who))),
      on && h('li', { class: 'subs' }, h('ul', {}, x.subs.map((s, i) => h('li', {}, h('button', { type: 'button', class: 'sub' + (s.at ? ' on' : ''), 'aria-pressed': String(!!s.at), onclick: () => dealSub(id, x, i) }, h('i', {}, !!s.at && ic('check')), h('span', {}, s.t))))), btn(x.subs.length || x.item ? 'Edit' : 'Add Details or a Date', () => x.key === 'notary' && x.on ? dealNotary(id) : dealItemEdit(id, x), 'plain'), !x.item && !x.on && btn('Not Needed in This Deal', () => dealSave(id, now => ({ off: [...(now.off || []), x.key] }), 'Removed: ' + x.name + '.'), 'plain'))];
  };
  const list = a => a.length > 0 && h('ul', { class: 'rows steps_' }, a.map(line));
  const stage = (x, n) => { const k = x.ks[0], has = y => x.ks.includes(y), skipped = dealSkips(d).includes(1), todo = x.rows.filter(y => !y.on), done = x.rows.filter(y => y.on), old = dealOpened.get('done/' + k);
    return dealPart('path/' + k, x.name, x.skip ? 'Skipped' : `${x.done} of ${x.rows.length}`, () => [list(x.full ? x.rows : todo),
      has(0) && [d.offers?.length > 0 && h('ul', { class: 'rows' }, [...d.offers].reverse().map(x => h('li', {}, h('div', { class: 'body' }, h('b', {}, money(x)), h('small', {}, `From the ${x.by}, ${when(x.at)}`)), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + money(x), onclick: () => dealSave(id, now => ({ offers: now.offers.filter(y => y.at !== x.at) }), 'Removed.') }, '×')))), btn('Add an Offer', () => dealOffer(id), 'plain add', 'plus')],
      has(1) && (skipped || !v.steps.every(y => y.k !== 1 || y.on)) && btn(skipped ? 'Use a Contract After All' : 'Skip, Straight to the Deed', () => dealSave(id, now => ({ skip: undefined, skips: skipped ? dealSkips(now).filter(k => k !== 1) : [...dealSkips(now), 1] }), skipped ? 'The contract is back.' : 'Contract skipped.'), 'plain'),
      has(3) && taxOpen && d.ticks?.notary && (d.notary ? h('p', { class: 'mut' }, 'Tax dates are a guide. Confirm them with the BIR and the city.') : btn('Add the Notarization Date', () => dealNotary(id), 'plain add', 'plus')),
      v.steps.filter(y => y.off && has(y.k)).map(y => btn('Bring Back: ' + y.name, () => dealSave(id, now => ({ off: now.off.filter(z => z !== y.key) }), 'It’s back.'), 'plain')),
      !x.full && done.length > 0 && [btn(old ? 'Hide Done' : `Show ${done.length} Done`, () => { dealOpened.set('done/' + k, !old); render(); }, 'plain'), old && list(done)]], !x.full && !x.skip && (has(v.at) || has(4) && n <= v.parts.findIndex(y => y.ks.includes(v.at)) + 1), x.full && !x.skip); };
  const taxOpen = v.steps.some(x => ['dst', 'cgt', 'ttax'].includes(x.key) && !x.on), pay = choose(DEAL_PAYDAY.map((n, i) => [String(i), n]), String(d.payday || 0)); pay.setAttribute('aria-label', 'When It Is Due'); pay.onchange = () => dealSave(id, () => ({ payday: +pay.value }), 'Saved.');
  const files = d.docs || [], log = [...(d.log || [])].reverse(), near = v.due && v.due.date <= inDays(30) ? v.due : null;
  return [bar('Deal', btn('Edit', () => dealEdit(id), 'small')), h('h1', { class: 'dealname' }, dealName(d)), h('p', { class: 'mut under' }, [dealWho(d), last && money(last)].filter(Boolean).join('. ')), dealBars(v), h('small', { class: 'mut' }, d.closed ? (d.closed === 'done' ? 'Closed, Done ' : 'Fell Through ') + when(d.closedAt) : v.stage),
    d.closed ? btn('Open It Again', () => dealSave(id, () => ({ closed: undefined, closedAt: undefined }), 'The deal is open again.'), 'soft') : h('div', { class: 'next' }, h('small', {}, 'Next'), h('p', { class: 'big' }, v.next ? v.next.name : v.ready ? 'Collect Your Commission' : 'Close the Deal'), v.next?.of && h('p', {}, v.next.of), v.next?.who && h('p', {}, 'Waiting on ' + v.next.who), near && h('p', { class: near.date < inDays(0) ? 'late' : 'warn' }, `${near.what}: ${dealNear(near)}`),
      v.next ? btn('Done', () => dealNext(id, v.next)) : v.ready ? btn('Collected', () => dealPaid(id, true)) : btn('Close the Deal', () => dealClose(id))),
    !d.closed && btn('Bring It Up to Date', () => dealStand(), 'plain add', 'spark'),
    h('div', { class: 'parts' }, v.parts.map(stage)), !d.closed && btn('Add Something', () => dealAddItem(id), 'plain add', 'plus'), !d.closed && btn('Order of Stages', () => dealStages(id), 'plain add', 'up'),
    dealPart('pay', 'Your Commission', d.paid ? 'Collected' : v.ready ? 'Ready' : 'Not Yet Due', () => [h('ul', { class: 'rows steps_' }, dealLine('Commission Collected', d.paid, () => dealPaid(id, !d.paid))), !d.paid && pay]),
    dealPart('files', 'Files', files.length ? String(files.length) : 'None', () => [files.length > 0 && h('ul', { class: 'rows docs' }, files.map(x => dealFile(d, x))), d.folder && h('a', { class: 'link', href: 'https://drive.google.com/drive/folders/' + encodeURIComponent(d.folder), target: '_blank', rel: 'noopener' }, 'Open the Folder in Drive'), files.length < 1 && h('p', { class: 'mut' }, 'Add files with + below.'), !d.closed && files.some(dealReads) && (dealBusy.has(id) ? h('p', { class: 'reading mut' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), 'Reading…') : btn('Read with AI', () => dealReadFiles(id), 'plain add', 'spark'))]),
    log.length > 0 && dealPart('log', 'Notes', String(log.length), () => h('ul', { class: 'rows' }, log.map(x => h('li', {}, h('div', { class: 'body' }, h('b', { class: 'note_' }, x.text), h('small', {}, stamp(x.at))), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove this note', onclick: () => dealSave(id, now => ({ log: now.log.filter(y => y.at !== x.at), follow: now.follow }), 'Removed.') }, '×'))))),
    !d.closed && v.next && btn('Close This Deal', () => dealClose(id), 'plain'), !d.closed && dealComposer(id)];
}
// ---- The deal sheet ----
// A checklist in one fixed layout, which the Claude and Gemini skills write from a contract. The app reads it by itself, word for word, without AI.
// The first line is BROKER DEAL v1. A stage is in square brackets, an item has a box, and the lines under an item are its details. Changing this layout means changing the skills too.
const dealFlat = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
// Found also when other words were copied with it, or when its first line was left out. What comes after the sheet is not part of it.
const dealSheetOf = t => { t = String(t || '').replace(/\r/g, ''); const a = t.search(/^[^\n]{0,20}broker deal v1\b/im), b = /\\?\[(?:offer|due diligence|contract|conveyance|transfer|turnover)\\?\]/gi, c = (t.match(/(?:\[\s*[xX✓]?\s*\\?\]|[☐☑✅])\s*\S/g) || []).length; const from = a >= 0 ? a : c > 2 && (t.match(b) || []).length > 1 ? t.search(b) : -1; return from < 0 ? '' : t.slice(from).split(/\n\s*(?:```|[#*\s]*please check\b)/i)[0]; };
const isDealSheet = t => !!dealSheetOf(t);
function readDealSheet(d, text) {
  const v = dealLook(d), ups = [], odd = [], terms = [], seen = new Set(), list = []; let stage = -2, last = null;
  const find = (a, t) => a.findIndex(x => dealFlat(x) === dealFlat(t)), day = t => { const m = t.match(/^(\d{4})-(\d\d)-(\d\d)$/), x = m && new Date(+m[1], m[2] - 1, +m[3], 12); return x && AI.day(x) === t ? t : ''; };
  const when_ = t => { const m = t.match(/^(\d{1,2}) months? after (?:the )?deed$/i); return day(t) ? { date: t } : m && +m[1] > 0 && +m[1] <= 60 ? { date: '', months: +m[1] } : null; };
  const off = new Set(d.off || []); let here = null;
  for (const raw of dealSheetOf(text).split('\n')) {
    const t = raw.replace(/\*\*/g, '').replace(/\\([[\]|*_])/g, '$1').replace(/^(\s*(?:[-*•]\s*)?)☐/, '$1[ ]').replace(/^(\s*(?:[-*•]\s*)?)[☑✅]/, '$1[x]').trim(); if (!t || /^[^a-z0-9]*$/i.test(t) || /broker deal v1/i.test(t)) continue;
    const head = t.match(/^(?:#+\s*)?\[([^\]]{2,})\]$/), item = t.match(/^(?:[-*•]\s*)?\[\s*([xX✓]?)\s*\]\s*(.+)$/), fact = stage === -2 && t.match(/^([A-Za-z ]+):\s*(.+)$/);
    if (head) { const k = find(DEAL_STAGES, head[1]); last = null; stage = k >= 0 ? k : dealFlat(head[1]) === 'key terms' ? 9 : -1; if (stage === -1) odd.push(t); continue; }
    if (fact) {
      const key = dealFlat(fact[1]), val = fact[2].trim(), at = x => find(DEAL_STAGES, x);
      if (key === 'order') { const order = val.split('>').map(g => g.split('+').map(at)); if (JSON.stringify(dealOrder({ order })) !== JSON.stringify(order)) odd.push(t); else if (JSON.stringify(order) !== JSON.stringify(dealOrder(d))) ups.push({ do: 'order', order }); }
      else if (key === 'skip') for (const x of val.split(',')) { const k = at(x); if (k < 0) odd.push(t); else if (!dealSkips(d).includes(k) && !v.steps.some(y => y.k === k && y.on)) ups.push({ do: 'skip', stage: k }); }
      else if (key === 'now') { const s = v.steps.findIndex(y => dealFlat(y.name) === dealFlat(val) || y.key === 'cgt' && /^pay (?:cgt|withholding)/i.test(val)); if (s >= 0 || dealFlat(val) === 'end') here = s < 0 ? v.steps.length : s; else odd.push(t); }
      else if (key === 'not needed') for (const x of val.split(';')) { const y = v.steps.find(y => dealFlat(y.name) === dealFlat(x)); if (!y) odd.push(t); else if (!y.skip && !y.on) { off.add(y.key); ups.push({ do: 'off', step: y.key }); } }
      else if (key === 'deed date' && day(val)) { if (val !== d.notary) ups.push({ do: 'notarized', date: val }); }
      else if (key === 'seller tax' && /^(?:cgt|withholding)$/i.test(val)) { if (/^w/i.test(val) && !d.cwt) ups.push({ do: 'withholding' }); }
      else if (key === 'commission' && find(DEAL_PAYDAY, val) >= 0) { const n = find(DEAL_PAYDAY, val); if (n !== (d.payday || 0) && !d.paid) ups.push({ do: 'payday', when: n }); }
      else odd.push(t); continue;
    }
    if (item && stage >= 0 && stage < 9) { const [title, ...more] = item[2].split('|').map(x => x.trim()), due = more.length ? when_(more.join('|')) : {}; if (!due) odd.push(t); list.push(last = { title, stage, on: !!item[1], steps: [], done: [], date: '', ...due }); continue; }
    const line = t.replace(/^[-*•]\s*/, ''); if (stage === 9) terms.push(line); else if (last && !item) { const done = /\s*\(done\)$/i; if (done.test(line)) last.done.push(last.steps.length); last.steps.push(line.replace(done, '')); } else odd.push(t);
  }
  const names = { [dealFlat('Pay CGT at the BIR')]: 'cgt', [dealFlat('Pay Withholding Tax at the BIR')]: 'cgt' }, signed = ups.some(u => u.do === 'notarized'), gone = ups.filter(u => u.do === 'skip').map(u => u.stage);
  const past = here === null ? [] : v.steps.slice(0, here).filter(x => !x.on && !x.skip && !off.has(x.key) && !gone.includes(x.k) && !(x.key === 'notary' && signed)).map(x => x.key); if (past.length) ups.unshift({ do: 'at', step: v.steps[here]?.key || 'end', keys: past });
  for (const x of list) {
    const flat = dealFlat(x.title); if (!flat || seen.has(flat)) { odd.push(x.title); continue; } seen.add(flat);
    const dated = x.date || x.months, key = names[flat] || DEAL_PATH.flatMap(s => s[2]).find(y => dealFlat(y[1]) === flat)?.[0], step = key && v.steps.find(y => y.key === key), same = a => a.map(s => dealFlat(s.t ?? s));
    if (step) {
      const steps = x.steps.filter(t => !same(step.subs).includes(dealFlat(t))); const fresh = dated && !step.on && !(x.months ? x.months === step.months : x.date === step.due); if (steps.length || fresh) ups.push({ do: 'detail', step: key, steps, date: fresh ? x.date : '', months: fresh ? x.months : undefined });
      if (x.on && !step.on && !past.includes(key) && !(key === 'notary' && signed)) ups.push({ do: 'tick', step: key }); continue;
    }
    const kind = Object.keys(DEAL_KINDS).slice(0, -1).find(k => dealFlat(k) === flat), old = v.items.find(y => dealFlat(y.title) === flat);
    if (old) {
      const ticks = new Set([...old.steps.filter(s => s.at).map(s => dealFlat(s.t)), ...x.done.map(i => dealFlat(x.steps[i]))]), done = x.steps.flatMap((t, i) => ticks.has(dealFlat(t)) ? [i] : []);
      if (x.steps.length && (same(old.steps).join('|') !== same(x.steps).join('|') || done.length !== old.steps.filter(s => s.at).length) || dated && !(x.months ? x.months === old.months : x.date === dealDue(d, old))) { if (!dealSettled(old)) ups.push({ do: 'steps', item: old.id, steps: x.steps, done, date: x.date, months: x.months }); }
      if (x.on && !dealSettled(old)) ups.push({ do: 'settled', item: old.id });
    } else ups.push({ do: 'settle', kind: kind || 'Something Else', title: kind ? '' : caps(x.title), stage: x.stage, steps: x.steps, done: x.on ? x.steps.map((_, i) => i) : x.done, on: x.on, date: x.date, months: x.months });
  }
  const had = new Set((d.log || []).flatMap(x => x.text.split('\n'))), fresh = terms.filter(t => !had.has(t)); if (fresh.length) ups.push({ do: 'terms', list: fresh });
  return { updates: ups, ask: [], odd, items: list.length, whole: stage === 9, by: odd.length ? `${plural(odd.length, 'line')} could not be read: ${odd.slice(0, 5).join('; ')}` : 'Read as written, without AI.' };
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
  const docs = (Data.get(id).docs || []).filter(dealReads); if (!ids && docs.length < 2) ids = docs.map(x => x.id); if (ids) return dealRead(docs.filter(x => ids.includes(x.id)));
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
  const write = t => { box.value = t; dealWords.set(id, t); tell(); }, tell = () => { const none = !box.value.trim(); keep.disabled = read.disabled = none || busy; paste.hidden = !none || busy || !navigator.clipboard?.readText; read.hidden = !paste.hidden; read.setAttribute('aria-label', busy ? 'Reading your update' : 'Read with AI'); read.replaceChildren(busy ? h('i', { class: 'spin', 'aria-hidden': 'true' }) : ic('spark')); };
  const note = text => now => ({ log: [...(now.log || []), { at: Date.now(), text }] }), lines = told => told.map(x => `${x.q}${/\?$/.test(x.q) ? '' : ':'} ${x.a}`);
  const ask = async (text, told, last, files) => { const d = Data.get(id);
    if (files) { const o = await AI.sheet(files, aiKey, { ...d, look: dealLook(d) }, told.map(x => ({ q: x.q, a: dealHide(d, x.a) })), last); return { ...o, by: readBy(AI.best) + (o.odd.length ? ' ' + o.by : '') }; }
    const want = modelNow(true), o = await AI.deal(dealHide(d, text), aiKey, want.id, { ...d, look: dealLook(d) }, told.map(x => ({ q: x.q, a: dealHide(d, x.a) })), last); return { ...o, by: readBy(want) }; };
  // Two rounds of questions at most. After that it works with what it knows.
  const show = (text, o, told = [], round = 1, files, from, pasted) => {
    const end = () => dealSuggest(id, o.updates, o.by, () => { if (box.value.trim() === (pasted || text)) write(''); }, on => note([from ? 'From ' + from : text, ...on.flatMap(u => u.list || []), ...lines(told)].filter(Boolean).join('\n')), !!o.items);
    return o.ask.length && round < 3 ? dealAsk(o.ask.length > 1 ? 'A Few Questions' : 'One Question', o.ask, async more => { const all = [...told, ...more], next = await ask(text, all, round === 2, files); if ($('sheet').open) show(text, next, all, round + 1, files, from, pasted); }, end) : end();
  };
  const sheetIn = text => { const o = readDealSheet(Data.get(id), text); show('', o.whole ? o : { ...o, by: 'There are no Key Terms, so the end may have been cut off. ' + o.by }, [], 1, [], 'the deal sheet', text); };
  dealRead = async docs => {
    if (!docs.length || dealBusy.has(id)) return;
    if (docs.length === 1 && DEAL_TEXT.includes(dealExt(docs[0].name))) try { const text = await (await Data.original(docs[0])).text(); if (isDealSheet(text)) return show('', readDealSheet(Data.get(id), text), [], 1, [], docs[0].name); } catch {}
    if (!aiKey) return go('ai'); dealBusy.add(id); dealOpened.set('files', true); render();
    try { const files = await dealParts(Data.get(id), docs), o = await ask('', [], false, files); dealBusy.delete(id); render(); show('', o, [], 1, files, and(docs.map(x => x.name))); } catch (e) { dealBusy.delete(id); render(); toast(e.message + '. The file is still on the deal.', 'Try Again', () => dealReadFiles(id, docs.map(x => x.id))); }
  };
  // A phone keyboard can cut a long paste. This takes the whole text from the clipboard, and a deal sheet opens right away.
  const paste = h('button', { type: 'button', class: 'model', onclick: async () => { let text = ''; try { text = (await navigator.clipboard.readText()).trim(); } catch { box.focus(); return toast('Allow Broker Butler to see the clipboard, then tap Paste again.'); } if (!text) return toast('Nothing is copied yet.'); write(text); if (isDealSheet(text)) sheetIn(text); else box.focus(); } }, 'Paste');
  const keep = h('button', { type: 'button', class: 'round go dark', 'aria-label': 'Save as a Note', onclick: async () => { const text = box.value.trim(); if (!text) return; box.blur(); if (isDealSheet(text)) return sheetIn(text); write(''); await dealSave(id, note(text), 'Note saved.'); } }, ic('go'));
  const read = arrowButton(async () => {
    const text = box.value.trim(); if (!text || busy) return; if (isDealSheet(text)) { box.blur(); return sheetIn(text); } if (!aiKey) return go('ai'); busy = true; tell(); box.blur();
    // A long paste is read like a contract. If it turns out to be a long update, it is read as one.
    let paper = text.length > 800 && [{ text: dealHide(Data.get(id), text) }];
    try { const o = await (paper ? ask('', [], false, paper).catch(e => { if (!/checklist items/.test(e.message)) throw e; paper = null; return ask(text, []); }) : ask(text, [])); busy = false; tell(); show(paper ? '' : text, o, [], 1, paper || undefined, paper ? 'what you pasted' : '', text); } catch (e) { toast(e.message + '. Your words are still here.', 'Try Again', () => read.click()); }
    busy = false; tell();
  });
  const models = modelPicker(null, true), add = adder('deal-files', 'Add files', async f => {
    const kept = []; for (let x of f.filter(x => x.size && x.size <= MAX)) { if (!x.type) x = new File([x], x.name, { type: DEAL_TEXT.includes(dealExt(x.name)) ? 'text/plain' : dealExt(x.name) === 'pdf' ? 'application/pdf' : 'application/octet-stream' }); try { kept.push(await Store.addPhoto(x, kept.length)); } catch {} }
    if (kept.length) { dealOpened.set('files', true); await Data.attach(Data.get(id), kept.map(x => ({ ...x, kind: '' })), 'docs'); render(); }
    // A deal sheet needs no AI, so it opens right away.
    for (const x of kept) if (DEAL_TEXT.includes(dealExt(x.name)) && isDealSheet(await new Blob([x.data]).text())) return dealRead([x]);
    toast(kept.length < f.length ? plural(f.length - kept.length, 'file') + ' could not be added. Files under 30 MB work.' : 'Added. Saving to Drive in the background.', ...(aiKey && kept.some(dealReads) ? ['Read with AI', () => dealRead(kept.filter(dealReads))] : []));
  }, '', true); models.hidden = !aiKey; tell();
  dealBox = { id, el: h('div', { class: 'dock' }, h('div', { class: 'composer note' }, box, h('div', { class: 'tools' }, add, models, h('i', { class: 'gap' }), paste, read, keep))) }; return dealBox.el;
}
function dealDescribe(d, u, deed) {
  const v = dealLook(d), x = u.item && v.items.find(i => i.id === u.item), day_ = u.date || u.months && deed && dealMonths(deed, u.months), by = [day_ && dayText(day_), u.months && `${plural(u.months, 'month')} after the deed`].filter(Boolean).join(', '), more = () => [by, ...(u.steps || [])].filter(Boolean).join('\n');
  return { at: () => [u.step === 'end' ? 'All Steps Done' : 'Now At: ' + v.steps.find(s => s.key === u.step).name, u.keys.length > 1 ? `${u.keys.length} earlier steps marked done` : 'Done: ' + v.steps.find(s => s.key === u.keys[0]).name], untick: () => ['Not Done: ' + v.steps.find(s => s.key === u.step).name, ''],
    off: () => ['Not Needed: ' + v.steps.find(s => s.key === u.step).name, ''], past: () => [`Mark ${plural(u.list.length, 'Item')} in Finished Stages as Done`, u.list.map(x => x.title || x.kind).join('\n')], order: () => ['Order of Stages', u.order.map(g => g.map(k => DEAL_STAGES[k]).join(' + ')).join('\n')], skip: () => [u.stage === 1 ? 'No Contract, Straight to the Deed' : 'Skip ' + DEAL_STAGES[u.stage], ''], payday: () => ['Commission Due', DEAL_PAYDAY[u.when]], withholding: () => ['Seller Pays Withholding Tax', 'In place of CGT'],
    tick: () => ['Done: ' + v.steps.find(s => s.key === u.step).name, ''], notarized: () => ['Deed Signed and Notarized', dayText(u.date)], offer: () => [`${u.by === 'Buyer' ? 'Offer' : 'Counteroffer'} ${short(u.amount)}`, 'From the ' + u.by], settle: () => [u.title || u.kind, [by, ...dealItemOf(u, 1).steps.map(s => s.t + (s.at ? ' (done)' : ''))].filter(Boolean).join('\n')], detail: () => [v.steps.find(s => s.key === u.step).name, more()],
    settled: () => [u.step === undefined ? 'Settled: ' + x.title : 'Done: ' + x.steps[u.step].t, u.step === undefined ? '' : x.title], date: () => [u.what, by], steps: () => [x.title, more()], waiting: () => ['Waiting on ' + u.on, ''], collected: () => ['Commission Collected', ''], terms: () => ['Save the Key Terms in Notes', u.list.join('\n')] }[u.do]();
}
const dealItemOf = (u, at) => { const x = { ...dealNewItem(u.kind, u.title), before: u.stage, due: u.date || '', months: u.months, ...(u.on ? { at } : {}) }; if (u.steps.length) x.steps = u.steps.map(t => ({ t, at: 0 })); return { ...x, steps: x.steps.map((s, i) => u.done.includes(i) ? { ...s, at } : s) }; };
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
const dealApply = ups => now => { const at = Date.now(), o = {}, get = k => k === 'items' ? o.items ?? dealItems(now) : o[k] ?? now[k];
  for (const u of ups) {
    if (u.do === 'tick') o.ticks = { ...get('ticks'), [u.step]: at };
    if (u.do === 'at') o.ticks = { ...get('ticks'), ...Object.fromEntries(u.keys.map(k => [k, at])) };
    if (u.do === 'untick') { o.ticks = { ...get('ticks'), [u.step]: 0 }; if (u.step === 'notary') o.notary = undefined; }
    if (u.do === 'skip') { o.skips = [...(o.skips || dealSkips(now)), u.stage]; o.skip = undefined; }
    if (u.do === 'order') o.order = u.order;
    if (u.do === 'off') o.off = [...(get('off') || []), u.step];
    if (u.do === 'payday') o.payday = u.when;
    if (u.do === 'withholding') o.cwt = true;
    if (u.do === 'notarized') { o.notary = u.date; o.ticks = { ...get('ticks'), notary: at }; }
    if (u.do === 'offer') { o.offers = [...(get('offers') || []), { by: u.by, amount: u.amount, at: at + (get('offers')?.length || 0) }]; o.ticks = { ...get('ticks'), offer: get('ticks')?.offer || at }; }
    if (u.do === 'steps') o.items = get('items').map(x => x.id === u.item ? { ...x, at: 0, steps: u.steps.length ? u.steps.map((t, i) => ({ t, at: u.done.includes(i) ? at : 0 })) : x.steps, ...(u.date || u.months ? { due: u.date, months: u.months } : {}) } : x);
    if (u.do === 'detail') { const was = get('details')?.[u.step] || { steps: [] }; o.details = { ...get('details'), [u.step]: { ...was, steps: [...was.steps, ...u.steps.filter(t => !was.steps.some(s => s.t === t)).map(t => ({ t, at: 0 }))], ...(u.date || u.months ? { due: u.date, months: u.months } : {}) } }; }
    if (u.do === 'settle') o.items = [...get('items'), dealItemOf(u, at)];
    if (u.do === 'settled') o.items = get('items').map(x => x.id === u.item ? { ...x, at: u.step === undefined ? at : x.at, steps: x.steps.map((s, i) => u.step === undefined || u.step === i ? { ...s, at: s.at || at } : s) } : x);
    if (u.do === 'date') o.items = [...get('items'), dealItemOf({ ...u, kind: 'Something Else', title: u.what, steps: [], done: [] }, at)];
    if (u.do === 'collected') o.paid = at;
  }
  if (o.items) o.dates = [];
  const wait = ups.find(u => u.do === 'waiting'), next = wait && dealLook({ ...now, ...o }).next; if (next) o.waiting = { step: next.key, on: wait.on };
  return o; };
function dealSuggest(id, ups, by, done, note, sheetRead) {
  const d = Data.get(id); if (!d) return; if (!ups.length) { closeSheet(); return toast('No change to the deal was found.', 'Save as a Note', async () => { done(); await dealSave(id, note([]), 'Note saved.'); }); }
  // New items under a stage this deal is already past were most likely done too. One tick decides for all of them.
  const after = dealLook({ ...d, ...dealApply(ups)(d) }), now_ = after.step ? after.parts.findIndex(x => x.ks.includes(after.step.k)) : after.parts.length, old = ups.filter(u => sheetRead && u.do === 'settle' && !u.on && u.stage !== 4 && after.parts.findIndex(x => x.ks.includes(u.stage)) < now_); if (old.length) ups = [{ do: 'past', list: old }, ...ups];
  const rows = ups.map(u => [u, h('input', { type: 'checkbox', checked: true })]), deed = ups.find(u => u.do === 'notarized')?.date || d.notary;
  // A long list, as from a contract, is grouped under the same headers as the deal.
  const row = ([u, c]) => { const [a, b] = dealDescribe(d, u, deed); return h('li', {}, h('label', { class: 'check tall' }, c, h('span', {}, h('b', {}, a), b && h('small', {}, b)))); }, where = ([u]) => u.do === 'skip' ? -1 : u.stage ?? (u.do === 'detail' ? dealLook(d).steps.find(s => s.key === u.step).k : -1), groups = rows.length < 7 ? [[-1, rows]] : [-1, ...dealOrder(d).flat()].map(k => [k, rows.filter(r => where(r) === k)]).filter(g => g[1].length);
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Is This Right?'), groups.map(([k, a]) => [k >= 0 && h('h3', {}, DEAL_STAGES[k]), h('ul', { class: 'rows' }, a.map(row))]), h('p', { class: 'mut by' }, by),
    btn('Save', async () => { let on = rows.filter(r => r[1].checked).map(r => r[0]); const past = on.find(u => u.do === 'past'); if (past) on = on.filter(u => u !== past).map(u => past.list.includes(u) ? { ...u, on: true, done: u.steps.length ? u.steps.map((_, i) => i) : dealNewItem(u.kind).steps.map((_, i) => i) } : u); closeSheet(); done(); for (const r of rows) if (on.includes(r[0]) && where(r) >= 0 && after.parts.findIndex(x => x.ks.includes(where(r))) >= now_) dealOpenAt(id, where(r));  await dealSave(id, now => ({ ...dealApply(on)(now), ...note(on)(now) }), on.length ? plural(on.length, 'update') + ' saved.' : 'Saved as a note.'); }), btn('Cancel', closeSheet, 'plain'));
}
