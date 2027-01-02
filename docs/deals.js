// Transactions: a deal from the first offer to the turnover. Loaded before app.js, and uses its building blocks.
// A record of its own kind, "deal". Inside the app the word "DEALS" already means for sale or for rent, so names here start with "deal".
// A deal is built around its payments. Each payment is a step, with what has to happen before it, and the payment itself last. The transfer of title runs beside them.
// This is only the starting list: once a deal has it, every payment, step, item and paper in it can be changed.
// Each item: a short key that never changes, the words, who does it, and the papers or details to tick.
const DEAL_DECS = ['Tax Declaration, Land (Certified Copy)', 'Tax Declaration, Improvement, or Certificate of No Improvement'], DEAL_CORP = 'Secretary’s Certificate and Corporate Papers, If a Corporation', DEAL_SPA = 'SPA, If Someone Signs or Files for Them', DEAL_FORMS = ['BIR 1706 and Proof of Payment (CGT)', 'BIR 2000-OT and Proof of Payment (DST)'];
const DEAL_PLAN = [
  ['down', 'Down Payment', [['offer', 'Offer Made', 'Buyer'], ['accept', 'Seller Accepts the Offer', 'Seller'], ['ctitle', 'Check the Title at the Registry of Deeds', 'Me'], ['ctax', 'Check Unpaid Taxes and Dues', 'Me'], ['cauth', 'Check the Seller’s Papers and Authority', 'Me'], ['terms', 'Settle the Terms', 'Buyer + Seller'], ['cdraft', 'Contract Drafted and Reviewed', 'Lawyer'], ['csign', 'Contract Signed', 'Buyer + Seller'], ['down', 'Down Payment Paid', 'Buyer']]],
  ['full', 'Full Payment', [['ddraft', 'Deed Drafted and Reviewed', 'Lawyer'], ['notary', 'Deed Signed and Notarized', 'Buyer + Seller'], ['full', 'Full Payment Paid', 'Buyer']]],
  ['bir', 'BIR and eCAR', [
    ['bircol', 'Scan and Collate the BIR Requirements', 'Me', ['Notarized Deed, Original and Copies', 'Title (Certified Copy)', ...DEAL_DECS, 'TINs of the Buyer and Seller (BIR 1904 If None)', 'Acknowledgment Receipt', DEAL_CORP, DEAL_SPA]],
    ['onett', 'Get the Signed ONETT Computation', 'Me', [], 'Sometimes skipped'],
    ['ebir', 'File the Tax Forms in eBIR', 'Me', ['Print the Forms', 'Print the Confirmations']],
    ['dst', 'Pay DST at the Bank', 'Buyer', ['Scan the Receipt']], ['cgt', 'Pay CGT at the Bank', 'Seller', ['Scan the Receipt']],
    ['birsub', 'Submit to the BIR', 'Me', [...DEAL_FORMS, 'BIR 0605 and Proof of Payment (Certification Fee)', 'Signed ONETT Computation']], ['ecar', 'Get the eCAR', 'BIR']]],
  ['ttax', 'Transfer Tax', [
    ['clr', 'Get the Tax Clearance', 'Me', ['Latest Property Tax Receipt', DEAL_SPA], 'Some cities give it only after the deed'],
    ['ttcol', 'Collate the City Hall Requirements', 'Me', ['Deed With BIR Stamp', 'eCAR', 'Tax Clearance', ...DEAL_DECS, 'Title', DEAL_CORP, 'Cedula, If the City Asks']],
    ['ttax', 'Pay Transfer Tax at City Hall', 'Buyer', ['Scan the Receipt']]]],
  ['rd', 'New Title', [
    ['rdcol', 'Collate the Registry of Deeds Requirements', 'Me', ['Deed With BIR and Transfer Tax Stamps', 'Owner’s Duplicate Title', 'eCAR', ...DEAL_FORMS, 'Tax Clearance', 'Transfer Tax Receipt', ...DEAL_DECS, 'IDs of the Buyer and Seller', DEAL_CORP]],
    ['rdsub', 'Submit to the Registry of Deeds', 'Me'], ['rd', 'Get the New Title', 'Registry of Deeds']]],
  ['td', 'New Tax Declarations', [
    ['tdcol', 'Scan and Collate the Assessor’s Requirements', 'Me', ['New Title (Certified Copy)', 'Deed With BIR and Transfer Tax Stamps', 'eCAR', 'Tax Clearance', 'Transfer Tax Receipt (Certified Copy)', 'Latest Property Tax Receipt', 'IDs of the Buyer and Representative', DEAL_CORP, DEAL_SPA, 'Picture of the Property', 'Sketch Map of the Property', 'Subdivision Plan, If Segregated']],
    ['tdsub', 'Submit to the City Assessor', 'Me'], ['tdsee', 'Ocular Inspection', 'City Assessor', [], 'Arrange access with whoever lives there'], ['tdneg', 'Negotiate the Assessment, If Needed', 'Me'], ['td', 'Get the New Tax Declarations', 'City Assessor']]],
  ['over', 'Turnover', [['move', 'Turn Over the Property', 'Seller']]],
];
// What a deal may still have to settle, the step it belongs to, and how it usually goes.
const DEAL_KINDS = {
  'Unpaid Property Tax': ['down', 'Seller', ['Get the Amount Due From the City', 'Agree Who Pays', 'Paid, Receipt Kept']],
  'Annotation on Title': ['down', 'Seller', ['Read What the Annotation Says', 'Get the Papers to Cancel It', 'Cancelled at the Registry of Deeds']],
  'EJS': ['down', 'Seller', ['List All Heirs', 'All Heirs Sign the EJS', 'Publish Once a Week for 3 Weeks', 'Pay Estate Tax and Get Its eCAR']],
  'Tenant or Occupant': ['over', 'Seller', ['Agree on a Move-Out Date', 'Property Is Empty']],
  'Retention': ['over', 'Buyer', ['Conditions Are Met', 'Buyer Releases the Balance']],
};
// The steps an older version had, and the items in each.
const DEAL_OLD = { offer: ['offer', 'accept'], dd: ['ctitle', 'ctax', 'cauth'], contract: ['terms', 'cdraft', 'csign', 'down'], deed: ['ddraft', 'notary', 'full', 'fee'], turnover: ['move'] }, DEAL_PAYS = { down: 'Down Payment', full: 'Full Payment', hold: 'Release of Retention' };
const DEAL_WHO = ['Me', 'Buyer', 'Seller', 'Buyer’s Broker', 'Seller’s Broker'], DEAL_TRANSFER = ['bir', 'ttax', 'rd', 'td'], DEAL_WAIT = 2, DEAL_CWT = ['Pay CGT at the Bank', 'Pay Withholding Tax at the Bank'];
const dealOpen = d => !d.closed, dealFlat = t => String(t).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim(), dealCopy = x => JSON.parse(JSON.stringify(x));
const dealItem = (title, o = {}) => ({ id: crypto.randomUUID(), title, who: 'Me', subs: [], at: 0, ...o }), dealSubs = a => (a || []).map(t => ({ t, at: 0 }));
const dealKind = k => dealItem(k, { who: DEAL_KINDS[k][1], subs: dealSubs(DEAL_KINDS[k][2]) });
// The starting list, with the steps you saved as your own.
const dealBase = () => DEAL_PLAN.map(([id, name, items]) => ({ id, name, ...(DEAL_PAYS[id] ? { pay: id } : {}), items: items.map(([id, title, who, subs, note]) => ({ id, title, who, subs: dealSubs(subs), note: note || '', at: 0 })) }));
function dealStart_() {
  const own = (Data.get('deal-standard')?.steps || []).filter(o => !DEAL_OLD[o.id]), base = dealBase(), mine = new Set(own.flatMap(s => s.items.map(x => x.id)));
  return dealCopy([...base.map(s => own.find(o => o.id === s.id) || { ...s, items: s.items.filter(x => !mine.has(x.id)) }), ...own.filter(o => !base.some(s => s.id === o.id))]);
}
const dealTaxName = (plan, cwt) => plan.map(s => ({ ...s, items: s.items.map(x => x.title === DEAL_CWT[cwt ? 0 : 1] ? { ...x, title: DEAL_CWT[cwt ? 1 : 0] } : x) }));
// A deal saved by an older version had fixed steps in stages. It is read into the same list, with every tick, date and detail in its place.
function dealFromOld(d) {
  const ticks = d.ticks || {}, off = d.off || [], skips = d.skips || (d.skip ? [1] : []), more = d.details || {}, old = [['offer'], ['contract'], ['deed'], DEAL_TRANSFER, ['turnover'], ['dd']];
  const now = dealBase(), all_ = [...now.flatMap(s => s.items), { id: 'fee', title: 'Fee', who: 'Me', subs: [], note: '' }].map(x => ({ ...x, at: ticks[x.id] || 0 })), base = [...Object.keys(DEAL_OLD).slice(0, 4), ...DEAL_TRANSFER, 'turnover'].map(id => ({ id, name: now.find(s => s.id === id)?.name || id, items: (DEAL_OLD[id] || now.find(s => s.id === id).items.map(x => x.id)).map(k => all_.find(x => x.id === k)) }));
  const at = id => ticks[id] || 0, past = { bircol: ['dst', 'cgt', 'ecar'], onett: ['dst', 'cgt', 'ecar'], ebir: ['dst', 'cgt', 'ecar'], birsub: ['ecar'], clr: ['ttax'], ttcol: ['ttax'], rdcol: ['rd'], rdsub: ['rd'], tdcol: ['td'], tdsub: ['td'], tdsee: ['td'], tdneg: ['td'] }, all = Object.keys(ticks).filter(k => ticks[k]), later = base.flatMap(s => s.items.map(x => x.id));
  for (const s of base) for (const x of s.items) {
    if (past[x.id]) { const last = later.indexOf(past[x.id].at(-1)); x.at = past[x.id].map(at).find(Boolean) || all.filter(k => DEAL_TRANSFER.some(t => base.find(b => b.id === t).items.some(y => y.id === k)) && later.indexOf(k) > last).map(at)[0] || 0; }
    if (x.id === 'fee') x.at = d.paid || 0;
    const m = more[x.id]; if (m) { const had = new Set((m.steps || []).map(y => dealFlat(y.t))); x.subs = [...dealCopy(m.steps || []), ...x.subs.filter(y => !had.has(dealFlat(y.t)))]; if (m.due) x.due = m.due; if (m.months) x.months = m.months; }
    if (d.waiting?.step === x.id) { x.who = /^(?:you|me)\b/i.test(d.waiting.on) ? 'Me' : caps(d.waiting.on.replace(/^the /i, '')).slice(0, 40); }
  }
  const items = [...(d.items || []).map(x => x.steps.length === 1 && x.steps[0].t === 'Settled' ? { ...x, steps: [], at: x.steps[0].at } : x), ...(d.dates || []).map(x => ({ id: x.id, title: x.what, before: 4, steps: [], due: x.date, at: x.at }))];
  const open = DEAL_TRANSFER.find(t => base.find(s => s.id === t).items.some(x => !x.at)) || 'td';
  for (const x of items) { const to = x.before === 3 ? open : (old[x.before] || ['turnover'])[0], subs = dealCopy(x.steps || []); base.find(s => s.id === to).items.push({ id: x.id, title: x.title, who: DEAL_KINDS[x.kind]?.[1] || 'Me', subs, note: '', at: subs.length ? subs.every(y => y.at) ? subs.at(-1).at : 0 : x.at || 0, ...(x.due ? { due: x.due } : {}), ...(x.months ? { months: x.months } : {}) }); }
  const turn = base.find(s => s.id === 'turnover'); if (turn.items.length > 1) turn.items.shift();
  if (d.payday) { const fee = base[3].items.pop(); base.find(s => s.id === [0, 'turnover', 'td', 'bir'][d.payday]).items.push(fee); }
  const order = Array.isArray(d.order) ? d.order.flat() : [], ids = order.length === 6 ? order.flatMap(k => old[k] || []) : base.map(s => s.id);
  const plan = ids.map(id => base.find(s => s.id === id)).filter(Boolean).map(s => ({ ...s, items: s.items.filter(x => !off.includes(x.id)) })).filter(s => !(s.id === 'dd' && !(d.v > 1) && !s.items.some(x => x.at || !['ctitle', 'ctax', 'cauth'].includes(x.id))) && !(skips.some(k => (old[k] || []).includes(s.id)) && !s.items.some(x => items.some(y => y.id === x.id))));
  return dealTaxName(plan, d.cwt);
}
// A plan from an older version is put under its payments. What was before the down payment goes there, what was on the deed goes to the full payment, and a retention becomes a payment of its own.
function dealPays(plan) {
  if (!plan.some(s => DEAL_OLD[s.id])) return plan; const got = (...ids) => plan.filter(s => ids.includes(s.id)).flatMap(s => s.items), out = [], hold = x => dealFlat(x.title) === 'retention', tenant = x => dealFlat(x.title) === 'tenant or occupant', kept = a => a.filter(x => x.id !== 'fee' && !hold(x));
  const pay = (id, items) => { const x = items.find(x => x.id === id); return { id, name: DEAL_PAYS[id], ...(x ? { pay: id } : {}), items: x ? [...items.filter(y => y !== x), { ...x, title: DEAL_PAYS[id] + ' Paid' }] : items }; };
  const before = kept(got('offer', 'dd', 'contract')), deed = kept(got('deed')), late = plan.filter(s => DEAL_TRANSFER.includes(s.id)).flatMap(s => s.items).filter(tenant), kept_ = plan.flatMap(s => s.items).find(hold), over = [...kept(got('turnover')), ...late], first = before.some(x => x.id === 'down') ? [] : before;
  if (before.length > first.length) out.push(pay('down', before)); if (first.length + deed.length) out.push(pay('full', [...first, ...deed]));
  out.push(...plan.filter(s => !DEAL_OLD[s.id]).map(s => ({ ...s, items: s.items.filter(x => x.id !== 'fee' && !late.includes(x) && !hold(x)) })));
  if (kept_) out.push(dealHold(over, kept_)); else if (over.length) out.push({ id: 'over', name: 'Turnover', items: over }); return out;
}
// The retention is paid after the turnover, so what the turnover needs comes before it.
const dealHold = (items, x) => ({ id: 'hold', name: DEAL_PAYS.hold, pay: x.id, items: [...items, { ...x, title: 'Retention Released' }] });
const dealPlan = d => dealPays(d.plan || dealFromOld(d));
// The broker's fee can come in parts, each on its own condition: a payment, a part of the transfer, or your own words.
const DEAL_FEE_ON = { full: 'Full Payment', ecar: 'eCAR Is Out', rd: 'New Title Is Out', td: 'Full Transfer Is Done' };
function dealFees(d) {
  if (d.fees) return d.fees; const x = (d.plan || []).flatMap(s => s.items).find(x => x.id === 'fee'), on = ['full', 'hold', 'td', 'ecar'][d.payday || 0];
  return [{ id: 'fee', on, amount: '', note: x?.note || '', at: x?.at || d.paid || 0 }];
}
// What a release waits for, in words, and if it has happened.
function dealFeeOn(d, f, v) {
  const s = v.steps.find(s => s.id === f.on || f.on === 'hold' && s.id === 'over'), x = s ? s.items.find(x => x.id === s.pay) : v.items.find(x => x.id === f.on); if (f.on === 'own') return { name: f.cond || 'Own Condition', ready: !!f.due && f.due <= inDays(0) };
  return { name: s ? s.name : DEAL_FEE_ON[f.on] || x?.title || 'Full Payment', ready: !!f.due && f.due <= inDays(0) || (x ? !!x.at : !!s?.items.length && !s.left.length) };
}
const dealMonths = (iso, n) => { const [y, m, d] = iso.split('-').map(Number), last = new Date(y, m + n, 0).getDate(); return AI.day(new Date(y, m - 1 + n, Math.min(d, last), 12)); };
// Dates that come from the deed. DST: the 5th of the next month. CGT: 30 days. Withholding tax: the 10th of the next month. Transfer tax: 60 days. The assessor has to know within 60 days of the new title.
function dealRule(d, id) {
  const from = id === 'tdsub' ? d.titled : ['dst', 'cgt', 'ttax'].includes(id) && d.notary; if (!from) return '';
  const [y, m, n] = from.split('-').map(Number), on = (...a) => AI.day(new Date(...a, 12)); return id === 'dst' ? on(y, m, 5) : id === 'cgt' ? d.cwt ? on(y, m, 10) : on(y, m - 1, n + 30) : on(y, m - 1, n + 60);
}
// A date you chose wins. Without one, it is counted from the deed or the title.
const dealDate = (d, x) => x.due || (x.months ? d.notary ? dealMonths(d.notary, x.months) : '' : x.due === undefined ? dealRule(d, x.id) : '');
// Everything a screen needs to know about a deal. Now is the first payment or step with something open. The transfer starts with the notarized deed, or with its first tick, and never holds a payment back.
function dealLook(d) {
  const steps = dealPlan(d).map(s => { const items = s.items.map(x => ({ ...x, step: s.id, pay: !!s.pay && s.pay === x.id, date: dealDate(d, x), by: x.was ? dealDate(d, { ...x, due: x.was.due, months: x.was.months }) : '', months: x.was ? x.was.months : x.months })); return { ...s, moves: DEAL_TRANSFER.includes(s.id), items, left: items.filter(x => !x.at) }; }), items = steps.flatMap(s => s.items), dates = items.filter(x => !x.at && x.date).sort((a, b) => a.date.localeCompare(b.date));
  const now = steps.find(s => !s.moves && s.left.length), trans = steps.find(s => s.moves && s.left.length), started = !!d.notary || items.some(x => x.at && (x.id === 'notary' || steps.find(s => s.id === x.step).moves)) || !now, moves = [started && trans?.left[0], now?.left[0]].filter(Boolean), v = { steps, items, now, trans, started, moves, next: moves.find(x => x.who.split(' + ').includes('Me')) || moves[0], dates, done: items.filter(x => x.at).length, total: items.length };
  v.fees = dealFees(d).map(f => ({ ...f, ...dealFeeOn(d, f, v) })); return v;
}
// What is done once the deal is at an item. The transfer and the later payments run side by side, so one never finishes the other.
function dealPast(v, x) { if (!x) return v.items; const at = v.items.indexOf(x), side = s => v.steps.find(y => y.id === s).moves; return v.items.slice(0, at).filter(y => side(y.step) === side(x.step) || ['down', 'full'].includes(y.step) && x.step !== 'down'); }
// The amount of a payment: the one you set, or the only amount in its details.
const dealMoney = x => { if (x?.amount) return x.amount; const a = new Set((x?.subs || []).flatMap(s => s.t.match(/₱ ?\d[\d,.]*\d ?[MK]?\b|₱ ?\d+ ?[MK]?\b/g) || []).map(t => Parse.amount(t.replace(/[₱ ]/g, ''))).filter(Boolean)); return a.size === 1 ? [...a][0] : 0; };
const dealName = d => d.title || 'Deal', dealPrice = d => d.offers?.length ? d.offers[d.offers.length - 1] : null;
const dealWho = d => [personName(d.person) && 'Buyer: ' + personName(d.person), !d.person && d.broker && personName(d.broker) + '’s Buyer', personName(d.seller) && 'Seller: ' + personName(d.seller)].filter(Boolean).join(', ');
const dealNear = x => (x.date < inDays(0) ? 'Late' : dayText(x.date)) + (x.time ? ', ' + clock(x.time) : ''), dealCity = d => d.city || (d.listing && Data.any(d.listing)?.city) || '', dealCityNote = (d, step) => Data.get('deal-standard')?.cities?.[dealFlat(dealCity(d)) + '/' + step] || '';

// Every change brings the deal back in two days, and can be undone.
async function dealSave(id, fn, say, more = []) {
  const was = Data.get(id); if (!was) return; let patch = {};
  await Data.save({ id }, now => patch = { follow: inDays(DEAL_WAIT), ...fn(now) });
  if (say) toast(say, ...more, 'Undo', async () => { await Data.save({ id, ...Object.fromEntries(Object.keys(patch).map(k => [k, was[k]])) }); render(); dealFresh(); });
  render(); dealFresh();
}
const dealPut = (id, fn, say, also) => dealSave(id, now => ({ plan: fn(dealCopy(dealPlan(now))), fees: dealFees(now), ...(also && also(now)) }), say);
const dealFeePut = (id, fn, say) => dealPut(id, plan => plan, say, now => ({ fees: fn(dealCopy(dealFees(now))) }));
// A new item goes before the payment of its step.
const dealInto = (s, x) => { const i = s.pay ? s.items.findIndex(y => y.id === s.pay) : -1, items = [...s.items]; items.splice(i < 0 ? items.length : i, 0, x); return { ...s, items }; };
const dealSwap = (plan, item, fn) => plan.map(s => ({ ...s, items: s.items.map(x => x.id === item ? fn(x) : x) }));
const dealStandard = fn => Data.save({ id: 'deal-standard', kind: 'plan' }, fn);
function dealTick(id, item, on = true) {
  const x = dealLook(Data.get(id)).items.find(y => y.id === item); if (!x) return;
  if (on && item === 'notary') return dealDay(id, 'notary', 'When Was the Deed Notarized?', 'Dates filled in.'); if (on && item === 'rd') return dealDay(id, 'rd', 'What Is the Date on the New Title?', 'Date filled in.');
  return dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, at: on ? Date.now() : 0, snooze: undefined })), (on ? 'Done: ' : 'Not done: ') + x.title + '.');
}
// The day of the deed fills in the tax dates. The day of the new title fills in the assessor's.
function dealDay(id, item, title, say) {
  const field_ = item === 'rd' ? 'titled' : 'notary', d = Data.get(id), save = date => { closeSheet(); return dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, at: y.at || Date.now() })), date ? say : 'Done.', () => ({ [field_]: date || undefined })); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, title), monthPick(d[field_] || inDays(0), save), btn('I Don’t Know Yet', () => save(d[field_] || ''), 'soft'), btn('Cancel', closeSheet, 'plain'));
}
// When the last paper is ticked, the item is done too.
function dealSub(id, item, i) {
  const x = dealLook(Data.get(id)).items.find(y => y.id === item), on = !x.subs[i].at, last = on && !x.at && x.subs.length > 1 && x.subs.every((s, n) => n === i || s.at) && !['notary', 'rd'].includes(item);
  return dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, at: last ? Date.now() : y.at, subs: y.subs.map((s, n) => n === i ? { ...s, at: on ? Date.now() : 0 } : s) })), last ? 'Done: ' + x.title + '.' : '');
}
function dealOffer(id) {
  let by = dealPrice(Data.get(id))?.by === 'Buyer' ? 'Seller' : 'Buyer'; const amount = h('input', { type: 'text', inputmode: 'text', autocomplete: 'off', placeholder: '90M' });
  const chips = h('div', { class: 'chips wrap' }), draw = () => chips.replaceChildren(...['Buyer', 'Seller'].map(n => h('button', { type: 'button', 'aria-pressed': String(by === n), onclick: () => { by = n; draw(); } }, 'From the ' + n))); draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Add an Offer'), chips, field('Amount', amount), btn('Save', () => { const n = Parse.amount(amount.value); if (!n) return toast('Type the amount, like 90M.'); closeSheet(); dealPut(id, plan => dealSwap(plan, 'offer', x => ({ ...x, at: x.at || Date.now() })), 'Offer saved.', now => ({ offers: [...(now.offers || []), { by, amount: n, at: Date.now() }] })); }), btn('Cancel', closeSheet, 'plain'));
}
// One place for everything about an item, like a reminder on the phone: the words, who, the day and time, a note, and a checklist.
// The day, the time and the calendar of one reminder.
function dealWhen(x, start = '') {
  let due = x.rem ? x.date : start, time = x.rem && x.time || '', wheel = false;
  const cal = h('input', { type: 'checkbox', checked: x.rem ? !!x.cal : true }), clock_ = h('div'), calRow = h('label', { class: 'check' }, cal, h('span', {}, 'Add to Google Calendar'));
  const draw = () => { clock_.hidden = calRow.hidden = !due; const face = h('button', { type: 'button', class: 'face', 'aria-label': 'Time: ' + (clock(time) || 'None'), 'aria-expanded': String(wheel), onclick: () => { wheel = !wheel; if (wheel && !time) time = '09:00'; draw(); } }, time ? clock(time) : h('span', { class: 'mut' }, 'Add a Time')); clock_.replaceChildren(face); if (wheel) { const w = timeWheel(time, t => { time = t; face.textContent = clock(t); }); clock_.append(w.el, btn('No Time', () => { time = ''; wheel = false; draw(); }, 'plain')); w.start(); } };
  const day = dayChips(due, t => { due = t; if (!t) time = ''; draw(); }, [['Today', 0], ['Tomorrow', 1], ['In 2 Days', 2], ['Next Week', 7]], 'None'); draw();
  return { el: [day.el, clock_, calRow], day: () => due, put: y => dealRing(y, due && { due, time, cal: cal.checked }), warn: () => { if (due && cal.checked && (Data.status.calendar === false || Data.status.old)) toast('Saved. Google Calendar needs a one-time setup.', 'Set Up', () => go('update')); } };
}
// A reminder never replaces a deadline. The deadline waits in "was", and comes back when the reminder is taken away.
const dealRing = (y, r) => r ? { ...y, was: y.rem ? y.was : { due: y.due, months: y.months }, due: r.due, months: undefined, time: r.time || '', rem: true, cal: r.cal ? y.cal || crypto.randomUUID() : undefined, snooze: undefined } : { ...y, due: y.rem ? y.was?.due : y.due, months: y.rem ? y.was?.months : y.months, was: undefined, time: '', rem: false, cal: undefined, snooze: undefined };
// The deadline itself, with the reminder kept.
const dealBy = (y, o) => y.rem ? { ...y, was: { due: o.due, months: o.months } } : { ...y, due: o.due, months: o.months, snooze: undefined };
// In two days unless you pick another day.
function dealRemind(id, item, then = closeSheet) {
  const x = dealLook(Data.get(id)).items.find(y => y.id === item), w = dealWhen(x, inDays(2)), by = x.by || !x.rem && x.date;
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Remind Me'), h('p', { class: 'mut' }, x.title + (by ? `, due ${dealNear({ date: by })}` : '')), w.el, btn('Save', async () => { then(); await dealPut(id, plan => dealSwap(plan, item, w.put), w.day() ? `Reminder: ${dayText(w.day())}.` : 'No reminder.'); w.warn(); }), btn('Cancel', then, 'plain'));
}
// A checklist as it is typed: one on each line, with or without a dash, or several on a line with commas between.
// A comma stays when the line was there before, starts with a dash, or the words after it belong to the words before it.
function dealLines(text, old = []) {
  const had = new Set(old.map(s => s.t)), first = t => t.toLowerCase().split(/\s+/).slice(0, 2).join(' '), edited = new Set(old.filter(s => /,/.test(s.t)).map(s => first(s.t)));
  return [...new Set(text.split('\n').flatMap(line => { const t = line.trim(); if (!t || had.has(t)) return t ? [t] : []; const own = t.replace(/^(?:[-–—*•▪◦]+|\d{1,2}[.)](?=\s))\s*/, ''); if (own !== t || edited.has(first(t))) return [own];
    const parts = t.split(/,(?!\d)\s*/).map(x => x.trim()); return parts.slice(1).some(x => /^(?:with|without|if|including|from|for|to|by|before|after|on|at|in|of|up|until|when|which|who|where|but|so|or|as|not|plus|then|\d{4}\b|jr\b|sr\b|inc\b)/i.test(x)) ? [t] : parts.map(x => x.replace(/^and\s+/i, '')); }).filter(Boolean))];
}
const dealHas = list => t => !list.some(s => dealFlat(s.t) === dealFlat(t)), dealSubNew = t => ({ t: t[0].toUpperCase() + t.slice(1), at: 0 });
// Plain rows to tap, with a handle on top. The handle closes it with a tap or a pull down.
const dealGrab = () => { let y = 0; return h('button', { type: 'button', class: 'grab', 'aria-label': 'Close', onclick: closeSheet, ontouchstart: e => { y = e.touches[0].clientY; }, ontouchend: e => { if (e.changedTouches[0].clientY - y > 50) { e.preventDefault(); closeSheet(); } } }, h('i')); };
const dealMenu = rows => sheet(dealGrab(), rows.filter(Boolean).map(([icon, name, run, bad]) => h('button', { type: 'button', class: 'menurow' + (bad ? ' bad' : ''), onclick: () => { closeSheet(); run(); } }, ic(icon), h('span', {}, name))));
// Everything about one item, in one place: the reminder, who, the note, and the checklist. It follows every change, and the box you type in stays.
let dealSheet = null;
function dealItemSheet(id, item) {
  const find = () => { const d = Data.get(id); return d && !d.closed ? dealLook(d).items.find(y => y.id === item) : d && dealLook(d).items.find(y => y.id === item); }, first = find(); if (!first) return; const shut = !!Data.get(id).closed, was = !!first.at, again = () => dealItemSheet(id, item);
  const top = h('div'), list = h('ul', { class: 'papers_' }), foot = h('div'), tile = (icon, name, on, run, full) => h('button', { type: 'button', class: on ? 'on' : null, 'aria-label': full, disabled: shut, onclick: run }, ic(icon), h('span', {}, name));
  const box = h('textarea', { rows: 1, class: 'line', enterkeyhint: 'enter', autocomplete: 'off', 'aria-label': 'Add to the Checklist', placeholder: 'Add to the Checklist', onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); add(); } } });
  const add = async () => { const text = box.value.trim(); if (!text) return box.focus(); box.value = ''; box.focus(); await dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, subs: [...y.subs, ...dealLines(text).filter(dealHas(y.subs)).map(dealSubNew)] })), ''); adder_.scrollIntoView({ block: 'nearest' }); };
  const adder_ = h('div', { class: 'additem' }, h('button', { type: 'button', class: 'tick', 'aria-label': 'Add', onmousedown: e => e.preventDefault(), onclick: add }, ic('plus')), box);
  const draw = () => {
    const x = find(); if (!x || !!x.at !== was) return closeSheet(); const due = x.rem ? x.by : x.date, d = Data.get(id);
    top.replaceChildren(h('div', { class: 'itemhead' }, h('h2', { tabindex: -1, autofocus: true }, x.title), !shut && iconBtn('more', 'More About This Item', () => dealItemMenu(id, item))), ...[h('p', { class: 'mut' }, [due ? 'Due ' + dealNear({ date: due, time: '' }) : x.months && `${plural(x.months, 'month')} after the deed`, x.pay && dealMoney(x) && short(dealMoney(x))].filter(Boolean).join(', ') || null)].filter(p => p.textContent),
      h('div', { class: 'tiles' }, !x.at && tile('bell', x.rem ? dealNear(x) : 'Remind Me', x.rem, () => dealRemind(id, item, again), 'Remind Me' + (x.rem ? ': ' + dealNear(x) : '')), tile('buyer', x.who, false, () => dealWhoSheet(id, item, again), 'Who: ' + x.who), tile('note', x.note ? 'Edit Note' : 'Add a Note', false, () => dealNoteSheet(id, item, again), x.note ? 'Edit Note' : 'Add a Note')),
      ...(x.note ? [h('p', { class: 'notes' }, x.note)] : []));
    list.replaceChildren(...x.subs.map((s, i) => h('li', {}, h('button', { type: 'button', class: 'sub' + (s.at ? ' on' : ''), 'aria-pressed': String(!!s.at), disabled: shut, onclick: () => dealSub(id, item, i) }, h('i', {}, !!s.at && ic('check')), h('span', {}, s.t)))));
    foot.replaceChildren(...(shut ? [] : [btn(x.at ? 'Mark as Not Done' : 'Mark Done', () => { closeSheet(); dealTick(id, item, !x.at); }, x.at ? 'soft' : 'main')]));
  };
  draw(); sheet(dealGrab(), top, list, !shut && adder_, foot); $('sheet').scrollTop = 0; dealSheet = { top, draw };
}
// After any change, an open item shows what is true now.
const dealFresh = () => { if (dealSheet && $('sheet').open && $('sheet').contains(dealSheet.top)) dealSheet.draw(); };
function dealItemMenu(id, item) {
  const x = dealLook(Data.get(id)).items.find(y => y.id === item), again = () => dealItemSheet(id, item);
  dealMenu([['note', 'Edit Name and Step', () => dealNameSheet(id, item, again)], ['list', 'Edit Checklist', () => dealListSheet(id, item, again)], x.pay && ['tag', 'Edit Amount and Due Date', () => dealEditStep(id, x.step)],
    ['file', 'Remove', () => dealPut(id, plan => plan.map(s => ({ ...s, items: s.items.filter(y => y.id !== item) })), 'Removed: ' + x.title + '.'), true]]);
}
function dealWhoSheet(id, item, then) {
  const x = dealLook(Data.get(id)).items.find(y => y.id === item); let who = (x.who || '').split(' + ').filter(Boolean); const own = who.filter(w => !DEAL_WHO.includes(w)).join(', '), other = h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Someone Else', placeholder: 'Name or office', value: own }); let typed = !!own; who = who.filter(w => DEAL_WHO.includes(w));
  const people = h('div', { class: 'chips wrap' }), draw = () => { other.hidden = !typed; people.replaceChildren(...DEAL_WHO.map(w => h('button', { type: 'button', 'aria-pressed': String(who.includes(w)), onclick: () => { who = who.includes(w) ? who.filter(y => y !== w) : [...who, w]; draw(); } }, w)), h('button', { type: 'button', 'aria-pressed': String(typed), onclick: () => { typed = !typed; draw(); if (typed) other.focus(); } }, 'Someone Else')); }; draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Who'), people, other, btn('Save', () => { const all = [...who, typed && other.value.trim()].filter(Boolean).join(' + ') || 'Me'; then(); dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, who: all })), ''); }), btn('Cancel', then, 'plain'));
}
function dealNoteSheet(id, item, then) {
  const x = dealLook(Data.get(id)).items.find(y => y.id === item), note = h('textarea', { rows: 3, class: 'grow', placeholder: 'Ask for the guard’s number' }); note.value = x.note || '';
  sheet(h('h2', { tabindex: -1 }, 'Note'), note, btn('Save', () => { then(); dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, note: note.value.trim() })), ''); }), btn('Cancel', then, 'plain')); note.setAttribute('aria-label', 'Note'); note.focus();
}
function dealListSheet(id, item, then) {
  const x = dealLook(Data.get(id)).items.find(y => y.id === item), list = h('textarea', { rows: 2, class: 'grow lines', 'aria-label': 'Checklist', placeholder: '- Full set of keys\n- Gate remotes\n- Association clearance' }); list.value = x.subs.map(s => s.t).join('\n');
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Checklist'), list, btn('Save', () => { then(); dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, subs: dealLines(list.value, y.subs).map(t => y.subs.find(s => s.t === t) || dealSubNew(t)) })), 'Saved.'); }), btn('Cancel', then, 'plain'));
}
function dealNameSheet(id, item, then) {
  const v = dealLook(Data.get(id)), x = v.items.find(y => y.id === item), name = h('input', { type: 'text', autocomplete: 'off', value: x.title }), to = choose(v.steps.map(s => [s.id, s.name]), x.step);
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Name and Step'), field('What Has to Be Done', name), field('Step', to), btn('Save', () => { const title = caps(name.value.trim()); if (!title) { toast('Type what has to be done.'); return name.focus(); } then(); dealPut(id, plan => { const was = plan.flatMap(s => s.items).find(y => y.id === item); return to.value === x.step ? dealSwap(plan, item, y => ({ ...y, title })) : plan.map(s => { const y = { ...s, items: s.items.filter(z => z.id !== item) }; return s.id === to.value ? dealInto(y, { ...was, title }) : y; }); }, 'Saved.'); }), btn('Cancel', then, 'plain'));
}
// A list to put in order: up with the arrow, out with the cross.
function dealSort(rows, name) { const ul = h('ul', { class: 'rows order' }), draw = () => ul.replaceChildren(...rows.map((x, i) => h('li', {}, h('span', { class: 'body' }, h('b', {}, name(x))), i > 0 && h('button', { type: 'button', class: 'icon', 'aria-label': 'Move up: ' + name(x), onclick: () => { rows.splice(i - 1, 0, ...rows.splice(i, 1)); draw(); } }, '↑'), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + name(x), onclick: () => { rows.splice(i, 1); draw(); } }, '×')))); draw(); return ul; }
// An amount and a day for a payment. The day is a reminder on its date, like any other deadline.
function dealPayBoxes(x) {
  const money = h('input', { type: 'text', autocomplete: 'off', placeholder: '10M', value: dealMoney(x) ? short(dealMoney(x)).slice(1) : '' }); let due, moved = false; const day = dayChips(x?.rem ? x.by : x?.date || '', t => { due = t; moved = true; }, [], 'None');
  return { el: [field('Amount (Optional)', money), h('h3', {}, 'Due Date'), day.el], put: y => { const z = { ...y, amount: Parse.amount(money.value) || undefined }; return moved ? dealBy(z, { due }) : z; }, bad: () => { if (money.value.trim() && !Parse.amount(money.value)) { toast('Type the amount, like 10M.'); money.focus(); return true; } } };
}
function dealEditStep(id, step) {
  const d = Data.get(id), s = dealLook(d).steps.find(y => y.id === step), paid = s?.items.find(x => x.id === s.pay), sum = dealPayBoxes(paid), what = s?.pay ? 'Payment' : 'Step'; let pays = !s; const rows = s ? [...s.items] : [], city = dealCity(d), name = h('input', { type: 'text', autocomplete: 'off', value: s?.name || '', placeholder: 'Second Payment' }), note = h('textarea', { rows: 1, class: 'grow', placeholder: 'Needs a cedula' }); note.value = s && dealCityNote(d, step);
  const save = async () => { const title = caps(name.value.trim()); if (!title) { toast('Type a name.'); return name.focus(); } if ((s ? paid : pays) && sum.bad()) return false; closeSheet(); if (s && city && note.value.trim() !== dealCityNote(d, step)) await dealStandard(o => ({ cities: { ...o.cities, [dealFlat(city) + '/' + step]: note.value.trim() } }));
    if (!s) { const x = pays && sum.put(dealItem(title + ' Paid', { who: 'Buyer' })), made = { id: crypto.randomUUID(), name: title, ...(x ? { pay: x.id } : {}), items: x ? [x] : [] }; return dealPut(id, plan => { const last = plan.findIndex(y => y.id === 'full'), at = pays && last >= 0 && plan[last].items.some(y => !y.at) ? last - 1 : plan.findIndex(y => y.id === dealLook(d).now?.id); plan.splice(at + 1 || (at < 0 && !(pays && last === 0) ? plan.length : 0), 0, made); return plan; }, title + ' added.'); }
    return dealPut(id, plan => plan.map(y => y.id === step ? { ...y, name: title, items: rows.map(r => y.items.find(z => z.id === r.id)).filter(Boolean).map(z => z.id === s.pay ? sum.put(z) : z) } : y), 'Saved.'); };
  // Ticks, dates and notes about this one deal stay here. The words, who does it and the papers go to the next deals.
  const keep = async () => { const was = Data.get('deal-standard')?.steps, clean = { id: step, name: caps(name.value.trim()) || s.name, ...(s.pay ? { pay: s.pay } : {}), items: rows.map(x => ({ id: x.id, title: x.title, who: x.who, subs: x.subs.map(y => ({ t: y.t, at: 0 })), note: x.note || '', at: 0 })) }; if (await save() === false) return; await dealStandard(o => ({ steps: [...(o.steps || []).filter(y => y.id !== step), clean] })); toast('New deals will start with this.', 'Undo', () => dealStandard(() => ({ steps: was }))); };
  const kind = h('div', { class: 'chips wrap' }), boxes = h('div', {}, sum.el), draw = () => { boxes.hidden = s ? !paid : !pays; name.placeholder = pays ? 'Second Payment' : 'Renovation'; kind.replaceChildren(...[[true, 'Payment'], [false, 'Other Step']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(pays === v), onclick: () => { pays = v; draw(); } }, n))); }; draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, s ? 'Edit ' + what : 'Add a Payment or Step'), !s && kind, field('Name', name), boxes, rows.length > 0 && dealSort(rows, x => x.title), s && city && field(`Note for Every Deal in ${city} (Optional)`, note), btn('Save', save), s && btn('Use This for New Deals Too', keep, 'soft'),
    s && btn('Remove ' + what, () => { closeSheet(); dealPut(id, plan => plan.filter(y => y.id !== step), s.name + ' removed.'); }, 'plain bad'), btn('Cancel', closeSheet, 'plain'));
}
// One release of the broker's fee: how much, and what has to happen first.
function dealFeeEdit(id, fee) {
  const d = Data.get(id), v = dealLook(d), f = dealFees(d).find(x => x.id === fee) || { id: crypto.randomUUID(), on: 'full', amount: '', note: '', at: 0 }, made = !dealFees(d).includes(f) && fee !== f.id; let on = f.on, due = f.due || '', moved = false;
  const amount = h('input', { type: 'text', autocomplete: 'off', value: f.amount || '', placeholder: '500K, or 50%' }), cond = h('input', { type: 'text', autocomplete: 'off', value: f.cond || '', placeholder: 'Checks have cleared', 'aria-label': 'Your Condition' }), note = h('textarea', { rows: 1, class: 'grow', placeholder: 'Check from the seller' }); note.value = f.note || '';
  const list = [...v.steps.filter(s => s.pay || s.id === 'over').map(s => [s.id, s.name]), ...['ecar', 'rd', 'td'].filter(k => v.items.some(x => x.id === k)).map(k => [k, DEAL_FEE_ON[k]]), ['own', 'Another Condition']]; if (on === 'hold' && !list.some(x => x[0] === 'hold')) on = 'over'; if (!list.some(x => x[0] === on)) list.splice(-1, 0, [on, dealFeeOn(d, f, v).name]);
  const chips = h('div', { class: 'chips wrap' }), draw = () => { cond.hidden = on !== 'own'; chips.replaceChildren(...list.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(on === k), onclick: () => { on = k; draw(); if (k === 'own') cond.focus(); } }, n))); }; draw();
  const save = () => { if (on === 'own' && !cond.value.trim()) { toast('Type the condition.'); return cond.focus(); } const sum = amount.value.trim(), n = /^[₱\d.,\s]+[mk]?$/i.test(sum) && Parse.amount(sum), x = { ...f, on, amount: n ? short(n) : sum, cond: on === 'own' ? cond.value.trim().replace(/^./, c => c.toUpperCase()) : '', note: note.value.trim(), ...(moved ? { due, snooze: undefined } : {}) }; closeSheet(); return dealFeePut(id, a => a.some(y => y.id === x.id) ? a.map(y => y.id === x.id ? x : y) : [...a, x], 'Saved.'); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Broker’s Fee'), field('Amount (Optional)', amount), h('h3', {}, 'Released Upon'), chips, cond, h('h3', {}, 'Remind Me'), dayChips(due, t => { due = t; moved = true; }, [], 'When It’s Ready').el, field('Note (Optional)', note), btn('Save', save), !made && btn('Remove', () => { closeSheet(); dealFeePut(id, a => a.filter(y => y.id !== f.id), 'Removed.'); }, 'plain bad'), btn('Cancel', closeSheet, 'plain'));
}
const dealFeeTick = (id, fee, on = true) => dealFeePut(id, a => a.map(f => f.id === fee ? { ...f, at: on ? Date.now() : 0 } : f), on ? 'Broker’s Fee collected.' : 'Not collected yet.');
function dealArrange(id) { const rows = [...dealPlan(Data.get(id))]; sheet(h('h2', { tabindex: -1, autofocus: true }, 'Arrange Steps'), dealSort(rows, x => x.name), btn('Save', () => { closeSheet(); dealPut(id, plan => rows.map(r => plan.find(y => y.id === r.id)).filter(Boolean), 'Saved.'); }), btn('Cancel', closeSheet, 'plain')); }
// Anything worth keeping about a deal: a name for it, and the words.
function dealField(id, x) {
  const name = h('input', { type: 'text', autocomplete: 'off', value: x?.n || '', placeholder: 'Notary' }), text = h('textarea', { rows: 1, class: 'grow', placeholder: 'Office, number, hours' }); text.value = x?.v || ''; const put = (fn, say) => { closeSheet(); dealSave(id, now => ({ fields: fn(now.fields || []), follow: now.follow }), say); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, x ? 'Edit Field' : 'Add a Field'), field('Name', name), field('Details', text), btn('Save', () => { const n = caps(name.value.trim()), v = text.value.trim(); if (!n || !v) return toast('Fill in both.'); put(a => x ? a.map(y => y.id === x.id ? { ...y, n, v } : y) : [...a, { id: crypto.randomUUID(), n, v }], 'Saved.'); }), x && btn('Remove', () => put(a => a.filter(y => y.id !== x.id), 'Removed.'), 'plain bad'), btn('Cancel', closeSheet, 'plain'));
}
async function dealClose(id) {
  const d = Data.get(id), l = d.listing && Data.get(d.listing), end = async (how, say) => {
    closeSheet(); const was = l && l.status; await Data.save({ id, closed: how, closedAt: Date.now() }); if (how === 'done' && l && listed(l)) await setStatus(l.id, 'sold'); else if (how === 'fell' && l && !active(l) && l.status === 'sold') await setStatus(l.id, 'active');
    go('deals'); toast(say, 'Undo', async () => { await Data.save({ id, closed: undefined, closedAt: undefined }); if (l) await Data.save({ id: l.id, status: was }); go('deal-' + id); });
  };
  const v = dealLook(d), open = v.total - v.done + v.fees.filter(f => !f.at).length;
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Close This Deal?'), open > 0 && h('p', { class: 'mut' }, `Still open: ${plural(open, 'item')}.`), btn(l && listed(l) ? 'Done, Mark the Listing Sold' : 'Done', () => end('done', 'Deal closed. Well done!'), open ? 'soft' : 'main'), btn('It Fell Through', () => end('fell', l ? 'Deal closed. The listing stays active.' : 'Deal closed.'), 'soft'), btn('Cancel', closeSheet, 'plain'));
}
function dealEdit(id) {
  const d = Data.get(id), input = (value, o = {}) => h('input', { type: 'text', autocomplete: 'off', value: value || '', ...o }), people = { 'data-people': 'on', placeholder: 'Name' };
  const name = input(d.title, { 'data-form-type': 'other' }), buyer = input(personName(d.person), people), seller = input(personName(d.seller), people), city = input(dealCity(d), { placeholder: 'City' }); let cwt = !!d.cwt;
  const tax = h('div', { class: 'chips wrap' }), draw = () => tax.replaceChildren(...[[false, 'CGT'], [true, 'Withholding Tax']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(cwt === v), onclick: () => { cwt = v; draw(); } }, n))); draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Edit Deal'), field('Property', name), field('City (Optional)', city), field('Buyer (Optional)', buyer), field('Seller (Optional)', seller), h('h3', {}, 'Seller’s Tax'), tax,
    btn('Save', async () => { if (!name.value.trim()) return toast('Add the property first.'); const p = await personFor(buyer.value, 'Buyer'), s = await personFor(seller.value, 'Seller'); closeSheet(); dealPut(id, plan => dealTaxName(plan, cwt), 'Saved.', now => ({ title: name.value.trim(), city: caps(city.value.trim()), person: p?.id || '', seller: s?.id || '', cwt, follow: now.follow })); }),
    d.listing && Data.get(d.listing) && btn('Open Listing', () => { closeSheet(); go('l-' + d.listing); }, 'soft'),
    btn('Delete Deal', () => sheet(h('h2', { tabindex: -1, autofocus: true }, 'Delete This Deal?'), h('p', { class: 'mut' }, 'Use this for a mistake or a test. A deal that did not push through is better closed, so you keep its history.'), btn('Delete', async () => { closeSheet(); await Data.remove(id); go('deals'); toast('Deleted.', 'Undo', async () => { await Data.restore(id); go('deal-' + id); }); }, 'soft bad'), btn('Cancel', closeSheet, 'plain')), 'plain bad'), btn('Cancel', closeSheet, 'plain'));
}

// ---- In Today ----
// Your own reminder comes on its day. A deadline comes a week ahead, or a month when it is counted in months. A deal with neither comes back after two quiet days, with its next move.
function dealsToday() {
  const now = inDays(0), out = [];
  for (const d of Data.list('deal').filter(dealOpen)) {
    const v = dealLook(d), awake = x => (x.snooze || '') <= now, add = (x, o) => out.push({ title: x.title, sub: dealName(d) + (x.who !== 'Me' ? ', ' + x.who : ''), open: () => dealNudge(d.id, x.id), act: 'Open', tick: () => dealTick(d.id, x.id), ...o });
    const near = v.dates.map(x => x.by && x.by < x.date ? { ...x, date: x.by, time: '', rem: false } : x).filter(x => awake(x) && x.date <= inDays(x.rem ? 0 : x.months ? 30 : 7)); for (const x of near) add(x, { day: x.date === now && !x.time ? '' : dealNear(x), late: x.date < now, rank: 2, at: x.date + (x.time || '') });
    const fees = v.fees.filter(f => !f.at && f.ready && awake(f)); for (const f of fees) out.push({ title: 'Collect Broker’s Fee', sub: [dealName(d), f.amount, f.name].filter(Boolean).join(', '), open: () => dealFeeNudge(d.id, f.id), act: 'Open', tick: () => dealFeeTick(d.id, f.id), day: '', late: false, rank: 3, at: now });
    if (!near.length && !fees.length && (d.follow || '') <= now) { if (v.next && awake(v.next) && !(v.next.rem && v.next.date > now)) add(v.next, { day: '', late: false, rank: 3, at: now }); else if (!v.next && v.fees.every(f => f.at)) out.push({ title: 'Close ' + dealName(d), sub: 'All steps are done.', open: () => go('deal-' + d.id), act: 'Open the Deal', day: '', late: false, rank: 3, at: now, tick: () => dealClose(d.id) }); }
  }
  return out;
}
function dealFeeNudge(id, fee) {
  const d = Data.get(id), f = dealLook(d).fees.find(x => x.id === fee), again = n => { closeSheet(); dealFeePut(id, a => a.map(y => y.id === fee ? { ...y, snooze: n } : y), remindText(n)); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Collect Broker’s Fee'), h('p', { class: 'mut' }, [dealName(d), f.amount, f.name].filter(Boolean).join(', ')), f.note && h('p', {}, f.note), btn('Collected', () => { closeSheet(); dealFeeTick(id, fee); }), h('h3', {}, 'Remind Me Again'), dayChips('', again, [['Tomorrow', 1], ['In 2 Days', 2], ['Next Week', 7]]).el, btn('Open the Deal', () => { closeSheet(); go('dealx-fee-' + id); }, 'soft'), btn('Cancel', closeSheet, 'plain'));
}
function dealNudge(id, item) {
  const d = Data.get(id), x = dealLook(d).items.find(y => y.id === item), again = n => { closeSheet(); dealPut(id, plan => dealSwap(plan, item, y => ({ ...y, snooze: n })), remindText(n), () => ({ follow: n })); };
  sheet(h('h2', { tabindex: -1, autofocus: true }, x.title), h('p', { class: 'mut' }, [dealName(d), x.who, x.date && dealNear(x)].filter(Boolean).join(', ')), x.note && h('p', {}, x.note), btn('Done', () => { closeSheet(); dealTick(id, item); }), h('h3', {}, 'Remind Me Again'), dayChips('', again, [['Tomorrow', 1], ['In 2 Days', 2], ['Next Week', 7]]).el, btn('Open the Deal', () => { closeSheet(); go('deal-' + id); }, 'soft'), btn('Cancel', closeSheet, 'plain'));
}

// ---- Starting a deal ----
let dealDraft = null;
const dealOn = (listing, person, broker) => Data.list('deal').find(d => dealOpen(d) && d.listing === listing && (!(person || broker) || !(d.person || d.broker) || (person ? d.person === person : d.broker === broker)));
const dealTaxOf = l => !!l && (l.taxKind === 'CWT' || l.titleHolder === 'Corporation');
// A buyer marked Offered starts a deal by itself. Its own reminder ends, because the deal reminds you from here.
async function dealFromLead(id) {
  const x = Data.get(id), l = x && Data.get(x.listing); if (!l || !sells(l) || x.stage !== 'Offered' || dealOn(l.id, x.person, x.broker)) return false;
  const t = leadTask(id), cwt = dealTaxOf(l), d = await Data.make('deal', { v: 3, listing: l.id, title: titled(l), person: x.person || '', broker: x.broker || '', lead: id, cwt, plan: dealSwap(dealTaxName(dealStart_(), cwt), 'offer', y => ({ ...y, at: Date.now() })), follow: t?.date || inDays(DEAL_WAIT) });
  if (t) await Data.save({ id: t.id, done: Date.now() });
  toast('Deal started.', 'Open', () => go('deal-' + d.id), 'Undo', async () => { await Data.remove(d.id); if (t) await Data.save({ id: t.id, done: 0 }); render(); }); return true;
}
function dealStart(l) { const x = l && leadsOf(x => x.listing === l.id && x.stage === 'Offered')[0]; dealDraft = l ? { listing: l.id, name: titled(l), buyer: x ? personName(x.person) : '', lead: x?.id, broker: x?.broker } : null; go('dealnew'); }
function viewNewDeal() {
  const f = dealDraft ||= { name: '' }, plan = dealStart_(), at = id => plan.findIndex(s => s.id === id); f.spot ??= plan[0].id; f.kinds ??= [];
  const input = (k, o) => h('input', { type: 'text', autocomplete: 'off', value: f[k] || '', ...o, oninput: e => { f[k] = e.target.value; if (k === 'name') { f.listing = ''; find(); } } });
  const name = input('name', { placeholder: 'Address or listing' }), buyer = input('buyer', { 'data-people': 'on', placeholder: 'Name', onchange: e => { f.buyer = e.target.value; } }), seller = input('seller', { 'data-people': 'on', placeholder: 'Name', onchange: e => { f.seller = e.target.value; } });
  const hits = h('div', { class: 'chips wrap' }), find = () => { const w = Parse.flat(f.name).split(' ').filter(Boolean), got = f.listing || !w.length ? [] : listings().filter(l => sells(l) && w.every(x => Parse.flat(titled(l)).includes(x))).slice(0, 4); hits.hidden = !got.length; hits.replaceChildren(...got.map(l => h('button', { type: 'button', onclick: () => { f.listing = l.id; f.name = name.value = titled(l); const x = leadsOf(x => x.listing === l.id && x.stage === 'Offered')[0]; if (x && !f.buyer) { f.buyer = buyer.value = personName(x.person); f.broker = x.broker; f.lead = x.id; } find(); } }, titled(l)))); };
  const spots_ = h('div', { class: 'chips wrap' }), kinds = h('div', { class: 'chips wrap' }), more = h('div');
  const draw = () => {
    spots_.replaceChildren(...plan.map(s => h('button', { type: 'button', 'aria-pressed': String(f.spot === s.id), onclick: () => { f.spot = s.id; draw(); } }, s.name)));
    kinds.replaceChildren(...Object.keys(DEAL_KINDS).map(k => h('button', { type: 'button', 'aria-pressed': String(f.kinds.includes(k)), onclick: () => { f.kinds = f.kinds.includes(k) ? f.kinds.filter(x => x !== k) : [...f.kinds, k]; draw(); } }, k)));
    const day = (k, n) => [h('div', { class: 'field' }, h('span', {}, n), h('button', { type: 'button', class: 'face', 'aria-label': n + ': ' + (f[k] ? dayText(f[k]) : 'None'), 'aria-expanded': String(f.pick === k), onclick: () => { f.pick = f.pick === k ? '' : k; draw(); } }, f[k] ? dayText(f[k]) : h('span', { class: 'mut' }, 'Choose'))), f.pick === k && monthPick(f[k] || '', x => { f[k] = x; f.pick = ''; draw(); })];
    const sold = !['down', 'full'].includes(f.spot), titled_ = f.spot === 'td', paid = h('input', { type: 'checkbox', checked: !!f.paid, onchange: () => { f.paid = paid.checked; } });
    more.replaceChildren(...[sold && day('notary', 'Deed Notarized On'), titled_ && day('titled', 'Date on the New Title'), sold && h('label', { class: 'check' }, paid, h('span', {}, 'Broker’s Fee Already Collected'))].flat().filter(Boolean));
  };
  draw(); find();
  const start = async () => {
    if (!f.name.trim()) { toast('Add the property first.'); return name.focus(); }
    const l = f.listing && Data.get(f.listing), old = l && dealOn(l.id, person(f.buyer)?.id, f.broker); if (old) { toast('This listing already has a deal.', 'Open', () => go('deal-' + old.id)); return; }
    const p = await personFor(f.buyer, 'Buyer'), s = await personFor(f.seller, 'Seller'), now = Date.now(), t = f.lead && leadTask(f.lead), sold = !['down', 'full'].includes(f.spot), cwt = dealTaxOf(l);
    const look = dealLook({ plan }), past = new Set(dealPast(look, look.items.find(x => x.step === f.spot)).map(x => x.id)); let mine = dealTaxName(plan, cwt).map(s => ({ ...s, items: s.items.map(x => past.has(x.id) ? { ...x, at: now } : x) }));
    // Something to settle from a payment this deal is past goes to where it is now.
    for (const k of f.kinds) { const to = DEAL_KINDS[k][0] === 'over' ? mine.find(s => s.id === 'hold') || mine.find(s => s.id === 'over') : mine.find(s => s.id === 'down' && s.items.some(x => !x.at)) || mine.find(s => s.id === f.spot), x = dealKind(k); mine = mine.map(s => s !== to ? s : k === 'Retention' ? dealHold(s.items, x) : { ...s, items: [x, ...s.items] }); }
    const d = await Data.make('deal', { v: 3, listing: l ? l.id : '', title: f.name.trim(), person: p?.id || '', seller: s?.id || '', broker: f.broker || '', lead: f.lead || '', cwt, plan: mine, fees: [{ id: 'fee', on: 'full', amount: '', note: '', at: sold && f.paid ? now : 0 }], notary: sold && f.notary || undefined, titled: f.spot === 'td' && f.titled || undefined, follow: inDays(DEAL_WAIT) });
    if (t) await Data.save({ id: t.id, done: Date.now() }); dealDraft = null; history.replaceState(history.state, '', '#deal-' + d.id); render(); toast('Deal started.');
  };
  return [bar('New Deal', btn('Clear', () => { dealDraft = null; render(); }, 'small')), field('Property', name), hits, h('div', { class: 'pair' }, field('Buyer (Optional)', buyer), field('Seller (Optional)', seller)), h('h2', {}, 'What Comes Next?'), spots_, more, h('h2', {}, 'Anything to Settle?'), kinds, h('div', { class: 'foot' }, btn('Start Deal', start))];
}

// ---- The list ----
// Each open deal: the next payment, the next move for it and for the transfer, a fee to collect, and what has a date.
const dealHint = (x, d, known) => { const n = x.subs.filter(s => s.at).length, due = x.rem ? x.by : x.date, own = known && x.pay, bits = x.at ? [x.id === 'notary' && d.notary ? dayText(d.notary) : x.id === 'rd' && d.titled ? dayText(d.titled) : typeof x.at === 'number' && x.at > 1e12 ? dayText(AI.day(new Date(x.at))) : ''] : [x.rem && h('span', { class: x.date < inDays(0) ? 'late' : 'soon' }, dealNear(x)), due && !own && h('span', { class: due < inDays(0) ? 'late' : x.rem ? '' : 'soon' }, (x.rem ? 'due ' : '') + dealNear({ date: due, time: '' })), !due && !own && x.months && `${plural(x.months, 'month')} after the deed`, !own && x.pay && dealMoney(x) && short(dealMoney(x)), x.subs.length === 1 ? !n && !(x.pay && /₱/.test(x.subs[0].t)) && Data.gist(x.subs[0].t) : x.subs.length > 1 && `${n} of ${x.subs.length} ready`, x.note && !x.rem && !x.subs.length && Data.gist(x.note)];
  return h('small', {}, [h('span', { class: x.who.split(' + ').includes('Me') ? 'me' : '' }, x.who), ...bits.filter(Boolean)].flatMap((b, i) => i ? [', ', b] : [b])); };
const dealCircle = (id, x) => h('button', { type: 'button', class: 'tick' + (x.at ? ' on' : ''), 'aria-pressed': String(!!x.at), 'aria-label': x.title, onclick: () => dealTick(id, x.id, !x.at) }, h('i', {}, !!x.at && ic('check')));
const dealFeeRow = (id, f, open) => h('li', { class: f.at ? 'off own' : '' }, h('button', { type: 'button', class: 'tick' + (f.at ? ' on' : ''), 'aria-pressed': String(!!f.at), 'aria-label': 'Broker’s Fee Collected' + (f.name ? ', ' + f.name : ''), onclick: () => dealFeeTick(id, f.id, !f.at) }, h('i', {}, !!f.at && ic('check'))), h('button', { type: 'button', class: 'body', onclick: open }, h('b', {}, f.amount || 'Broker’s Fee'), h('small', {}, f.ready && !f.at && h('span', { class: 'soon' }, 'Ready to Collect'), f.ready && !f.at ? '. ' : '', [f.name, f.due && !f.ready && dayText(f.due), f.note && Data.gist(f.note)].filter(Boolean).join('. '))));
function dealCard(d) {
  const v = dealLook(d), open = () => go('deal-' + d.id), list = [...new Set([...v.moves, v.items.find(x => x.pay && !x.at && x.date), ...v.dates].filter(Boolean))].slice(0, 3), fee = v.fees.find(f => !f.at && f.ready);
  return h('section', { class: 'dealcard' }, h('button', { type: 'button', class: 'dealhead', onclick: open }, h('b', {}, dealName(d)), h('small', {}, (v.now || v.trans)?.name || 'All Steps Done')), list.length > 0 && h('ul', { class: 'rows steps_ todo_' }, fee && dealFeeRow(d.id, fee, open), list.map(x => h('li', {}, dealCircle(d.id, x), h('button', { type: 'button', class: 'body', onclick: open }, h('b', {}, x.title), dealHint(x, d))))));
}
function viewDeals() {
  const all = Data.list('deal'), open = all.filter(dealOpen), key = d => dealLook(d).dates[0]?.date || '9', shut = all.filter(d => d.closed).sort((a, b) => b.closedAt - a.closedAt);
  return [head('Transactions', iconBtn('plus', 'New Deal', () => dealStart())), !open.length && h('p', { class: 'mut' }, 'No open deals. Tap + to start one.'), ...open.sort((a, b) => key(a).localeCompare(key(b)) || b.updated - a.updated).map(dealCard),
    shut.length > 0 && fold('Closed', shut.length, h('ul', { class: 'rows' }, shut.map(d => h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => go('deal-' + d.id) }, h('b', {}, dealName(d)), h('small', {}, `${d.closed === 'done' ? 'Done' : 'Fell Through'}, ${when(d.closedAt)}`))))))];
}

// ---- One deal ----
// Type a line and it is in. The box stays open for the next one.
function dealAdder(name, line, put) {
  const box = h('input', { type: 'text', class: 'line', enterkeyhint: 'done', autocomplete: 'off', 'aria-label': name, placeholder: name, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); add(); } } });
  const add = async () => { const t = caps(box.value.trim()); if (!t) return box.focus(); box.value = ''; const x = dealItem(t); el.before(line(x)); box.focus(); await put(x); }, el = h('li', { class: 'additem' }, h('button', { type: 'button', class: 'tick', 'aria-label': 'Add', onmousedown: e => e.preventDefault(), onclick: add }, ic('plus')), box); return el;
}
// An item: the circle finishes it, the name opens it, and the bell sets a reminder.
const dealLine = (d, x, known) => h('li', { class: x.at ? 'off own' : '' }, dealCircle(d.id, x), h('button', { type: 'button', class: 'body', 'aria-label': 'Details: ' + x.title, onclick: () => dealItemSheet(d.id, x.id) }, h('b', {}, x.title), dealHint(x, d, known)), !x.at && !d.closed && h('button', { type: 'button', class: 'icon bell' + (x.rem ? ' on' : ''), 'aria-label': 'Remind Me: ' + x.title, onclick: () => dealRemind(d.id, x.id) }, ic('bell')));
const dealLive = s => s.left.length || !s.items.length, dealBid = x => `${x.by === 'Buyer' ? 'Offer' : 'Counteroffer'} ${short(x.amount)}`;
// What is open in one step, and a line to add to it.
function dealItems(d, s, known) {
  const city = dealCityNote(d, s.id), put = x => Data.save({ id: d.id }, now => ({ follow: inDays(DEAL_WAIT), plan: dealCopy(dealPlan(now)).map(y => y.id === s.id ? dealInto(y, x) : y), fees: dealFees(now) }));
  return [city && h('p', { class: 'citynote' }, h('b', {}, dealCity(d) + ': '), city), h('ul', { class: 'rows steps_ todo_' }, s.left.map(x => dealLine(d, x, known)), !d.closed && dealAdder('Add an Item', x => h('li', {}, h('span', { class: 'tick' }, h('i')), h('span', { class: 'body' }, h('b', {}, x.title), h('small', {}, h('span', { class: 'me' }, 'Me')))), put)),
    !d.closed && s.items.some(x => x.id === 'offer' && (!x.at || !s.items.find(y => y.id === 'accept')?.at)) && btn('Add an Offer', () => dealOffer(d.id), 'plain add', 'plus')];
}
const dealSum = s => { const x = s.items.find(x => x.id === s.pay), by = x && !x.at && (x.by || !x.rem && x.date); return x ? { late: by && by < inDays(0), text: [dealMoney(x) && short(dealMoney(x)), by ? 'due ' + (by < inDays(0) ? dayText(by) : dealNear({ date: by })) : x.months && `${plural(x.months, 'month')} after the deed`].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) } : { text: '' }; };
const dealGone = name => [bar(name), h('p', { class: 'mut' }, 'This deal is not here any more.')];
// Only what has to be done, by whom, and the next move of the transfer. The rest is one tap away.
function viewDeal(id) {
  const d = Data.get(id); if (!d || d.kind !== 'deal') return dealGone('Deal');
  const v = dealLook(d), last = dealPrice(d), later = v.steps.filter(s => s !== v.now && dealLive(s) && (!s.moves || !v.started)), moves = v.steps.filter(s => s.moves && dealLive(s)), more = moves.length > 1 || v.trans?.left.length > 1, sum = v.now && dealSum(v.now), ready = v.fees.some(f => f.ready && !f.at), to = page => () => go(`dealx-${page}-${id}`);
  const link = (name, small, page, cls) => h('button', { type: 'button', class: 'deallink', onclick: to(page) }, h('b', {}, name), small && h('small', { class: cls }, small), ic('next'));
  return [h('header', { class: 'top' }, iconBtn('back', 'Back', back), h('span', { class: 'gap' }), iconBtn('more', 'More', () => dealMenu([['note', 'Edit Deal', () => dealEdit(id)], !d.closed && ['plus', 'Add a Payment or Step', () => dealEditStep(id)], !d.closed && ['list', 'Arrange Steps', () => dealArrange(id)], !d.closed && ['check', 'Close This Deal', () => dealClose(id)]]))), h('h1', { class: 'dealname' }, dealName(d)), h('p', { class: 'mut under' }, [dealWho(d), last && dealBid(last)].filter(Boolean).join('. ')),
    d.closed ? [h('p', { class: 'mut' }, (d.closed === 'done' ? 'Closed, Done ' : 'Fell Through ') + when(d.closedAt)), btn('Open It Again', () => dealSave(id, () => ({ closed: undefined, closedAt: undefined }), 'The deal is open again.'), 'soft')]
      : v.now ? h('button', { type: 'button', class: 'paycard', 'aria-label': (v.now.pay ? 'Edit Payment: ' : 'Edit Step: ') + v.now.name, onclick: () => dealEditStep(id, v.now.id) }, h('span', {}, h('b', {}, v.now.name), sum.text && h('small', { class: sum.late ? 'warn' : '' }, sum.text)), ic('next')) : !v.trans && btn('Close the Deal', () => dealClose(id)),
    v.now && dealItems(d, v.now, true),
    v.trans && v.started && [h('h2', { class: 'stephead' }, h('span', {}, 'Transfer of Title'), more && h('button', { type: 'button', class: 'seeall', 'aria-label': 'See All of Transfer of Title', onclick: to('transfer') }, 'See All')), h('ul', { class: 'rows steps_ todo_' }, dealLine(d, v.trans.left[0]))],
    h('div', { class: 'deallinks' }, later.length > 0 && link('Coming Up', later[0].name, 'next'), link('Fee, Files and Notes', ready && 'Fee Ready', 'more', 'soon')),
    dealBusy.has(id) && dealReading(), !d.closed && dealComposer(id)];
}
// A note by hand, word for word, without AI.
function dealLogNote(id) {
  const box = h('textarea', { rows: 4, class: 'grow', 'aria-label': 'Note', placeholder: 'Buyer prefers calls in the morning' });
  sheet(h('h2', { tabindex: -1 }, 'Add a Note'), box, btn('Save', () => { const text = box.value.trim(); if (!text) return box.focus(); closeSheet(); dealSave(id, now => ({ log: [...(now.log || []), { at: Date.now(), text }] }), 'Saved.'); }), btn('Cancel', closeSheet, 'plain')); box.focus();
}
const dealReading = () => h('p', { class: 'reading mut' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), 'Reading…');
// The pages behind a deal. Each is one plain list, with nothing folded inside it.
function viewDealPage(at) {
  const i = at.indexOf('-'), page = at.slice(0, i), id = at.slice(i + 1), d = Data.get(id); if (!d || d.kind !== 'deal') return dealGone('Deal');
  const v = dealLook(d), files = d.docs || [], log = [...(d.log || [])].reverse(), fields = d.fields || [], open = v.fees.filter(f => !f.at), done = v.steps.filter(s => s.items.some(x => x.at)), none = t => h('p', { class: 'mut' }, t);
  const steps = list => list.map(s => { const sum = dealSum(s); return [h('h2', { class: 'stephead' }, h('span', {}, s.name, sum.text && h('small', { class: sum.late ? 'warn' : '' }, sum.text)), !d.closed && iconBtn('more', 'Edit ' + s.name, () => dealEditStep(id, s.id))), dealItems(d, s, true)]; });
  if (page === 'transfer') return [bar('Transfer of Title'), steps(v.steps.filter(s => s.moves && dealLive(s)))];
  if (page === 'next') return [bar('Coming Up'), steps(v.steps.filter(s => s !== v.now && dealLive(s) && (!s.moves || !v.started)))];
  if (page === 'fee') return [bar('Broker’s Fee', !d.closed && iconBtn('plus', 'Add a Release', () => dealFeeEdit(id))), v.fees.length ? h('ul', { class: 'rows steps_' }, v.fees.map(f => dealFeeRow(id, f, () => dealFeeEdit(id, f.id)))) : none('No fee yet. Tap + to add one.')];
  if (page === 'files') { dealComposer(id); const input = h('input', { type: 'file', id: 'page-files', multiple: true, hidden: true, onchange: e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) dealAddFiles(id, f); } }), pick = async () => { if (!window.showOpenFilePicker) return input.click(); try { dealAddFiles(id, await Promise.all((await showOpenFilePicker({ multiple: true })).map(x => x.getFile()))); } catch (e) { if (e.name !== 'AbortError') input.click(); } };
    return [bar('Files', !d.closed && iconBtn('plus', 'Add Files', pick)), input, files.length ? h('ul', { class: 'rows docs' }, files.map(x => dealFile(d, x))) : none('No files yet. Tap + to add one.'), d.folder && h('a', { class: 'link', href: 'https://drive.google.com/drive/folders/' + encodeURIComponent(d.folder), target: '_blank', rel: 'noopener' }, 'Open the Folder in Drive'), !d.closed && files.some(dealReads) && (dealBusy.has(id) ? dealReading() : btn('Read with AI', () => dealReadFiles(id), 'plain add', 'spark'))]; }
  if (page === 'notes') return [bar('Notes', iconBtn('plus', 'Add a Note', () => dealLogNote(id))), log.length ? h('ul', { class: 'rows' }, log.map(x => h('li', {}, h('div', { class: 'body' }, h('b', { class: 'note_' }, x.text), h('small', {}, stamp(x.at))), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove this note', onclick: () => dealSave(id, now => ({ log: now.log.filter(y => y.at !== x.at), follow: now.follow }), 'Removed.') }, '×')))) : none('Your updates on this deal are kept here. Tap + to add a note.')];
  if (page === 'details') return [bar('Details', !d.closed && iconBtn('plus', 'Add a Field', () => dealField(id))), fields.length ? h('ul', { class: 'rows' }, fields.map(x => h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => dealField(id, x) }, h('small', {}, x.n), h('b', { class: 'note_' }, x.v))))) : none('Tap + to add a detail you want to keep.'),
    d.offers?.length > 0 && [h('h2', { class: 'stephead' }, h('span', {}, 'Offers')), h('ul', { class: 'rows' }, [...d.offers].reverse().map(x => h('li', {}, h('div', { class: 'body' }, h('b', {}, dealBid(x)), h('small', {}, `From the ${x.by}, ${when(x.at)}`)), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + dealBid(x), onclick: () => dealSave(id, now => ({ offers: now.offers.filter(y => y.at !== x.at) }), 'Removed.') }, '×'))))]];
  if (page === 'done') return [bar('Finished'), done.length ? done.map(s => [h('h2', { class: 'stephead' }, h('span', {}, s.name)), h('ul', { class: 'rows steps_ todo_' }, s.items.filter(x => x.at).map(x => dealLine(d, x)))]) : none('Nothing finished yet.')];
  const row = (icon, name, count, to, cls) => h('button', { type: 'button', class: 'rowto inforow', onclick: () => go(`dealx-${to}-${id}`) }, ic(icon), h('span', {}, name), h('small', { class: cls }, String(count || '')), ic('next')), n = v.items.filter(x => x.at).length;
  return [bar(dealName(d)), row('tag', 'Broker’s Fee', open.some(f => f.ready) ? 'Ready to Collect' : !v.fees.length ? '' : !open.length ? 'Collected' : open.length > 1 ? plural(open.length, 'release') : open[0].amount || open[0].name, 'fee', open.some(f => f.ready) ? 'soon' : ''), row('file', 'Files', files.length, 'files'), row('note', 'Notes', log.length, 'notes'), row('list', 'Details', fields.length + (d.offers?.length || 0), 'details'), row('check', 'Finished', n, 'done')];
}

// ---- The deal sheet ----
// A checklist in one fixed layout, which the Claude and Gemini skills write from a contract. The app reads it by itself, word for word, without AI.
// The first line is BROKER DEAL v1. A stage is in square brackets, an item has a box, and the lines under an item are its details. Changing this layout means changing the skills too.
const DEAL_STAGES = { Offer: ['down', 'full'], 'Due Diligence': ['down', 'full'], Contract: ['down', 'full'], Conveyance: ['full'], Transfer: DEAL_TRANSFER, Turnover: ['hold', 'over'] }, DEAL_STAGE_OLD = { Offer: 'offer', 'Due Diligence': 'dd', Contract: 'contract', Conveyance: 'deed', Turnover: 'turnover' }, DEAL_PAYDAY = { 'At the Deed and Full Payment': 'full', 'When the Retention Is Released': 'hold', 'After the Full Transfer': 'td', 'When the eCAR Is Out': 'ecar' };
// The sheet's own words for items this app calls something else.
const DEAL_ALIAS = { 'pay dst at the bir': 'dst', 'pay cgt at the bir': 'cgt', 'pay withholding tax at the bir': 'cgt', 'get the ecar from the bir': 'ecar', 'pay transfer tax at the city treasurer': 'ttax', 'new title at the registry of deeds': 'rd', 'new tax declaration at the city assessor': 'td', 'property is turned over': 'move', 'down payment or earnest money paid': 'down', 'full payment less any retention': 'full' };
const dealFind = (v, title) => { const t = dealFlat(title); return v.items.find(x => dealFlat(x.title) === t) || v.items.find(x => x.id === DEAL_ALIAS[t]) || (t === 'retention' && v.items.find(x => x.pay && x.step === 'hold')) || undefined; };
// Found also when other words were copied with it, or when its first line was left out. What comes after the sheet is not part of it.
const dealSheetOf = t => { t = String(t || '').replace(/\r/g, ''); const a = t.search(/^[^\n]{0,20}broker deal v1\b/im), b = /\\?\[(?:offer|due diligence|contract|conveyance|transfer|turnover)\\?\]/gi, c = (t.match(/(?:\[\s*[xX✓]?\s*\\?\]|[☐☑✅])\s*\S/g) || []).length; const from = a >= 0 ? a : c > 2 && (t.match(b) || []).length > 1 ? t.search(b) : -1; return from < 0 ? '' : t.slice(from).split(/\n\s*(?:```|[#*\s]*please check\b)/i)[0]; };
const isDealSheet = t => !!dealSheetOf(t);
function readDealSheet(d, text) {
  const v = dealLook(d), ups = [], odd = [], terms = [], seen = new Set(), list = [], names = Object.keys(DEAL_STAGES); let stage = '', last = null, here = -1, signed = '';
  const named = t => names.find(n => dealFlat(n) === dealFlat(t)), day = t => { const m = t.match(/^(\d{4})-(\d\d)-(\d\d)$/), x = m && new Date(+m[1], m[2] - 1, +m[3], 12); return x && AI.day(x) === t ? t : ''; }, off = new Set();
  const when_ = t => { const m = t.match(/^(\d{1,2}) months? after (?:the )?deed$/i); return day(t) ? { date: t } : m && +m[1] > 0 && +m[1] <= 60 ? { months: +m[1] } : null; };
  for (const raw of dealSheetOf(text).split('\n')) {
    const t = raw.replace(/\*\*/g, '').replace(/\\([[\]|*_])/g, '$1').replace(/^(\s*(?:[-*•]\s*)?)☐/, '$1[ ]').replace(/^(\s*(?:[-*•]\s*)?)[☑✅]/, '$1[x]').trim(); if (!t || /^[^a-z0-9]*$/i.test(t) || /broker deal v1/i.test(t)) continue;
    const head = t.match(/^(?:#+\s*)?\[([^\]]{2,})\]$/), item = t.match(/^(?:[-*•]\s*)?\[\s*([xX✓]?)\s*\]\s*(.+)$/), fact = !stage && t.match(/^([A-Za-z ]+):\s*(.+)$/);
    if (head) { last = null; stage = named(head[1]) || (dealFlat(head[1]) === 'key terms' ? 'terms' : 'odd'); if (stage === 'odd') odd.push(t); continue; }
    if (fact) {
      const key = dealFlat(fact[1]), val = fact[2].trim();
      if (key === 'order') { const order = val.split(/[>+]/).map(named); if (order.length === names.length && new Set(order).size === names.length && !order.includes(undefined)) { /* The payments give the order now. */ } else odd.push(t); }
      else if (key === 'skip') for (const x of val.split(',')) { const k = named(x); if (!k) odd.push(t); else { const a = v.items.filter(y => k === 'Transfer' ? DEAL_TRANSFER.includes(y.step) : DEAL_OLD[DEAL_STAGE_OLD[k]].includes(y.id)); if (a.length && !a.some(y => y.at)) { ups.push({ do: 'skip', items: a.map(y => y.id), name: k }); a.forEach(y => off.add(y.id)); } } }
      else if (key === 'now') { here = dealFlat(val) === 'end' ? v.items.length : v.items.indexOf(dealFind(v, val)); if (here < 0) odd.push(t); }
      else if (key === 'not needed') for (const x of val.split(';')) { const y = dealFind(v, x); if (y && !y.at) { off.add(y.id); ups.push({ do: 'remove', item: y.id }); } }
      else if (key === 'deed date' && day(val)) { signed = val; if (val !== d.notary) ups.push({ do: 'notarized', date: val }); }
      else if (key === 'seller tax' && /^(?:cgt|withholding)$/i.test(val)) { if (/^w/i.test(val) && !d.cwt) ups.push({ do: 'withholding' }); }
      else if (key === 'commission' && Object.keys(DEAL_PAYDAY).some(k => dealFlat(k) === dealFlat(val))) { const on = DEAL_PAYDAY[Object.keys(DEAL_PAYDAY).find(k => dealFlat(k) === dealFlat(val))], f = dealFees(d); if (f.length === 1 && !f[0].at && f[0].on !== on) ups.push({ do: 'fee', fee: f[0].id, on }); }
      else odd.push(t); continue;
    }
    if (item && named(stage)) { const [title, ...more] = item[2].split('|').map(x => x.trim()), due = more.length ? when_(more.join('|')) : {}; if (!due) odd.push(t); list.push(last = { title, stage, on: !!item[1], subs: [], ...due }); continue; }
    const line = t.replace(/^[-*•]\s*/, ''), done = /\s*\(done\)$/i; if (stage === 'terms') terms.push(line); else if (last && !item) last.subs.push({ t: line.replace(done, ''), at: done.test(line) ? 1 : 0 }); else odd.push(t);
  }
  // An item of your own that the sheet still shows as open stays open.
  const still = new Set(list.filter(x => !x.on).map(x => dealFind(v, x.title)?.id).filter(i => i && !DEAL_PLAN.some(p => p[2].some(y => y[0] === i)))), past = (here < 0 ? [] : dealPast(v, v.items[here])).filter(x => !x.at && !off.has(x.id) && !still.has(x.id) && !(x.id === 'notary' && signed)).map(x => x.id); if (past.length) ups.unshift({ do: 'here', items: past, name: v.items[here]?.title || '' });
  for (const x of list) {
    const flat = dealFlat(x.title); if (!flat || seen.has(flat)) continue; seen.add(flat); const old = dealFind(v, x.title);
    if (old) {
      if (old.at || off.has(old.id)) continue; const have = old.subs.map(s => dealFlat(s.t)), subs = x.subs.filter(s => !have.includes(dealFlat(s.t))), ticks = x.subs.filter(s => s.at).map(s => old.subs.findIndex(y => !y.at && dealFlat(y.t) === dealFlat(s.t))).filter(i => i >= 0), dated = x.months ? x.months !== old.months : x.date && x.date !== (old.rem ? old.by : old.date);
      if (subs.length || ticks.length || dated) ups.push({ do: 'change', item: old.id, subs, ticks, ...(dated ? { date: x.date, months: x.months } : {}) });
      if (x.on && !past.includes(old.id) && !(old.id === 'notary' && signed)) ups.push({ do: 'done', item: old.id }); continue;
    }
    const kind = Object.keys(DEAL_KINDS).find(k => dealFlat(k) === flat), steps = DEAL_STAGES[x.stage], who = kind ? DEAL_KINDS[kind][1] : dealSays([x.title, ...x.subs.map(s => s.t)]);
    ups.push({ do: 'add', title: kind || caps(x.title), who, step: v.steps.find(s => steps.includes(s.id) && (x.stage !== 'Transfer' || s.left.length))?.id || steps.at(-1), subs: kind && !x.subs.length ? dealSubs(DEAL_KINDS[kind][2]) : x.subs, on: x.on, date: x.date, months: x.months });
  }
  const had = new Set((d.log || []).flatMap(x => x.text.split('\n'))), fresh = terms.filter(t => !had.has(t)); if (fresh.length) ups.push({ do: 'terms', list: fresh });
  return { updates: ups, ask: [], items: list.length, whole: stage === 'terms', by: odd.length ? `${plural(odd.length, 'line')} could not be read: ${odd.slice(0, 5).join('; ')}` : '' };
}
// Who does it, when the words start a sentence with them: "Buyer releases ₱2M", not "the seller’s IDs".
const dealSays = list => { for (const t of list) { const m = t.match(/^(?:the )?(buyer|seller)(?!['’]s)\b/i); if (m) return caps(m[1].toLowerCase()); } return 'Me'; };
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
// One box and one button: type it, paste it, or add a file. A small change is saved right away and can be undone. A contract shows what it found first.
// The box is built once for each deal, so your words stay while the page changes.
let dealBox = { id: '' }, dealRead = () => {}; const dealWords = new Map();
// The day the deed was notarized or the new title came out needs no AI when that is all the message says.
function dealPlain(text, d) {
  const t = text.trim().replace(/[.!]+$/, '').replace(/\s+/g, ' '), deed = '(?:the )?(?:doas|deed(?: of (?:absolute )?sale)?)', got = t.match(new RegExp(`^(?:${deed} (?:was |is |has been |got )?notari[sz]ed|notari[sz]ed ${deed})(?: on)? (.+)$`, 'i')), title = !got && t.match(/^(?:the )?new title (?:was |is |came )?(?:released|issued|out)(?: on)? (.+)$/i), date = (got || title) && dealSaid((got || title)[1]); if (!date) return null;
  return { updates: date === (got ? d.notary : d.titled) ? [] : [{ do: got ? 'notarized' : 'titled', date }], ask: [] };
}
// A past day in words. Without a year it is the last time that day came around. Numbers only, like 11/4, can be read two ways, so those go to the AI.
function dealSaid(s) {
  if (/^(?:today|kanina|ngayon)$/i.test(s)) return inDays(0); if (/^(?:yesterday|kahapon)$/i.test(s)) return inDays(-1);
  const m = s.match(/^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/i) || (s.match(/^(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3,9})\.?(?:,? (\d{4}))?$/i) || []).map((x, i, a) => i === 1 ? a[2] : i === 2 ? a[1] : x); if (!m.length) return '';
  const n = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'].findIndex(x => x.startsWith(m[1].toLowerCase()) || m[1].toLowerCase() === 'sept' && x === 'september'); if (n < 0) return '';
  const on = y => { const at = new Date(y, n, +m[2]); return at.getMonth() === n ? `${y}-${String(n + 1).padStart(2, '0')}-${String(+m[2]).padStart(2, '0')}` : ''; }, year = +inDays(0).slice(0, 4), date = m[3] ? on(+m[3]) : on(year) > inDays(0) ? on(year - 1) : on(year); return date <= inDays(0) ? date : '';
}
async function dealAddFiles(id, f) {
  const kept = []; for (let x of f.filter(x => x.size && x.size <= MAX)) { if (!x.type) x = new File([x], x.name, { type: DEAL_TEXT.includes(dealExt(x.name)) ? 'text/plain' : dealExt(x.name) === 'pdf' ? 'application/pdf' : 'application/octet-stream' }); try { kept.push(await Store.addPhoto(x, kept.length)); } catch {} }
  if (kept.length) { await Data.attach(Data.get(id), kept.map(x => ({ ...x, kind: '' })), 'docs'); render(); }
  // A deal sheet needs no AI, so it opens right away.
  for (const x of kept) if (DEAL_TEXT.includes(dealExt(x.name)) && isDealSheet(await new Blob([x.data]).text())) return dealRead([x]);
  toast(kept.length < f.length ? plural(f.length - kept.length, 'file') + ' could not be added. Files under 30 MB work.' : 'Added. Saving to Drive in the background.', ...(aiKey && kept.some(dealReads) ? ['Read with AI', () => dealRead(kept.filter(dealReads))] : []));
}
function dealComposer(id) {
  if (dealBox.id === id) return dealBox.el;
  let busy = false; const box = h('textarea', { rows: 1, value: dealWords.get(id) || '', placeholder: 'What’s the latest?', 'aria-label': 'Update', oninput: () => { dealWords.set(id, box.value); oops.hidden = true; tell(); } }), oops = h('div', { class: 'oops', role: 'alert', hidden: true });
  const tell = () => { const none = !box.value.trim(); dealBox.slim?.classList.toggle('slim', none && !busy && document.activeElement !== box); models.hidden = !aiKey; send.disabled = none || busy; send.setAttribute('aria-label', busy ? 'Reading your update' : 'Save Update'); send.replaceChildren(busy ? h('i', { class: 'spin', 'aria-hidden': 'true' }) : ic('go')); }, write = t => { box.value = t; dealWords.set(id, t); tell(); };
  const look = () => { const d = Data.get(id); return { ...d, look: dealLook(d) }; }, answers = told => told.map(x => ({ q: x.q, a: dealHide(Data.get(id), x.a) }));
  const ask = async (text, told, last, files) => files ? AI.sheet(files, aiKey, look(), answers(told), last) : AI.deal(dealHide(Data.get(id), text), aiKey, modelNow(true).id, look(), answers(told), last);
  // One round of questions at most. Skip works with what it knows.
  const show = (text, o, told = [], files, from, pasted) => {
    const note = on => [from ? 'From ' + from : text, ...on.flatMap(u => u.list || []), ...told.map(x => `${x.q}${/\?$/.test(x.q) ? '' : ':'} ${x.a}`)].filter(Boolean).join('\n'), clear = () => { if (box.value.trim() === (pasted || text)) write(''); }, end = () => dealSuggest(id, o, note, clear, !!o.items);
    return o.ask.length && !told.length ? dealAsk(o.ask.length > 1 ? 'A Few Questions' : 'One Question', o.ask, async more => { const next = await ask(text, more, true, files); if ($('sheet').open) { closeSheet(); show(text, next, more, files, from, pasted); } }, () => { closeSheet(); end(); }) : end();
  };
  const sheetIn = text => { const o = readDealSheet(Data.get(id), text); return show('', o.whole ? o : { ...o, by: ['There are no Key Terms, so the end may have been cut off.', o.by].filter(Boolean).join(' ') }, [], null, 'the deal sheet', text); };
  dealRead = async docs => {
    if (!docs.length || dealBusy.has(id)) return;
    if (docs.length === 1 && DEAL_TEXT.includes(dealExt(docs[0].name))) try { const text = await (await Data.original(docs[0])).text(); if (isDealSheet(text)) return show('', readDealSheet(Data.get(id), text), [], null, docs[0].name); } catch {}
    if (!aiKey) return go('ai'); dealBusy.add(id); render();
    try { const files = await dealParts(Data.get(id), docs), o = await ask('', [], false, files); dealBusy.delete(id); render(); show('', o, [], files, and(docs.map(x => x.name))); } catch (e) { dealBusy.delete(id); render(); toast(e.message + '. The file is still on the deal.', 'Try Again', () => dealReadFiles(id, docs.map(x => x.id))); }
  };
  const asNote = async text => { if (box.value.trim() === text) write(''); await dealSave(id, now => ({ log: [...(now.log || []), { at: Date.now(), text }] }), 'Saved in Notes.'); };
  // A phone keyboard can cut a long paste. This takes the whole text from the clipboard, and a deal sheet opens right away.
  const models = modelPicker(null, true), paste = async () => { let text = ''; try { text = (await navigator.clipboard.readText()).trim(); } catch { box.focus(); return toast('Allow Broker Butler to see the clipboard, then tap Paste again.'); } if (!text) return toast('Nothing is copied yet.'); write(text); if (isDealSheet(text)) sheetIn(text); else box.focus(); };
  const send = h('button', { type: 'button', class: 'round go dark', onclick: async () => {
    const text = box.value.trim(); if (!text || busy) return; box.blur(); if (isDealSheet(text)) return sheetIn(text); const plain = dealPlain(text, Data.get(id)); oops.hidden = true; if (plain) return show(text, plain); if (!aiKey) return asNote(text); busy = true; tell();
    // A long paste is read like a contract. If it turns out to be a long update, it is read as one.
    let paper = text.length > 800 && [{ text: dealHide(Data.get(id), text) }];
    try { const o = await (paper ? ask('', [], false, paper).catch(e => { if (!/checklist items/.test(e.message)) throw e; paper = null; return ask(text, []); }) : ask(text, [])); busy = false; tell(); await show(paper ? '' : text, o, [], paper || null, paper ? 'what you pasted' : '', text); } catch (e) { oops.replaceChildren(h('p', {}, e.message + '.'), btn('Try Again', () => send.click(), 'plain'), btn('Save as a Note', () => { oops.hidden = true; asNote(text); }, 'plain')); oops.hidden = false; }
    busy = false; tell();
  } });
  const add = adder('deal-files', 'Add files', f => dealAddFiles(id, f), '', true, navigator.clipboard?.readText && ['copy', 'Paste', paste]); tell();
  // One slim line until you tap it.
  const slim = h('div', { class: 'composer note slim' }, oops, box, h('div', { class: 'tools', onmousedown: e => { if (document.activeElement === box) e.preventDefault(); } }, add, models, h('i', { class: 'gap' }), send)); box.addEventListener('focus', tell); slim.addEventListener('focusout', e => { if (!slim.contains(e.relatedTarget)) setTimeout(tell); });
  dealBox = { id, el: h('div', { class: 'dock' }, slim), slim }; return dealBox.el;
}
// One change in plain words: what it is, and what comes with it.
function dealDescribe(d, u, deed) {
  const v = dealLook(d), x = v.items.find(i => i.id === u.item), name = x?.title, step = v.steps.find(s => s.id === u.step)?.name, day_ = u.date || u.months && deed && dealMonths(deed, u.months), by = [day_ && dayText(day_) + (u.time ? ', ' + clock(u.time) : ''), u.months && `${plural(u.months, 'month')} after the deed`].filter(Boolean).join(', '), more = [by, u.who && u.who !== 'Me' && u.who, u.note, ...(u.subs || []).map(s => s.t + (s.at ? ' (done)' : ''))].filter(Boolean).join('\n');
  return { here: () => [u.name ? 'Now At: ' + u.name : 'All Steps Done', u.items.length > 1 ? `${u.items.length} earlier items marked done` : 'Done: ' + v.items.find(y => y.id === u.items[0]).title], done: () => ['Done: ' + name, ''], undo: () => ['Not Done: ' + name, ''], add: () => [(u.on ? 'Done: ' : '') + u.title, more], change: () => [name, [more, u.ticks?.length && 'Done: ' + u.ticks.map(i => x.subs[i].t).join(', ')].filter(Boolean).join('\n')],
    remove: () => ['Not Needed: ' + name, ''], skip: () => ['Skip ' + u.name, u.items.map(i => v.items.find(y => y.id === i).title).join('\n')], fee: () => ['Broker’s Fee', [u.at ? 'Collected' : '', u.amount, u.on === 'own' ? u.cond : u.on && (v.steps.find(s => s.id === u.on)?.name || DEAL_FEE_ON[u.on] || v.items.find(y => y.id === u.on)?.title || DEAL_PAYS[u.on])].filter(Boolean).join('. ')], payment: () => [u.name, [u.amount && short(u.amount), by, u.who && u.who !== 'Me' && u.who].filter(Boolean).join('\n')], withholding: () => ['Seller Pays Withholding Tax', 'In place of CGT'], notarized: () => ['Deed Notarized', dayText(u.date)], titled: () => ['New Title', dayText(u.date)], offer: () => [`${u.by === 'Buyer' ? 'Offer' : 'Counteroffer'} ${short(u.amount)}`, 'From the ' + u.by], terms: () => ['Key Terms, Saved in Notes', u.list.join('\n')] }[u.do]();
}
// The buyer, seller and cobroker on this deal go to the AI as what they are, not by name.
function dealHide(d, text) {
  const word = s => new RegExp(`(?<![\\p{L}\\p{N}])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, 'giu'), who = [[d.person, 'the buyer'], [d.seller, 'the seller'], [d.broker, 'the cobroker']].map(([id, as]) => [personName(id).trim(), as]).filter(x => x[0]);
  const parts = who.map(([n, as]) => [n.split(/\s+/).filter(w => w.length > 2 && !/^(?:sps|mrs|atty|engr|arch|the|and|may|buyer|seller|broker|cobroker|inc|corp|dela|delos|del)\b/i.test(w)), as]), low = w => w.toLowerCase();
  for (const [n, as] of who) text = text.replace(word(n), as);
  for (const [list, as] of parts) for (const w of list) { const shared = parts.some(x => x[1] !== as && x[0].some(y => low(y) === low(w))); text = text.replace(word(w), m => m === low(m) ? m : shared ? 'the family' : as); }
  return text;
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
// All the changes are put together, so they are saved and undone as one.
const dealApply = ups => now => {
  const at = Date.now(), o = {}; let plan = dealCopy(dealPlan(now)); const edit = (id, fn) => { plan = dealSwap(plan, id, fn); }, stamp_ = a => (a || []).map(s => ({ t: s.t, at: s.at ? at : 0 })), timed = (x, u) => !u.date && !u.months ? x : u.rem ? dealRing(x, { due: u.date, time: u.time, cal: true }) : dealBy(x, { due: u.months ? undefined : u.date, months: u.months });
  for (const u of ups) {
    if (u.do === 'done') edit(u.item, x => ({ ...x, at }));
    if (u.do === 'here') for (const i of u.items) edit(i, x => ({ ...x, at }));
    if (u.do === 'undo') edit(u.item, x => ({ ...x, at: 0 }));
    if (u.do === 'remove') plan = plan.map(s => ({ ...s, items: s.items.filter(x => x.id !== u.item) }));
    // Without a down payment, what is left of it comes before the full payment.
    if (u.do === 'skip') { plan = plan.map(s => ({ ...s, items: s.items.filter(x => !u.items.includes(x.id)) })); const a = plan.find(s => s.id === 'down'), b = plan.find(s => s.id === 'full'); if (a && b && !a.items.some(x => x.id === a.pay)) { b.items = [...a.items, ...b.items]; plan = plan.filter(s => s !== a); } plan = plan.filter(s => s.items.length); }
    if (u.do === 'fee') { const fees = dealCopy(o.fees || dealFees(now)), f = fees.find(f => f.id === u.fee), x = { ...(u.on ? { on: u.on, cond: u.cond || '' } : {}), ...(u.amount ? { amount: u.amount } : {}), ...(u.at ? { at } : {}) }; o.fees = f ? fees.map(y => y === f ? { ...y, ...x } : y) : [...fees, { id: crypto.randomUUID(), on: 'full', amount: '', note: '', at: 0, ...x }]; }
    if (u.do === 'payment') { const s = plan.find(s => s.id === u.step); if (s) edit(s.pay, x => ({ ...timed(x, u), amount: u.amount || x.amount, who: u.who || x.who })); else { const x = timed(dealItem(u.name + ' Paid', { who: u.who || 'Buyer', amount: u.amount || undefined }), u), i = plan.findIndex(s => s.id === 'full' && s.items.some(y => !y.at)), n = i >= 0 ? i : plan.findIndex(s => DEAL_TRANSFER.includes(s.id)); plan.splice(n < 0 ? plan.length : n, 0, { id: crypto.randomUUID(), name: u.name, pay: x.id, items: [x] }); } }
    if (u.do === 'withholding') { o.cwt = true; plan = dealTaxName(plan, true); }
    if (u.do === 'notarized') { o.notary = u.date; edit('notary', x => ({ ...x, at: x.at || at })); }
    if (u.do === 'titled') { o.titled = u.date; edit('rd', x => ({ ...x, at: x.at || at })); }
    if (u.do === 'offer') { o.offers = [...(o.offers || now.offers || []), { by: u.by, amount: u.amount, at: at + (o.offers || now.offers || []).length }]; edit('offer', x => ({ ...x, at: x.at || at })); }
    if (u.do === 'change') edit(u.item, x => { const subs = [...x.subs.map((s, i) => u.ticks?.includes(i) ? { ...s, at: s.at || at } : s), ...stamp_(u.subs)]; return { ...timed(x, u), subs, who: u.who || x.who, note: [x.note, u.note].filter(Boolean).join('\n') }; });
    if (u.do === 'add') { const to = plan.find(s => s.id === u.step) || ['hold', 'over'].includes(u.step) && plan.find(s => ['hold', 'over'].includes(s.id)) || plan.find(s => s.items.some(x => !x.at)) || plan.at(-1), x = timed(dealItem(u.title, { who: u.who || 'Me', note: u.note || '', subs: stamp_(u.subs), at: u.on ? at : 0 }), u); if (to && u.title === 'Retention' && !plan.some(s => s.id === 'hold')) { const over = plan.find(s => s.id === 'over'); plan = over ? plan.map(s => s === over ? dealHold(s.items, x) : s) : [...plan, dealHold([], x)]; } else if (to) plan = plan.map(s => s === to ? dealInto(s, x) : s); else plan.push({ id: crypto.randomUUID(), name: 'To Do', items: [x] }); }
  }
  return { fees: dealFees(now), ...o, plan };
};
async function dealSuggest(id, o, note, done, sheetRead) {
  const d = Data.get(id); if (!d) return; let ups = o.updates; const log = on => now => ({ log: [...(now.log || []), { at: Date.now(), text: note(on) }] }), save = async (on, say) => { done(); await dealSave(id, now => ({ ...dealApply(on)(now), ...log(on)(now) }), say); };
  if (!ups.length) { if (sheetRead) return toast('Nothing new in this one.'); done(); return dealSave(id, log([]), 'Saved in Notes.'); }
  const deed = ups.find(u => u.do === 'notarized')?.date || d.notary, words = u => dealDescribe(d, u, deed);
  if (!sheetRead && ups.length < 4) return save(ups, ups.length > 1 ? 'Saved: ' + ups.map(u => words(u)[0]).join('. ') + '.' : words(ups[0]).filter(Boolean).join('. ').split('\n')[0] + '.');
  // New items in a step this deal is already past were most likely done too. One tick decides for all of them.
  const after = dealLook({ ...d, ...dealApply(ups.filter(u => u.do !== 'add'))(d) }), old = ups.filter(u => u.do === 'add' && !u.on && !['hold', 'over'].includes(u.step) && after.steps.some(s => s.id === u.step && s.items.length && !s.left.length));
  const rows = ups.map(u => [u, h('input', { type: 'checkbox', checked: true })]), past = h('input', { type: 'checkbox', checked: true }), count = (n, w) => n > 0 && h('li', {}, h('span', { class: 'body' }, h('b', {}, w)), h('small', {}, String(n))), some = (...k) => ups.filter(u => k.includes(u.do)).length, dates = ups.filter(u => u.date || u.months).length, here = ups.find(u => u.do === 'here');
  const list = h('ul', { class: 'rows', hidden: true }, rows.map(([u, c]) => { const [a, b] = words(u); return h('li', {}, h('label', { class: 'check tall' }, c, h('span', {}, h('b', {}, a), b && h('small', {}, b)))); })), all = btn('See All Details', () => { list.hidden = !list.hidden; all.querySelector('span').textContent = list.hidden ? 'See All Details' : 'Hide Details'; }, 'plain');
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Save This to the Deal?'), here && h('p', {}, words(here)[0]), h('ul', { class: 'rows tally' }, count(some('add'), 'New Items'), count(some('change', 'remove', 'skip', 'withholding', 'fee', 'payment'), 'Changed'), count(some('done', 'notarized', 'titled') + (here?.items.length || 0), 'Marked Done'), count(dates, 'Dates'), count(ups.find(u => u.do === 'terms')?.list.length, 'Key Terms')),
    old.length > 0 && h('label', { class: 'check tall' }, past, h('span', {}, `Mark ${plural(old.length, 'New Item')} in Finished Steps as Done`)), o.by && h('p', { class: 'mut by' }, o.by), btn('Save', () => { const on = rows.filter(r => r[1].checked).map(([u]) => past.checked && old.includes(u) ? { ...u, on: true, subs: u.subs.map(s => ({ ...s, at: 1 })) } : u); closeSheet(); return save(on, on.length ? plural(on.length, 'change') + ' saved.' : 'Saved in Notes.'); }), all, list, btn('Cancel', closeSheet, 'plain'));
}

// ---- Toolkit ----
// Files you use again and again, and the papers each office asks for. The lists are the ones new deals start with.
const KIT = 'kit';
async function kitAdd(files) {
  const kept = []; for (let x of files.filter(x => x.size && x.size <= MAX)) { if (!x.type) x = new File([x], x.name, { type: 'application/octet-stream' }); try { kept.push(await Store.addPhoto(x, kept.length)); } catch {} }
  if (kept.length) { await Data.save({ id: KIT, kind: 'kit', title: 'Templates' }); await Data.attach(Data.get(KIT), kept.map(x => ({ ...x, kind: '' })), 'docs'); render(); }
  toast(kept.length < files.length ? plural(files.length - kept.length, 'file') + ' could not be added. Files under 30 MB work.' : 'Added. Saving to Drive in the background.');
}
function kitList(s) {
  const text = () => `${s.name} Requirements\n\n` + s.papers.map(x => `- ${x}`).join('\n');
  sheet(h('h2', { tabindex: -1, autofocus: true }, s.name), h('ul', { class: 'rows papers' }, s.papers.map(x => h('li', {}, h('span', { class: 'body' }, x)))), btn('Copy', async () => { try { await navigator.clipboard.writeText(text()); closeSheet(); toast('Copied. Paste it in any chat.'); } catch { toast('Copying was blocked here.'); } }, 'main', 'copy'), btn('Close', closeSheet, 'plain'));
}
function viewKit() {
  const d = Data.get(KIT), files = [...(d?.docs || [])].reverse(), input = h('input', { id: 'kit-files', type: 'file', multiple: true, hidden: true, onchange: e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) kitAdd(f); } });
  const pick = async () => { if (!window.showOpenFilePicker) return input.click(); try { kitAdd(await Promise.all((await showOpenFilePicker({ multiple: true })).map(x => x.getFile()))); } catch (e) { if (e.name !== 'AbortError') input.click(); } };
  const lists = dealStart_().map(s => ({ name: s.name, papers: [...new Set(s.items.filter(x => x.subs.length > 2).flatMap(x => x.subs.map(y => y.t)))] })).filter(s => s.papers.length);
  return [head('Toolkit', iconBtn('plus', 'Add a Template', pick)), input, h('h2', {}, 'Templates'), files.length ? h('ul', { class: 'rows docs' }, files.map(x => dealFile(d, x))) : h('p', { class: 'mut' }, 'Tap + to add a file you reuse, like a contract or an SPA.'),
    h('h2', {}, 'Requirements'), h('ul', { class: 'rows' }, lists.map(s => h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => kitList(s) }, h('b', {}, s.name), h('small', {}, plural(s.papers.length, 'paper'))))))];
}
