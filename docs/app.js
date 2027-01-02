// The number of this release, from the page that loaded it. It is shown in Settings.
const VERSION = Number(document.querySelector('script[src*="app.js"]')?.src.match(/v=(\d+)/)?.[1] || 0);
const TYPES = ['Lot', 'House and lot', 'Townhouse', 'Condo', 'Commercial'];
// Someone can be more than one of these. A buyer today can be the seller tomorrow, and it stays one record with one history.
// People saved before the tags had one role, which reads as the matching tag. Whoever has none shows only under All.
const TAGS = ['Buyer', 'Seller', 'Past Client', 'Cobroker'], CLIENT = TAGS.slice(0, 3), OLD_ROLES = { Buyer: 'Buyer', Owner: 'Seller', 'Past client': 'Past Client', Cobroker: 'Cobroker' };
const tagsOf = p => p?.tags || [OLD_ROLES[p?.role]].filter(Boolean), has = (p, t) => tagsOf(p).includes(t), roleText = p => p?.role === 'Group' ? 'Group' : TAGS.filter(t => has(p, t)).join(', ');
const addTag = (id, t) => t && !has(Data.get(id), t) ? Data.save({ id }, o => ({ tags: [...new Set([...tagsOf(o), t])] })) : Data.get(id);
// A cobroker who is not buying for themselves brings a buyer.
const bringsBuyer = p => has(p, 'Cobroker') && !has(p, 'Buyer');
// Capital letters for names and labels: "newly renovated" becomes "Newly Renovated".
const caps = t => typeof t !== 'string' ? t : t.replace(/(^|[ /-])([a-zñ])(?![A-Z])(?=([\w’'&]*))/g, (m, a, b, w) => a.trim() !== '-' && a && /^(?:sqm|per|or|and|the|of|to|in|meters|a|an|for|on|at|by|with|from|km|m|ft|pm|am|as|than)$/.test(b + w) ? m : a + b.toUpperCase());
// Labels, buttons and headings get capital letters too. Full sentences and questions stay as they are.
const label = t => typeof t !== 'string' || /[?.…!:]$|[.?!] /.test(t) ? t : caps(t);
// Short values get capital letters. Longer ones read as a sentence.
const nice = v => typeof v === 'string' && v.split(/\s+/).length > 3 ? v[0].toUpperCase() + v.slice(1) : caps(v);
// A size can be a range, such as 250-300.
const size = (k, l) => l[k] && Number(l[k]).toLocaleString('en-US') + (l[k + 'Max'] ? ' - ' + Number(l[k + 'Max']).toLocaleString('en-US') : '');
const kind = l => l.type === 'House and lot' ? 'House & Lot' : l.type === 'Lot' && l.class ? l.class + ' Lot' : l.type || 'Property';
// T's shorthand, for the cards on the Listings page only. Every other screen and message uses the full words.
const tag = l => l.type === 'House and lot' ? 'H&L' : l.type === 'Townhouse' ? 'TH' + ({ [Parse.GATES[0]]: '-G', [Parse.GATES[1]]: '-C', [Parse.GATES[2]]: '-C/G' }[l.gate] || '') : kind(l);
const fullType = kind, titled = l => Data.title(l, fullType(l));
// A powder room counts as half a T&B.
const bathsOf = l => (l.baths || 0) + (l.powder && !(l.baths % 1) ? l.powder / 2 : 0);
const carWord = l => l.type === 'Condo' ? 'PS' : 'CG';
const rooms = l => [l.beds && l.beds + ' BR', l.baths && bathsOf(l) + ' T&B', l.cars && l.type !== 'Commercial' && l.cars + ' ' + carWord(l)].filter(Boolean).join(', ');
const VIAS = ['Viber', 'WhatsApp', 'Telegram', 'Messenger', 'Instagram', 'WeChat', 'Mobile', 'Email', 'In Person', 'Other'];
const GIVERS = ['Broker', 'Client'];
const HOLDERS = ['Individual/s', 'Corporation'], DOC_KINDS = ['TCT', 'CCT', 'Tax Declaration', 'Tax Receipt', 'Lot Plan', 'Subdivision Map', 'Screenshot', 'Other'];
const titleOf = l => [caps(l.titleNote), l.titleHolder && 'under ' + (l.titleHolder === 'Corporation' ? 'a corporation' : 'individual/s')].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase());
const LAND_TITLES = ['Clean title', 'No annotations on title copy', 'With annotations', 'Mortgaged', 'Being transferred', 'Estate or inherited', 'Tax declaration only'];
// Block and lot stand in for the house number when there is none.
const atHouse = Parse.numbered, fullAddress = l => [l.unit, !atHouse(l) && l.block, Parse.whole(l)].filter(Boolean).join(', '), where = l => [l.village, l.brgy, l.city].filter(Boolean).join(', ');
// Every detail a listing can have: its name, whether it is a number, and how it reads in a short message.
const FIELDS = {
  lot: ['Lot Area', 1, v => v + ' sqm Lot', ' sqm'], floor: ['Floor Area', 1, v => v + ' sqm Floor', ' sqm'], beds: ['Bedrooms', 1, v => v + ' BR'], baths: ['Toilet & Bath', 1, v => v + ' T&B'], powder: ['Powder Room', 1, v => plural(v, 'Powder Room')], maid: ['Maid’s Room', 1, v => plural(v, 'Maid’s Room')], cars: ['Parking', 1, v => v + '-Car Garage', ' cars'],
  floors: ['Number of Floors', 1, v => plural(v, 'Storey')], class: ['Classification', 0], gate: ['Gate or Compound', 0], guard: ['Guard', 0], condition: ['Condition', 0], age: ['Age', 0], furnish: ['Furnishing', 0], building: ['Building', 0], level: ['Floor Level', 0], dues: ['Monthly Dues', 1, v => 'Dues ' + full(v)],
  repairs: ['Repairs & Renovation', 0], upfront: ['Advance & Deposit', 0], term: ['Minimum Lease', 0], movein: ['Move-In', 0],
  front: ['Frontage', 1, v => v + ' m Frontage', ' m'], shape: ['Shape', 0], facing: ['Facing', 0, v => 'Facing ' + v], zoning: ['Zoning', 0], tenants: ['Occupancy', 0], until: ['Occupied Until', 0], taxes: ['Taxes', 0], other: ['Other Details', 0],
};
// These are picked from a list, with "Not Stated" first.
const CHOICES = { furnish: ['Bare', 'Unfurnished', 'Semi-furnished', 'Furnished', 'Fully furnished', 'As-is, where-is'], class: Parse.CLASSES, gate: Parse.GATES, guard: Parse.GUARDS, ...Parse.PICKS };
// A house and lot and a townhouse always show the same fields.
const HOUSE = ['lot', 'floor', 'beds', 'baths', 'powder', 'maid', 'cars', 'floors', 'gate', 'dues', 'furnish', 'front', 'shape', 'facing', 'condition', 'age', 'tenants'];
const BY_TYPE = { '': ['lot', 'floor', 'beds', 'baths', 'cars'], Lot: ['lot', 'class', 'front', 'shape', 'facing', 'dues', 'tenants'], 'House and lot': HOUSE, Townhouse: HOUSE, Condo: ['building', 'level', 'floor', 'cars', 'beds', 'baths', 'powder', 'maid', 'furnish', 'facing', 'dues', 'condition', 'age', 'tenants'], Commercial: ['building', 'level', 'lot', 'floor', 'floors', 'cars', 'front', 'shape', 'zoning', 'dues', 'furnish', 'baths', 'condition', 'age', 'tenants'] };
// The usual fields for the type, then anything else that was filled in, so no detail is ever hidden.
// A house that adds nothing to the price is a House & Lot, but buyers compare it like a lot.
const isLand = l => l.type === 'Lot' || !!l.landOnly, LAND_FIELDS = ['lot', 'front', 'shape', 'facing', 'dues', 'tenants'];
const RENT_FIELDS = ['term', 'repairs', 'upfront', 'movein'];
// For Sale is the normal case, so only a rental says so. "both" is for sale and for rent.
const DEALS = [['', 'For Sale'], ['rent', 'For Rent'], ['both', 'For Sale or Rent']], sells = l => l.deal !== 'rent', rents = l => l.deal === 'rent' || l.deal === 'both';
const monthly = v => full(v) + '/Month', cost = (l, f = short) => [sells(l) && l.price && f(l.price), rents(l) && l.rent && monthly(l.rent)].filter(Boolean).join(' or ') || (l.deal === 'rent' ? 'No rent yet' : 'No price yet');
const fieldsOf = l => { const usual = l.landOnly ? LAND_FIELDS : BY_TYPE[l.type || ''] || BY_TYPE[''], base = [...(usual === HOUSE && /compound/i.test(l.gate || '') ? HOUSE.flatMap(k => k === 'gate' ? ['gate', 'guard'] : k) : usual).filter(k => k !== 'furnish' || !rents(l)), ...(rents(l) ? ['furnish', ...RENT_FIELDS] : [])]; return [...base, ...Object.keys(FIELDS).filter(k => !['other', 'class'].includes(k) && !base.includes(k) && l[k]), 'other'].flatMap(k => k === 'tenants' && (l.tenants === 'Tenanted' || l.until) ? ['tenants', 'until'] : k === 'until' ? [] : [k]); };
const WIDE = ['repairs', 'upfront', 'movein', 'age', 'until', 'taxes', 'other'];
const nameOf = (k, l) => k === 'furnish' && rents(l) ? 'Turnover' : ({ Condo: { floor: 'Unit Area', cars: 'Parking Slots' }, Commercial: { cars: 'Parking Slots' } })[l.type]?.[k] || FIELDS[k][0];
const valueOf = (k, l) => !l[k] ? '' : k === 'dues' ? full(l[k]) : k === 'cars' ? plural(l[k], ['Condo', 'Commercial'].includes(l.type) ? 'Slot' : 'Car') : FIELDS[k][1] ? size(k, l) + (FIELDS[k][3] || '') : nice(l[k]);
const each = l => sells(l) && isLand(l) && l.lot && l.price ? full(Math.round(l.price / l.lot)) : '';
// How the broker uses these words. Gross: usually the seller pays their tax and the broker's fee, and the buyer pays to move the title to their name. Net: the buyer pays everything.
// What the message says, or a line changed by hand, comes first. A later expense computation can start from payOf().
const BASIS = { gross: 'Gross', net: 'Net', mixed: 'Mixed' };
const PAYS = { sellerTax: 'CGT/EWT', vat: 'VAT', broker: 'Broker’s Fee', dst: 'Documentary Stamp Tax', transfer: 'Transfer Tax', registration: 'Registration Fees', notary: 'Notary Fees', misc: 'Misc. Transfer Fees', estate: 'Estate Tax', ejsFees: 'EJS Processing and Fees' };
// VAT, estate tax and EJS costs are never assumed from Gross. Estate tax and EJS costs are not assumed from Net either.
const EJS_LINES = ['estate', 'ejsFees'], hasLine = (l, k) => EJS_LINES.includes(k) ? !!l.ejs : true;
const payOf = (l, k) => {
  if (!sells(l) || !hasLine(l, k)) return '';
  const set = l.pays?.[k]; if (set) return set === 'unknown' ? '' : set;
  if (EJS_LINES.includes(k)) return '';
  if (l.basis === 'net') return 'buyer';
  if (l.basis === 'gross' && ['sellerTax', 'broker'].includes(k)) return 'seller';
  // The buyer usually pays to move the title to their name. So once the price is Gross or Mixed, or the message says who pays something, these are the buyer's unless it says otherwise.
  return Parse.TITLE.includes(k) && (['gross', 'mixed'].includes(l.basis) || Object.entries(l.pays || {}).some(([x, v]) => !EJS_LINES.includes(x) && ['seller', 'buyer'].includes(v))) ? 'buyer' : '';
};
const and = a => a.length > 2 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.join(' and ');
// Both sides, each on its own line. "All Other" is only used when every line is settled, and always names what it covers.
// VAT counts only when the message brings it up, the title is under a corporation, or you set it.
const vatOn = l => !l.known?.includes('vat') && (!!l.pays?.vat || l.taxKind === 'CWT' || l.titleHolder === 'Corporation');
function whoLines(l, lines = Object.keys(PAYS).filter(k => !EJS_LINES.includes(k)), brief = false) {
  const name = k => ({ dst: 'DST' })[k] || PAYS[k], ks = lines.filter(k => hasLine(l, k) && (k !== 'vat' || vatOn(l))), of = who => ks.filter(k => payOf(l, k) === who), open = ks.filter(k => !payOf(l, k));
  // Three or more of the smaller fees read as one: "Registration, Notary and Misc. Fees".
  const fees = ['registration', 'notary', 'misc'], list = a => and(fees.every(k => a.includes(k)) ? [...a.filter(k => !fees.includes(k)).map(name), 'Registration', 'Notary', 'Misc. Fees'] : a.map(name));
  const sides = { seller: of('seller'), buyer: of('buyer') }, rest = lines.length > 2 && !open.length && !l.ejs ? ['buyer', 'seller'].find(w => sides[w].length > 2) : '';
  const side = w => { const a = sides[w], other = sides[w === 'buyer' ? 'seller' : 'buyer'].length; return !a.length ? '' : w !== rest ? list(a) : (other ? 'All Other Taxes and Fees' : 'All Taxes and Fees') + (brief ? '' : ` (${list(a)})`); };
  return { seller: side('seller'), buyer: side('buyer'), open: sides.seller.length + sides.buyer.length ? list(open) : '' };
}
const whoText = (l, lines) => { const w = whoLines(l, lines, true); return [w.seller && 'Seller Pays ' + w.seller, w.buyer && 'Buyer Pays ' + w.buyer].filter(Boolean).join('; '); };
const DAY = 864e5, MAX = 30 * 1024 * 1024;
const $ = id => document.getElementById(id), main = $('main');
let link = null, aiKey = '', live = null;

// ---- small helpers ----
// Text always goes in as text, never as HTML.
function h(tag, o = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(o || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el[k] = v; else if (k === 'class') el.className = v;
    else if (['value', 'checked', 'disabled', 'htmlFor', 'multiple'].includes(k)) el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  if (['h2', 'summary', 'option', 'button'].includes(tag) || /^(?:check|button)\b/.test(o?.class || '')) kids = kids.flat(9).map(label);
  el.append(...kids.flat(9).filter(k => k !== undefined && k !== null && k !== false && k !== ''));
  return el;
}
const ICON = {
  size: 'M5.500 5.500l13 13M5 10V5h5M19 14v5h-5', bed: 'M4 5v14M4 16h16v3M20 16v-3a3 3 0 0 0-3-3h-6v6M7.500 12h.01', bath: 'M3 12h18v1.500a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 18.500L6 21M17 18.500l1 2.500', car: 'M4 13l2-6.500h12l2 6.500v5H4zM4 13h16M6 18v2.500M18 18v2.500',
  tag: 'M4 4h8l8.500 8.500-7.500 7.500L4 12zM8 8h.01', pin: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01', next: 'M9 5l7 7-7 7',
  today: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5', menu: 'M3 6h18M3 12h18M3 18h18', kit: 'M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM8.500 8V5.500A1.500 1.500 0 0 1 10 4h4a1.500 1.500 0 0 1 1.500 1.500V8M3 13h6.500M14.500 13H21M9.500 11.500h5v3h-5z', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', buyer: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7',
  plus: 'M12 5v14M5 12h14', floor: 'M4 4h16v16H4zM4 11h7M11 4v4M11 14v6M14 13h6', front: 'M3 8v8M21 8v8M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3', go: 'M5 12h14M13 6l6 6-6 6', up: 'M12 19V5M6 11l6-6 6 6', spark: 'M10 4.500C10.800 9 12.500 10.700 17 11.500 12.500 12.300 10.800 14 10 18.500 9.200 14 7.500 12.300 3 11.500 7.500 10.700 9.200 9 10 4.500zM18.500 15.500c.350 1.700 1 2.350 2.500 2.700-1.500.350-2.150 1-2.500 2.700-.350-1.700-1-2.350-2.500-2.700 1.500-.350 2.150-1 2.500-2.700z', more: 'M5 12h.01M12 12h.01M19 12h.01', search: 'M11 17.500a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM16 16l4.500 4.500', back: 'M15 5l-7 7 7 7', check: 'M5 12.500l4.500 4.500L19 7.500',
  camera: 'M8.500 6l1.500-2h4l1.500 2H18a2.500 2.500 0 0 1 2.500 2.500v8A2.500 2.500 0 0 1 18 19H6a2.500 2.500 0 0 1-2.500-2.500v-8A2.500 2.500 0 0 1 6 6zM12 15.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', image: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 16l4.500-5 9 9M15.500 10.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z', file: 'M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9zM13 3v6h6M12 18v-5M9.500 15L12 12.500l2.500 2.500',
  deal: 'M7 3h10a1.500 1.500 0 0 1 1.500 1.500V21l-3.200-2-3.300 2-3.300-2-3.200 2V4.500A1.500 1.500 0 0 1 7 3zM9 8h6M9 12h6',
  bell: 'M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10zM10 20h4', send: 'M12 15V4M7.500 8L12 3.500 16.500 8M5 13v7h14v-7', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', cal: 'M5 6h14v13.500H5zM5 10.500h14M9 3.500V8M15 3.500V8', note: 'M5 20l1-4L17 5l3 3L9 19z', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
};
function ic(name) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', name === 'spark' ? 'ic spark' : 'ic'); p.setAttribute('d', ICON[name]); s.append(p);
  return s;
}
const go = to => { location.hash = to; };
const back = () => history.length > 1 ? history.back() : go('today');
const btn = (text, onclick, cls = 'main', icon) => h('button', { type: 'button', class: cls, onclick }, icon && ic(icon), h('span', {}, label(text)));
const iconBtn = (icon, label, onclick) => h('button', { type: 'button', class: 'icon', 'aria-label': label, onclick }, ic(icon));
let toastTimer;
let toastAt = 0;
function toast(text, ...acts) {
  const hide = () => { $('toast').className = ''; };
  const action = acts[0], both = []; for (let i = 0; i < acts.length; i += 2) if (acts[i]) both.push(h('button', { type: 'button', onclick: () => { hide(); acts[i + 1](); } }, acts[i])); if ($('sheet').open) $('sheet').append($('toast')); else document.body.append($('toast')); $('toast').replaceChildren(text, ...both); $('toast').className = action ? 'on act' : 'on'; toastAt = Date.now(); clearTimeout(toastTimer); toastTimer = setTimeout(hide, action ? 10000 : 4500);
}
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const short = p => !p ? 'No price yet' : p >= 1e6 ? '₱' + (p / 1e6).toFixed(p % 1e6 ? 2 : 0).replace(/(\.\d)0$/, '$1') + 'M' : '₱' + p.toLocaleString('en-US');
const full = p => '₱' + Number(p).toLocaleString('en-US');
const midnight = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dateOf = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const inDays = n => AI.day(new Date(midnight().getTime() + n * DAY + 12 * 36e5));
const dayText = s => { const n = Math.round((dateOf(s) - midnight()) / DAY); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : dateOf(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(n > -8 && n < 8 ? { weekday: 'short' } : {}), ...(Math.abs(n) > 300 ? { year: 'numeric' } : {}) }); };
const when = t => dayText(AI.day(new Date(t)));
const remindText = d => `I will remind you ${/^(?:Today|Tomorrow)$/.test(dayText(d)) ? '' : 'on '}${low(dayText(d))}.`;
const low = s => s.replace(/^(Today|Tomorrow|Yesterday)$/, x => x.toLowerCase());
const clock = t => { if (!t) return ''; const [a, b] = t.split(':').map(Number); return (a % 12 || 12) + ':' + String(b).padStart(2, '0') + (a < 12 ? ' AM' : ' PM'); };
const person = name => { const f = Parse.flat(name); return f && Data.list('person').find(p => Parse.flat(p.name) === f); };
async function personFor(name, tag) { name = (name || '').replace(/^[\s,;]+|[\s,;]+$/g, ''); if (!name) return null; return person(name) || Data.make('person', { name, tags: tag ? [tag] : [], last: Date.now() }); }
const giverOf = p => has(p, 'Cobroker') === has(p, 'Seller') ? undefined : has(p, 'Seller') ? 'Client' : 'Broker';
// People follows the choice only where it did not say yet.
// Whoever gives a listing gets the tag for it. If the answer is changed right after, only the tag that answer added goes away.
let tagged = null;
async function setRole(l) {
  const p = person(l.source), t = { Broker: 'Cobroker', Client: 'Seller' }[l.giver]; if (tagged && tagged.listing === l.id && tagged.tag !== t) { const x = tagged; tagged = null; if (Data.get(x.id)) await Data.save({ id: x.id }, o => ({ tags: tagsOf(o).filter(y => y !== x.tag) })); }
  if (p && t && !has(Data.get(p.id), t)) { await addTag(p.id, t); tagged = { listing: l.id, id: p.id, tag: t }; }
}
// Whoever gave a listing goes to People by itself. If the name looks like someone already there, it asks first, so nobody is in the list twice.
const wordsOf = n => Parse.flat(n).split(' ').filter(w => !/^(?:tito|tita|sir|maam|mam|kuya|ate|atty|engr|arch|dr|mr|mrs|ms|boss)$/.test(w));
const alike = name => { const mine = wordsOf(name); return Data.list('person').filter(p => { const w = wordsOf(p.name); return mine.length && w.length && w[0] === mine[0] && (w.every(x => mine.includes(x)) || mine.every(x => w.includes(x))); }).slice(0, 4); };
const addPerson = async (name, tag, via, made = []) => { const p = await Data.make('person', { name, tags: tag ? [tag] : [], via: via || '', last: Date.now() }), t = await Data.make('task', { type: 'followup', fill: true, person: p.id, what: '', date: inDays(0) }); made.push(p.id, t.id); return p; };
async function addGiver(id, say = toast, made = []) {
  const l = Data.get(id), name = (l?.source || '').trim(); if (!name) return; if (person(name)) return setRole(l);
  const add = async () => { const p = await addPerson(name, { Broker: 'Cobroker', Client: 'Seller' }[l.giver], l.via, made); if (l.giver) tagged = { listing: id, id: p.id, tag: tagsOf(p)[0] }; for (const t of Data.list('task')) if (t.ask && !t.done && t.listing === id && !t.person) await Data.save({ id: t.id, person: p.id }); say(`${name} is now in People. Today will remind you to add the details.`); };
  const near = alike(name);
  if (!near.length) return add();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Is This Someone You Know?'), h('p', { class: 'mut' }, `${name} gave you this listing. You already have a similar name in People.`), near.map(p => btn(`Same Person as ${p.name}`, async () => { closeSheet(); const now = await Data.save({ id, source: p.name, ...(!l.giver && giverOf(p) ? { giver: giverOf(p) } : {}) }); await setRole(now); say('Saved.'); render(); }, 'soft')), btn(`No, Add ${name} as New`, async () => { closeSheet(); await add(); }, 'soft'), btn('Not Now', closeSheet, 'plain'));
}
// ---- Buyers of a listing ----
// Each one is a record of its own, so a buyer can be on many listings and nothing about them is ever inside a listing that gets sent.
const STAGES = ['Offered', 'Viewing', 'Interested', 'Not Interested'], personName = id => (id && Data.any(id)?.name) || '';
const leadsOf = f => Data.list('lead').filter(x => Data.get(x.listing) && f(x)).sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || b.created - a.created);
const leadName = x => personName(x.person) || (x.broker ? personName(x.broker) + '’s ' + (sells(Data.any(x.listing) || {}) ? 'Buyer' : 'Client') : 'No Name'), contactOf = x => x.broker || x.person;
const leadTask = id => Data.list('task').find(t => t.lead === id && !t.done);
const leadOn = x => x && x.stage !== 'Not Interested' && Data.get(x.listing) && active(Data.get(x.listing));
const setStage = (id, stage) => Data.save({ id }, now => now.stage === stage ? {} : { stage, stages: [...(now.stages || []), { stage, at: Date.now() }] });
const leadRow = (x, about) => { const t = leadTask(x.id), l = Data.get(x.listing); return h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => editLead(x) }, h('b', {}, about ? titled(l) : leadName(x)), h('small', {}, [about && (x.person !== about ? leadName(x) : x.broker && 'Through ' + personName(x.broker)), !about && (x.broker ? x.person && 'Through ' + personName(x.broker) : 'Direct'), about && !active(l) && gone(l), x.note, t && leadOn(x) && 'Follow up ' + low(dayText(t.date))].filter(Boolean).join('. ') || 'No follow-up set')), h('span', { class: 'day' + (x.stage === 'Offered' ? ' hot' : '') }, x.stage)); };
function editLead(x) {
  const l = Data.get(x.listing), what = !sells(l) ? 'Client' : 'Buyer', input = (value, placeholder) => h('input', { type: 'text', value: value || '', 'data-people': 'on', autocomplete: 'off', placeholder });
  let through = x.through ?? !!x.broker, stage = x.stage || 'Interested', on = x.on ?? (x.id ? leadTask(x.id)?.date || '' : inDays(3)), touched = false;
  const name = input(x.name ?? personName(x.person), 'Name'), broker = input(x.brokerName ?? personName(x.broker), 'Name of the cobroker'), note = h('input', { type: 'text', value: x.note || '', autocomplete: 'off', placeholder: 'Wants to view on a weekend' });
  const chips = (options, now, set) => { const box = h('div', { class: 'chips wrap' }), draw = () => box.replaceChildren(...options.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(v === now()), onclick: () => { set(v); draw(); show(); } }, n))); draw(); return { el: box, draw }; };
  const nameField = field(what + '’s Name', name), brokerField = field('Cobroker', broker), days = dayChips(on, v => { on = v; touched = true; }, [['Tomorrow', 1], ['In 3 Days', 3], ['Next Week', 7]], 'No Reminder'), when_ = h('div', {}, h('h3', {}, 'Remind Me to Follow Up'), days.el);
  const show = () => { brokerField.hidden = !through; nameField.firstChild.textContent = what + '’s Name' + (through ? ' (Optional)' : ''); when_.hidden = stage === 'Not Interested'; };
  const from = chips([[false, 'Direct'], [true, 'From a Cobroker']], () => through, v => { through = v; }), stages = chips([...STAGES.slice(0, 3)].reverse().concat('Not Interested').map(s => [s, s]), () => stage, v => { stage = v; });
  // Whoever it was sent to can be picked instead of typed again.
  const here = leadsOf(i => i.listing === l.id), sentNames = x.id || x.name ? [] : [...new Map([...(l.sent || [])].reverse().filter(s => s.to && s.kind !== 'Group').map(s => [Parse.flat(s.to), s.to])).values()].filter(n => { const p = person(n); return !p || !here.some(i => i.person === p.id || i.broker === p.id); }).slice(0, 6);
  const pick = n => { const p = person(n); through = bringsBuyer(p); if (through) { broker.value = n; name.value = ''; } else { name.value = n; broker.value = ''; } from.draw(); show(); };
  name.onchange = () => { const p = person(name.value); if (!p || x.id || through) return; const by = Data.list('lead').find(i => i.person === p.id && i.broker); if (bringsBuyer(p)) pick(p.name); else if (by && !broker.value) { broker.value = personName(by.broker); through = true; from.draw(); show(); } };
  if (x.name && !x.id && !x.again && bringsBuyer(person(x.name))) pick(x.name);
  show(); const noteField = field('Note (Optional)', note, 'Private. The app never sends this.');
  // Finds the person, asks if the name looks like someone already there, or adds them. Nothing comes back when the question is closed.
  const find = async (n, tag) => { n = n.trim(); let p = person(n); const near = p ? [] : alike(n);
    if (near.length) { const got = await new Promise(ok => { const s = $('sheet'); let done = false; const end = v => { if (done) return; done = true; s.removeEventListener('close', shut); ok(v); }, shut = () => end(null);
      sheet(h('h2', { tabindex: -1, autofocus: true }, 'Is This Someone You Know?'), h('p', { class: 'mut' }, `You already have a name like ${n} in People.`), near.map(q => btn(`Same Person as ${q.name}`, () => end(q), 'soft')), btn(`No, Add ${n} as New`, () => end('new'), 'soft'), btn('Go Back', () => end(null), 'plain')); s.addEventListener('close', shut); }); if (!got) return null; if (got !== 'new') p = got; }
    if (p) return addTag(p.id, tag); return Data.make('person', { name: n, tags: [tag], last: Date.now() }); };
  const save = async () => {
    const listing = l.id;
    if (through && !broker.value.trim()) return toast('Add the cobroker’s name first.'); if (!through && !name.value.trim()) return toast('Add a name first.');
    const again = { ...x, listing, through, stage, on, again: true, name: name.value, brokerName: broker.value, note: note.value };
    const b = through ? await find(broker.value, 'Cobroker') : null; if (through && !b) return editLead(again);
    const p = name.value.trim() ? await find(name.value, 'Buyer') : null; if (name.value.trim() && !p) return editLead({ ...again, brokerName: b?.name || '' });
    if (b && p && b.id === p.id) { toast('The buyer and the cobroker have the same name.'); return editLead(again); }
    if (p && Data.list('lead').some(i => i.id !== x.id && i.listing === listing && i.person === p.id)) { toast(`${p.name} is already on this listing.`); return editLead(again); }
    closeSheet(); const o = { listing, person: p?.id || '', broker: b?.id || '', note: note.value.trim() };
    const id = x.id || (await Data.make('lead', o)).id; if (x.id) await Data.save({ id, ...o }); await setStage(id, stage);
    const t = leadTask(id), date = stage === 'Not Interested' ? '' : on;
    if (t && !date) await Data.save({ id: t.id, done: Date.now() }); else if (t) await Data.save({ id: t.id, date, person: contactOf(o) }); else if (date) await Data.make('task', { type: 'followup', lead: id, listing, person: contactOf(o), what: '', date });
    toast('Saved.' + (date && active(Data.get(listing)) && (!x.id || touched) ? ' ' + remindText(date) : '')); if (stage === 'Offered' && (!x.id || x.stage !== stage)) await dealFromLead(id); render();
  };
  sheet(h('h2', { tabindex: -1, autofocus: true }, x.id ? leadName(x) : 'Add a ' + what), h('p', { class: 'mut' }, titled(l)),
    sentNames.length > 0 && [h('h3', {}, 'You Sent It To'), h('div', { class: 'chips wrap' }, sentNames.map(n => h('button', { type: 'button', onclick: () => pick(n) }, n)))],
    x.id ? [h('h3', {}, 'Stage'), stages.el, when_, h('details', {}, h('summary', {}, 'Name and Note'), from.el, brokerField, nameField, noteField)] : [from.el, brokerField, nameField, when_, h('details', {}, h('summary', {}, 'Stage and Note'), stages.el, noteField)],
    btn('Save', save), x.id && location.hash !== '#l-' + l.id && btn('Open Listing', () => { closeSheet(); go('l-' + l.id); }, 'soft'), x.id && contactOf(x) && Data.get(contactOf(x)) && location.hash !== '#p-' + contactOf(x) && btn(`Open ${personName(contactOf(x))} in People`, () => { closeSheet(); go('p-' + contactOf(x)); }, 'soft'),
    x.id && btn('Remove From This Listing', async () => { closeSheet(); await Data.remove(x.id); render(); toast('Removed.', 'Undo', async () => { await Data.restore(x.id); render(); }); }, 'plain bad'), btn('Cancel', closeSheet, 'plain'));
}
const listings = () => Data.list('listing').sort((a, b) => b.created - a.created);
const gone = l => ({ sold: 'Sold', rented: 'Rented', hold: 'On Hold' })[l.status] || 'Off the market';
const active = l => (l.status || 'active') === 'active';
// On hold: still in Listings with a label, but nothing asks about it and it is not suggested to buyers.
const held = l => l.status === 'hold', listed = l => active(l) || held(l);
async function setStatus(id, status, o = {}) {
  await Data.save({ id, status, holdNote: undefined, holdUntil: undefined, ...o });
  for (const t of Data.list('task')) if (t.hold && !t.done && t.listing === id) await Data.save({ id: t.id, done: Date.now() });
  if (status === 'hold' && o.holdUntil) await Data.make('task', { type: 'followup', hold: true, listing: id, person: '', what: 'Still on hold?', date: o.holdUntil });
}
// ---- Picking a day and a time ----
// A month to tap. Swipe it, or use the arrows, for another month. The arrow keys work on a computer.
function monthPick(value, pick, min = '') {
  const box = h('div', { class: 'month' }), iso = (y, m, d) => AI.day(new Date(y, m, d, 12)); let [y, m] = (value || inDays(0)).split('-').map(Number); m--; let x0 = null, y0 = 0;
  const turn = n => { if (min && n < 0 && iso(y, m, 0) < min) return; m += n; y += Math.floor(m / 12); m = (m + 12) % 12; draw(); };
  const arrow = (name, n) => { const b = iconBtn('back', name, () => { turn(n); box.querySelector(`[aria-label="${name}"]`).focus(); }); if (n > 0) b.classList.add('flip'); b.disabled = n < 0 && !!min && iso(y, m, 0) < min; return b; };
  const draw = focus => {
    const from = 1 - new Date(y, m, 1).getDay(), days = Array.from({ length: 42 }, (_, i) => iso(y, m, from + i));
    box.replaceChildren(h('div', { class: 'top' }, arrow('Earlier Month', -1), h('b', { 'aria-live': 'polite' }, new Date(y, m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })), arrow('Later Month', 1)),
      h('div', { class: 'grid7' }, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => h('small', { 'aria-hidden': 'true' }, d)), days.map(d => h('button', { type: 'button', disabled: !!min && d < min, class: [+d.slice(5, 7) !== m + 1 && 'out', d === inDays(0) && 'now'].filter(Boolean).join(' '), 'data-day': d, 'aria-pressed': String(d === value), 'aria-label': dateOf(d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), onclick: () => { value = d; pick(d); } }, String(+d.slice(8))))));
    if (focus) box.querySelector(`[data-day="${focus}"]`)?.focus();
  };
  box.onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], at = e.target.dataset?.day; if (!n || !at) return; e.preventDefault(); const to = shift(at, n); if (min && to < min) return; [y, m] = to.split('-').map(Number); m--; draw(to); };
  box.ontouchstart = e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }; box.ontouchend = e => { const t = e.changedTouches[0], dx = t.clientX - x0; if (x0 !== null && Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(t.clientY - y0)) { e.preventDefault(); turn(dx < 0 ? 1 : -1); } x0 = null; };
  draw(); return box;
}
// Three wheels to swipe: hour, minute, and AM or PM. Hours and minutes go around without an end.
const ROW = 48;
function timeWheel(value, set) {
  const [a, b] = value.split(':').map(Number), mins = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), b])].sort((x, y) => x - y), now = { h: a % 12, m: b, p: a < 12 ? 0 : 1 }, starts = [];
  const tell = () => set(String(now.h + 12 * now.p).padStart(2, '0') + ':' + String(now.m).padStart(2, '0'));
  const wheel = (k, name, list, text, loops) => {
    const n = list.length, all = Array.from({ length: n * loops }, (_, i) => list[i % n]), rows = all.map((v, i) => h('div', { onclick: () => to(i, 'smooth') }, text(v)));
    const el = h('div', { class: 'wheel', tabindex: 0, role: 'spinbutton', 'aria-label': name }, rows); let at = Math.floor(loops / 2) * n + list.indexOf(now[k]);
    const mark = i => { rows[at].className = ''; at = i; rows[at].className = 'on'; el.setAttribute('aria-valuetext', text(all[at])); el.setAttribute('aria-valuenow', all[at]); };
    const to = (i, behavior = 'instant') => { if (rows[i]) el.scrollTo({ top: i * ROW, behavior }); };
    el.onscroll = () => { const i = Math.max(0, Math.min(rows.length - 1, Math.round(el.scrollTop / ROW))); if (i === at) return; mark(i); now[k] = all[i]; tell(); };
    el.onkeydown = e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d) { e.preventDefault(); to(at + d); } };
    mark(at); starts.push(() => to(at)); return el;
  };
  const el = h('div', { class: 'wheels' }, wheel('h', 'Hour', Array.from({ length: 12 }, (_, i) => i), v => String(v || 12), 21), h('b', { 'aria-hidden': 'true' }, ':'), wheel('m', 'Minute', mins, v => String(v).padStart(2, '0'), 21), wheel('p', 'AM or PM', [0, 1], v => v ? 'PM' : 'AM', 1));
  return { el, start: () => starts.forEach(f => f()) };
}
// The date and time of an appointment. Tap one to open it right below, and again to close it.
function whenPick(date, time) {
  const panel = h('div'), face = (name, text) => h('button', { type: 'button', class: 'face', 'aria-label': `${name}: ${text || 'None'}`, 'aria-expanded': String(open === name), onclick: () => { open = open === name ? '' : name; show(); } }, text || h('span', { class: 'mut' }, 'Choose')); let open = '';
  const pair = h('div', { class: 'pair' }), one = (name, text) => h('div', { class: 'field' }, h('span', {}, name), face(name, text));
  const faces = () => pair.replaceChildren(one('Date', dayText(date)), one('Time', clock(time)));
  const show = () => {
    if (open === 'Time' && !time) time = '10:00'; faces(); panel.replaceChildren(); if (!open) return;
    if (open === 'Date') panel.append(monthPick(date, d => { date = d; open = ''; show(); pair.querySelector('button').focus(); }));
    else { const w = timeWheel(time, t => { time = t; faces(); }); panel.append(w.el, btn('No Time', () => { time = ''; open = ''; show(); }, 'plain')); w.start(); }
    panel.scrollIntoView({ block: 'nearest' });
  };
  faces(); return { el: h('div', {}, pair, panel), fold: () => { open = ''; show(); }, get date() { return date; }, get time() { return time; } };
}
// Quick dates for a reminder. "Pick a Date" opens the month.
function dayChips(value, set, options, none) {
  const box = h('div', { class: 'chips wrap days' }), month = h('div'); let open = false;
  const draw = () => { const own = value && !options.some(o => inDays(o[1]) === value); month.replaceChildren(...(open ? [monthPick(value, d => { value = d; open = false; draw(); set(d); }, inDays(0))] : []));
    box.replaceChildren(...(none ? [h('button', { type: 'button', 'aria-pressed': String(!value), onclick: () => { value = ''; open = false; draw(); set(''); } }, none)] : []), ...options.map(([n, d]) => h('button', { type: 'button', 'aria-pressed': String(inDays(d) === value), onclick: () => { value = inDays(d); open = false; draw(); set(value); } }, n)),
      h('button', { type: 'button', 'aria-pressed': String(!!own), 'aria-expanded': String(open), onclick: () => { open = !open; draw(); if (open) month.scrollIntoView({ block: 'nearest' }); } }, own ? dayText(value) : 'Pick a Date')); };
  draw(); return { el: h('div', {}, box, month), show: v => { value = v; open = false; draw(); } };
}
function holdSheet(id) {
  const l = Data.get(id), note = h('input', { type: 'text', value: l.holdNote || '', autocomplete: 'off', placeholder: 'Owner is traveling' }); let until = !held(l) || (l.holdUntil && l.holdUntil <= inDays(0)) ? inDays(30) : l.holdUntil || '';
  sheet(h('h2', {}, held(l) ? 'On Hold' : 'Put On Hold'), h('p', { class: 'mut' }, 'It stays in Listings with an On Hold label. Its follow-ups pause until you make it active again.'), field('Reason (Optional)', note, 'Private. The app never sends this.'),
    h('h3', {}, 'Remind Me to Check'), dayChips(until, v => { until = v; }, [['In 1 Week', 7], ['In 2 Weeks', 14], ['In 1 Month', 30]], 'No Reminder').el,
    btn(held(l) ? 'Save' : 'Put On Hold', async () => { const was = held(l); closeSheet(); await setStatus(id, 'hold', { holdNote: note.value.trim() || undefined, holdUntil: until || undefined }); toast(was ? 'Saved.' : 'On hold.' + (until ? ' ' + remindText(until) : '')); }), held(l) && btn('Make Active Again', () => { closeSheet(); setStatus(id, 'active'); }, 'soft'), btn('Cancel', closeSheet, 'plain'));
}
// The main facts, each with an icon. Only what is known, and a listing with few facts also gets its frontage and price per sqm.
function keyFacts(l) {
  const span = k => size(k, l).replace(' - ', '-');
  const out = [['lot', 'size', 'Lot Area'], ['floor', 'floor', 'Floor Area'], ['beds', 'bed', 'BR'], ['baths', 'bath', 'T&B'], ['cars', 'car', 'Car']].filter(([k]) => l[k]).map(([k, i, n]) => [i, k === 'baths' ? String((l.baths || 0) + (l.powder && !(l.baths % 1) ? .5 : 0)) : span(k), /Area/.test(n) || l[k] === 1 && !(k === 'baths' && l.powder) ? n : n + 's', /Area/.test(n) && 'sqm']);
  if (out.length < 3 && l.front) out.push(['front', span('front'), 'Frontage', 'm']); if (out.length < 3 && each(l)) out.push(['tag', each(l), 'Per Sqm']); return out;
}
const keyRow = l => { const f = keyFacts(l); return f.length > 0 && h('div', { class: 'keys' + (f.length > 4 ? ' five' : '') }, f.map(([i, n, t, u]) => h('div', {}, ic(i), h('b', {}, n, u && h('i', {}, ' ' + u)), h('small', {}, t)))); };
const basisTag = l => sells(l) && l.price && l.basis !== 'mixed' && BASIS[l.basis] && h('small', { class: 'basis' }, BASIS[l.basis]);
const sizesOf = l => ['lot', 'floor'].filter(k => l[k]).map(k => `${nameOf(k, l)} ${size(k, l)} sqm`.replace(/ /g, '\u00a0')).join(', '), sizes = l => sizesOf(l) || rooms(l);

// ---- pictures ----
function picture(l, cls = '') {
  const p = l.photos?.[0];
  if (p) return photo(p, titled(l), cls);
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'polygon'), t = document.createElementNS(NS, 'text');
  s.setAttribute('viewBox', '0 0 300 300'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'No photos yet'); s.setAttribute('class', 'pic lot ' + cls); s.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  g.setAttribute('points', '70,70 226,54 244,214 92,240'); t.setAttribute('x', 158); t.setAttribute('y', 156); t.setAttribute('text-anchor', 'middle');
  t.textContent = l.lot ? size('lot', l) + ' sqm' : l.floor ? size('floor', l) + ' sqm' : ''; s.append(g, t);
  return s;
}
function photo(p, alt, cls = '') {
  const img = h('img', { class: 'pic ' + cls, alt });
  Data.picture(p).then(u => { img.src = u; }, () => { img.classList.add('missing'); });
  return img;
}

// ---- frame ----
const TABS = [['today', 'Today', 'today'], ['listings', 'Listings', 'home'], ['deals', 'Transactions', 'deal'], ['buyers', 'People', 'buyer'], ['kit', 'Toolkit', 'kit']];
function frame(route) {
  const on = { add: 'listings', settings: '', ai: '', update: '', note: 'today', ap: 'today', ask: 'listings', l: 'listings', send: 'listings', edit: 'listings', p: 'buyers', pe: 'buyers', deal: 'deals', dealx: 'deals', dealnew: 'deals' }[route] ?? route;
  $('tabs').hidden = !link;
  $('tabs').replaceChildren(brand(), ...TABS.map(([r, n, i]) => h('a', { href: '#' + r, 'aria-current': r === on ? 'page' : null }, h('i', {}, ic(i)), n)));
}
function badge() {
  const s = Data.status, b = $('sync');
  if (newest > VERSION && live) { b.hidden = false; b.className = ''; b.textContent = 'New version ready. Tap to update'; b.onclick = reloadApp; return; }
  const text = !link ? '' : s.old ? 'One Google update needed' : s.sync === 'error' ? 'Not in Drive yet. Tap to try again' : s.left ? `Saving ${plural(s.left, 'photo')}…` : '';
  b.hidden = !text; b.textContent = text; b.className = s.old || s.sync === 'error' ? 'warn' : '';
  b.onclick = () => s.old ? go('update') : Data.sync();
}
// Every tab has the same header: the menu, the title, and + for what the tab is about.
const head = (title, ...right) => h('header', { class: 'tabhead' }, iconBtn('menu', 'Settings', () => go('settings')), h('h1', {}, title), h('div', { class: 'right' }, right));
const brand = () => h('p', { class: 'brand' }, butler(52), 'Broker Butler');
const butler = (w, cls) => h('img', { class: cls || null, src: 'penguin.svg', alt: '', width: w, height: Math.round(w * .867) });
const bar = (title, right) => h('header', { class: 'top' }, iconBtn('back', 'Back', back), h('b', {}, label(title)), right || h('span', { class: 'gap' }));
const field = (label, input, note) => h('label', { class: 'field' }, h('span', {}, /\?$|,.* or /.test(label) ? label : caps(label)), input, note && h('small', {}, note));
const choose = (options, value, empty) => h('select', {}, empty && h('option', { value: '' }, empty), options.map(o => { const [v, n] = Array.isArray(o) ? o : [o, o]; const e = h('option', { value: v }, n); e.selected = v === value; return e; }));
// Chrome offers to save an address when it sees text boxes for a street and a city. It does not look at web address boxes, so the places use that type, with the normal keyboard.
const PLACE = new Set(['house', 'unit', 'address', 'village', 'brgy', 'city', 'block', 'place', 'building']), plainText = { type: 'url', inputmode: 'text', autocapitalize: 'words' };
const placeCaps = x => /[A-ZÑ]/.test(x) ? x : caps(x);
const facts = rows => h('dl', {}, rows.filter(r => r && r[1]).map(([a, b]) => h('div', {}, h('dt', {}, caps(a)), h('dd', {}, b))));

// ---- Names already in People, suggested while typing ----
// Works for every field marked data-people. The words can be any part of the name, or the mobile number.
const suggest = (() => {
  let box = null, field_ = null, at = -1;
  const hide = () => { box?.remove(); field_?.setAttribute('aria-expanded', 'false'); field_?.removeAttribute('aria-activedescendant'); box = field_ = null; at = -1; };
  const find = (text, most = 5, groups = false) => { const words = Parse.flat(text).split(' ').filter(Boolean), digits = text.replace(/\D/g, ''); if (!words.length) return [];
    const all = [...Data.list('person'), ...(groups ? groupsSent() : [])].map(p => [p, Parse.flat(p.name)]).filter(([p, n]) => words.every(w => n.includes(w)) || (digits.length > 3 && (p.phone || '').replace(/\D/g, '').includes(digits)));
    const rank = n => n.startsWith(words[0]) ? 0 : (' ' + n).includes(' ' + words[0]) ? 1 : 2; return all.sort((a, b) => rank(a[1]) - rank(b[1]) || a[1].localeCompare(b[1])).slice(0, most).map(x => x[0]); };
  const mark = i => { const rows = [...box.children]; at = (i + rows.length) % rows.length; rows.forEach((r, n) => r.setAttribute('aria-selected', String(n === at))); field_.setAttribute('aria-activedescendant', rows[at].id); };
  const show = el => {
    hide(); const open = ['open', 'many'].includes(el.dataset.people), list = find(el.value, 5, el.dataset.people === 'many'); if (!list.length || (list.length === 1 && Parse.flat(list[0].name) === Parse.flat(el.value) && !open)) return;
    field_ = el; el.setAttribute('role', 'combobox'); el.setAttribute('aria-expanded', 'true'); el.setAttribute('aria-controls', 'names');
    const pick = p => { hide(); if (open) return el.dispatchEvent(new CustomEvent('person', { detail: p })); el.value = p.name; el.dispatchEvent(new Event('input', { bubbles: false })); el.dispatchEvent(new Event('change', { bubbles: false })); };
    box = h('div', { class: 'names', id: 'names', role: 'listbox', 'aria-label': 'Names in People' }, list.map((p, i) => h('div', { role: 'option', id: 'name-' + i, 'aria-selected': 'false', onmousedown: e => e.preventDefault(), onclick: () => pick(p) }, h('b', {}, p.name), h('small', {}, [roleText(p), p.phone || p.via].filter(Boolean).join(', ')))));
    const dlg = el.closest('dialog'), home = dlg || document.body, r = el.getBoundingClientRect(), o = dlg ? dlg.getBoundingClientRect() : { left: -scrollX, top: -scrollY }, room = (dlg || main).getBoundingClientRect(), pad = 20, wide = Math.min(340, room.width - 2 * pad);
    box.style.width = Math.max(r.width, wide) + 'px'; box.style.left = Math.min(r.left, room.right - pad - Math.max(r.width, wide)) - o.left + 'px'; box.style.top = r.bottom - o.top + (dlg ? dlg.scrollTop : 0) + 4 + 'px';
    home.append(box); box.scrollIntoView({ block: 'nearest' });
  };
  addEventListener('input', e => { if (e.isTrusted && e.target.dataset?.people) show(e.target); }, true);
  addEventListener('focusout', () => { if (box) hide(); }, true);
  addEventListener('keydown', e => { if (!box || e.target !== field_) return; if (e.key === 'ArrowDown') mark(at + 1); else if (e.key === 'ArrowUp') mark(at < 0 ? -1 : at - 1); else if (e.key === 'Enter' && at >= 0) box.children[at].click(); else if (e.key === 'Escape') hide(); else return; e.preventDefault(); }, true);
  return { hide, find };
})();
// Only what is inside an open sheet can be tapped, so the message with Undo moves into it, and back out when it closes.
function sheet(...kids) { const s = $('sheet'), t = $('toast'); document.body.append(t); s.replaceChildren(...kids.flat(9).filter(Boolean)); if (!s.open) s.showModal(); if (t.className) s.append(t); }
const closeSheet = () => $('sheet').close();
$('sheet').addEventListener('close', () => { if ($('sheet').contains($('toast'))) document.body.append($('toast')); });
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };

// ---- Today ----
// A question list for a listing that was sold or deleted is not shown.
function tasks() { return Data.list('task').filter(t => !t.done && (!t.ask || (Data.get(t.listing) && active(Data.get(t.listing)))) && (t.people ? folks(t).length + (t.groups || []).length > 0 : !t.fill || Data.get(t.person)) && (!t.lead || leadOn(Data.get(t.lead))) && (!t.hold || (Data.get(t.listing) && held(Data.get(t.listing))))).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))); }
const taskRow = t => row(taskItem(t));
// One listing sent to many people is one line in Today, and opens to the names.
const folks = t => (t.people || []).map(id => Data.get(id)).filter(p => p && !(t.fill && p.phone));
const lacks = p => and([!p.phone && 'a mobile number', !p.via && 'where you talk', !tagsOf(p).length && 'if they are a client or cobroker'].filter(Boolean));
async function doneOne(id, who) {
  const t = Data.get(id), p = t.people?.includes(who) && Data.get(who); if (!t) return;
  if (p && !t.fill) await Data.save({ id: p.id, last: Date.now() }, o => ({ log: [...(o.log || []), { at: Date.now(), text: 'Followed up: ' + (t.what || 'done') }] }));
  const now = await Data.save({ id }, o => ({ people: o.people.filter(x => x !== who), groups: (o.groups || []).filter(x => x !== who) }));
  if (folks(now).length + (now.groups || []).length) return groupSheet(now); await Data.save({ id, done: Date.now() }); closeSheet(); toast('All done.');
}
function groupSheet(t) {
  const x = taskItem(t), line = (id, name, sub, open) => h('li', {}, h('button', { type: 'button', class: 'tick', 'aria-label': 'Done: ' + name, onclick: () => doneOne(t.id, id) }, h('i')), open ? h('button', { type: 'button', class: 'body', onclick: open }, h('b', {}, name), h('small', {}, sub)) : h('div', { class: 'body' }, h('b', {}, name), h('small', {}, sub)));
  sheet(h('h2', { tabindex: -1, autofocus: true }, x.title), !t.fill && h('p', { class: 'mut' }, x.sub),
    h('ul', { class: 'rows' }, folks(t).map(p => line(p.id, p.name, t.fill ? 'Add ' + lacks(p) + '.' : [roleText(p), p.via].filter(Boolean).join(', '), () => { if (!t.fill) return writeTo(p, { ...t, person: p.id, people: undefined, groups: undefined, part: t.id }); closeSheet(); go('pe-' + p.id); })), (t.groups || []).map(g => line(g, g, 'Group'))), btn('Close', closeSheet, 'plain'));
}
// Everything in Today is one kind of row: a circle to finish it, and a tap to open it with the message already written.
const row = x => h('li', {}, h('button', { type: 'button', class: 'tick', 'aria-label': 'Done: ' + x.title, onclick: x.tick }, h('i')), h('button', { type: 'button', class: 'body', onclick: x.open }, h('b', {}, x.title), h('small', {}, x.sub)), x.day && h('span', { class: x.late ? 'late' : 'day' }, x.day));
// Asking puts the listing away for two days. It comes back only if something important is still missing.
async function askLater(id, date) {
  const t = askTask(id), was = t && { date: t.date, wait: t.wait }, l = Data.get(id), asked = l.askedAt;
  const made = t ? await Data.save({ id: t.id, date, wait: true }) : await Data.make('task', { type: 'followup', ask: true, listing: id, person: person(l.source || '')?.id || '', what: '', date, wait: true });
  if (!t) await Data.save({ id, askedAt: Date.now(), noAsk: undefined });
  return async () => { if (t) return Data.save({ id: t.id, ...was }); await Data.remove(made.id); await Data.save({ id, askedAt: asked }); };
}
const askItem = (l, day = '') => found(l) ? { title: 'Check What the Title Says', sub: titled(l) + '.', day, late: false, act: 'Check It', open: () => foundSheet(l.id), tick: () => resolve(l.id) } : ({ title: 'Resolve ' + titled(l), sub: 'Missing ' + someOf(vital(l).map(g => g[1])) + '.', day, late: false, act: 'Resolve', open: () => go('ask-' + l.id), tick: () => resolve(l.id) });
function needSheet() {
  const all = toAsk().filter(([l, t]) => !t?.wait && !found(l)).map(x => x[0]);
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Listings That Need Details'), h('ul', { class: 'rows' }, all.map(l => { const x = askItem(l); return row({ ...x, title: titled(l), open: () => { closeSheet(); x.open(); } }); })), btn('Close', closeSheet, 'plain'));
}
const needItem = ls => ({ title: `${ls.length} Listings Need Details`, sub: `${titled(ls[0])} and ${ls.length - 1} more.`, act: 'See the Listings', open: needSheet, tick: needSheet });
const quietItem = p => ({ title: 'Check In With ' + p.name, sub: `${roleText(p)}. Last contact ${low(when(p.last || p.created))}.`, act: 'See the Message', open: () => writeTo(p), tick: async () => { const was = p.last; await Data.save({ id: p.id, last: Date.now() }); toast('Done.', 'Undo', () => Data.save({ id: p.id, last: was })); } });
function taskItem(t) {
  if (t.people) { const n = folks(t).length, g = (t.groups || []).length, late = t.date < inDays(0), who = [n && (n > 1 ? n + ' People' : folks(t)[0].name), g && plural(g, 'Group')].filter(Boolean).join(' and ');
    return { title: t.fill ? n > 1 ? `Complete Details of ${n} People` : `Complete ${who}’s Details` : 'Follow Up With ' + who, sub: t.fill ? folks(t).slice(0, 3).map(p => p.name).join(', ') + (n > 3 ? ` and ${n - 3} more.` : '.') : t.what, late, day: late ? 'Late' : t.date === inDays(0) ? '' : dayText(t.date), tick: () => finish(t), open: () => groupSheet(t), act: 'See the Names', rank: t.fill ? 8 : 3, at: t.date }; }
  if (t.type === 'viewing') return apptItem(t);
  const p = t.person && Data.get(t.person), l = t.listing && Data.get(t.listing), late = t.date < inDays(0), asking = t.ask && l, lead = t.lead && Data.get(t.lead);
  const title = lead ? 'Follow Up With ' + (p?.name || leadName(lead)) : t.fill ? `Complete ${p.name}’s Details` : asking ? 'Resolve ' + titled(l) : p ? p.name : t.hold && l ? 'Still On Hold? ' + titled(l) : t.what;
  const sub = lead ? [titled(l), lead.broker && leadName(lead), lead.stage, lead.note].filter(Boolean).join('. ') + '.' : t.fill ? 'Add ' + lacks(p) + '.' : asking ? '' : [p && roleText(p) && roleText(p) + '.', p && t.what, t.hold ? l?.holdNote : t.listing && Data.any(t.listing) && !(t.what || '').includes(titled(Data.any(t.listing))) && 'About ' + titled(Data.any(t.listing)) + '.'].filter(Boolean).map(x => t.hold ? x : x.replace(/[^.?!]$/, '$&.')).join(' ');
  const talk = p && !t.hold && !t.fill, day = late ? 'Late' : t.date === inDays(0) ? '' : dayText(t.date);
  if (asking) return askItem(l, t.date > inDays(0) ? dayText(t.date) : '');
  return { title, sub, day, late, tick: () => finish(t), open: () => talk ? writeTo(p, t) : lead ? editLead(lead) : t.hold && l ? go('l-' + l.id) : t.fill ? go('pe-' + t.person) : editTask(t), act: talk ? 'See the Message' : t.fill ? 'Add the Details' : t.hold ? 'Open the Listing' : '',
    rank: lead?.stage === 'Offered' ? 2 : t.fill ? 8 : t.hold ? 5 : 3, at: t.date + (t.time || '') };
}
// ---- Appointments ----
// A viewing or a meeting. Both are saved as a viewing, so everything saved before still works.
// The steps come from who is involved. t.ok holds what was ticked, t.msgs which messages were sent, and t.mine your own items.
const visit = t => t.meet ? 'Meeting' : 'Viewing', dayOf = ms => AI.day(new Date(ms)), shift = (d, n) => AI.day(new Date(dateOf(d).getTime() + n * DAY + 12 * 36e5));
// The listings of an appointment, in visiting order. t.listing is always the first one.
const visitIds = t => t.listings?.length ? t.listings : t.listing ? [t.listing] : [], visitsOf = t => visitIds(t).map(id => Data.any(id)).filter(Boolean);
// A confirmation is kept for each listing ("l:" and its id), so changing the listings only touches their own. The first version kept one for the only listing.
const marksOf = (t, box) => { const { giver, regiver, ...m } = t[box] || {}; if (giver) m['l:' + t.listing] ??= giver; if (regiver) m['rel:' + t.listing] ??= regiver; if (box === 'msgs' && t.told) m.buyer ??= 1; for (const [a, b] of [['buyer', 'b:'], ['rebuyer', 'reb:']]) if (a in m) { if (t.person) m[b + t.person] ??= m[a]; delete m[a]; } return m; };
const keysOf = (step, re = '') => step.ls ? step.ls.map(l => re + 'l:' + l.id) : [re + step.k];
function stepsOf(t) {
  const ls = visitsOf(t), gs = Data.guests(t), p = gs.length === 1 && gs[0], ok = marksOf(t, 'ok'), msgs = marksOf(t, 'msgs'), side = p && bringsBuyer(p) ? 'Buyer’s Broker' : ls[0] && !sells(ls[0]) ? 'Client' : 'Buyer', asks = [];
  const every = (m, keys) => keys.every(k => m[k]) ? Math.max(...keys.map(k => m[k])) : 0;
  // One step for each person who gave a listing, in visiting order. Several listings from one person are one step.
  if (!t.meet) for (const l of ls) { const who = (l.source || '').trim(), g = person(who); if (g && gs.some(x => x.id === g.id)) continue; const k = 'g:' + (g?.id || Parse.flat(who) || l.id), had = asks.find(x => x.k === k);
    if (had) { had.ls.push(l); continue; } asks.push({ k, ls: [l], p: g, who: g?.name || who, role: { Broker: 'Cobroker', Client: 'Owner' }[l.giver] || giverRole(g) || 'Owner or Cobroker' }); }
  const one = asks.length === 1; for (const x of asks) { x.name = !x.who ? 'Add Who to Contact' : 'Confirm With ' + (one ? 'the ' + x.role : x.who); x.wait = !x.who ? 'a Contact' : one ? x.role : x.who; }
  // Then one step for each person coming.
  for (const x of gs) { const plain = t.meet || !p; asks.push({ k: 'b:' + x.id, name: 'Confirm With ' + (plain ? x.name : 'the ' + side), wait: plain ? x.name : side, p: x, who: plain ? '' : x.name }); }
  for (const x of asks) { x.on = every(ok, keysOf(x)); x.sent = every(msgs, keysOf(x)); x.resent = every(msgs, keysOf(x, 're')); }
  // Reconfirming is the day before, or that morning. If you only confirmed on that same day, it moves to the morning, or is not needed.
  const all = asks.length > 0 && asks.every(s => s.on), last = all ? dayOf(Math.max(...asks.map(s => s.on))) : ''; let day = shift(t.date, t.re === 'same' ? 0 : -1);
  if (all && day <= last && !ok.re) day = last < t.date ? t.date : '';
  if (day && day < inDays(0) && !all) day = t.date;
  const many = asks.length > 1, re = asks.length > 0 && day && { k: 're', name: 'Reconfirm With ' + (asks.length > 2 ? 'Everyone' : many ? 'Both' : t.meet ? asks[0].p.name : asks[0].who ? 'the ' + asks[0].wait : 'the Owner or Cobroker'), day, on: ok.re, sent: asks.some(x => x.p) && asks.every(x => !x.p || x.resent), p: many ? null : asks[0].p, both: many };
  return { ls, asks, all, re: re || null, after: !t.meet && gs.length ? { k: 'after', name: p ? `Ask the ${side} for Feedback` : 'Ask for Feedback', day: shift(t.date, 1), p, both: !p, sent: p ? msgs.after : every(msgs, gs.map(x => 'a:' + x.id)) } : null, mine: (t.mine || []).map(x => ({ k: x.id, own: true, name: x.text, on: x.at, day: shift(t.date, -1) })) };
}
const giverRole = g => ({ Broker: 'Cobroker', Client: 'Owner' })[giverOf(g)];
// The one thing to do next, and the day it shows in Today.
function nextOf(t) {
  const s = stepsOf(t), now = inDays(0);
  if (t.held || t.date < now) return s.after ? { step: s.after, day: s.after.day } : { day: t.date };
  const ask = s.asks.find(x => !x.on); if (ask) return { step: ask, day: now };
  const rest = [s.re && !s.re.on && s.re, ...s.mine.filter(x => !x.on)].filter(Boolean).sort((a, b) => a.day.localeCompare(b.day))[0];
  return rest ? { step: rest, day: rest.day } : { day: t.date };
}
const dueOf = t => t.type === 'viewing' ? nextOf(t).day : t.date;
async function tickStep(id, step, on) {
  const t = Data.get(id); if (!t) return;
  if (step.k === 'after' && on) return finish(t);
  if (step.own) await Data.save({ id }, o => ({ mine: (o.mine || []).map(x => x.id === step.k ? { ...x, at: on ? Date.now() : 0 } : x) }));
  else await Data.save({ id }, o => ({ ok: { ...marksOf(o, 'ok'), ...Object.fromEntries(keysOf(step).map(k => [k, on ? Date.now() : 0])) } }));
  return true;
}
// Done with the visit itself. A viewing still asks for feedback the next day.
async function endAppt(t) {
  if (t.date > inDays(0) || t.held || t.date < inDays(0) || !stepsOf(t).after) return finish(t);
  await Data.save({ id: t.id, held: Date.now() }); toast('Done. I will remind you tomorrow to ask for feedback.', 'Undo', () => Data.save({ id: t.id, held: 0 }));
}
function apptItem(t) {
  const { step, day } = nextOf(t), now = inDays(0), name = Data.visitName(t), s = stepsOf(t), who = Data.withWhom(t), at = t.date === now ? clock(t.time) || 'Today' : dayText(t.date), open = () => go('ap-' + t.id), mix = t.date >= now && !t.held && mixed(t);
  if (mix) return { title: 'Check the Names', sub: mix.name, day: at, late: false, open, act: 'Check the Names', run: () => splitSheet(mix.id), tick: () => onePerson(mix.id), rank: t.date === now ? 0 : 1, at: t.date + (t.time || '') };
  if (!step || day > now) { const late = t.date < now; return { title: name, sub: [!t.meet && who && !name.includes(who) && 'With ' + who, !name.includes(gist(t) || ' ') && gist(t), s.all && 'Confirmed'].filter(Boolean).join('. '), day: late ? 'Late' : t.held ? '' : at, late, open, act: 'Open', tick: () => endAppt(t), rank: late ? 1 : 0, at: t.date + (t.time || '') }; }
  const sent = step.sent, late = step.k === 'after' && day < now;
  return { title: step.name, sub: (sent ? 'Message sent. ' : '') + name, day: late ? 'Late' : step.k === 'after' ? '' : at, late, open, act: sent ? '' : step.ls && !step.p ? 'Add Who to Contact' : step.p || step.both ? 'See the Message' : 'Open', run: step.ls && !step.p ? () => addContact(step.ls[0].id) : step.both ? () => step.k === 'after' ? afterSheet(t.id) : reSheet(t.id) : step.p ? () => writeTo(step.p, t, step.k) : open,
    tick: async () => { if (await tickStep(t.id, step, true)) toast(step.wait ? step.wait + ' confirmed.' : 'Done.', 'Undo', () => tickStep(t.id, step, false)); }, rank: sent ? 4 : step.k === 'after' ? 3 : t.date === now ? 0 : 1, at: t.date + (t.time || '') };
}
// Reconfirming: which day, and a message for each person.
function reSheet(id) {
  const t = Data.get(id), s = stepsOf(t), kinds = h('div', { class: 'chips wrap' }, [['before', 'The Day Before'], ['same', 'That Morning']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String((t.re || 'before') === v), onclick: async () => { await Data.save({ id, re: v }); reSheet(id); } }, n)));
  sheet(h('h2', { tabindex: -1, autofocus: true }, s.re?.name || 'Reconfirm'), kinds, s.asks.map(a => a.p && btn((a.resent ? 'Message Again: ' : 'Message ') + a.p.name, () => writeTo(a.p, t, 're' + a.k), 'soft')), btn('Close', closeSheet, 'plain'));
}
// Feedback from several people: a message for each.
function afterSheet(id) {
  const t = Data.get(id), sent = marksOf(t, 'msgs');
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Ask for Feedback'), Data.guests(t).map(p => btn((sent['a:' + p.id] ? 'Message Again: ' : 'Message ') + p.name, () => writeTo(p, t, 'a:' + p.id), 'soft')), btn('Close', closeSheet, 'plain'));
}
// Someone saved as "Ana, Ben" may be two people. You decide, and nothing is split by itself.
const mixed = t => Data.guests(t).find(p => /[^\s,;]\s*[,;]\s*[^\s,;]/.test(p.name) && !p.one);
const onePerson = async id => { await Data.save({ id, one: true }); toast('Kept as one person.', 'Undo', () => Data.save({ id, one: false })); };
function splitSheet(id) {
  const p = Data.get(id), who = namePicker([p.name], undefined, { label: 'Names', split: true });
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Are These Separate People?'), who.el, btn('Save as Separate People', async () => {
    const names = who.names().map(x => x.name); if (names.length < 2) return toast('Add another name, or tap It’s One Person.'); closeSheet(); const undo = await splitPerson(id, names); toast(`Saved as ${names.length} people.`, 'Undo', undo); render(); }),
  btn('It’s One Person', () => { closeSheet(); onePerson(id); }, 'soft'), btn('Cancel', closeSheet, 'plain'));
}
// The saved person becomes the first name, and the others are added. The appointment stays the same one, so its calendar event does too.
async function splitPerson(id, names) {
  const p = Data.get(id), key = Parse.flat(p.name), back = [], ids = []; let kept = false;
  const tied = Data.list('listing').some(l => [l.source, ...(l.sent || []).map(s => s.to)].some(n => n && Parse.flat(n) === key)) || Data.list('lead').some(x => x.person === id || x.broker === id);
  const open = Data.list('task').filter(t => t.type === 'viewing' && !t.done && Data.guests(t).some(x => x.id === id));
  for (const n of names) { let q = person(n);
    if (!q && !tied && !kept) { kept = true; q = await Data.save({ id, name: n }); back.push(() => Data.save({ id, name: p.name })); }
    else if (!q) { q = await Data.make('person', { name: n, tags: tagsOf(p), via: p.via || '', last: Date.now() }); const made = q.id; back.push(() => Data.remove(made)); }
    ids.push(q.id); }
  for (const t of open) { const all = [...new Set(Data.guests(t).flatMap(x => x.id === id ? ids : [x.id]))], { person: a, with: b, ok, msgs, told } = t;
    await Data.save({ id: t.id, person: all[0], with: all, ok: marksOf(t, 'ok'), msgs: marksOf(t, 'msgs'), told: false }); back.push(() => Data.save({ id: t.id, person: a, with: b, ok, msgs, told })); }
  return async () => { for (const f of back.reverse()) await f(); render(); };
}
// A listing with nobody recorded asks who to contact. The answer goes to the listing and to People.
function addContact(id) {
  const l = Data.get(id); if (!l) return; if (l.source?.trim()) return addGiver(id);
  let giver = l.giver || ''; const who = h('input', { type: 'text', 'data-people': 'on', autocomplete: 'off', placeholder: 'Name' }), kinds = h('div', { class: 'chips wrap' }), draw = () => kinds.replaceChildren(...[['Client', 'Owner'], ['Broker', 'Cobroker']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(giver === v), onclick: () => { giver = v; draw(); } }, n))); draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Who to Contact'), h('p', { class: 'mut' }, titled(l)), field('Name', who), kinds, btn('Save', async () => {
    const name = who.value.trim(); if (!name) return toast('Add a name first.'); const g = person(name); closeSheet(); await Data.save({ id, source: g?.name || name, giver: giver || giverOf(g) || undefined }); await addGiver(id); render(); }), btn('Cancel', closeSheet, 'plain'));
}
function viewAppt(id) {
  const t = Data.get(id); if (!t || t.type !== 'viewing') return [bar('Appointment'), h('p', { class: 'mut' }, 'This appointment is not here any more.')];
  const s = stepsOf(t), now = inDays(0), gs = Data.guests(t), mix = !t.done && mixed(t), over = t.date < now || !!t.held, wait = s.asks.find(x => !x.on);
  const state = t.done || (over && !s.after) ? 'Done' : over ? 'Waiting for Feedback' : wait ? 'Waiting for ' + wait.wait : s.asks.length ? 'Confirmed' : '';
  const line = (x, on, sub, right) => h('li', { class: on ? x.own ? 'off own' : 'off' : '' }, h('button', { type: 'button', class: 'tick' + (on ? ' on' : ''), 'aria-pressed': String(!!on), 'aria-label': x.name, onclick: () => tickStep(id, x, !on) }, h('i', {}, !!on && ic('check'))), h('button', { type: 'button', class: 'body', tabindex: -1, 'aria-hidden': 'true', onclick: () => tickStep(id, x, !on) }, h('b', {}, x.name), sub && h('small', {}, sub)), right);
  const sendBtn = x => h('button', { type: 'button', class: 'pillbtn', 'aria-label': 'Send to ' + x.p.name, onclick: () => writeTo(x.p, t, x.k) }, 'Send'), on = x => `Confirmed ${low(when(x.on))}`, several = s.ls.length > 1;
  const askLine = x => line(x, x.on, [!x.name.endsWith(x.who || ' ') && x.who, several && x.ls && x.ls.map(titled).join('. '), x.on ? on(x) : x.sent && 'Message sent'].filter(Boolean).join('. '), !x.on && !t.done && (x.p ? sendBtn(x) : x.ls && h('button', { type: 'button', class: 'pillbtn', onclick: () => addContact(x.ls[0].id) }, 'Add')));
  const reLine = x => line(x, x.on, x.on ? on(x) : `In Today ${/^(?:Today|Tomorrow)$/.test(dayText(x.day)) ? '' : 'on '}${low(dayText(x.day))}`.replace('In Today today', 'Today'), !x.on && !t.done && h('button', { type: 'button', class: 'pillbtn', onclick: () => reSheet(id) }, x.day <= now ? 'Send' : 'Change'));
  const ownLine = x => line(x, x.on, '', h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + x.name, onclick: async () => { const was = Data.get(id).mine; await Data.save({ id, mine: was.filter(y => y.id !== x.k) }); toast('Removed.', 'Undo', () => Data.save({ id, mine: was })); render(); } }, '×'));
  // Type a line and it is in. The box stays open for the next one.
  const box = h('input', { type: 'text', class: 'line', enterkeyhint: 'done', autocomplete: 'off', 'aria-label': 'Add an item', placeholder: 'Add an item', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); add(); } } });
  const add = async () => { const text = caps(box.value.trim()); if (!text) return box.focus(); box.value = ''; const x = { id: crypto.randomUUID(), text, at: 0 }; adder_.before(ownLine({ k: x.id, own: true, name: text })); box.focus(); await Data.save({ id }, o => ({ mine: [...(o.mine || []), x] })); };
  const adder_ = h('li', { class: 'additem' }, h('button', { type: 'button', class: 'tick', 'aria-label': 'Add', onmousedown: e => e.preventDefault(), onclick: add }, ic('plus')), box);
  const cal = !t.cal || t.done || over ? '' : !Data.calWaits(t) ? 'In Google Calendar' : Data.status.calendar === false || Data.status.old ? 'Not in Google Calendar Yet' : Data.status.calError ? 'Not in Google Calendar Yet. ' + Data.status.calError : 'Adding to Google Calendar…', row_ = (icon, a, act) => a && h('li', {}, ic(icon), act ? h('button', { type: 'button', class: 'link', onclick: act }, a) : h('span', {}, a));
  return [bar('Appointment', !t.done && btn('Edit', () => editTask(t), 'small')), state && h('p', { class: 'state_' + (wait && !over ? ' wait' : '') }, state), h('h1', {}, Data.visitName(t)),
    h('ul', { class: 'about' }, row_('cal', dateOf(t.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (t.time ? ', ' + clock(t.time) : '')), gs.map(p => row_('buyer', p.name, () => go('p-' + p.id))), s.ls.filter(l => !l.deleted).map((l, i) => row_('home', several ? `${i + 1}. ${titled(l)}` : t.meet ? titled(l) : fullType(l) + ', ' + cost(l), () => go('l-' + l.id))), cal && h('li', {}, ic(cal === 'In Google Calendar' ? 'check' : 'more'), h('span', {}, cal), cal.startsWith('Not') && h('button', { type: 'button', class: 'pillbtn', onclick: () => Data.status.calError ? Data.sync() : go('update') }, Data.status.calError ? 'Try Again' : 'Set Up'))),
    mix && h('div', { class: 'warnbox askbox' }, h('div', {}, h('b', {}, 'Is This More Than One Person?'), mix.name), h('div', { class: 'chips wrap' }, h('button', { type: 'button', onclick: () => splitSheet(mix.id) }, 'Separate People'), h('button', { type: 'button', onclick: () => onePerson(mix.id) }, 'One Person'))),
    t.what && h('p', { class: 'notes' }, t.what),
    h('h2', {}, 'Before'), h('ul', { class: 'rows steps_' }, s.asks.map(askLine), s.re && reLine(s.re), s.mine.map(ownLine), !t.done && adder_),
    s.after && [h('h2', {}, 'After'), h('ul', { class: 'rows steps_' }, line(s.after, t.done, t.done ? '' : `In Today on ${dayText(s.after.day)}`.replace(/on (Today|Tomorrow)$/, (_, d) => d.toLowerCase()).replace('In Today today', 'Today'), !t.done && over && (s.after.both ? h('button', { type: 'button', class: 'pillbtn', onclick: () => afterSheet(id) }, 'Send') : sendBtn(s.after))))],
    !t.done && !over && t.date === now && h('div', { class: 'foot' }, btn(visit(t) + ' Done', () => endAppt(t)))];
}
// The first words of a long note, for a single line in a list.
const gist = t => Data.gist(t.what);
// ---- A message for each to-do ----
// Written from what the app already knows. The place is the village or barangay, never the exact address.
// "Leo Sample and Mia Sample" is "Leo and Mia". Commas and other marks around a name never reach the message.
const TITLED = /^(?:(?:tito|tita|sir|ma['’]?am|mam|kuya|ate|atty|engr|arch|dr|dra|mr|mrs|ms|boss|bro|sis)\.?|ma\.)$/i;
const first = n => and((n || '').replace(/^[^\p{L}\p{N}]+/u, '').split(/[,;:/|(\n]/)[0].split(/\s+(?:and|&|at)\s+/i).slice(0, 2).map(x => { const w = x.trim().split(/\s+/), t = TITLED.test(w[0]); return (t ? w.slice(0, 2).join(' ') : w[0]).replace(t && w.length < 2 ? /[^\p{L}\p{N}.]+$/u : /[^\p{L}\p{N}]+$/u, ''); }).filter(Boolean));
const spot = l => { const at = l.village || l.brgy || l.city; return `the ${l.type ? kind(l).toLowerCase().replace('&', 'and') : 'property'}${at ? ' in ' + at : ''}`; };
// "The house and lot in Kapitolyo and the 300 sqm lot in Kapitolyo". The size tells two alike apart, and more than three are only counted.
function spots(ls) {
  if (ls.length > 3) return ls.length + ' properties'; const all = ls.map(spot);
  return and([...new Set(all.map((x, i) => { const size = ls[i].lot || ls[i].floor; return size && all.indexOf(x) !== all.lastIndexOf(x) ? x.replace('the ', `the ${size.toLocaleString('en-US')} sqm `) : x; }))]);
}
function draftFor(p, t, k = '') {
  const visit_ = t?.type === 'viewing' && k ? stepsOf(t) : null, for_ = visit_?.asks.find(x => x.k === k.replace(/^re(?=[gb]:)/, ''));
  const ls = for_?.ls || (t ? visitsOf(t) : []), l = ls[0], lead = t?.lead && Data.get(t.lead), broker = lead ? !!lead.broker : bringsBuyer(p), it = l ? spots(ls) : '';
  const after = k === 'after' || k.startsWith('a:'), say = () => {
    if (t?.type === 'viewing' && !after && t.date >= inDays(0)) { const d = dayText(t.date), soon = /^(?:Today|Tomorrow)$/.test(d), on = (soon ? low(d) : 'on ' + d) + (t.time ? ' at ' + clock(t.time) : ''), of = it && (t.meet ? ' about ' : ' of ') + it;
      // Only the first stop starts at that time. The others are told it is after.
      const later = for_?.ls && visit_.ls[0] !== for_.ls[0] && t.time ? (soon ? low(d) : 'on ' + d) + ', after ' + clock(t.time) : on;
      if (k.startsWith('g:')) return `I have a ${l && !sells(l) ? 'client' : 'buyer'} who would like to view ${it || 'the property'} ${later}. Is that okay with you?`;
      if (k.startsWith('reg:')) return `Just confirming the viewing${of} ${later}. Thank you!`;
      if (k.startsWith('b:')) return `Our ${low(visit(t).toLowerCase())}${of} is set for ${on.replace(/^on /, '')}. Does that still work for ${broker && !t.meet ? 'your buyer' : 'you'}?`; }
    if (t?.type === 'viewing' && !after && t.date >= inDays(0)) return `Just confirming our ${t.meet ? 'meeting' : 'viewing'}${it && (t.meet ? ' about ' : ' of ') + it} ${/^(?:Today|Tomorrow)$/.test(dayText(t.date)) ? low(dayText(t.date)) : 'on ' + dayText(t.date)}${t.time ? ' at ' + clock(t.time) : ''}. See you there!`;
    if (t?.meet) return 'Thank you for your time at our meeting. If you have any questions, just message me.';
    if (t?.type === 'viewing' || /how the viewing went/i.test(t?.what || '')) return broker ? `Thank you for the viewing${it && ' of ' + it}. How did your buyer find ${ls.length > 1 ? 'them' : 'it'}?` : `Thank you for viewing ${it || 'the property'}. How did you find ${ls.length > 1 ? 'them' : 'it'}?`;
    if (lead?.stage === 'Offered') return `I am following up on ${broker ? 'your buyer’s' : 'your'} offer for ${it}. Is there any update?`;
    if (lead && broker) return `I am following up on ${it}. Is your ${l && !sells(l) ? 'client' : 'buyer'} still interested, or is there anything I can check for them?`;
    if (lead) return `I am following up on ${it}. Are you still interested? ${lead.stage === 'Viewing' ? 'If you have any questions, I can check them for you.' : 'I can answer questions or arrange a viewing.'}`;
    if (/on our meeting/i.test(t?.what || '')) return `I am following up on our meeting${it && ' about ' + it}.`;
    if (t) return it ? `I am following up on ${it}.` : 'I am just following up.';
    const w = p.wants || {};
    if (has(p, 'Buyer')) return `Are you still looking for ${w.types?.length === 1 ? 'a ' + kind({ type: w.types[0] }).toLowerCase().replace('&', 'and') : 'a property'}${w.areas ? ' in ' + w.areas : ''}? I can send you options that fit.${has(p, 'Seller') ? ' And is your own property still available at the same price?' : ''}`;
    if (has(p, 'Seller')) return 'I am checking in about your property. Is it still available, and is the price still the same?';
    return 'I hope you are well. If you or anyone you know needs help with a property, just message me.';
  };
  return `Hi${first(p.name) ? ' ' + first(p.name) : ''}, good day! ${say()}`;
}
// Opens a to-do that needs a message. You read it, change it if you like, and send it yourself.
function writeTo(p, t, k = '') {
  const box = h('textarea', { rows: 4, class: 'note-msg', 'aria-label': 'Message' }), viewing = t?.type === 'viewing', lead = t?.lead && Data.get(t.lead), name = viewing ? 'Appointment' : 'Reminder'; box.value = draftFor(p, t, k === 're' ? 're' + stepsOf(t).asks[0].k : k);
  const fit = !t && has(p, 'Buyer') ? listings().filter(l => Parse.fits(p.wants || {}, l)) : [], then = f => () => { closeSheet(); f(); };
  const sent = async () => { closeSheet(); if (t?.part) return doneOne(t.part, p.id); if (viewing && k !== 'after') { await Data.save({ id: t.id }, o => { const re = /^re(?=[gb]:|$)/.test(k) ? 're' : '', x = stepsOf(o).asks.find(x => k === 're' ? true : re + x.k === k); return { msgs: { ...marksOf(o, 'msgs'), ...Object.fromEntries((x ? keysOf(x, re) : [k]).map(y => [y, Date.now()])) } }; }); await Data.save({ id: p.id, last: Date.now() }); return; } if (t) return finish(Data.get(t.id)); await Data.save({ id: p.id, last: Date.now() }, o => ({ log: [...(o.log || []), { at: Date.now(), text: 'Checked in.' }] })); };
  const copy = btn('Copy text', async () => { try { await navigator.clipboard.writeText(box.value); } catch { box.select(); return toast('Press and hold the message to copy it.'); } await sent(); toast('Copied. Paste it in your chat.'); }, navigator.share ? 'soft' : 'main', 'copy');
  const share = navigator.share && btn('Share', async () => { try { await navigator.share({ text: box.value }); } catch (e) { if (e.name !== 'AbortError') toast('Sharing did not work here. Use Copy Text.'); return; } await sent(); }, 'main', 'send');
  const about = t && taskItem(t), page = viewing && location.hash === '#ap-' + t.id;
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Message ' + p.name), about && h('p', { class: 'mut' }, viewing ? Data.visitName(t) : about.sub), box, h('div', { class: 'two' }, copy, share),
    fit.length > 0 && btn(`Send ${plural(fit.length, 'listing')} That Fit`, then(() => { sendTo = p.name; go('send-' + fit.map(l => l.id).join(',')); }), 'plain'),
    lead ? btn('Stage and Reminder', then(() => editLead(lead)), 'plain') : t?.part ? btn('Back to the Names', () => groupSheet(Data.get(t.part)), 'plain') : viewing ? !page && btn('Open the Appointment', then(() => go('ap-' + t.id)), 'plain') : t ? btn('Edit ' + name, then(() => editTask(t)), 'plain') : btn('Open in People', then(() => go('p-' + p.id)), 'plain'), btn('Cancel', closeSheet, 'plain'));
}
// ---- What a listing is still missing ----
// What buyers ask first, for each type. Each one: a key, a short name, and the question for whoever gave the listing. The ones marked 1 are worth a follow-up by themselves.
function gaps(l) {
  const built = l.type && !isLand(l), home = !l.landOnly && ['House and lot', 'Townhouse', 'Condo'].includes(l.type), condo = l.type === 'Condo', out = [], add = (on, ...x) => { if (on && !l.known?.includes(x[0])) out.push(x); }, placed = l.village || l.brgy || l.address, sale = sells(l), deed = condo ? 'CCT' : 'TCT', notes = [l.remarks, l.taxes, l.other].join(' ');
  for (const x of l.check || []) { const q = x.match(/^[^?]*\?/)?.[0]; if (q && !/^(?:please check|the message|is [₱\d])/i.test(x)) add(true, 'check', 'one unclear point', q, 1); }
  add(!l.type, 'type', 'the type', 'What type of property is it?', 1);
  add(sale && !l.price, 'price', 'the price', 'What is the asking price?', 1);
  add(rents(l) && !l.rent, 'rent', 'the monthly rent', 'How much is the monthly rent?', 1);
  add(!placed, 'place', 'the location', l.city ? `Where in ${l.city} is it? The village or barangay is enough for now.` : 'Where is it? The village or barangay and the city are enough for now.', 1);
  add(!l.lot && !condo, 'lot', 'the lot area', 'What is the lot area?', 1);
  add(built && !l.floor, 'floor', condo ? 'the unit area' : 'the floor area', condo ? 'What is the size of the unit?' : 'What is the floor area, even an estimate?', 1);
  add(home && !l.beds, 'beds', 'the bedrooms', 'How many bedrooms does it have?', 1);
  add(home && !l.baths, 'baths', 'the T&B', 'How many toilets and baths does it have?', 1);
  const whereabouts = () => {
    if (placed && condo) add(!l.building && !atHouse(l), 'building', 'the building', 'Which building is it in?', 1);
    if (placed && !condo) { const none = !atHouse(l) && !l.block; add(none, 'address', 'the exact address', 'What is the exact address?', 1); add(!none && !atHouse(l) && l.type !== 'Lot', 'house', 'the house number', 'What is the house number?', 1); }
  };
  if (!rents(l)) whereabouts();
  if (rents(l)) {
    if (built) add(!l.furnish, 'furnish', 'the turnover', 'How will it be turned over: bare, semi-furnished, furnished or as-is-where-is?', 1);
    if (built) add(!l.repairs && !/as-is/i.test(l.furnish || ''), 'repairs', 'repairs', 'Is the owner willing to do repairs, repainting or renovation before move-in? If yes, which ones, and who will pay?', 1);
    add(!l.upfront, 'upfront', 'the advance and deposit', 'How many months are the advance and deposit?', 1);
    whereabouts();
    add(!l.term, 'term', 'the minimum lease', 'What is the minimum lease?');
    add(!l.movein, 'movein', 'the move-in date', 'When can a tenant move in?');
  }
  if (sale) {
    const tax = !payOf(l, 'sellerTax'), fee = !payOf(l, 'broker'); add(tax || fee, 'pays', 'who pays', tax && fee ? 'Is the price gross or net? I would like to know who pays the CGT or EWT, and if the broker’s fee is already included.' : fee ? 'Is the broker’s fee already included in the price?' : 'Who will pay the CGT or EWT, the seller or the buyer?', 1);
    add(!l.titleHolder, 'titleHolder', `the ${deed} holder`, `Is the ${deed} under an individual or a corporation?`, 1);
    add(!l.titleNote, 'titleNote', 'the title status', 'Is the title clean, with no mortgage or other issues?', 1);
    add(vatOn(l) && !payOf(l, 'vat'), 'vat', 'the VAT', 'Is the sale subject to VAT? If yes, who will pay it?', 1);
    // The rest is good to know. It is listed, but only goes in the message if you tick it.
    add(/tax amount is not final|tax[^.]{0,40}\b(?:not (?:yet )?final|to be (?:computed|confirmed|determined)|tba)\b/i.test(notes), 'taxAmount', 'the seller’s tax amount', 'Is the amount of the seller’s tax final already?');
    add(!/\d ?%[^.]{0,40}(?:commission|fee|pf\b)|(?:commission|fee|pf\b)[^.]{0,40}\d ?%/i.test(notes), 'commission', 'the commission', l.giver === 'Client' ? 'How much is the broker’s fee you have in mind?' : 'How much is the commission?');
  }
  add(l.giver === 'Broker' && !/shar|split|50 ?[-\/] ?50/i.test(notes), 'share', 'the commission sharing', 'How will we share the commission?');
  add(l.giver === 'Broker' && !/\bdirect\b/i.test(notes), 'direct', 'if direct to the owner', 'Are you direct to the owner?');
  add(l.giver === 'Client' && !/\b(?:owner|heir|authori[sz]ed|spa)\b/i.test(notes), 'owner', 'whose property it is', 'Is the property under your name? If not, who can sign for it?');
  add(condo && placed && !l.unit, 'unit', 'the unit number', 'Which unit is it?');
  add(l.floorMax, 'floorExact', condo ? 'the exact unit area' : 'the exact floor area', `What is the exact ${condo ? 'unit' : 'floor'} area? I have ${size('floor', l)} sqm.`);
  add(l.lotMax, 'lotExact', 'the exact lot area', `What is the exact lot area on the title? I have ${size('lot', l)} sqm.`);
  add(!l.pin, 'pin', 'the map link', 'Can you send me the Google Maps pin?');
  add((condo || (l.type !== 'Commercial' && (l.village || /compound/i.test(l.gate || '')))) && !l.dues, 'dues', 'the monthly dues', 'How much are the monthly dues?');
  add(home && !l.cars, 'cars', 'parking', condo ? 'How many parking slots come with it?' : 'How many cars fit in the garage?');
  add(l.type === 'Townhouse' && !l.gate, 'gate', 'the gate', 'Does it have its own gate, or is it inside a compound?');
  add(built && !l.condition && !l.age, 'condition', 'the age and condition', `How old is ${condo ? 'the unit' : 'it'}, and has it been renovated?`);
  add((built || l.landOnly) && !l.tenants && !rents(l), 'tenants', 'the occupancy', 'Is it tenanted now? If yes, until when?');
  add(l.tenants === 'Tenanted' && !l.until, 'until', 'when the lease ends', 'Until when is the tenant’s lease?');
  add(condo && !l.furnish && !rents(l), 'furnish', 'the furnishing', 'Does it come furnished?');
  add(l.type === 'Lot' && !l.class, 'class', 'the classification', 'Is the lot residential or commercial?');
  add(isLand(l) && !l.front, 'front', 'the frontage', 'How many meters is the frontage?');
  add(!l.photos?.length, 'photos', 'photos', `Do you have photos I can share with ${rents(l) ? 'clients' : 'buyers'}?`);
  return out;
}
const vital = l => { const known = covered(l); return gaps(l).filter(g => g[3] && !known.has(g[0])); }, someOf = (a, n = 4) => and(a.length > n ? [...a.slice(0, n - 1), `${a.length - n + 1} more`] : a);
const mustAsk = l => gaps(l).some(g => g[3]);
// One follow-up for each listing, never one for each missing detail. It is added once, so clearing it keeps it away.
async function addAsk(id) {
  const l = Data.get(id); if (!l || l.askedAt || !active(l) || !mustAsk(l)) return false;
  await Data.save({ id, askedAt: Date.now() }); await Data.make('task', { type: 'followup', ask: true, listing: id, person: person(l.source || '')?.id || '', what: '', date: inDays(1) }); return true;
}
// ---- What the uploaded papers already answer ----
// Google AI reads the title, tax declaration and lot plan only when you tap Read Documents With AI. What it finds waits on the listing until you check it.
const PAPERS = ['TCT', 'CCT', 'Tax Declaration', 'Lot Plan'], papersOf = l => (l.docs || []).filter(d => PAPERS.includes(d.kind) && !d.check).sort((a, b) => PAPERS.indexOf(a.kind) - PAPERS.indexOf(b.kind)).slice(0, 12), papersKey = l => papersOf(l).map(d => d.id).sort().join();
const readingNow = new Map(), readError = new Map(); let sortingDocs = 0;
function found(l) {
  if (!l.papers || l.papers.done || !l.papers.key.split(',').every(x => papersOf(l).some(d => d.id === x)) || !sells(l)) return null;
  const { titles, tax, plan, missing } = l.papers.got, rows = [], flags = [], condo = l.type === 'Condo', deeds = papersOf(l).some(d => /^[TC]CT$/.test(d.kind)), one = titles.length === 1 ? titles[0] : null, all = k => titles.length && titles.every(t => t[k] && t[k] === titles[0][k]) ? titles[0][k] : '';
  // Something new is ticked. Something different from the listing is shown, but you have to tick it.
  const add = (k, name, value, was, note) => { if (value) rows.push({ k, name, value, was: was || '', note, on: !was }); };
  const holder = { individual: 'Individual/s', corporation: 'Corporation' }[all('holder')]; if (holder && holder !== l.titleHolder) add('titleHolder', condo ? 'CCT Holder' : 'TCT Holder', holder, l.titleHolder);
  const marks = titles.flatMap(t => t.entries), live = marks.filter(e => !e.cancelled), unseen = deeds && (!titles.length || titles.some(t => t.memo === 'missing' || t.memo === 'unreadable') || missing.length > 0);
  const status = live.some(e => e.kind === 'mortgage') ? 'Mortgaged' : live.some(e => e.kind === 'estate') ? 'Estate or inherited' : marks.length || titles.some(t => t.memo === 'entries') ? 'With annotations' : deeds && !unseen ? 'No annotations on title copy' : '';
  if (status && status !== l.titleNote && !(l.titleNote === 'Clean title' && !marks.length && status !== 'With annotations')) add('titleNote', 'Land Title', status, l.titleNote, marks.map(e => e.say.replace(/\.$/, '') + (e.cancelled ? ' (cancelled)' : '')).join('. '));
  if (unseen) flags.push(missing.length ? 'Not seen or not readable: ' + missing.join('; ') + '.' : 'The page for annotations was not seen or could not be read.'); if (unseen && !l.titleNote && !status) flags.push('The title status is still open.');
  const near = (a, b) => Math.abs(a - b) < .5, k = condo ? 'floor' : 'lot', have = l[k], within = v => l[k + 'Max'] ? v >= have && v <= l[k + 'Max'] : near(v, have), sum = titles.reduce((n, t) => n + (t.area || 0), 0);
  if (one?.area) { if (!have || !within(one.area)) add(k, condo ? 'Unit Area' : 'Lot Area', one.area, have && size(k, l) + ' sqm'); else if (l[k + 'Max']) rows.push({ k, name: condo ? 'Unit Area' : 'Lot Area', value: one.area, was: size(k, l) + ' sqm', on: true }); if (have && !within(one.area)) flags.push(`The title says ${one.area.toLocaleString('en-US')} sqm, but the listing says ${size(k, l)} sqm.`); }
  else if (titles.length > 1 && sum) { const each_ = titles.map(t => (t.area || 0).toLocaleString('en-US') + ' sqm').join(' and '); if (!have || !within(sum)) flags.push(`There are ${titles.length} titles: ${each_}.` + (have ? ` The listing says ${size(k, l)} sqm.` : ' Please add the lot area yourself.')); }
  const base = one?.area || (!titles.length && have && !l[k + 'Max'] ? have : 0); for (const [n, a] of [['lot plan', plan.area], ['tax declaration', tax.area]]) if (a && base && !condo && !near(a, base)) flags.push(`The ${n} says ${a.toLocaleString('en-US')} sqm, but the ${one ? 'title' : 'listing'} says ${base.toLocaleString('en-US')} sqm.`);
  const flat = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), mine = { block: l.block?.match(/\bbl(?:oc)?k\.?\s*([\w-]+)/i)?.[1], lot: l.block?.match(/\blot\.?\s*([\w-]+)/i)?.[1] }, at = one && (one.block || one.lot) ? one : !titles.length ? plan : {}, place = [at.block && 'Block ' + at.block, at.lot && 'Lot ' + at.lot].filter(Boolean).join(', ');
  if (!condo && place) { const odd = ['block', 'lot'].some(x => at[x] && mine[x] && flat(at[x]) !== flat(mine[x])); if (odd) flags.push(`The ${one ? 'title' : 'lot plan'} says ${place}, but the listing says ${l.block}.`); if (!l.block || odd) add('block', 'Block and Lot', place, l.block); }
  if (one && !condo && ['block', 'lot'].some(x => plan[x] && one[x] && flat(plan[x]) !== flat(one[x]))) flags.push(`The lot plan says ${[plan.block && 'Block ' + plan.block, plan.lot && 'Lot ' + plan.lot].filter(Boolean).join(', ')}, but the title says ${place}.`);
  if (condo && one?.unit && !l.unit) add('unit', 'Unit', /^\w*\d\w*$/.test(one.unit) ? 'Unit ' + one.unit : one.unit);
  if (plan.front && !condo && fieldsOf(l).includes('front') && !(l.front && near(plan.front, l.front))) add('front', 'Frontage', plan.front, l.front && l.front + ' m');
  // Names and numbers stay in the private notes, which are never sent.
  const said = Parse.flat(l.remarks || ''), notes = [...titles.flatMap(t => [t.owner && 'Registered owner: ' + t.owner, t.number && 'Title number: ' + t.number, ...t.entries.map(e => 'On the title: ' + e.say.replace(/\.$/, '') + (e.cancelled ? ' (cancelled)' : ''))]), !titles.length && tax.owner && 'Owner on the tax declaration: ' + tax.owner].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i && !said.includes(Parse.flat(x)));
  if (notes.length) rows.push({ k: 'remarks', name: 'Private Notes', value: notes.join('. '), was: '', on: true });
  return rows.length || flags.length ? { rows, flags } : null;
}
// The questions that are answered already, once you have checked them.
const covered = l => new Set((found(l)?.rows || []).filter(r => r.on).flatMap(r => ({ lot: ['lot', 'lotExact'], floor: ['floor', 'floorExact'], block: ['block', 'address'] })[r.k] || [r.k]));
async function readPapers(id) {
  const l = Data.get(id), key = l && papersKey(l); if (!key) return; const busy = readingNow.get(id); if (busy) return busy;
  const job = (async () => {
    try {
      const files = []; let size_ = 0;
      for (const d of papersOf(l)) { const f = await Promise.race([Data.original(d), new Promise((_, no) => setTimeout(() => no(new Error('The files took too long to load')), 60000))]); let b = f; if (f.type.startsWith('image/')) try { b = await Data.small(f, i => 2200 / Math.max(i.width, i.height)); } catch {} if ((size_ += b.size) > 14e6) throw new Error('The files are too big to read together'); files.push({ type: b.type || d.type || 'image/jpeg', data: await base64(b) }); }
      const got = await AI.papers(files, aiKey); readError.delete(id); readingNow.delete(id); await Data.save({ id }, now => papersKey(now) === key ? { papers: { key, at: Date.now(), got } } : {});
    } catch (e) { readError.set(id, [key, e.message]); } finally { readingNow.delete(id); }
  })(); readingNow.set(id, job); return job;
}
// Offered only while a title detail is missing, and never started by the app.
const readable = l => !!aiKey && active(l) && sells(l) && !!papersKey(l) && l.papers?.key !== papersKey(l) && !found(l) && !readingNow.has(l.id) && vital(l).some(g => /^title/.test(g[0]));
const readButton = (l, again) => readable(l) && btn('Read Documents With AI', () => { readError.delete(l.id); readPapers(l.id); again(); }, 'soft', 'spark');
// One card, in place of the questions the papers answer.
function papersCard(id, after) {
  const box = h('div', { role: 'status' }), row = (name, text, act, f) => h('button', { type: 'button', class: 'missing', onclick: f }, h('span', {}, h('b', {}, name), h('small', {}, text)), h('span', { class: 'day' }, act));
  const draw = () => { const l = Data.get(id), key = l && active(l) && sells(l) && papersKey(l), f = key && found(l), error = readError.get(id), job = readingNow.get(id); if (!key) return box.replaceChildren();
    if (f) { const names = f.rows.filter(r => r.k !== 'remarks').map(r => r.name); return box.replaceChildren(row('Found in Your Documents', names.length ? and(names) : f.flags[0] || 'Private notes', 'Check', () => foundSheet(id))); }
    if (job) { const names = [...new Set(papersOf(l).map(d => /^[TC]CT$/.test(d.kind) ? d.kind : d.kind.toLowerCase()))]; box.replaceChildren(h('p', { class: 'reading mut' }, h('i', { class: 'spin', 'aria-hidden': 'true' }), `Reading your ${and(names)} for the title details…`)); job.then(() => { if (!box.isConnected) return; draw(); after?.(); }); return; }
    if (error?.[0] === key) return box.replaceChildren(...(l.titleHolder && l.titleNote ? [] : [row('Your Documents Were Not Read', error[1] + '.', 'Try Again', () => { readError.delete(id); readPapers(id); draw(); })]));
    box.replaceChildren(); };
  draw(); return box;
}
function foundSheet(id) {
  const l = Data.get(id), f = l && found(l); if (!f) return;
  const show = r => ['lot', 'floor'].includes(r.k) ? r.value.toLocaleString('en-US') + ' sqm' : r.k === 'front' ? r.value + ' meters' : r.value;
  const rows = f.rows.map(r => { const tick = h('input', { type: 'checkbox', checked: r.on, 'aria-label': r.name }), pick = r.k === 'titleNote' && choose(LAND_TITLES.map(t => [t, caps(t)]), r.value); if (pick) { pick.setAttribute('aria-label', 'Title status'); pick.onchange = () => { tick.checked = true; }; } return { ...r, tick, pick, el: h('li', {}, h('div', { class: 'found' }, h('label', { class: 'check tall' }, tick, h('span', {}, h('b', {}, r.name), !pick && h('small', {}, show(r)), r.was && h('small', {}, 'The listing says ' + r.was + '.'), r.note && h('small', {}, r.note + '.'))), pick)) }; });
  const save = async () => {
    const was = Data.get(id), o = { papers: { ...was.papers, got: undefined, done: true } }; for (const r of rows) if (r.tick.checked) { if (r.k === 'remarks') o.remarks = [was.remarks?.replace(/\.$/, ''), r.value].filter(Boolean).join('. '); else o[r.k] = r.pick ? r.pick.value : r.value; if (['lot', 'floor'].includes(r.k)) o[r.k + 'Max'] = undefined; }
    closeSheet(); await Data.save({ id, ...o }); const undo = async () => { await Data.save({ id, ...Object.fromEntries(Object.keys(o).map(k => [k, was[k]])) }); render(); }, left = vital(Data.get(id)); render(); toast(left.length ? 'Saved. Still missing: ' + someOf(left.map(g => g[1]), 3) + '.' : 'Saved. Nothing important is missing now.', 'Undo', undo);
  };
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Found in Your Documents'), h('p', { class: 'mut' }, 'Read by Google AI. Compare it with the title before you save.'), checkBox(f.flags), h('ul', { class: 'rows' }, rows.map(r => r.el)), btn(rows.length ? 'Save the Ticked Ones' : 'Got It', save), btn('Not Now', closeSheet, 'plain'));
}
const askTask = id => Data.list('task').find(t => t.ask && !t.done && t.listing === id);
function viewAsk(id) {
  const l = Data.get(id); if (answers.id !== id) answers = { id, v: {}, text: '' }; if (!l) return [bar('Resolve'), h('p', { class: 'mut' }, 'This listing is not here any more.')];
  const all = gaps(l), t = askTask(id), ticked = new Set(), tickAll = () => { const known = covered(Data.get(id)); ticked.clear(); all.map((g, i) => g[3] && !known.has(g[0]) ? i : -1).filter(i => i >= 0).slice(0, 4).forEach(i => ticked.add(i)); }; tickAll(); let edited = false;
  const who = h('input', { type: 'text', value: l.source || '', 'data-people': 'on', autocomplete: 'off', placeholder: 'Name', onchange: async () => { const n = who.value.trim(); const g = !l.giver && giverOf(person(n)), via = !l.via && person(n)?.via; await Data.save({ id, source: n || undefined, ...(g ? { giver: g } : {}), ...(via ? { via } : {}) }); g ? render() : draw(); await addGiver(id); } });
  const role = h('div', { class: 'chips giver', role: 'group', 'aria-label': 'Broker or client' }, [...GIVERS, ''].map(g => h('button', { type: 'button', 'aria-pressed': String((l.giver || '') === g), onclick: async () => { await setRole(await Data.save({ id, giver: g || undefined })); render(); } }, g || 'Not Stated')));
  const words = () => { if (!ticked.size) return ''; const qs = all.filter((_, i) => ticked.has(i)).map(g => g[2]), at = l.village || l.brgy || l.city, what = l.type ? kind(l).toLowerCase().replace('&', 'and') : 'property'; return `Hi${who.value.trim() ? ' ' + first(who.value) : ''}, thank you for ${l.giver === 'Client' ? `telling me about your ${what}` : `sharing the ${what}`}${at ? ' in ' + at : ''}. I would like to offer it to my ${rents(l) ? 'clients' : 'buyers'}. May I ask ${qs.length > 1 ? 'a few things' : 'one thing'}?\n\n${qs.length > 1 ? qs.map((q, i) => `${i + 1}. ${q}`).join('\n') : qs[0] || ''}\n\nThank you!`; };
  const box = h('textarea', { rows: 14, class: 'msg fitted', 'aria-label': 'Message', placeholder: 'Tick what you want to ask.', oninput: () => { edited = true; } }), draw = () => { if (!edited) box.value = words(); }; draw();
  const sent = async () => { const d = inDays(2); days.show(d); await askLater(id, d); const p = person(who.value); if (p) await Data.save({ id: p.id, last: Date.now() }); };
  const copy = btn('Copy text', async () => { try { await navigator.clipboard.writeText(box.value); await sent(); toast('Copied. I will remind you in 2 days if something is still missing.'); } catch { box.select(); toast('Press and hold the message to copy it.'); } }, 'soft', 'copy');
  const share = navigator.share && btn('Share', async () => { try { await navigator.share({ text: box.value }); await sent(); toast('Shared. I will remind you in 2 days if something is still missing.'); } catch (e) { if (e.name !== 'AbortError') toast('Sharing did not work here. Use Copy Text.'); } }, 'soft', 'send');
  const setDay = async day => { await askLater(id, day); toast(remindText(day)); };
  const days = dayChips(t?.date || '', setDay, [['Tomorrow', 1], ['In 3 Days', 3], ['Next Week', 7]]);
  // Everything can also be typed or pasted at once.
  const reply = h('textarea', { rows: 2, class: 'line', 'aria-label': 'Type or paste the answers', placeholder: 'Or type it all here, like: individual, 3% broker’s fee', value: answers.text, oninput: () => { answers.text = reply.value; tell(); } }), state = h('p', { class: 'state', role: 'status', hidden: true }), found_ = h('div', { role: 'status' });
  const drawFound = () => { const f = answers.found; found_.replaceChildren(...(!f ? [] : [f.rows.length ? h('ul', { class: 'rows' }, f.rows.map(r => h('li', {}, h('label', { class: 'check tall' }, h('input', { type: 'checkbox', checked: r.on, onchange: e => { r.on = e.target.checked; } }), h('span', {}, h('b', {}, nameGot(r.k, l)), h('small', {}, showGot(r.k, r.said, l) + (l[r.k] && !['pays', 'other', 'remarks'].includes(r.k) ? `. It was ${showGot(r.k, l[r.k], l)}.` : ''))))))) : h('p', { class: 'mut' }, 'No new detail was found in those words.'), checkBox(f.check)].filter(Boolean))); ; tell(); }; let arrow = null, busy = '', trouble = '';
  const tell = () => { if (!arrow) return; const said = reply.value.trim(), f = answers.found; arrow.disabled = !said || !!busy || (f?.ai && f.said === said); const say = busy ? `Reading with ${busy}…` : trouble || (f && f.said === said ? f.ai ? f.note : 'Read by the app.' : ''); state.hidden = !say; state.replaceChildren(...(busy ? [h('i', { class: 'spin', 'aria-hidden': 'true' })] : []), say); };
  const readIt = async () => { const said = reply.value.trim(); if (!said || busy) return; reply.blur(); busy = modelNow().name; trouble = ''; tell(); let got = null; try { got = await readAnswers(l, said, true); } catch (e) { trouble = e.message + '. Please try again.'; } busy = ''; if (answers.id !== id) return; if (got) answers.found = { said, ...got }; if (!reply.isConnected) return; drawFound(); if (got) found_.scrollIntoView({ block: 'center' }); };
  const composer = aiKey ? h('div', { class: 'composer' }, reply, state, h('div', { class: 'tools' }, modelPicker(tell), arrow = arrowButton(readIt))) : reply; drawFound();
  const known = covered(l), rows = all.filter(g => !known.has(g[0])).map(g => [g, answerFor(l, g, answers.v)]).filter(x => x[1]), block = ([g, el]) => h('div', { class: 'answer', 'data-answer': g[0] }, g[0] === 'check' ? h('h3', {}, g[2]) : h('h3', {}, missingName(g)), el), must = rows.filter(x => x[0][3]), more = rows.filter(x => !x[0][3]);
  const done = btn('Resolve', async () => {
    const said = reply.value.trim(); let extra = {};
    if (said && answers.found?.said !== said) {
      if (busy) return toast('AI is still reading.'); const got = await readAnswers(l, said); if (answers.id !== id) return;
      if (got.sure) extra = got.sure; else { answers.found = { said, ...got }; if (done.isConnected) { drawFound(); found_.scrollIntoView({ block: 'center' }); } if (got.rows.length) return toast('Check what I found, then tap Resolve again.'); return; }
    }
    const f = answers.found; if (said && f) { for (const r of f.rows) if (r.on) extra[r.k] = r.value; if (f.check?.length) extra.check = f.check; }
    const o = {}; let bad = ''; for (const [k, fn] of Object.entries(answers.v)) if (fn.value) { const got = saveAnswer(Data.get(id), k, fn.value, { ...extra, ...o }); if (typeof got === 'string') bad ||= got; else Object.assign(o, got); } if (bad) return toast(bad);
    const was = Data.get(id), change = { ...extra, ...o, ...(said ? { raw: [was.raw, 'Answer: ' + said].filter(Boolean).join('\n\n') } : {}) }, any = Object.keys(change).length > 0; done.disabled = true;
    if (any) await Data.save({ id, ...change }); answers = { id: '', v: {}, text: '' }; leave = null; done.disabled = false;
    const undo = any && (async () => { await Data.save({ id, ...Object.fromEntries(Object.keys(change).map(k => [k, was[k]])) }); render(); });
    resolve(id, undo);
  });
  const ticks = h('div', { class: 'ticks' }, all.map((g, i) => known.has(g[0]) ? null : h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: ticked.has(i), onchange: e => { e.target.checked ? ticked.add(i) : ticked.delete(i); edited = false; draw(); } }), g[0] === 'check' ? g[2] : missingName(g))));
  const askBox = fold(l.source ? 'Ask ' + l.source.split(' ')[0] + ' Instead' : 'Ask Someone Instead', 0, field(l.source ? 'Who gave it to you' : 'Who gave it to you? Add a name, or leave it blank', who), role, h('h3', {}, 'What to Ask'), ticks, box, h('div', { class: 'two' }, copy, share), h('h3', {}, 'Remind Me to Follow Up'), days.el);
  if (askOpen === id) askBox.open = true; askBox.ontoggle = () => { askOpen = askBox.open ? id : ''; };
  leave = { hash: '#ask-' + id, dirty: () => answers.id === id && (Object.values(answers.v).some(x => x.value) || !!answers.text.trim()), ask: () => sheet(h('h2', { tabindex: -1, autofocus: true }, 'Save Your Answers?'), btn('Resolve', () => { closeSheet(); done.click(); }), btn('Discard Answers', () => { closeSheet(); leave = null; answers = { id: '', v: {}, text: '' }; history.back(); }, 'soft bad'), btn('Keep Answering', closeSheet, 'plain')) };
  return [bar('Resolve'), h('p', { class: 'lead' }, titled(l)), papersCard(id, () => { if (!ticks.isConnected || edited || leave?.dirty()) return; render(); }),
    readButton(l, () => render(true)),
    must.length > 0 ? must.map(block) : h('p', { class: 'mut' }, known.size ? 'Your documents answer the rest.' : 'Nothing important is missing.'), h('div', { class: 'reply' }, composer, found_),
    more.length > 0 && fold('More details', more.length, more.map(block)), all.length > 0 && askBox, h('div', { class: 'foot' }, done)];
}
let answers = { id: '', v: {}, text: '' }, askOpen = '';
const missingName = g => caps(g[1].replace(/^(?:the|if) /, ''));
const nameGot = (k, l) => ({ deal: 'Listed', price: 'Price', rent: 'Monthly Rent', lastPrice: 'Lowest Price', basis: 'Price Is', nego: 'Negotiable', pays: 'Who Pays', titleHolder: 'Whose Name on the Title', titleNote: 'Land Title', remarks: 'Private Notes', village: 'Village', brgy: 'Barangay', city: 'City', house: 'House Number', address: 'Street', unit: 'Unit', block: 'Block and Lot', landOnly: 'Lot Value Only', giver: 'Broker or Client', type: 'Type', ejs: 'EJS', pin: 'Map' })[k] || (FIELDS[k] ? nameOf(k, l) : k);
const showGot = (k, v, l) => k === 'pays' ? whoText({ ...l, pays: v }) : ['price', 'rent', 'lastPrice', 'dues'].includes(k) ? full(v) : k === 'deal' ? DEALS.find(x => x[0] === v)[1] : k === 'basis' ? BASIS[v] : v === true ? 'Yes' : String(v);
// One small field, or buttons, for each missing detail. What you pick is kept in answers until you tap Resolve.
function answerFor(l, g, v) {
  const [key, , question] = g;
  const at = v[key] ||= { value: '' }, label_ = 'Answer: ' + (key === 'check' ? question : missingName(g)), chips = (options, get = () => at.value, set = x => { at.value = x; }, name = label_) => { const box = h('div', { class: 'chips wrap', role: 'group', 'aria-label': name }), draw = () => box.replaceChildren(...options.map(([x, n]) => h('button', { type: 'button', 'aria-pressed': String(get() === x), onclick: () => { set(get() === x ? '' : x); draw(); } }, n))); draw(); return box; };
  const same = list => list.map(x => [x, caps(x)]), input = (placeholder, o = {}) => h('input', { type: 'text', autocomplete: 'off', 'aria-label': label_, placeholder, value: at.value, oninput: e => { at.value = e.target.value.trim(); }, ...o }), number = p => input(p, { inputmode: 'decimal' });
  if (key === 'photos') return null;
  if (key === 'pays') { const lines = ['sellerTax', 'broker'].filter(k => !payOf(l, k)); if (lines.length === 2 && !l.basis) return chips([['gross', 'Gross'], ['net', 'Net']]);
    return h('div', {}, lines.map(k => { const get = () => at.value?.[k] || '', set = x => { const o = { ...(at.value || {}), [k]: x }; at.value = Object.values(o).some(Boolean) ? o : ''; }; return [h('small', { class: 'mut' }, PAYS[k]), chips([['seller', 'Seller Pays'], ['buyer', 'Buyer Pays']], get, set, 'Answer: ' + k)]; })); }
  const options = { type: TYPES.map(t => [t, fullType({ type: t })]), titleHolder: [['Individual/s', 'Individual'], ['Corporation', 'Corporation']], titleNote: same(LAND_TITLES), vat: [['seller', 'Seller Pays'], ['buyer', 'Buyer Pays'], ['no', 'No VAT']], direct: [['Direct to the owner', 'Yes'], ['Not direct to the owner', 'No']] }[key] || (CHOICES[key] && same(CHOICES[key])); if (options) return chips(options);
  if (['lot', 'floor', 'beds', 'baths', 'cars', 'front', 'lotExact', 'floorExact'].includes(key)) return number({ beds: '3', baths: '3', cars: '2', front: '15' }[key] || '300');
  return input({ price: '85M', rent: '90K', dues: '5,000', place: 'Village or barangay', address: '12 Sample St., or Block 1, Lot 2', house: '12', building: 'Sample Tower', unit: '12A', pin: 'https://maps.app.goo.gl/…', commission: '3%', share: '50/50', term: '1 Year', upfront: '1 month advance, 2 months deposit', until: 'Mid 2028' }[key] || '', key === 'pin' ? { inputmode: 'url' } : PLACE.has(key) ? { ...plainText, onchange: e => { e.target.value = at.value = placeCaps(at.value); } } : {});
}
// Turns one answer into what is saved, or into words that say what to fix. Answers with no field of their own go to the private notes.
function saveAnswer(l, key, v, so = {}) {
  const num = x => { const n = Number(String(x).replace(/[, ]|sqm|m\b/gi, '')); return n > 0 ? n : 0; }, base = { ...l, ...so }, note = (words, done = key) => ({ remarks: [base.remarks?.replace(/\.$/, ''), words].filter(Boolean).join('. '), known: [...new Set([...(base.known || []), done])] });
  if (['price', 'rent', 'dues'].includes(key)) { const n = key === 'rent' ? Parse.monthly(v) : key === 'dues' ? num(v) || Parse.amount(v) : Parse.amount(v); return n ? { [key]: n, ...(key === 'price' && !l.deal ? {} : {}) } : { price: 'Check the price. Try 85M or 85,000,000.', rent: 'Check the monthly rent. Try 90K or 90,000.', dues: 'Check the monthly dues. Try 5,000.' }[key]; }
  if (['lot', 'floor', 'lotExact', 'floorExact'].includes(key)) { const k = key.replace('Exact', ''), r = v.replace(/,/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/i); if (r && +r[2] > +r[1] && !/Exact/.test(key)) return { [k]: +r[1], [k + 'Max']: +r[2] }; const n = r ? 0 : num(v); return n ? { [k]: n, [k + 'Max']: undefined } : `Check the ${k} area. Type only the number, like 300.`; }
  if (['beds', 'baths', 'cars', 'front'].includes(key)) { const n = num(v); return !n ? `Check the ${{ beds: 'bedrooms', baths: 'T&B', cars: 'parking', front: 'frontage' }[key]}. Type only the number.` : key === 'baths' && n > 1 && n % 1 ? { baths: Math.floor(n), powder: l.powder || 1 } : { [key]: n }; }
  if (key === 'pays') return typeof v === 'string' ? { basis: v } : { pays: { ...base.pays, ...Object.fromEntries(Object.entries(v).filter(x => x[1])) } };
  if (key === 'vat') return v === 'no' ? note('Not subject to VAT') : { pays: { ...base.pays, vat: v } };
  if (key === 'place') { const k = Places.find(v, true), o = k ? { village: k.village } : Parse.isVillage(v) ? { village: v } : { brgy: v.replace(/^(?:brgy\.?|barangay)\s+/i, '') }; return { ...o, ...Places.complete({ village: o.village, brgy: o.brgy || base.brgy || '', city: base.city || '', address: Parse.whole(l) }) }; }
  if (key === 'address') { const b = Parse.blockOf(v), rest = b ? Parse.noBlock(v) : v, x = Parse.split(rest), at = Parse.apart(x.address || ''); if (!b && !at.house && !x.unit) return 'Add the house number too, or the block and lot.'; return { ...(b ? { block: b } : {}), ...(at.house ? { house: at.house } : {}), ...(at.address ? { address: at.address } : {}), ...(x.unit ? { unit: x.unit } : {}) }; }
  if (key === 'house') { const m = v.replace(/^(?:no\.?\s*)?#?\s*/i, '').match(/^(\d+)\s*-?\s*([a-z])$/i); return m && !l.unit ? { house: m[1], unit: 'Unit ' + m[2].toUpperCase() } : { house: v.replace(/^(?:no\.?\s*)?#?\s*/i, '') }; }
  if (key === 'unit') return { unit: /^[a-z]?-?\d*[a-z]?$/i.test(v) ? 'Unit ' + v.toUpperCase() : v };
  if (key === 'pin') return /^https:\/\//.test(v) ? { pin: v } : 'Paste the whole Google Maps link. It starts with https.';
  if (key === 'commission') return note('Broker’s fee: ' + (/^\d+(?:\.\d+)?$/.test(v) && +v < 20 ? v + '%' : v));
  if (key === 'share') return note('Commission sharing: ' + v); if (key === 'direct') return note(v); if (key === 'owner') return note('Owner: ' + v); if (key === 'taxAmount') return note('Seller’s tax: ' + v);
  if (key === 'check') { const list = [...(l.check || [])], i = list.findIndex(x => /\?/.test(x) && !/^(?:please check|the message|is [₱\d])/i.test(x)), q = i >= 0 ? list.splice(i, 1)[0] : ''; return { remarks: [base.remarks?.replace(/\.$/, ''), `${q.match(/^[^?]*\?/)?.[0] || ''} ${v}`.trim()].filter(Boolean).join('. '), check: list.length ? list : undefined }; }
  return { [key]: v };
}
// Short answers are understood right here. For anything longer you check what was found before it is saved. Google AI reads only when you tap the sparkle.
function quickAnswers(l, said) {
  const left = [], o = {}, notes = [], need = gaps(l).map(g => g[0]); 
  for (const x of said.split(/[,;\n]+|\.\s+|\.$|\s+(?:and|at|tapos|then|saka)\s+/i).map(x => x.trim()).filter(Boolean)) { const t = x.toLowerCase().replace(/[’']/g, '').replace(/\b(?:po|yes|opo|the|its|it is|yung|ang)\b/g, ' ').replace(/\s+/g, ' ').trim(), fee = 'brokers? ?(?:fee|commission|comm)|brokerage|commission|comm|pf|professional fee'; let m; if (!t) continue;
    if (/^(?:tct |title )?(?:is )?(?:under |name of )?(?:an? )?(?:individuals?|individual\/s|person)(?: name| title| tct)?$/.test(t)) o.titleHolder = 'Individual/s'; else if (/^(?:tct |title )?(?:is )?(?:under |name of )?(?:an? )?(?:corporation|corp|corporate|company)(?: name| title| tct)?\.?$/.test(t)) o.titleHolder = 'Corporation';
    else if (/^(?:title )?(?:is )?clean(?: title)?$/.test(t)) o.titleNote = 'Clean title'; else if (/^(?:is )?(?:mortgaged|nakasangla|nakasanla)$/.test(t)) o.titleNote = 'Mortgaged'; else if (/^(?:price )?(?:is )?(gross|net)$/.test(t)) o.basis = t.match(/gross|net/)[0];
    else if ((m = t.match(new RegExp(`^(\\d+(?:\\.\\d+)?) ?(?:%|percent) ?(?:${fee})?$`)) || t.match(new RegExp(`^(?:${fee})(?: is|:)? ?(\\d+(?:\\.\\d+)?) ?(?:%|percent)$`))) && (new RegExp(fee).test(t) || need.includes('commission'))) notes.push(`Broker’s fee: ${m[1]}%`);
    else left.push(x); }
  if (notes.length) o.remarks = [l.remarks?.replace(/\.$/, ''), ...notes].filter(Boolean).join('. '); return { o, notes, left: left.join(', ') };
}
async function readAnswers(l, said, ai) {
  const q = quickAnswers(l, said), open = vital(l), clash = Object.keys(q.o).some(k => k !== 'remarks' && l[k] && l[k] !== q.o[k]); if (!ai && !q.left && !clash) return { sure: q.o };
  const n = !ai && said.match(/^\W*(?:(?:house )?(?:no|number)\b\.?\s*)?#?\s*(\d{1,5}(?:-?[a-z])?)\s*(?:po)?\W*$/i); if (n && open.some(g => g[0] === 'house') && !open.some(g => ['price', 'rent', 'lot', 'floor', 'beds', 'baths'].includes(g[0]))) return { sure: { house: n[1].toUpperCase() } };
  let got = {}; const text = `${kind(l) || 'Property'}${rents(l) ? l.deal === 'both' ? ' for sale or for rent' : ' for rent' : ''}. Question: ${open.map(g => g[2]).join(' ')}\nAnswer: ${said}`;
  let note = ''; if (ai) { const x = await readWithAI(text); note = x.note; got = Parse.stored(Parse.merge(text, x.got, said, l.deal)); } else if (q.left) got = Parse.stored(Parse.read(said, l.deal));
  const { remarks: _, ...sure } = q.o; const news = q.notes.filter(x => !(got.remarks || '').includes(x.match(/[\d.]+%/)[0])); if (news.length) got.remarks = [...news, got.remarks].filter(Boolean).join('. '); Object.assign(got, sure);
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), rows = [];
  for (const [k, v] of Object.entries(got)) { if (['check', 'priceNote', 'taxKind', 'raw', 'type', 'deal', 'v'].includes(k) && !(k === 'type' && !l.type)) continue;
    const value = k === 'pays' ? { ...l.pays, ...Object.fromEntries(Object.entries(v).filter(x => x[1] !== 'unknown')) } : ['other', 'remarks'].includes(k) ? [l[k]?.replace(/\.$/, ''), ...Parse.cutUp(v || '').filter(x => !Parse.flat(l[k] || '').includes(Parse.flat(x)))].filter(Boolean).join('. ') : v;
    if (k === 'address' && (!v || (l.address && Parse.flat(l.address).startsWith(Parse.flat(v))))) continue;
    if (value === undefined || same(value, l[k]) || (k === 'pays' && !Object.keys(value).length)) continue; rows.push({ k, value, said: ['other', 'remarks'].includes(k) ? v : value, on: !!ai || !aiKey || !['other', 'taxes'].includes(k) }); }
  return { rows, check: got.check, note, ai };
}
// Checks what is still missing. If nothing is, the listing is resolved. If something is, you can answer it, or resolve it anyway.
async function resolve(id, undo) {
  const l = Data.get(id), here = location.hash === '#ask-' + id, home = () => { if (here) { history.replaceState(null, '', '#l-' + id); } render(); }, left = vital(l), back_ = () => undo ? ['Undo', undo] : [];
  if (found(l)) { render(); return foundSheet(id); }
  if (!left.length) { const t = askTask(id); if (t) await Data.save({ id: t.id, done: Date.now(), closed: true }); home(); return toast('Resolved.', ...back_()); }
  const names = left.map(g => g[0] === 'check' ? g[2] : missingName(g)); if (here) await render();
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'Still Missing'), h('p', { class: 'mut' }, titled(l)), h('p', {}, and(names) + '.'),
    btn(names.length > 1 ? 'Answer These' : 'Answer It', () => { closeSheet(); if (!here) go('ask-' + id); }),
    btn('Resolve Anyway', async () => { closeSheet(); const t = askTask(id), was = { askedAt: l.askedAt, noAsk: l.noAsk }; await Data.save({ id, askedAt: l.askedAt || Date.now(), noAsk: true }); if (t) await Data.save({ id: t.id, done: Date.now() }); home(); toast('Resolved. The listing still shows what is missing.', 'Undo', async () => { await Data.save({ id, ...was }); if (t) await Data.save({ id: t.id, done: 0 }); render(); }); }, 'soft'),
    btn('Remind Me in 2 Days', async () => { closeSheet(); const u = await askLater(id, inDays(2)); home(); toast(remindText(inDays(2)), 'Undo', u); }, 'plain'));
}
// Changes the stage right away.
function stageChips(x) {
  const box = h('div', { class: 'chips wrap' }), draw = () => box.replaceChildren(...['Interested', 'Viewing', 'Offered', 'Not Interested'].map(s => h('button', { type: 'button', 'aria-pressed': String(Data.get(x.id)?.stage === s), onclick: async () => { await setStage(x.id, s); draw(); if (s === 'Offered') { if (await dealFromLead(x.id)) closeSheet(); } if (s === 'Not Interested') { closeSheet(); toast('Marked Not Interested. No more reminders for this one.'); } } }, s)));
  draw(); return box;
}
async function finish(t) {
  if (t.hold) return holdSheet(t.listing);
  if (t.fill) { await Data.save({ id: t.id, done: Date.now() }); return toast('Done. I will not ask again.', 'Undo', () => Data.save({ id: t.id, done: 0 })); }
  await Data.save({ id: t.id, done: Date.now() }); if (t.ask && Data.get(t.listing)) await Data.save({ id: t.listing, noAsk: true });
  const gs = t.type === 'viewing' ? Data.guests(t) : [], p = gs.length > 1 ? null : gs[0] || (t.person && Data.get(t.person));
  for (const x of p ? [p] : gs.length ? gs : folks(t)) await Data.save({ id: x.id, last: Date.now() }, o => ({ log: [...(o.log || []), { at: Date.now(), text: (t.type === 'viewing' ? visit(t) + ': ' : 'Followed up: ') + (gist(t) || 'done') }] }));
  const lead = t.lead && Data.get(t.lead), next = n => async () => { closeSheet(); await Data.make('task', { type: 'followup', ...(lead ? { lead: lead.id } : {}), ask: t.ask, person: gs.length > 1 ? '' : p?.id || t.person, ...(gs.length > 1 ? { people: gs.map(x => x.id) } : t.people ? { people: folks(t).map(x => x.id), groups: t.groups } : {}), listing: t.listing, ...(t.listings?.length > 1 ? { listings: t.listings } : {}), what: t.meet ? 'Follow up on our meeting.' : t.type === 'viewing' ? 'Ask how the viewing went.' : t.what, date: inDays(n) }); toast(remindText(inDays(n))); };
  sheet(h('h2', {}, t.type === 'viewing' ? visit(t) + ' Done. Remind You to Follow Up?' : 'Done. Remind You Again?'), (p || gs.length > 1) && h('p', { class: 'mut' }, lead ? [p.name, titled(Data.get(lead.listing))].join('. ') : p ? p.name : and(gs.map(x => x.name))),
    lead && [h('h3', {}, 'Stage'), stageChips(lead), h('h3', {}, 'Remind Me Again')],
    h('div', { class: 'choices' }, [['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7], ['Next month', 30]].map(([n, d]) => btn(n, next(d), 'soft'))),
    btn('No, All Done', closeSheet, 'plain'),
    btn('Undo', async () => { closeSheet(); await Data.save({ id: t.id, done: 0 }); }, 'plain'));
}
// One form for a reminder to yourself, and one for an appointment, which is a viewing or a meeting.
function editTask(t = {}) {
  const viewing = t.type === 'viewing', name = viewing ? 'Appointment' : 'Reminder'; let meet = !!t.meet;
  const what = viewing ? h('textarea', { rows: 3, class: 'long', value: t.what || '' }) : h('input', { type: 'text', value: t.what || '', autocomplete: 'off', placeholder: 'Ask if the price is final' });
  const who = viewing ? namePicker(Data.guests(t), undefined, { label: 'Who Is Viewing' }) : h('input', { type: 'text', value: t.person ? Data.get(t.person)?.name || '' : '', 'data-people': 'on', autocomplete: 'off', placeholder: 'Name' });
  const at = whenPick(t.date || inDays(0), t.time || ''); let on = t.date || inDays(1);
  const l = choose(listings().filter(x => listed(x) || x.id === t.listing).map(x => [x.id, titled(x) + ', ' + cost(x)]), t.listing, viewing ? 'Choose' : 'None');
  // An appointment can have several listings, in the order you will visit them.
  let ids = viewing ? visitIds(t).filter(id => Data.any(id)) : []; const rows = h('ul', { class: 'rows stops' }), picks = h('div', { class: 'field' });
  const drawPicks = () => { rows.hidden = !ids.length;
    rows.replaceChildren(...ids.map((id, i) => h('li', {}, h('span', {}, (ids.length > 1 ? i + 1 + '. ' : '') + titled(Data.any(id))), i > 0 && h('button', { type: 'button', class: 'icon', 'aria-label': 'Move up ' + titled(Data.any(id)), onclick: () => { ids.splice(i - 1, 0, ids.splice(i, 1)[0]); drawPicks(); } }, ic('up')), h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + titled(Data.any(id)), onclick: () => { ids = ids.filter(x => x !== id); drawPicks(); } }, '×'))));
    for (const o of l.options) o.hidden = o.disabled = !!o.value && ids.includes(o.value); l.value = ''; l.options[0].textContent = ids.length ? 'Add Another Listing' : meet ? 'None' : 'Choose'; };
  if (viewing) l.onchange = () => { if (l.value && !ids.includes(l.value)) ids.push(l.value); drawPicks(); };
  const part = h('div', {}), kinds = h('div', { class: 'chips wrap' }), draw = () => {
    kinds.replaceChildren(...['Viewing', 'Meeting'].map((n, i) => h('button', { type: 'button', 'aria-pressed': String(meet === !!i), onclick: () => { meet = !!i; draw(); } }, n)));
    drawPicks(); l.setAttribute('aria-label', meet ? 'Listing (Optional)' : 'Which Listing'); picks.replaceChildren(h('span', {}, meet ? 'Listings (Optional)' : 'Which Listings'), rows, l);
    const place = picks, name = who.el, when = at.el, note = field('Notes', what);
    at.fold(); who.label(meet ? 'Who You Are Meeting' : 'Who Is Viewing'); part.replaceChildren(...(meet ? [name, when, note, place] : [place, name, when, note])); };
  const cal = h('input', { type: 'checkbox', checked: t.cal !== false });
  if (viewing) draw();
  sheet(h('h2', { tabindex: -1, autofocus: true }, (t.id ? 'Edit ' : 'New ') + name),
    viewing ? [kinds, part, h('label', { class: 'check' }, cal, h('span', {}, 'Add to Google Calendar'))]
      : [field('What to Remember', what), h('h3', {}, 'When'), dayChips(on, v => { on = v; }, [['Today', 0], ['Tomorrow', 1], ['In 3 Days', 3], ['Next Week', 7]]).el, field('Person (Optional)', who), field('Listing (Optional)', l)],
    btn('Save ' + name, async () => {
      const day = viewing ? at.date : on; if (!day) return toast('Pick a date first.');
      const names = viewing ? who.names().map(x => x.name) : [who.value.trim()].filter(Boolean);
      if (!(names.length || what.value.trim() || l.value || ids.length)) return toast(viewing ? meet ? 'Add who you are meeting first.' : 'Pick a listing or add a name first.' : 'Type what to remember first.');
      const gs = []; for (const n of names) { const x = await personFor(n, meet ? '' : 'Buyer'); if (x && !gs.some(y => y.id === x.id)) gs.push(x); } const p = gs[0], gids = gs.map(x => x.id);
      const o = { type: t.type || 'followup', ...(viewing ? { meet, cal: cal.checked, with: gids.length > 1 ? gids : [] } : {}), person: p?.id || '', what: what.value.trim(), date: day, time: viewing ? at.time : '', listing: viewing ? ids[0] || '' : l.value, ...(viewing ? { listings: ids } : {}) };
      // A new day or time has to be confirmed again. A new person or a listing taken out only undoes their own confirmation.
      const was = t.id && viewing && Data.get(t.id), moved = was && (was.date !== day || (was.time || '') !== o.time);
      if (was) { const clean = x => Object.fromEntries(Object.entries(x).filter(([k]) => !moved && !(/^(?:(?:re)?b|a):/.test(k) && !gids.includes(k.split(':')[1])) && !(/^(?:re)?l:/.test(k) && !ids.includes(k.split(':')[1])))); Object.assign(o, { ok: clean(marksOf(was, 'ok')), msgs: clean(marksOf(was, 'msgs')), told: false, ...(moved ? { held: 0 } : {}) }); }
      const again = moved && Object.values(marksOf(was, 'ok')).some(Boolean);
      closeSheet(); const kept = t.id ? await Data.save({ id: t.id, ...o }) : await Data.make('task', o); if (viewing && !t.id) go('ap-' + kept.id);
      // A viewing moves an interested buyer of that listing one stage up.
      if (viewing && !meet) for (const p of gs) for (const id of ids) { const of = leadsOf(x => x.listing === id && (x.person === p.id || x.broker === p.id)); if (of.length === 1 && of[0].stage === 'Interested') await setStage(of[0].id, 'Viewing'); }
      if (viewing && o.cal && (Data.status.calendar === false || Data.status.old)) return toast(`${name} saved. Google Calendar needs a one-time setup.`, 'Set Up', () => go('update'));
      if (again) return toast('Saved. The schedule changed, so please confirm it again.');
      toast(viewing ? `${name} saved for ${low(dayText(day))}${o.time ? ' at ' + clock(o.time) : ''}.` : remindText(day));
    }),
    t.id && btn('Delete', async () => { closeSheet(); await Data.remove(t.id); toast('Deleted.', 'Undo', () => Data.restore(t.id)); }, 'plain'), btn('Cancel', closeSheet, 'plain'));
}
// ---- Sending To ----
// Nothing is noted unless there is a name. Saved people and groups fill in by themselves.
const SENT_AS = { Buyer: 'Buyer', Broker: 'Cobroker' };
function groupsSent() { const m = new Map(); for (const l of Data.list('listing')) for (const s of l.sent || []) if (s.kind === 'Group' && s.to) m.set(Parse.flat(s.to), { name: s.to, role: 'Group', via: s.via }); return [...m.values()]; }
// With a label it is a plain list of people, as in an appointment: no groups, and nothing to choose about each one.
function namePicker(names = [], changed = () => {}, plain = null) {
  const list = [], box = h('ul', { class: 'rows tolist', hidden: true }), flat = Parse.flat; let at = null;
  const couple = n => { const two = n.split(/\s+(?:and|&)\s+/i); return two.length === 2 && two; }, input = h('input', { type: 'text', 'data-people': plain ? 'open' : 'many', autocomplete: 'off', enterkeyhint: 'done', placeholder: plain ? 'Name' : 'Name or group' });
  const kindOf = x => x.role || x.kind;
  const add = text => { for (const n of (text.name ? [text.name] : text.split(/[,;\n]+/)).map(x => x.trim()).filter(Boolean)) { if (list.some(x => flat(x.name) === flat(n))) continue; const p = person(n), g = !p && !plain && groupsSent().find(x => flat(x.name) === flat(n)), like = list.findLast(x => !x.saved && x.kind !== 'Group'), x = { name: p?.name || g?.name || n, saved: !!(p || g), role: roleText(p), kind: g ? 'Group' : p ? undefined : like?.kind, via: (p || g ? (p || g).via : like?.via) || '' }; list.push(x); at = kindOf(x) && x.via && x.saved ? null : x; } };
  const take = () => { clearTimeout(soon); const t = input.value; input.value = ''; add(t); draw(); };
  // One answer also fills the other new names that have none yet.
  const set = (x, k, v) => { x[k] = v; if (!x.saved && x.kind !== 'Group') for (const y of list) if (!y.saved && !y[k]) y[k] = v; draw(); };
  const draw = () => { changed(list.length > 0 || !!input.value.trim()); box.hidden = !list.length; input.placeholder = list.length ? 'Add another name' : plain ? 'Name' : 'Name or group';
    box.replaceChildren(...list.map(x => { const same = x === at && !x.saved && x.kind !== 'Group' ? alike(x.name).filter(p => !list.some(y => flat(y.name) === flat(p.name))) : [], where = !plain && x === at && choose(VIAS, x.via, 'Where'); if (where) { where.setAttribute('aria-label', 'Where You Send It'); where.onchange = () => set(x, 'via', where.value); }
      return h('li', {}, h('div', { class: 'toname' }, h('button', { type: 'button', class: 'body', 'aria-expanded': plain ? null : String(x === at), onclick: () => { if (plain) return; at = x === at ? null : x; draw(); } }, h('b', {}, x.name), h('small', {}, plain && !x.saved ? 'New' : plain ? '' : [kindOf(x) === 'Cobroker' ? 'Broker' : kindOf(x), x.via].filter(Boolean).join(', '))), h('button', { type: 'button', class: 'small', 'aria-label': 'Remove ' + x.name, onclick: () => { list.splice(list.indexOf(x), 1); if (at === x) at = null; draw(); } }, '×')),
        plain?.split && couple(x.name) && h('div', { class: 'tomore' }, btn('Split Into Two', () => { const two = couple(x.name); list.splice(list.indexOf(x), 1); at = null; for (const n of two) add(n); draw(); }, 'plain')),
        x === at && (!plain || same.length > 0) && h('div', { class: 'tomore' }, !plain && !x.role && h('div', { class: 'chips' }, ['Buyer', 'Broker', 'Group'].filter(k => !(x.saved && k === 'Group')).map(k => h('button', { type: 'button', 'aria-pressed': String(x.kind === k), onclick: () => set(x, 'kind', k) }, k))), where, same.map(p => btn(`Same as ${p.name}`, () => { list.splice(list.indexOf(x), 1); at = null; add(p.name); draw(); }, 'plain')))); })); };
  let soon; input.addEventListener('person', e => { input.value = e.detail.name; take(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); suggest.hide(); take(); } });
  input.addEventListener('input', () => { if (/[,;\n]/.test(input.value)) { const i = Math.max(...[',', ';', '\n'].map(c => input.value.lastIndexOf(c))), rest = input.value.slice(i + 1); add(input.value.slice(0, i)); input.value = rest.trimStart(); draw(); } else changed(list.length > 0 || !!input.value.trim()); });
  // Waits a moment, so the button you are tapping does not move away.
  input.addEventListener('blur', () => { soon = setTimeout(() => { if (input.isConnected && input.value.trim()) take(); }, 400); });
  for (const n of names) add(n); draw();
  const top_ = field(plain?.label || 'Sending To (Optional)', input);
  return { el: h('div', { class: 'sendto' }, top_, box), label: x => { top_.firstChild.textContent = x; }, names: () => { if (input.value.trim()) take(); return list.map(x => ({ name: x.name, kind: kindOf(x) === 'Cobroker' ? 'Broker' : kindOf(x), via: x.via })); } };
}
// Notes who got it on each listing, adds new people, and makes one follow-up and one reminder for the whole send.
async function noteSent(ls, names, { parts = [], follow, at = Date.now() }) {
  if (!names.length) return '';
  for (const l of ls) await Data.save({ id: l.id }, o => ({ sent: [...(o.sent || []), ...names.map((n, i) => ({ to: n.name, at: at + i, kind: n.kind, via: n.via || undefined, parts: typeof parts === 'function' ? parts(ls.find(x => x.id === l.id)) : parts }))].sort((a, b) => a.at - b.at) }));
  const made = [], all = [], groups = names.filter(n => n.kind === 'Group').map(n => n.name), about = `Ask about ${ls.length > 1 ? plural(ls.length, 'listing') : titled(ls[0])}.`;
  for (const n of names) { if (n.kind === 'Group') continue; const tag = SENT_AS[n.kind]; let p = person(n.name);
    if (p) await Data.save({ id: p.id, last: Date.now(), ...(!tagsOf(p).length && tag ? { tags: [tag] } : {}), ...(!p.via && n.via ? { via: n.via } : {}) }); else { p = await Data.make('person', { name: n.name, tags: tag ? [tag] : [], via: n.via, last: Date.now() }); made.push(p.id); }
    all.push(p.id); }
  if (made.length) await Data.make('task', { type: 'followup', fill: true, what: '', date: inDays(0), ...(made.length > 1 ? { person: '', people: made } : { person: made[0] }) });
  let say = made.length > 1 ? ` ${made.length} new names are in People.` : made.length ? ` ${Data.get(made[0]).name} is now in People.` : '';
  if (follow) { const has = new Set(tasks().filter(t => !t.fill && !t.ask && t.type !== 'viewing' && t.listing === ls[0].id).flatMap(t => [t.person, ...(t.people || []), ...(t.groups || [])])), who = all.filter(x => !has.has(x)), gs = groups.filter(g => !has.has(g)), base = { type: 'followup', listing: ls[0].id, date: inDays(2), what: about };
    if (who.length + gs.length) { await Data.make('task', who.length === 1 && !gs.length ? { ...base, person: who[0] } : { ...base, person: '', people: who, groups: gs }); say += ' I will remind you in 2 days.'; } }
  return say;
}
const followTick = () => { const i = h('input', { type: 'checkbox', checked: true }); return { i, el: h('label', { class: 'check', hidden: true }, i, 'Remind me to follow up in 2 days') }; };
// Names can be added after sending too.
function addNames(l, s) {
  const tick = followTick(), who = namePicker([], on => { tick.el.hidden = !on; });
  sheet(h('h2', { tabindex: -1, autofocus: true }, s ? 'Sent ' + stamp(s.at) : 'Who Did You Send It To?'), who.el, tick.el, btn('Save', async () => { const names = who.names(); if (!names.length) return toast('Add a name first.'); closeSheet(); if (s) await Data.save({ id: l.id }, o => ({ sent: (o.sent || []).filter(x => x.at !== s.at) })); toast('Saved.' + await noteSent([Data.get(l.id)], names, { follow: tick.i.checked, ...(s ? { at: s.at, parts: s.parts } : {}) })); }), btn('Cancel', closeSheet, 'plain'));
  who.el.querySelector('.field span').textContent = 'Sent To';
}
// Who a listing was sent to. The name can be corrected, or the entry removed.
const stamp = t => when(t) + ', ' + new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
let allSent = '';
function sentTo(l) {
  const all = [...(l.sent || [])].reverse(), show = allSent === l.id ? all : all.slice(0, 5), more = btn('Add Names', () => addNames(l), 'plain add', 'plus'); if (!all.length) return more;
  const change = (at, f) => Data.save({ id: l.id }, now => ({ sent: (now.sent || []).flatMap(s => s.at === at ? f(s) : [s]) }));
  const edit = s => { if (!s.to) return addNames(l, s); const via = choose(VIAS, s.via, 'Choose'), who = h('input', { type: 'text', value: s.to || '', 'data-people': 'on', autocomplete: 'off', placeholder: 'Name or group' });
    sheet(h('h2', { tabindex: -1, autofocus: true }, 'Sent ' + stamp(s.at)), field('Sent To', who), field('Where', via), s.kind !== 'Group' && btn('Add as a Buyer', () => editLead({ listing: l.id, name: s.to }), 'soft'), btn('Save', async () => { closeSheet(); await change(s.at, x => [{ ...x, to: who.value.trim(), via: via.value || undefined }]); toast('Saved.'); }),
      btn('Remove From the List', async () => { closeSheet(); await change(s.at, () => []); toast('Removed.', 'Undo', () => Data.save({ id: l.id }, now => ({ sent: [...(now.sent || []), s].sort((a, b) => a.at - b.at) }))); }, 'plain bad'), btn('Cancel', closeSheet, 'plain')); };
  return [h('ul', { class: 'rows' }, show.map(s => h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => edit(s) }, h('b', { class: s.to ? '' : 'mut' }, s.to || 'No Name'), h('small', {}, [s.kind === 'Group' && 'Group', s.via, stamp(s.at)].filter(Boolean).join(', '))), h('button', { type: 'button', class: 'small', 'aria-label': `Edit ${s.to || 'No Name'}, ${stamp(s.at)}`, onclick: () => edit(s) }, 'Edit')))),
    show.length < all.length && btn(`Show All ${all.length}`, () => { allSent = l.id; render(); }, 'plain'), more];
}
function quiet() {
  const busy = new Set(tasks().flatMap(t => [t.person, ...(t.people || []), ...(t.with || [])]));
  return Data.list('person').filter(p => !busy.has(p.id) && CLIENT.some(t => has(p, t)) && Date.now() - (p.last || p.created) > (has(p, 'Buyer') || has(p, 'Seller') ? 21 : 90) * DAY).sort((a, b) => (a.last || a.created) - (b.last || b.created)).slice(0, 3);
}
// Every active listing with something important missing, also the ones saved before follow-ups existed. A listing you already asked about waits until its date.
// A follow-up that closed by itself can come back when more is needed. One you cleared stays away.
const dismissed = l => !!l.noAsk || (!!l.askedAt && !Data.list('task').some(t => t.ask && t.closed && t.listing === l.id));
function toAsk() {
  return listings().filter(l => active(l) && mustAsk(l)).map(l => [l, askTask(l.id)]).filter(([l, t]) => t ? !t.wait || t.date <= inDays(0) : !dismissed(l)).sort((a, b) => !!b[1]?.wait - !!a[1]?.wait);
}
// One list for the whole day, the most important first: viewings, offers, follow-ups, then what listings still need. The first one stands out, so there is always one next step.
const LIMIT = 8; let allToday = false;
function viewToday() {
  const asks = toAsk(), asked = new Set(asks.map(x => x[1]?.id)), mine = tasks().filter(t => !asked.has(t.id)), now = inDays(0);
  // Someone who did not reply keeps a line, and so does a title that was read. The other listings with missing details share one, so they never bury the day.
  const alone = ([l, t]) => t?.wait || found(l), open = asks.filter(x => !alone(x)), gapsLine = open.length > 1 ? [{ ...needItem(open.map(x => x[0])), rank: 7 }] : open.map(([l]) => ({ ...askItem(l), rank: 7 }));
  const list = [...mine.filter(t => dueOf(t) <= now).map(taskItem), ...quiet().map(p => ({ ...quietItem(p), rank: 6 })), ...asks.filter(alone).map(([l, t]) => ({ ...askItem(l, t?.wait ? 'No Reply' : ''), late: !!t?.wait, rank: t?.wait ? 5 : 7 })), ...gapsLine, ...dealsToday()].map((x, i) => ({ ...x, i })).sort((a, b) => a.rank - b.rank || (a.at || '').localeCompare(b.at || '') || a.i - b.i);
  const soon = mine.filter(t => dueOf(t) > now), [next, ...rest] = list, show = allToday ? rest : rest.slice(0, LIMIT), done = !next && (soon.length || listings().length);
  return [head([!done && butler(40, 'mark'), h('span', {}, 'Today', h('small', {}, new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })))], iconBtn('plus', 'Add a reminder or appointment', () => sheet(h('h2', {}, 'Add to Today'), btn('Reminder', () => editTask({ type: 'followup' }), 'soft'), btn('Appointment', () => editTask({ type: 'viewing' }), 'soft'), btn('Cancel', closeSheet, 'plain')))),
    next ? h('div', { class: 'next' }, h('small', {}, 'Next'), h('ul', { class: 'rows' }, row(next)), next.act && btn(next.act, next.run || next.open)) : done ? h('div', { class: 'done' }, butler(150), h('b', {}, 'All done for today.'), h('p', {}, 'Your butler will keep watch.')) : h('p', { class: 'mut' }, 'Nothing to do yet. Add your first listing in Listings.'),
    rest.length > 0 && [h('h2', {}, 'After That', h('small', {}, String(rest.length))), h('ul', { class: 'rows' }, show.map(row))], show.length < rest.length && btn(`Show ${rest.length - show.length} More`, () => { allToday = true; render(); }, 'plain'),
    soon.length > 0 && fold('Coming up', soon.length, h('ul', { class: 'rows' }, soon.map(taskRow))),
    noteCard()];
}

// ---- Listings ----
let filter = 'All', query = '', picked = null;
// A few quick choices stay in sight. Everything else is behind Filter, so the row never grows with every new village.
const QUICK = { All: () => true, Lots: isLand, Houses: l => ['House and lot', 'Townhouse'].includes(l.type), Condos: l => l.type === 'Condo' };
const NONE = { type: '', deal: '', place: '', tenants: '', condition: '', min: undefined, max: undefined, off: false }; let more = { ...NONE };
const passes = (l, m = more) => (m.off === 'hold' ? held(l) : m.off ? !listed(l) : listed(l)) && ['tenants', 'condition'].every(k => !m[k] || l[k] === m[k]) && (!m.type || l.type === m.type || (m.type === 'Lot' && isLand(l))) && (!m.deal || (m.deal === 'rent' ? rents(l) : sells(l))) && (!m.place || (m.place[0] === 'c' ? l.city : l.village || l.brgy) === m.place.slice(2)) && (![m.min, m.max].some(Boolean) || [m.deal !== 'rent' && sells(l) && l.price, m.deal === 'rent' && l.rent].some(v => v && v >= (m.min || 0) && v <= (m.max || Infinity)));
function filterSheet(done) {
  const m = { ...more }, all = listings(), tally = f => Object.entries(all.reduce((o, l) => { const k = f(l); if (k) o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => a[0].localeCompare(b[0])), body = h('div');
  const row = (name, key, options) => [h('h3', {}, name), h('div', { class: 'chips wrap' }, options.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(m[key] === v), onclick: () => { m[key] = v; if (key === 'deal') m.min = m.max = undefined; draw(); } }, n)))];
  const money = (key, name) => { const rent = m.deal === 'rent', i = h('input', { type: 'text', inputmode: 'text', autocomplete: 'off', placeholder: rent ? '90K' : '90M', value: m[key] ? m[key].toLocaleString('en-US') : '', oninput: () => { m[key] = (rent ? Parse.monthly : Parse.amount)(i.value); count(); } }); return field(name, i); };
  const show = btn('', () => { more = m; closeSheet(); done(); }), count = () => { show.lastChild.textContent = `Show ${plural(all.filter(l => QUICK[filter](l) && passes(l, m)).length, 'Listing')}`; };
  const place = () => { const s = choose([...tally(l => l.village || l.brgy).map(([k, n]) => ['a:' + k, `${k} (${n})`]), ...tally(l => l.city).map(([k, n]) => ['c:' + k, `All of ${k} (${n})`])], m.place, 'Anywhere'); s.onchange = () => { m.place = s.value; count(); }; return s; };
  const draw = () => { body.replaceChildren(...[row('Type', 'type', [['', 'Any'], ...TYPES.map(t => [t, kind({ type: t })])]), row('Listed', 'deal', [['', 'Any'], ['sale', 'For Sale'], ['rent', 'For Rent']]), field('Location', place()), h('div', { class: 'pair' }, ['tenants', 'condition'].map(k => { const s = choose(Parse.PICKS[k].map(v => [v, caps(v)]), m[k], 'Any'); s.onchange = () => { m[k] = s.value; count(); }; return field(FIELDS[k][0], s); })), h('div', { class: 'pair' }, money('min', m.deal === 'rent' ? 'Lowest rent' : 'Lowest price'), money('max', m.deal === 'rent' ? 'Highest rent' : 'Highest price')), row('Status', 'off', [[false, 'On the Market'], ['hold', 'On Hold'], [true, 'Sold, Rented or Off']])].flat()); count(); };
  draw(); sheet(h('h2', {}, 'Filter'), body, show, btn('Clear filters', () => { more = { ...NONE }; filter = 'All'; closeSheet(); done(); }, 'plain'));
}
function viewListings() {
  const box = h('div', { class: 'grid cards' }), chipBar = h("div", { class: "chips" });
  const search = h('input', { type: 'search', value: query, placeholder: 'Search area, price or source', 'aria-label': 'Search listings', oninput: e => { query = e.target.value; draw(); } });
  const select = btn('Select', () => { picked = new Set(); draw(); }, 'small');
  const add = iconBtn('plus', 'New Listing', () => go('add'));
  const dock = noteCard(), draw = () => {
    const all = listings(), quick = Object.keys(QUICK).filter(k => k !== 'Condos' || filter === k || all.some(QUICK.Condos)), m = more;
    // Each filter in use is a chip. Tap it to take it off.
    const used = [m.type && [kind({ type: m.type }), { type: '' }], m.deal && [m.deal === 'rent' ? 'For Rent' : 'For Sale', { deal: '', min: undefined, max: undefined }], m.place && [m.place.slice(2), { place: '' }], ...['tenants', 'condition'].map(k => m[k] && [caps(m[k]), { [k]: '' }]), (m.min || m.max) && [[m.min && 'From ' + short(m.min), m.max && (m.min ? 'to ' : 'Up to ') + short(m.max)].filter(Boolean).join(' '), { min: undefined, max: undefined }], m.off && [m.off === 'hold' ? 'On Hold' : 'Sold, Rented or Off', { off: false }]].filter(Boolean);
    chipBar.replaceChildren(h('button', { type: 'button', class: 'filter', 'aria-pressed': String(used.length > 0), onclick: () => filterSheet(draw) }, ic('gear'), 'Filter'), ...used.map(([n, o]) => h('button', { type: 'button', class: 'using', 'aria-label': `Remove filter ${n}`, onclick: () => { more = { ...more, ...o }; draw(); } }, n + ' ✕')), ...quick.map(c => h('button', { type: 'button', 'aria-pressed': String(c === filter), onclick: () => { filter = c; draw(); } }, c)));
    const words = Parse.flat(query).split(' ').filter(Boolean);
    const show = all.filter(l => QUICK[filter](l) && passes(l) && words.every(w => Parse.flat([titled(l), kind(l), l.city, tag(l), l.gate, l.guard, l.block, l.house, /greenhills/i.test(l.village || l.brgy) && 'GH', l.other, l.unit, l.village, l.brgy, l.via, l.tenants, l.condition, l.zoning, l.facing, l.until && 'until ' + l.until, l.city, l.address, l.source, cost(l), rents(l) && 'rent lease', l.repairs, l.furnish, l.lot, l.remarks].join(' ')).includes(w)));
    box.replaceChildren(...show.map(l => h('button', { type: 'button', class: 'card', 'aria-pressed': picked ? String(picked.has(l.id)) : null, onclick: () => { if (!picked) return go('l-' + l.id); picked.has(l.id) ? picked.delete(l.id) : picked.add(l.id); draw(); } }, picture(l, l.photos?.length ? 'tall' : ''), h('b', {}, cost(l)), h('span', {}, Data.title(l, tag(l))), held(l) && h('small', { class: 'held' }, 'On Hold'), h('small', {}, listed(l) ? [l.type && (l.address || l.block) && tag(l), sizes(l)].filter(Boolean).join(', ') || 'Details needed' : gone(l)), listed(l) && (l.lot || l.floor) && rooms(l) && h('small', {}, rooms(l)), listed(l) && l.landOnly && h('small', {}, 'Lot Value Only'))));
    if (!show.length) box.replaceChildren(h('p', { class: 'mut wide' }, all.length ? 'Nothing matches.' : 'No listings yet. Tap + and paste one the way you received it.'));
    foot.replaceChildren(...(picked ? [btn(picked.size ? `Send ${plural(picked.size, 'listing')}` : 'Select the listings to send', () => { if (picked.size) { const ids = [...picked]; picked = null; go('send-' + ids.join(',')); } }), btn('Cancel', () => { picked = null; draw(); }, 'plain')] : []));
    foot.hidden = !picked; select.hidden = add.hidden = dock.hidden = !!picked;
  };
  const foot = h('div', { class: 'foot' });
  draw();
  return [head('Listings', listings().length > 1 && select, add), listings().length > 5 && search, chipBar, box, foot, dock];
}
// Private photos stay in the listing and are never picked for sending. You can still tap one to add it for one send.
const isPrivate = p => p.look === 'private';
const setPhoto = (id, photoId, o) => Data.save({ id }, now => ({ photos: (now.photos || []).map(x => x.id === photoId ? { ...x, ...o } : x) }));
// The one or two points Google AI was not sure about. They stay with the listing until you clear them.
const checkBox = (list, done, title = 'Please check') => list?.length ? h('div', { class: 'warnbox askbox checks' }, h('div', {}, h('b', {}, caps(title)), list.map(x => h('span', { class: 'odd' }, x))), done && h('div', { class: 'chips' }, h('button', { type: 'button', onclick: done }, 'Done'))) : null;
let stripOf = null; const photoNow = (id, photoId) => (Data.get(id)?.photos || []).find(x => x.id === photoId) || {};
// Details that are good to have but not needed at a glance.
const fold = (name, count, ...kids) => h('details', { class: 'fold' }, h('summary', {}, caps(name), count ? h('small', {}, String(count)) : ''), kids);
function viewListing(id) {
  const l = Data.get(id);
  if (!l) return [bar('Listing'), h('p', { class: 'mut' }, 'This listing is not here any more.')];
  const n = l.photos?.length || 0;
  const same = JSON.stringify([id, (l.photos || []).map(({ star, look, ...x }) => x)]);
  // The photos stay put when a star or Private changes: the same row is kept, and only the two buttons are redrawn.
  const strip = n ? stripOf?.key === same && !stripOf.el.querySelector('.missing') ? stripOf.el : h('div', { class: 'strip', tabindex: 0, 'aria-label': plural(n, 'photo') }, l.photos.map((p, i) => h('div', { class: 'shot' }, h('button', { type: 'button', class: 'star', 'aria-label': `Star photo ${i + 1}`, 'aria-pressed': String(!!p.star), onclick: () => setPhoto(id, p.id, { star: photoNow(id, p.id).star ? undefined : true, look: undefined }) }, p.star ? '★' : '☆'), h('button', { type: 'button', class: 'hush', 'aria-label': `Keep photo ${i + 1} private`, 'aria-pressed': String(isPrivate(p)), onclick: () => setPhoto(id, p.id, { look: isPrivate(photoNow(id, p.id)) ? undefined : 'private', star: undefined }) }, isPrivate(p) ? '✓ Private' : 'Private'), h('button', { type: 'button', class: 'view', 'aria-label': `Photo ${i + 1} of ${n}, more choices`, onclick: () => sheet(h('h2', {}, `Photo ${i + 1} of ${n}`), i > 0 && btn('Use as cover photo', async () => { closeSheet(); const row = main.querySelector('.strip'); if (row) row.scrollLeft = 0; await Data.save({ id }, now => ({ photos: [...now.photos.filter(x => x.id === p.id), ...now.photos.filter(x => x.id !== p.id)], ...(now.chosen?.length && !isPrivate(photoNow(id, p.id)) && !now.chosen.includes(p.id) ? { chosen: [p.id, ...now.chosen] } : {}) })); toast('This is the cover now.' + (isPrivate(photoNow(id, p.id)) ? ' It is Private, so only you see it.' : '')); }, 'main'), btn('This is a document. Keep it private', async () => { closeSheet(); try { await Data.move(id, p.id, 'docs'); toast('Moved to Documents.'); } catch (e) { toast('Not moved. ' + e.message + '.'); } }, 'soft'), btn('Remove from this listing', async () => { closeSheet(); await Data.save({ id }, now => ({ photos: now.photos.filter(x => x.id !== p.id) })); toast('Removed from the listing.'); }, 'plain'), btn('Cancel', closeSheet, 'plain')) }, photo(p, `Photo ${i + 1} of ${n}`)), i === 0 && n > 1 && h('small', { class: 'cover' }, 'Cover')))) : picture(l, 'hero');
  stripOf = n ? { key: same, el: strip } : null;
  if (n) l.photos.forEach((p, i) => { const [star, hush] = strip.children[i].children; star.setAttribute('aria-pressed', String(!!p.star)); star.textContent = p.star ? '★' : '☆'; hush.setAttribute('aria-pressed', String(isPrivate(p))); hush.textContent = isPrivate(p) ? '✓ Private' : 'Private'; });
  const pays = whoLines(l), then = f => () => { closeSheet(); f(); };
  const more = () => sheet(h('h2', {}, titled(l)), btn('Set a reminder', then(() => editTask({ type: 'followup', listing: id })), 'soft'), btn('Set an Appointment', then(() => editTask({ type: 'viewing', listing: id })), 'soft'),
    sells(l) && (dealOn(id) ? btn('Open the Deal', then(() => go('deal-' + dealOn(id).id)), 'soft') : listed(l) && btn('Start a Deal', then(() => dealStart(l)), 'soft')),
    listed(l) && gaps(l).length > 0 && btn('Resolve Missing Details', then(() => go('ask-' + id)), 'soft'),
    ...(listed(l) ? [held(l) ? btn('Make active again', then(() => setStatus(id, 'active')), 'soft') : btn('Put on hold', () => holdSheet(id), 'soft'), sells(l) && btn('Mark sold', then(() => setStatus(id, 'sold')), 'soft'), rents(l) && btn('Mark rented', then(() => setStatus(id, 'rented')), 'soft'), btn('Off the market', then(() => setStatus(id, 'off')), 'soft')] : [btn('Put back on the market', then(() => setStatus(id, 'active')), 'soft')]),
    btn('Delete listing', then(() => deleteListing(id)), 'plain bad'), btn('Cancel', closeSheet, 'plain'));
  const leads = leadsOf(x => x.listing === id), fit = Data.list('person').filter(p => has(p, 'Buyer') && Parse.fits(p.wants || {}, l) && !leads.some(x => x.person === p.id));
  return [bar('', btn('Edit', () => go('edit-' + id), 'small')), strip, n > 0 && h('small', { class: 'mut' }, plural(n, 'photo') + (n > 1 ? '. Tap a photo to make it the cover.' : '.') ),
    h('h1', { class: 'price' }, cost(l, full), basisTag(l)), h('p', { class: 'lead' }, titled(l)), h('p', { class: 'mut under' }, [(l.address || l.block) && fullType(l), (l.village || l.brgy || l.address) && l.city, rents(l) && listed(l) && DEALS.find(x => x[0] === l.deal)[1], !listed(l) && gone(l)].filter(Boolean).join(', ')),
    held(l) && h('div', { class: 'warnbox onhold' }, h('div', {}, h('b', {}, 'On Hold'), h('span', {}, [l.holdNote, l.holdUntil ? 'Check again ' + low(dayText(l.holdUntil)) : 'No reminder set'].filter(Boolean).join('. ') + '.')), btn('Change', () => holdSheet(id), 'small'), btn('Make Active', () => setStatus(id, 'active'), 'small')),
    checkBox(l.check, () => Data.save({ id, check: undefined })),
    !l.type && btn('Set the type', () => go('edit-' + id), 'soft'),
    keyRow(l),
    papersCard(id, () => { if (shown === 'l-' + id && !$('sheet').open) render(true); }),
    active(l) && vital(l).length > 0 && h('button', { type: 'button', class: 'missing', onclick: () => go('ask-' + id) }, h('span', {}, h('b', {}, 'Still Missing'), h('small', {}, someOf(vital(l).map(g => g[1]), 6).replace(/^./, c => c.toUpperCase()))), h('span', { class: 'day' }, 'Resolve')),
    fit.length > 0 && [h('h2', {}, sells(l) ? 'Buyers this may fit' : 'Clients this may fit'), h('ul', { class: 'rows' }, fit.map(p => h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => { sendTo = p.name; go('send-' + id); } }, h('b', {}, p.name), h('small', {}, wantText(p.wants))), h('span', { class: 'day' }, 'Send'))))],
    h('h2', {}, sells(l) ? 'Buyers' : 'Clients', leads.length > 0 && h('small', {}, String(leads.length))), leads.length > 0 && h('ul', { class: 'rows' }, leads.map(x => leadRow(x))), btn(sells(l) ? 'Add a Buyer' : 'Add a Client', () => editLead({ listing: id }), 'plain add', 'plus'),
    fold('All details', 0, facts([...fieldsOf(l).filter(k => k !== 'powder' || !l.baths).map(k => [nameOf(k, l), k === 'baths' ? l.baths && String(bathsOf(l)) : valueOf(k, l)]), ['Price per sqm', each(l)], ['Negotiable', l.nego && 'Yes'], ['Price is', l.basis !== 'mixed' && BASIS[l.basis]], ['Seller pays', pays.seller], ['Buyer pays', pays.buyer], ['Still to confirm', pays.open && 'Who pays ' + pays.open], ['EJS', l.ejs && (whoText(l, EJS_LINES) || 'Yes, not stated who pays')], ['Lowest price', l.lastPrice && full(l.lastPrice) + ' (private)'], ['Unit', l.unit], ['Block and lot', l.block], ['House number', l.house], ['Street', l.address], ['Village', l.village], ['Barangay', l.brgy], ['City', l.city], ['Land title', titleOf(l)], ['From', [l.source || l.giver, l.source && l.giver && `(${l.giver})`, l.via && 'on ' + l.via].filter(Boolean).join(' ').replace(/^on /, '')], ['Note', l.landOnly && 'Lot Value Only'], ['Private notes', l.remarks],
      ['Map', l.pin && /^https:\/\//.test(l.pin) && h('a', { href: l.pin, target: '_blank', rel: 'noopener' }, 'Open Map')], ['Folder', l.folder && h('a', { href: 'https://drive.google.com/drive/folders/' + encodeURIComponent(l.folder), target: '_blank', rel: 'noopener' }, 'Open in Drive')]])),
    documents(l),
    fold('Sent To', l.sent?.length || 0, sentTo(l)),
    h('div', { class: 'foot act' }, h('button', { type: 'button', class: 'soft', 'aria-label': 'More', onclick: more }, ic('more')), btn('Send', () => go('send-' + id), 'main', 'send'))];
}

// Always asks first, and says exactly what happens.
function deleteListing(id) {
  const l = Data.get(id), n = (l.photos || []).length, d = (l.docs || []).length, mine = tasks().filter(t => visitIds(t).includes(id) && !t.ask).length, files = [n && plural(n, 'photo'), d && plural(d, 'document')].filter(Boolean).join(' and ');
  sheet(h('h2', {}, 'Delete This Listing?'), h('p', {}, h('b', {}, titled(l)), l.price || l.rent ? ', ' + cost(l) : ''),
    h('p', { class: 'mut' }, 'It leaves the app on all your devices. ' + (l.folder || files ? `Its Drive folder${files ? `, with ${files},` : ''} goes to the trash in Google Drive. Google keeps it there for 30 days, then deletes it for good. ` : '') + 'Pictures in your Gallery are not touched.' + (mine ? ` ${plural(mine, 'reminder')} about it will stay in Today.` : '')),
    btn('Delete listing', async () => {
      closeSheet(); await Data.remove(id); if (location.hash === '#l-' + id) { history.replaceState(null, '', '#listings'); render(); }
      toast('Deleted.', 'Undo', async () => { await Data.restore(id); go('l-' + id); });
    }, 'main danger'), btn('Cancel', closeSheet, 'plain'));
}
// Papers for a listing. They stay out of every message unless ticked when sending.
const docFiles = f => f.type.startsWith('image/') || f.type === 'application/pdf';
const isChat = d => d.kind === 'Screenshot';
function documents(l) {
  const pick = adder('docs', 'Add documents', async f => {
    const good = f.filter(x => docFiles(x) && x.size && x.size <= MAX), kept = [];
    for (const x of good) { try { kept.push(await Store.addPhoto(x, kept.length)); } catch {} }
    if (kept.length) await Data.attach(l, kept, 'docs');
    for (const p of kept) if (p.type !== 'application/pdf') sortingDocs++, Reader.sort(new Blob([p.data], { type: p.type })).then(r => { if (DOC_KINDS.includes(r.kind) && r.kind !== 'Other') return change(p.id, { kind: r.kind }, true); }).catch(() => {}).finally(() => { if (!--sortingDocs && shown === 'l-' + l.id) render(true); });
    toast(kept.length < f.length ? plural(f.length - kept.length, 'file') + ' could not be added. Pictures and PDFs under 30 MB work.' : 'Added. Saving to Drive in the background.');
  }, 'Add documents');
  const change = (id, o, guess) => Data.save({ id: l.id }, now => ({ docs: (now.docs || []).map(x => x.id === id && !(guess && x.kind) ? { ...x, check: undefined, ...o } : x) }));
  const row = d => {
    const kind = choose(DOC_KINDS, d.kind, 'What is it?'); kind.setAttribute('aria-label', 'Kind of document: ' + d.name); kind.onchange = () => change(d.id, { kind: kind.value });
    const see = d.file ? h('a', { class: 'doc', href: `https://drive.google.com/file/d/${encodeURIComponent(d.file)}/view`, target: '_blank', rel: 'noopener', 'aria-label': 'Open ' + (d.kind || d.name) }) : h('span', { class: 'doc' });
    see.append(d.type === 'application/pdf' ? 'PDF' : photo(d, d.kind || d.name));
    return h('li', {}, see, kind, h('button', { type: 'button', class: 'small', 'aria-label': 'More for ' + d.name, onclick: () => sheet(h('h2', {}, d.kind || 'Document'),
      d.type !== 'application/pdf' && btn('This is a property photo', async () => { closeSheet(); try { await Data.move(l.id, d.id, 'photos'); toast('Moved to the property photos.'); } catch (e) { toast('Not moved. ' + e.message + '.'); } }, 'soft'),
      btn('Remove from this listing', async () => { closeSheet(); await Data.save({ id: l.id }, now => ({ docs: (now.docs || []).filter(x => x.id !== d.id) })); toast(d.file ? 'Removed. The file is still in your Drive folder.' : 'Removed.'); }, 'plain'), btn('Cancel', closeSheet, 'plain')) }, d.check ? 'Check' : 'More'));
  };
  // Chat screenshots sit with the message they came from, so Documents holds only papers.
  const chats = (l.docs || []).filter(isChat), papers = (l.docs || []).filter(d => !isChat(d)), rows = a => a.length > 0 && h('ul', { class: 'rows docs' }, a.map(row));
  const box = fold('Documents', papers.length, h('p', { class: 'mut' }, 'Private unless you tick them when sending.'), rows(papers), readButton(l, () => render(true)), pick); if (papers.some(d => d.check)) box.open = true;
  return [box, (l.raw || chats.length > 0) && h('details', { class: 'source fold' }, h('summary', {}, 'Original message', chats.length > 0 && h('small', { class: 'mut' }, plural(chats.length, 'screenshot'))), l.raw && h('p', { class: 'raw' }, l.raw), rows(chats))];
}

// ---- adding pictures and files ----
// A small menu with Camera, Photos and Files. On a computer it opens the files straight away.
// Which Google AI model reads first. If it is used up or busy, the next one reads.
// Each box remembers its own model. Today starts on the one that keeps the best readings for listings.
let aiPick = '', notePick = '';
const modelNow = today => { const all = AI.models(); return all.find(m => m.id === (today ? notePick : aiPick)) || all[today ? 1 : 0]; }, modelName = id => AI.models().find(m => m.id === id)?.name || id;
function modelPicker(after, today) {
  const name = h('span', {}), items = h('div', { class: 'menu models', role: 'menu', hidden: true }), button = h('button', { type: 'button', class: 'model', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, name), box = h('div', { class: 'adder picker' }, button, items);
  const draw = () => { const now = modelNow(today); name.textContent = now.name.replace(/^Gemini (\S+) (.+)$/, '$2 $1'); button.setAttribute('aria-label', 'AI model: ' + now.name);
    items.replaceChildren(...AI.models().map(m => h('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(m.id === now.id), onclick: async () => { if (today) notePick = m.id; else aiPick = m.id; pop.close(); draw(); await Store.set(today ? 'notepick' : 'aipick', m.id); after?.(); } }, h('span', {}, m.name, h('small', {}, m.out ? `Used up until ${resetText()}` : `${m.about}. About ${m.max} a day`)), m.id === now.id && ic('check')))); };
  const pop = popUp(box, button, items); button.onclick = () => { draw(); pop.toggle(); }; draw(); return box;
}
// The sparkle means Google AI, everywhere in the app.
const arrowButton = act => h('button', { type: 'button', class: 'round go', 'aria-label': 'Read with AI', onclick: act }, ic('spark'));
// Reads with the model you picked, and says which one answered.
const readBy = (want, extra = 0) => { const by = AI.model(); return `${by === want.id ? 'Read by ' + want.name : `${want.name} was not available, so ${modelName(by)} read it`}. ${plural(AI.tries() + extra, 'reading')} used.`; };
async function readWithAI(text, extra = 0) { const want = modelNow(), got = await AI.listing(text, aiKey, want.id); return { got, note: readBy(want, extra) }; }
// A small menu above or below its button.
function popUp(box, button, menu) {
  const outside = e => { if (!box.contains(e.target)) close(); }, esc = e => { if (e.key === 'Escape') { close(); button.focus(); } };
  const close = () => { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', outside); removeEventListener('keydown', esc); };
  const toggle = () => { if (!menu.hidden) return close(); menu.hidden = false; menu.classList.toggle('up', button.getBoundingClientRect().bottom + menu.offsetHeight + 90 > innerHeight); button.setAttribute('aria-expanded', 'true'); addEventListener('pointerdown', outside); addEventListener('keydown', esc); menu.firstChild.focus({ preventScroll: true }); };
  return { close, toggle };
}
function adder(id, label, onFiles, face, anyFile, extra) {
  const take = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) onFiles(f); };
  const any = h('input', { id, type: 'file', accept: anyFile ? null : 'image/*,application/pdf', multiple: true, onchange: take }), camera = h('input', { type: 'file', accept: 'image/*', capture: 'environment', onchange: take }), photos = h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: take });
  const files = async () => {
    // Goes straight to Files. The plain way makes Android ask again whether to use the camera.
    if (!window.showOpenFilePicker) return any.click();
    try { const got = await showOpenFilePicker({ multiple: true }); onFiles(await Promise.all(got.map(x => x.getFile()))); }
    catch (e) { if (e.name !== 'AbortError') any.click(); }
  };
  const item = (icon, name, act) => h('button', { type: 'button', role: 'menuitem', onclick: () => { pop.close(); act(); } }, ic(icon), name);
  const menu = h('div', { class: 'menu', role: 'menu', hidden: true }, item('camera', 'Camera', () => camera.click()), item('image', 'Photos', () => photos.click()), item('file', 'Files', files), extra && item(...extra));
  const button = h('button', { type: 'button', class: face ? 'soft' : 'round', 'aria-label': label, 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => matchMedia('(hover: hover) and (pointer: fine)').matches ? any.click() : pop.toggle() }, ic('plus'), face && h('span', {}, caps(face)));
  const box = h('div', { class: 'adder' }, button, menu, h('div', { hidden: true }, any, camera, photos)), pop = popUp(box, button, menu);
  return box;
}

// ---- Add and edit ----
let draft = null, shownForm = null, leave = null; // leave: how to ask before an edited listing is left without saving
const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
// An unfinished listing stays on this device, also after the app is closed, until you save or clear it.
let draftWas = '', draftWait = 0;
const begun = d => !!d && Object.entries(d).some(([k, v]) => !['auto', 'used', 'pics', 'unfolded', 'seenIds', 'kept', 'reading', 'note', 'noteFor', 'aiText'].includes(k) && (v && typeof v === 'object' ? Object.keys(v).length : v));
const keepDraft = () => { clearTimeout(draftWait); const now = begun(draft) ? JSON.stringify({ ...draft, reading: undefined }) : ''; if (now === draftWas) return; draftWas = now; return Store.set('draft', now || undefined).catch(() => { draftWas = ''; }); };
const draftSoon = () => { clearTimeout(draftWait); draftWait = setTimeout(keepDraft, 300); };
for (const t of ['input', 'change', 'click']) addEventListener(t, draftSoon);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepDraft(); });
// Pictures shared to the app may belong to another property than the one you had not finished.
const oldDraft = pics => new Promise(ok => {
  const s = $('sheet'), fresh = async () => { const was = draft, gone = pics.filter(p => was.pics?.includes(p.id)); draft = null; await keepDraft(); for (const p of gone) await Store.removePhoto(p.id); };
  let start = false; s.addEventListener('close', async () => { if (start) await fresh(); ok(); }, { once: true });
  sheet(h('h2', { tabindex: -1, autofocus: true }, 'You Have an Unfinished Listing'), h('p', { class: 'mut' }, [draft.type && fullType(draft), where(draft)].filter(Boolean).join(', ') || (draft.raw || '').slice(0, 60) || 'Not saved yet.'), btn('Add the Pictures to It', closeSheet), btn('Discard It and Start New', () => { start = true; closeSheet(); }, 'soft bad'));
});
const GROUPS = [['price', 'tag', 'Price and Taxes'], ['place', 'pin', 'Location'], ['size', 'size', 'Size and Rooms'], ['state', 'home', 'Condition and Occupancy'], ['more', 'note', 'Other Details'], ['from', 'buyer', 'Who Gave It to You'], ['notes', 'lock', 'Private Notes']], STEPS = ['write', 'look', 'check', 'all'];
async function viewAdd(step) {
  const waiting = (await Store.photos()).filter(p => !p.listing && !p.edit);
  return form(null, draft ||= {}, waiting, step);
}
function form(id, d, waiting, first) {
  const F = {}, inp = (k, o = {}) => F[k] = h('input', { type: 'text', autocomplete: 'off', placeholder: ' ', value: d[k] ?? '', ...(PLACE.has(k) ? plainText : {}), ...o, oninput: () => { d[k] = F[k].value; look(); } });
  const numb = k => inp(k, { inputmode: 'decimal' });
  const warn = h('div'), thumbs = h('div', { class: 'thumbs' }), urls = [];
  // The details of a sale are not kept on a rental, and the other way around.
  const onlyOne = v => { const keep = Parse.sided({ ...v }); return Object.fromEntries(Object.keys(v).map(k => [k, keep[k]])); };
  // The number, unit and street, also when they were all typed in one box.
  const placed = () => {
    let house = F.house.value.trim(), address = F.address.value.trim(), unit; if (!F.unit.value.trim()) { const m = house.match(/^(#?\d+)\s*-?\s*([a-z])$/i); if (m) { house = m[1]; unit = 'Unit ' + m[2].toUpperCase(); } else if (!house) ({ unit, address } = Parse.split(address)); }
    if (!house) ({ house, address } = Parse.apart(address)); return { house: (house || '').replace(/^(?:no\.?\s*)?#?\s*/i, ''), address, unit };
  };
  const read = () => {
    const n = k => { const v = Number(String(F[k].value).replace(/[, ]/g, '')); return v > 0 ? v : undefined; }, s = k => F[k].value.trim() || undefined, span = k => { const m = F[k].value.replace(/,/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/); return m && +m[2] > +m[1] ? { [k]: +m[1], [k + 'Max']: +m[2] } : { [k + 'Max']: undefined }; }, at = placed(), unitName = u => u && /^[a-z]?-?\d*[a-z]?$/i.test(u) ? 'Unit ' + u.toUpperCase() : u;
    return onlyOne({ type: F.type.value || undefined, v: 8, giver: F.giver.value || undefined, landOnly: (F.type.value === 'House and lot' && F.deal.value !== 'rent' && F.landOnly.checked) || undefined, village: s('village'), brgy: s('brgy'), city: s('city'), unit: unitName(s('unit')) || at.unit, house: at.house || undefined, address: at.address || undefined, block: s('block'), via: F.via.value || undefined, ...Object.fromEntries(Object.keys(FIELDS).map(k => [k, FIELDS[k][1] ? n(k) : s(k)])), ...span('lot'), ...span('floor'), ...(n('baths') > 1 && n('baths') % 1 ? { baths: Math.floor(n('baths')), powder: n('powder') || 1 } : {}), deal: F.deal.value || undefined, price: Parse.amount(F.price.value), rent: Parse.monthly(F.rent.value), lastPrice: Parse.amount(F.lastPrice.value), nego: F.nego.checked || undefined, basis: F.basis.value || undefined, taxKind: d.taxKind || undefined, check: d.check?.length ? d.check : undefined, ejs: F.ejs.checked || undefined, pays: d.pays && Object.keys(d.pays).length ? d.pays : undefined, titleNote: F.titleNote.value || undefined, titleHolder: F.titleHolder.value || undefined, pin: s('pin'), source: s('source'), remarks: s('remarks'), class: F.type.value === 'Lot' && F.class.value || undefined, raw: F.raw ? s('raw') : d.raw, cityOk: d.cityOk });
  };
  let oddNow = '', oddSeen = '';
  const look = () => {
    const v = read(), hit = listings().filter(l => l.id !== id).map(l => [l, Parse.same(v, l)]).find(x => x[1]);
    warn.replaceChildren(...(hit ? [h('div', { class: 'warnbox' }, h('div', {}, h('b', {}, 'You may already have this one'), h('span', {}, `${hit[1]} as ${titled(hit[0])}, ${cost(hit[0])}, saved ${low(when(hit[0].created))}.`)), h('a', { href: '#l-' + hit[0].id }, 'Look'))] : []));
    const q = v.city && v.city === d.cityOk ? null : Places.doubt(v);
    placeAsk.replaceChildren(...(q ? [h('div', { class: 'warnbox askbox' }, h('div', {}, h('b', {}, q.text)), h('div', { class: 'chips wrap' }, q.cities.map(c => h('button', { type: 'button', onclick: () => { F.city.value = d.city = d.cityOk = c; look(); } }, c))))] : []));
    const odd = Parse.doubts(v, F.raw ? F.raw.value : d.raw || '');
    numbers.replaceChildren(...(odd.length ? [h('div', { class: 'warnbox askbox' }, h('div', {}, h('b', {}, 'Please check the numbers'), odd.map(x => h('span', { class: 'odd' }, x))))] : [])); oddNow = odd.join();
    asks.replaceChildren(...[checkBox(d.check, () => { d.check = []; look(); })].filter(Boolean));
    drawPays(v); ask.hidden = !!v.type || !(id || F.raw?.value.trim()); if (ready_) { drawCheck(); drawLook(v); tell(); draftSoon(); }
  };
  const asks = h('div'), numbers = h('div'), placeAsk = h('div'), ask = h('div', { hidden: true }, h('h2', {}, 'What type is it? The message doesn’t say.'), h('div', { class: 'chips wrap' }, TYPES.map(t => h('button', { type: 'button', onclick: () => { F.type.value = t; F.type.onchange(); } }, fullType({ type: t })))));
  // Everything can be added at once. The app sorts it on this device: property photos, documents and screenshots.
  // Only a sure property photo joins the photos. The rest stays private until someone says otherwise.
  const source = h('div', {}), sorting = h('p', { class: 'state', role: 'status', hidden: true }), groups = h('p', { class: 'mut', hidden: true }), isPhoto = p => p.sort?.kind === 'photo', isPdf = p => p.type === 'application/pdf';
  const mine = shownForm = {}, here = () => shownForm === mine, blobOf = p => new Blob([p.data], { type: p.type });
  let job = null; const used = d.used ||= [], unread = () => waiting.filter(p => p.sort?.kind === 'Screenshot' && !p.sort.ai);
  const nameSave = t => { saver.lastChild.textContent = t; };
  let saver = null; const mapNote = h('div'), reader = h('div', { class: 'reader', role: 'status', hidden: true });
  const keep = async p => { if (!gone && waiting.includes(p)) await Store.putPhoto(p); };
  // Screenshots are read first, on this phone, and the fields fill in as soon as one is read. Google AI reads them only when you tap the sparkle.
  let trouble = '', anyway = false, filled = false, gone = false;
  const typed = () => (F.raw?.value || '').replace(d.seen || '\n\n', '').trim(), unsorted = () => waiting.filter(p => !p.sort);
  const reading = () => !id && !anyway && !!job && ((!typed() && unsorted().some(p => p.tall)) || (!F.raw?.value.trim() && unsorted().length > 0));
  // Says at the top what is happening, so an empty form is never a mystery.
  function progress() {
    if (!here() || !saver) return; const on = reading(), shots = waiting.filter(p => p.sort?.kind === 'Screenshot').length;
    main.classList.toggle('filling', on); if (!saver.disabled) nameSave(on ? 'Reading…' : id ? 'Save Changes' : 'Save Listing'); saver.classList.toggle('later', on);
    reader.hidden = !on && !trouble; reader.className = 'reader' + (!on && trouble ? ' warnbox askbox' : '');
    if (on) reader.replaceChildren(butler(52), h('div', {}, h('b', {}, filled ? 'Filled in. Still looking at the other pictures' : shots ? `Your butler is reading your ${shots > 1 ? 'screenshots' : 'screenshot'}` : 'Your butler is looking at your pictures'), h('span', {}, filled ? 'A few details below may still change.' : shots ? 'The details below will fill in by themselves.' : 'If one is a screenshot of a listing, the details below will fill in by themselves.')));
    else if (trouble) reader.replaceChildren(h('div', {}, h('b', {}, trouble)));
  }
  const tallOne = async p => { if (isPdf(p)) return false; if (/screenshot/i.test(p.name)) return true; const i = new Image(), u = URL.createObjectURL(blobOf(p)); try { return await new Promise(ok => { i.onload = () => ok(i.naturalHeight / i.naturalWidth > 1.9); i.onerror = () => ok(false); i.src = u; }); } finally { URL.revokeObjectURL(u); } };
  // Google AI copies the words of a screenshot, after a tap. What it read stays with the picture, even if you leave.
  async function chat(p) {
    const got = await AI.chat(await base64(await Data.small(blobOf(p), b => 1080 / b.width)), aiKey), n = AI.tries(); if (gone || !waiting.includes(p)) return n;
    // An answer without a listing does not replace what the phone could read.
    p.sort = { ...p.sort, ...got, listings: got.listings.length ? got.listings : p.sort.listings || [], ai: true }; const at = used.indexOf(p.id); if (at >= 0) used.splice(at, 1); await keep(p); return n;
  }
  function sortAll() {
    return job ??= (async () => {
      const total = () => unsorted().length; let n = 0, failed = false; trouble = ''; filled = false;
      // The rest of the form is built first.
      await 0; for (const p of unsorted()) p.tall ??= await tallOne(p); progress(); if (reading()) scrollTo({ top: 0, behavior: 'smooth' });
      if (total() && !await Store.get('reader')) toast('Getting the picture reader ready. Only the first time takes longer.');
      for (let p; here() && (p = waiting.find(x => !x.sort && x.tall) || waiting.find(x => !x.sort));) {
        sorting.hidden = false; sorting.textContent = `Sorting ${++n} of ${n - 1 + total()}…`;
        try { p.sort = isPdf(p) ? { kind: 'Other', sure: true } : await Reader.sort(blobOf(p)).then(x => p.sort || x); if (!isPdf(p)) await Store.set('reader', true); } catch { failed = true; p.sort = { kind: 'Other', sure: false }; }
        await keep(p); if (here()) { drawThumbs(); takeDetails(true); progress(); }
      }
      sorting.hidden = true; job = null; if (!here()) return; drawThumbs();
      if (anyway) return progress();
      if (failed) toast('Some pictures could not be sorted, so they are under Documents. Tap one to change it.');
      if (!id) {
        const shots = waiting.filter(p => p.sort.kind === 'Screenshot' && !typed()), asked = takeDetails(), v = read();
        if (shots.length && !asked && !(v.type || v.price || v.lot || v.floor || v.village || v.brgy || v.city || v.address)) trouble = 'I could not find a listing in the ' + (shots.length > 1 ? 'screenshots' : 'screenshot') + (aiKey ? '. Read it with AI, or paste the message.' : '. Paste the message below, or fill in the details yourself.');
        if (filled && !asked && !trouble) toast('Filled in from the screenshot. Please check the details before saving.');
      }
      progress();
    })();
  }
  // Fills in the form from the screenshots, as if the words were pasted. While pictures are still being read it fills in what is clear, and asks nothing yet.
  const showShots = shots => source.replaceChildren(h('details', {}, h('summary', {}, 'Check the numbers against the picture'), h('div', { class: 'seen', tabindex: 0 }, shots.map(p => h('img', { src: URL.createObjectURL(blobOf(p)), alt: 'The screenshot that was read' })))));
  function takeDetails(early) {
    if (id || anyway) return; const shots = waiting.filter(p => p.sort?.kind === 'Screenshot' && p.sort.listings?.length), fresh = shots.filter(p => !used.includes(p.id)); if (!fresh.length) { if (shots.length && !source.firstChild) showShots(shots); return; } // After a restart the picture is still there to compare.
    const list = Reader.group([...new Set(shots.flatMap(p => p.sort.listings))]), name = shots.map(p => p.sort.name).find(Boolean);
    const use = text => {
      used.push(...fresh.map(p => p.id));
      // Words you have changed by hand stay as they are. Only a new screenshot adds to them.
      const own = d.seen && !F.raw.value.includes(d.seen), known = d.seenIds || []; d.seenIds = shots.map(p => p.id);
      if (own) { const more = fresh.filter(p => !known.includes(p.id)); if (!more.length) return; text = Reader.group([...new Set(more.flatMap(p => p.sort.listings))]).join('\n\n'); }
      showShots(shots);
      mapNote.replaceChildren(); if (shots.some(p => p.sort.link) && !F.pin.value) mapNote.append(h('p', { class: 'mut' }, 'There is a map link in the picture. One wrong letter would open another place, so please copy it from the chat and paste it in Google Maps link.'));
      if (!aiKey) source.append(h('p', { class: 'mut' }, 'Your phone read this by itself, and can miss words. ', h('a', { href: '#ai' }, 'Let Google AI Read Screenshots')));
      // A better reading replaces the first one.
      if (d.seen) F.raw.value = F.raw.value.replace(d.seen, () => ''); if (d.seenName && F.source.value === d.seenName) F.source.value = d.source = ''; d.seen = text; d.seenName = name;
      F.raw.value = d.raw = [F.raw.value.trim(), text].filter(Boolean).join('\n\n'); fill(); d.auto = auto; if (name && !F.source.value) { F.source.value = d.source = name; knowGiver(); } grow(); filled = true;
      if (!job) toast('Filled in from the screenshot. Please check the details before saving.');
    };
    if (list.length === 1) { use(list[0]); return; }
    if (early) return;
    sheet(h('h2', {}, 'I see more than one listing. Which one?'), h('ul', { class: 'rows' }, list.map(t => { const p = Parse.listing(t); return h('li', {}, h('button', { type: 'button', class: 'body', onclick: () => { closeSheet(); use(t); } }, h('b', {}, [p.type && fullType(p), where(p)].filter(Boolean).join(', ') || t.slice(0, 40)), h('small', {}, [(p.price || p.rent) && cost(p), sizesOf(p)].filter(Boolean).join(', ')))); })), btn('Cancel', closeSheet, 'plain'));
    return true;
  }
  const choice = p => sheet(h('h2', {}, 'What is this?'), h('div', { class: 'choices' }, [['photo', 'Property photo'], ...DOC_KINDS.map(k => [k, k])].map(([k, n]) => btn(n, async () => { closeSheet(); p.sort = { ...p.sort, kind: k, sure: true }; await keep(p); drawThumbs(); if (!id) takeDetails(); }, p.sort?.kind === k ? 'main' : 'soft'))), btn('Remove it', async () => { closeSheet(); await drop(p); }, 'plain'), btn('Cancel', closeSheet, 'plain'));
  const drop = async p => { waiting = waiting.filter(x => x !== p); await Store.removePhoto(p.id); drawThumbs(); };
  const thumb = p => { const u = isPdf(p) ? '' : URL.createObjectURL(blobOf(p)); if (u) urls.push(u); return h('div', { class: 'thumb' + (p.sort ? '' : ' wait') }, h('button', { type: 'button', class: 'what', 'aria-label': 'Change what this is: ' + p.name, onclick: () => p.sort && choice(p) }, u ? h('img', { src: u, alt: p.name }) : 'PDF'), h('button', { type: 'button', class: 'x', 'aria-label': 'Remove ' + p.name, onclick: () => drop(p) }, h('i', {}, '×')), p.sort && !isPhoto(p) && h('small', {}, p.sort.sure || isPdf(p) ? p.sort.kind === 'Other' ? 'Document' : p.sort.kind : 'Check This')); };
  const drawThumbs = () => {
    urls.splice(0).forEach(u => URL.revokeObjectURL(u)); if (!id) { d.pics = waiting.map(p => p.id); draftSoon(); drawHero(); }
    // What needs a look comes first, then the private papers, then the property photos.
    const rank = p => !p.sort ? 3 : isPhoto(p) ? 2 : p.sort.sure ? 1 : 0, papers = waiting.filter(p => p.sort && !isPhoto(p)), n = waiting.filter(isPhoto).length;
    thumbs.replaceChildren(...[...waiting].sort((a, b) => rank(a) - rank(b)).map(thumb)); thumbs.hidden = !waiting.length; progress();
    groups.hidden = !papers.length; groups.textContent = papers.length ? [n && plural(n, 'property photo'), plural(papers.length, 'private document')].filter(Boolean).join(' and ') + '. Only property photos are sent, unless you choose otherwise. Tap a picture to change what it is.' : '';
    old.hidden = !waiting.length || !listings().length;
  };
  async function addFiles(files) {
    const good = files.filter(f => docFiles(f) && f.size && f.size <= MAX); let n = 0;
    for (const f of good) { try { waiting.push(await Store.addPhoto(f, n++, id && { edit: id })); } catch {} }
    if (n < files.length) toast(plural(files.length - n, 'file') + ' could not be added. Pictures and PDFs under 30 MB work.');
    drawThumbs(); await job; sortAll();
  }
  dropFiles = addFiles;
  // Sends each picture where it belongs.
  async function attachAll(l) {
    while (waiting.some(p => !p.sort)) await sortAll();
    gone = true;
    const photos = waiting.filter(isPhoto), papers = waiting.filter(p => !isPhoto(p)).map(p => ({ ...p, kind: p.sort.kind === 'Other' && !isPdf(p) ? '' : p.sort.kind, check: !p.sort.sure }));
    if (photos.length) await Data.attach(l, photos); if (papers.length) await Data.attach(l, papers, 'docs');
  }
  // Empties this form only. Saved listings, Drive and the Gallery are not touched.
  async function clearAll() {
    const was = d, pics = waiting; if (!pics.length && !begun(d)) return toast('There is nothing to clear.');
    waiting = []; draft = null; keepDraft(); for (const p of pics) await Store.removePhoto(p.id); if (location.hash !== '#add') history.replaceState(history.state, '', '#add'); await render(); scrollTo(0, 0);
    toast('Cleared.', 'Undo', async () => {
      for (const p of pics) await Store.putPhoto(p);
      draft = was; keepDraft(); if (location.hash === '#add') await render(); else go('add');
    });
  }
  const old = h('div', { hidden: true }, id ? '' : btn('Add these to a listing I already have', () => {
    const finish = l => async () => { closeSheet(); anyway = true; progress(); if (waiting.some(p => !p.sort)) toast('Sorting the pictures first…'); await attachAll(l); draft = null; keepDraft(); toast('Added. Saving to Drive in the background.'); go('l-' + l.id); };
    sheet(h('h2', {}, 'Which listing?'), h('ul', { class: 'rows' }, listings().filter(listed).map(l => h('li', {}, h('button', { type: 'button', class: 'body', onclick: finish(l) }, h('b', {}, titled(l)), h('small', {}, [cost(l), sizesOf(l)].filter(Boolean).join(', ')))))), btn('Cancel', closeSheet, 'plain'));
  }, 'plain'));
  F.type = choose(TYPES.map(t => [t, fullType({ type: t })]), d.type, 'Choose'); F.type.setAttribute('aria-label', 'Type'); F.type.onchange = () => { d.type = F.type.value; look(); layout(); };
  for (const [k, f] of Object.entries(FIELDS)) CHOICES[k] ? (F[k] = choose([...new Set([...CHOICES[k], ...(d[k] ? [d[k]] : [])])].map(x => [x, caps(x)]), d[k], 'Not stated'), F[k].setAttribute('aria-label', f[0]), F[k].onchange = () => { d[k] = F[k].value; look(); layout(); }) : f[1] && !['lot', 'floor'].includes(k) ? numb(k) : WIDE.includes(k) ? (F[k] = h('textarea', { rows: 1, class: 'line', placeholder: ' ', value: d[k] ?? '', oninput: () => { d[k] = F[k].value; look(); } })) : inp(k);
  const range = k => { F[k].value = d[k + 'Max'] && typeof d[k] === 'number' ? d[k] + '-' + d[k + 'Max'] : d[k] ?? ''; }; for (const k of ['lot', 'floor']) range(k);
  const boxes = Object.fromEntries(['price', 'place', 'size', 'state', 'more'].map(k => [k, h('div', { class: 'pair' })])), IN = { dues: 'price', taxes: 'price', upfront: 'price', term: 'price', building: 'place', level: 'place', other: 'more', ...Object.fromEntries(['lot', 'floor', 'beds', 'baths', 'powder', 'maid', 'cars', 'floors', 'front', 'shape', 'facing', 'class', 'zoning'].map(k => [k, 'size'])) };
  let laid = '';
  const layout = () => { const ks = fieldsOf(d), key = d.type + (d.deal || '') + !!d.landOnly + ks; for (const [el, on] of [[basisRow, sells(d)], [rentRow, rents(d)], [payBox, sells(d)], [titleRow, sells(d)], [priceRow, sells(d)], [landRow, sells(d) && d.type === 'House and lot']]) el.hidden = !on; negoRow.parentElement !== (sells(d) ? basisRow : rentRow) && (sells(d) ? basisRow : rentRow).append(negoRow); if (key === laid) return; laid = key; F.furnish.setAttribute('aria-label', nameOf('furnish', d)); const made = k => field(nameOf(k, d) + ({ ' sqm': ', sqm', ' m': ', meters' }[FIELDS[k][3]] || ''), F[k]); for (const b in boxes) boxes[b].replaceChildren(...ks.filter(k => (IN[k] || 'state') === b).map(made)); };
  F.deal = choose(DEALS, d.deal || ''); F.deal.setAttribute('aria-label', 'Listed'); F.deal.onchange = () => { d.deal = F.deal.value; look(); layout(); };
  F.giver = choose(GIVERS, d.giver, 'Not stated'); F.giver.onchange = () => { d.giver = F.giver.value; };
  F.via = choose(VIAS, d.via, 'Choose'); F.via.onchange = () => { d.via = F.via.value; };
  F.titleHolder = choose(HOLDERS, d.titleHolder, 'Not sure'); F.titleHolder.onchange = () => { d.titleHolder = F.titleHolder.value; };
  F.titleNote = choose([...new Set([...LAND_TITLES, ...(d.titleNote ? [d.titleNote] : [])])].map(t => [t, caps(t)]), d.titleNote, 'Not sure'); F.titleNote.onchange = () => { d.titleNote = F.titleNote.value; };
  F.landOnly = h('input', { type: 'checkbox', checked: !!d.landOnly, onchange: () => { d.landOnly = F.landOnly.checked || undefined; look(); layout(); } }); const landRow = h('label', { class: 'check' }, F.landOnly, h('span', {}, 'Note: Lot Value Only'));
  F.nego = h('input', { type: 'checkbox', checked: !!d.nego, onchange: () => { d.nego = F.nego.checked; } });
  F.basis = choose(Object.entries(BASIS), d.basis, 'Not stated'); F.basis.setAttribute('aria-label', 'Price Is'); F.basis.onchange = () => { d.basis = F.basis.value; if (d.basis === 'mixed') payBox.open = true; look(); };
  F.ejs = h('input', { type: 'checkbox', checked: !!d.ejs, onchange: () => { d.ejs = F.ejs.checked; look(); } });
  // Each line follows Gross or Net until the message, or you, say otherwise.
  const payers = Object.fromEntries(Object.keys(PAYS).map(k => { const c = choose([['seller', 'Seller'], ['buyer', 'Buyer']], '', 'Not stated'); c.setAttribute('aria-label', PAYS[k]); c.onchange = () => { d.pays = { ...d.pays, [k]: c.value || 'unknown' }; look(); }; return [k, c]; }));
  const payLine = h('span'), lines = Object.fromEntries(Object.keys(PAYS).map(k => [k, field(PAYS[k], payers[k])])), payBox = h('details', { class: 'pays', open: !!(d.pays || d.taxKind || d.ejs || d.basis === 'mixed') }, h('summary', {}, payLine),
    h('div', { class: 'pair' }, Object.keys(PAYS).filter(k => !EJS_LINES.includes(k)).map(k => lines[k])), h('label', { class: 'check' }, F.ejs, 'EJS (Extrajudicial Settlement)'), h('div', { class: 'pair' }, EJS_LINES.map(k => lines[k])));
  const drawPays = v => { for (const k in payers) payers[k].value = payOf(v, k); for (const k in lines) lines[k].hidden = !hasLine(v, k); const t = [whoText(v), v.ejs && ('EJS' + (whoText(v, EJS_LINES) ? ': ' + whoText(v, EJS_LINES) : ''))].filter(Boolean).join('; '); payLine.textContent = t || 'Who Pays Taxes and Fees'; };
  const money = k => { const i = inp(k, { inputmode: 'text', placeholder: '85M' }); if (typeof d[k] === 'number') i.value = d[k].toLocaleString('en-US'); return i; };
  const negoRow = h('label', { class: 'check low' }, F.nego, 'Negotiable'), basisRow = h('div', {}, negoRow), priceRow = h('div', { class: 'pair' }, field('Price', money('price')), field('Price is', F.basis)), rentRow = h('div', { class: 'pair' }, field('Monthly rent', money('rent')));
  F.rent.placeholder = '90K';
  const titleRow = h('div', {}, field('Whose name is the TCT under?', F.titleHolder), field('What is the status of the land title?', F.titleNote, 'Hidden unless you tick it when sending.'), field('What is the lowest price the owner will take?', money('lastPrice'), 'Private. The app never sends this.'));
  // The app's own rules fill the form at once. Google AI reads the message only when you tap the sparkle, and what it finds waits in a card of its own.
  const smart = !id && !!aiKey, state = h('p', { class: 'state', role: 'status', hidden: true }), kept = d.kept ||= {}; let arrow = null, ready_ = false;
  const none = x => x === undefined || x === null || x === '' || x === false || (typeof x === 'object' && !Object.keys(x).length), alike = (a, b) => none(a) ? none(b) : JSON.stringify(a) === JSON.stringify(b) || (typeof a === 'string' && typeof b === 'string' && Parse.flat(a) === Parse.flat(b));
  const said = (k, x, m) => none(x) ? k === 'deal' ? 'For Sale' : 'Blank' : k === 'pays' ? ['seller', 'buyer'].map(w => [w, Object.keys(PAYS).filter(p => x[p] === w).map(p => PAYS[p])]).filter(p => p[1].length).map(([w, p]) => `${caps(w)} Pays ${and(p)}`).join('; ') || 'Not Stated' : k === 'type' ? fullType({ type: x }) : ['lot', 'floor'].includes(k) && m ? `${x} to ${m} sqm` : typeof x === 'number' && !['price', 'rent', 'lastPrice', 'dues'].includes(k) ? x.toLocaleString('en-US') + ({ lot: ' sqm', floor: ' sqm', front: ' m' }[k] || '') : showGot(k, x, { ...d, ...d.ai?.got });
  // The words of the message a detail was read from: the ones Google AI copied, or the line where the app reads the same thing.
  const quote = (k, values) => {
    const a = d.ai, cut = t => t.length > 160 ? t.slice(0, 157).trim() + '…' : t; if (a.words?.[k]) return cut(a.words[k]);
    const parts = (a.text || '').split(/\n+|(?<=\D)[.;]\s+/).map(x => x.trim().replace(/^[\s*•\-–]+|[\s.]+$/g, '')).filter(Boolean);
    if (['basis', 'pays', 'taxes'].includes(k)) return cut(parts.filter(x => /\bgross\b|\bnett?\b|commission|\bcomm\b|\bp\.?f\b|\btax|\bcgt\b|\bcwt\b|\bewt\b|\bfees?\b/i.test(x)).slice(0, 2).join('. '));
    const hit = parts.find(x => { const got = Parse.stored(Parse.read(x))[k]; return !none(got) && values.some(y => alike(got, y)); }) || parts.find(x => values.some(y => typeof y === 'string' && y.length > 3 && Parse.flat(x).includes(Parse.flat(y)))); return hit ? cut(hit) : '';
  };
  // What the app has beside what the AI read: different answers, blanks the AI can fill, its questions, and what is the same.
  const LOOSE = ['address', 'condition', 'age', 'until', 'tenants', 'repairs', 'upfront', 'term', 'movein', 'taxes'];
  const compare = () => {
    const a = d.ai, out = { picks: [], adds: [], asks: [], same: [] }; if (!a) return out; const v = read(), tl = Parse.isTagalog(a.text || ''), byApp = k => alike(d[k], auto[k]);
    const who = k => k in kept && alike(d[k], kept[k]) || byApp(k) ? 'App' : 'You', pick = (k, to, now, more = {}) => out.picks.push({ id: k, k, to, name: nameGot(k, v), who: who(k), app: said(k, now, v[k + 'Max']), ai: said(k, to, a.got[k + 'Max']), max: a.got[k + 'Max'], quote: quote(k, [now, to]), on: a.on[k] ?? false, ...more });
    const add = (k, to, more = {}) => out.adds.push({ id: k, k, to, name: nameGot(k, v), text: said(k, to, a.got[k + 'Max']), max: a.got[k + 'Max'], on: a.on[more.id || k] ?? true, ...more });
    for (const k of Object.keys(a.got)) {
      if (['lotMax', 'floorMax', 'raw', 'v', 'priceNote', 'taxKind', 'cityOk', 'check', 'other', 'remarks', 'pays'].includes(k) || none(a.got[k])) continue;
      const to = a.got[k], now = v[k], loose = LOOSE.includes(k) && typeof now === 'string' && typeof to === 'string' && (Parse.sameFact(now, to) || Parse.flat(now).startsWith(Parse.flat(to)));
      if (none(now)) k === 'deal' ? pick(k, to, now) : add(k, to);
      else if ((alike(now, to) || loose) && (!['lot', 'floor'].includes(k) || alike(v[k + 'Max'], a.got[k + 'Max']))) out.same.push([nameGot(k, v), said(k, now, v[k + 'Max'])]); else pick(k, to, now);
    }
    // Who pays is compared line by line, and only the lines the message really states.
    if (sells({ ...v, deal: a.got.deal ?? v.deal })) { const lines = Object.entries(a.got.pays || {}).filter(x => x[1] !== 'unknown'), now = Object.fromEntries(lines.map(([k]) => [k, payOf(v, k)]).filter(x => x[1])), clash = lines.some(([k, w]) => now[k] && now[k] !== w), fresh = Object.fromEntries(lines.filter(([k]) => !now[k]));
      if (clash) pick('pays', Object.fromEntries(lines), now); else if (Object.keys(fresh).length) add('pays', fresh); else if (lines.length) out.same.push(['Who Pays', said('pays', now)]);
      if (tl && v.taxes && byApp('taxes') && none(a.got.taxes) && lines.length) pick('taxes', undefined, v.taxes, { on: a.on.taxes ?? true }); }
    // Long notes stay as they are, and only a new fact is added. The app's own words from a Tagalog message are offered beside the English ones.
    const cut = { other: Parse.cutUp(v.other), remarks: Parse.cutUp(v.remarks) };
    for (const k of ['other', 'remarks']) { const facts = Parse.cutUp(a.got[k]), bare = x => x.replace(/₱?\d[\d,.]*\s*(?:m|mil|million)\b[\s,]*/gi, ''), has = (list, f) => list.some(x => Parse.sameFact(x, f) || Parse.sameFact(bare(x), bare(f))); if (!facts.length) continue;
      if (tl && cut[k].length && byApp(k) && facts.some(f => !cut[k].some(x => Parse.flat(x) === Parse.flat(f)))) { pick(k, a.got[k], v[k], { on: a.on[k] ?? true, quote: '' }); continue; }
      for (const f of facts) { const id = k + ':' + Parse.flat(f); if (has(cut[k], f) || (k === 'other' && has(cut.remarks, f))) out.same.push([nameGot(k, v), f]); else add(k, f, { id, text: f, fact: true, move: k === 'remarks' && has(cut.other, f), on: a.on[id] ?? !(k === 'remarks' && has(cut.other, f) && !byApp('other')) }); } }
    for (const q of a.got.check || []) if (!(d.check || []).some(x => Parse.flat(x) === Parse.flat(q))) out.asks.push(q);
    const order = ['type', 'deal', 'price', 'rent', 'basis', 'pays', 'nego', 'lot', 'floor', 'beds', 'baths', 'cars', 'house', 'unit', 'block', 'address', 'village', 'brgy', 'city'], at = r => { const i = order.indexOf(r.k); return i < 0 ? ({ other: 101, remarks: 102 }[r.k] || 99) : i; }; out.picks.sort((x, y) => at(x) - at(y)); out.adds.sort((x, y) => at(x) - at(y));
    return out;
  };
  const open_ = c => c.picks.length + c.adds.length + c.asks.length > 0, sum_ = c => [c.picks.length && plural(c.picks.length, 'difference'), c.adds.length && plural(c.adds.length, 'new detail'), c.asks.length && plural(c.asks.length, 'question')].filter(Boolean);
  // Undo puts the form and the AI's answer back.
  const undoable = (text, act) => { const was = structuredClone({ ...d, reading: undefined }); act(); put(); draftSoon(); toast(text, 'Undo', () => { if (!here()) return; for (const k of Object.keys(d)) delete d[k]; Object.assign(d, was, { raw: F.raw.value }); auto = d.auto || {}; for (const k of Object.keys(kept)) delete kept[k]; Object.assign(kept, d.kept); d.kept = kept; put(); draftSoon(); }); };
  const change = (k, x) => { if (none(x)) delete d[k]; else d[k] = x; kept[k] = x ?? null; };
  const useThese = () => { const c = compare(), a = d.ai, rows = [...c.picks, ...c.adds].filter(r => r.on), n = rows.length;
    undoable(n ? `${plural(n, 'detail')} added from the AI.` : 'Kept as it was.', () => {
      for (const r of rows) {
        if (r.fact) { if (r.move) change('other', Parse.cutUp(d.other).filter(x => !Parse.sameFact(x, r.to)).join('. ')); change(r.k, [d[r.k]?.replace(/\.$/, ''), r.to].filter(Boolean).join('. ')); }
        else if (r.k === 'pays') { change('pays', { ...d.pays, ...r.to }); if (a.got.taxKind) change('taxKind', a.got.taxKind); }
        else { change(r.k, r.to); if (['lot', 'floor'].includes(r.k)) change(r.k + 'Max', r.max); }
      }
      // A question you answered goes to the private notes. The others stay with the listing.
      for (const q of c.asks) { const x = a.say?.[q]?.trim(); if (x) change('remarks', [d.remarks?.replace(/\.$/, ''), `${q.match(/^[^?]*\?/)?.[0] || q} ${x}`].filter(Boolean).join('. ')); else { change('check', [...(d.check || []), q]); (d.skip ||= {})['check:' + q] = 1; } }
      d.ai = null; d.note = 'You checked what the AI read.'; });
    open('look', true); };
  const checkPage = h('div', { class: 'compare', role: 'region', 'aria-label': 'Check the Details' }); let drawn = '';
  const drawCheck = () => {
    const c = smart ? compare() : { picks: [], adds: [], asks: [], same: [] }, has = open_(c), now = JSON.stringify([c, d.ai?.on]); pending.hidden = !has; if (has) pending.querySelector('small').textContent = sum_(c).join(', '); if (now === drawn) return; drawn = now; if (!has) return checkPage.replaceChildren();
    const set = (r, on, el) => { d.ai.on[r.id] = on; drawn = JSON.stringify([compare(), d.ai.on]); draftSoon(); el(); };
    const pickCard = r => { const two = h('div', { class: 'versus', role: 'group', 'aria-label': r.name }), draw = () => two.replaceChildren(...[[r.who, r.app, false], ['AI', r.ai, true]].map(([n, t, on]) => h('button', { type: 'button', 'aria-pressed': String((d.ai.on[r.id] ?? r.on) === on), onclick: () => set(r, on, draw) }, h('small', {}, n), h('b', {}, t)))); draw(); return h('section', { class: 'pickcard' + (r.app.length > 40 || r.ai.length > 40 ? ' long' : '') }, h('h3', {}, r.name), r.quote && h('p', { class: 'quote' }, `“${r.quote}”`), two); };
    const addRow = r => h('label', { class: 'addrow' + (r.text.length > 24 ? ' long' : '') }, h('span', {}, h('small', {}, r.name), h('b', {}, r.text), r.move && h('small', {}, 'Moves out of Other Details')), h('input', { type: 'checkbox', class: 'dot', checked: r.on, onchange: e => set(r, e.target.checked, () => {}) }));
    const askCard = q => { d.ai.say ||= {}; return h('section', { class: 'pickcard' }, h('h3', {}, q), /\?/.test(q) && h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Answer: ' + q, placeholder: 'Answer now, or leave it for later', value: d.ai.say[q] || '', oninput: e => { d.ai.say[q] = e.target.value; } })); };
    checkPage.replaceChildren(...[h('h1', {}, sum_(c)[0]), c.same.length > 0 && h('p', { class: 'sub' }, `The app and the AI agree on ${plural(c.same.length, 'detail')}.`),
      c.picks.length > 0 && [h('h4', {}, 'Which is right?'), c.picks.map(pickCard)], c.asks.length > 0 && [h('h4', {}, 'The AI Is Asking'), c.asks.map(askCard)], c.adds.length > 0 && [h('h4', {}, 'Added by AI'), h('div', { class: 'addrows' }, c.adds.map(addRow))],
      c.same.length > 0 && h('details', { class: 'samebox' }, h('summary', {}, ic('list'), h('span', {}, h('b', {}, 'Same in Both'), h('small', {}, plural(c.same.length, 'detail'))), ic('next')), facts(c.same))].flat(3).filter(Boolean));
  };
  // The line in the box says what is missing, and who read the message.
  const tell = () => {
    if (!smart || !arrow || !ready_) return; const text = F.raw.value.trim(), v = read(), open = !pending.hidden, shots = unread().length, can = !d.reading && (shots > 0 || (!!text && d.aiText !== text));
    const miss = [!v.price && !v.rent && 'price', !v.lot && !v.floor && 'size', !(v.village || v.brgy || v.city || v.address || v.block) && 'location'].filter(Boolean);
    arrow.disabled = !can;
    const say = d.reading ? `Reading with ${d.reading}…` : shots && d.noteFor !== text ? `${text ? 'Your phone read' : 'Your phone could not read'} the screenshot.` : !text ? '' : d.aiText === text || d.noteFor === text ? d.note : oddNow ? 'Some numbers look odd.' : miss.length ? `No ${and(miss)} found.` : Parse.isTagalog(text) ? 'Some of it is in Tagalog. AI may read it better.' : '';
    state.hidden = !say; if (state.textContent !== say) state.replaceChildren(...(d.reading ? [h('i', { class: 'spin', 'aria-hidden': 'true' }), say] : [say || '']));
  };
  const readAI = async () => {
    let text = F.raw.value.trim(), extra = 0; const shots = unread().slice(0, 10); if (d.reading || (!shots.length && (!text || d.aiText === text))) return; F.raw.blur(); d.reading = modelNow().name; d.noteFor = ''; trouble = ''; tell(); let ok = false;
    try {
      // Screenshots first, then the whole message, all from this one tap.
      if (shots.length) { for (const p of shots) extra += await chat(p); if (!here()) { d.reading = ''; return toast('AI has read your screenshot.', 'Look', () => go('add')); } drawThumbs(); if (takeDetails()) { d.reading = ''; return tell(); } text = F.raw.value.trim(); if (!text) throw new Error('No listing was found in the screenshot'); d.reading = modelNow().name; tell(); if (d.aiText === text) { d.reading = ''; return tell(); } }
      const { got, note } = await readWithAI(text, extra); const has = Parse.flat(text), words = Object.fromEntries(Object.entries(got.words && typeof got.words === 'object' ? got.words : {}).filter(([, w]) => typeof w === 'string' && w.trim() && has.includes(Parse.flat(w))).map(([k, w]) => [k, w.trim()])); d.ai = { got: Parse.stored(Parse.merge(text, got), text), on: {}, words, text }; d.aiText = text; d.note = note; ok = true; } catch (e) { d.note = e.message + '. Please try again.'; d.noteFor = text; if (!text) { trouble = d.note; progress(); } } d.reading = '';
    if (draft !== d) return; draftSoon(); if (shownForm?.gotAI) shownForm.gotAI(ok); else if (ok) toast('AI has read your unfinished listing.', 'Look', () => go('add'));
  };
  mine.gotAI = ok => { drawCheck(); if (ok && pending.hidden) { d.ai = null; d.note = 'The AI agrees with the app.'; } tell(); if (!ok || pending.hidden) return; if (at === 'write' && !document.activeElement?.matches('input,textarea,select')) open('check'); else toast('The AI has read the message.', 'Look', () => open('check')); };
  // Shows the details in the fields.
  const put = () => {
    for (const k of Object.keys(F)) { if (k === 'raw') continue; if (['nego', 'ejs', 'landOnly'].includes(k)) F[k].checked = !!d[k]; else F[k].value = typeof d[k] === 'number' && /rice|^rent$/.test(k) ? d[k].toLocaleString('en-US') : d[k] ?? ''; }
    if (d.pays || d.taxKind || d.ejs) payBox.open = true;
    range('lot'); range('floor'); look(); layout();
  };
  const fill = () => {
    const got = Parse.stored(Parse.read(F.raw.value), F.raw.value), mineNow = k => k in kept && alike(d[k], kept[k]);
    for (const k of Object.keys(auto)) if (!(k in got) && d[k] === auto[k] && !mineNow(k)) { delete d[k]; }
    for (const [k, v] of Object.entries(got)) if (!mineNow(k) && (d[k] === undefined || d[k] === '' || d[k] === auto[k])) { d[k] = v; }
    d.auto = auto = got; put();
  };
  // Typing "Dasma" or "GH West" is enough. The barangay and city follow, unless they are filled in already.
  const settle = () => {
    const b = Parse.blockOf(F.address.value); if (b) { if (!F.block.value.trim()) F.block.value = d.block = b; F.address.value = d.address = Parse.noBlock(F.address.value); }
    const v = F.village.value.trim(), k = v && Places.find(v, true); if (k) F.village.value = d.village = k.village;
    { const at = placed(); F.house.value = d.house = at.house; F.address.value = d.address = at.address; if (at.unit) F.unit.value = d.unit = at.unit; }
    if (Places.isAH(F.brgy.value) && F.address.value.trim()) F.address.value = d.address = Places.street(F.address.value);
    for (const [n, x] of Object.entries(Places.complete({ village: d.village, brgy: F.brgy.value.trim(), city: F.city.value.trim(), address: [F.house.value, F.address.value].filter(Boolean).join(' ') }))) F[n].value = d[n] = x;
    look();
  };
  // Someone already in People is known to be a broker or a client.
  const known = {}, knowGiver = () => { const p = person(F.source.value); for (const [k, v] of [['via', p?.via], ['giver', giverOf(p)]]) if (!F[k].value || F[k].value === known[k]) { if (v || known[k]) F[k].value = d[k] = known[k] = v || ''; } };
  let auto = d.auto || {}, typeAsked = false, hurry = false, aiSeen = false;
  if (!id) F.raw = h('textarea', { rows: 1, 'aria-label': 'Message', value: d.raw || '', placeholder: 'Paste a message or add photos', oninput: () => { d.raw = F.raw.value; fill(); d.auto = auto; grow(); progress(); } });
  // ---- The steps of a new listing. All of them share this one form, so nothing is lost between them. ----
  const steps = [], part = (names, ...kids) => { const el = h('div', { 'data-step': names }, kids); steps.push(el); return el; }, seenAt = {}; let at = 'write';
  const show = step => { seenAt[at] = scrollY; if (step === 'check' && (drawCheck(), pending.hidden)) step = 'look'; at = step; for (const el of steps) el.hidden = !el.dataset.step.split(' ').includes(step); document.body.toggleAttribute('data-solo', step !== 'write'); look(); scrollTo(0, step === 'all' ? seenAt.all || 0 : 0); };
  // The phone's Back button goes one step back.
  const open = (step, instead) => { const to = '#add' + (step === 'write' ? '' : '-' + step); if (location.hash === to) return show(step); history[instead ? 'replaceState' : 'pushState']({ n: (history.state?.n || 0) + (instead ? 0 : 1) }, '', to); shown = to.slice(1); show(step); };
  if (!id) mine.step = step => { if (!mine.done) show(STEPS.includes(step) ? step : 'write'); };
  const rowTo = (icon, name, step, tint) => h('button', { type: 'button', class: 'rowto' + (tint ? ' tinted' : ''), 'data-to': step, onclick: () => open(step) }, ic(icon), h('span', {}, h('b', {}, name), h('small', {})), h('i', { class: 'todo', hidden: true, role: 'img', 'aria-label': 'Something to check' }), ic('next'));
  // The details are one list. Each section opens in place and stays open until it is tapped again, or until everything is folded.
  const unfolded = new Set(id ? [] : d.unfolded), sections = {}, foldAll = h('button', { type: 'button', class: 'link', onclick: () => { const on = unfolded.size < GROUPS.length; for (const [k] of GROUPS) turn(k, on); if (on) payBox.open = true; } });
  const turn = (k, on) => { unfolded[on ? 'add' : 'delete'](k); if (!id) d.unfolded = [...unfolded]; const [row, body] = sections[k].children; row.setAttribute('aria-expanded', on); body.hidden = !on; foldAll.textContent = unfolded.size < GROUPS.length ? 'Expand All' : 'Collapse All'; };
  const section = (k, icon, name, kids) => { const row = h('button', { type: 'button', class: 'rowto', onclick: () => { turn(k, !unfolded.has(k)); if (!id) draftSoon(); } }, ic(icon), h('span', {}, h('b', {}, name), h('small', {})), h('i', { class: 'todo', hidden: true, role: 'img', 'aria-label': 'Something to check' }), ic('next')); sections[k] = h('section', {}, row, h('div', { class: 'groupform' }, kids)); turn(k, unfolded.has(k)); return sections[k]; };
  // Goes to one section, opened. With a field named, that field is ready to be changed.
  const unfold = (k, f) => { if (!id && at !== 'all') open('all'); turn(k, true); sections[k].scrollIntoView({ block: 'start' }); if (f) F[f].focus({ preventScroll: true }); };
  const hero = h('div', { class: 'hero', hidden: true }), brief = h('div', { class: 'brief' }), question = h('div'), instead = rowTo('note', 'Paste a Message', 'write', true), pending = rowTo('check', 'Check the Details', 'check', true); pending.hidden = true; instead.onclick = () => history.state?.n ? back() : open('write', true);
  const drawHero = () => { const pics = waiting.filter(isPhoto), n = h('span', { class: 'n' }, `1 of ${pics.length}`), reel = h('div', { class: 'reel', tabindex: 0, 'aria-label': plural(pics.length, 'photo'), onscroll: () => { n.textContent = `${Math.min(pics.length, Math.round(reel.scrollLeft / (reel.clientWidth || 1)) + 1)} of ${pics.length}`; } }, pics.map(p => { const u = URL.createObjectURL(blobOf(p)); urls.push(u); return h('img', { src: u, alt: p.name }); })); hero.hidden = !pics.length; hero.replaceChildren(...(pics.length ? [reel, n] : [])); };
  // One question at a time. What only the broker or the owner can answer is asked later, from the saved listing.
  const setNow = o => { for (const [k, x] of Object.entries(o)) change(k, x); d.asked = (d.asked || 0) + 1; put(); settle(); };
  const later = k => { (d.skip ||= {})[k] = 1; d.asked = (d.asked || 0) + 1; look(); };
  const questions = v => {
    const g = Object.fromEntries(gaps(v).map(x => [x[0], x])), list = [], add = (k, group, q, ...kids) => { if (!d.skip?.[k]) list.push({ k, group, q, kids: () => kids.map(x => typeof x === 'function' ? x() : x) }); };
    const chips = (options, act) => () => h('div', { class: 'answers' }, options.map(([x, n]) => h('button', { type: 'button', onclick: () => act(x) }, n)));
    const typed = (key, placeholder, act, o = {}) => () => { const i = h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Your Answer', placeholder, ...o }), go_ = () => { const x = i.value.trim(); if (!x) return toast('Type the answer first.'); const got = act ? act(x) : saveAnswer(v, key, x); if (typeof got === 'string') toast(got); else if (got) setNow(got); }; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go_(); } }; return h('div', { class: 'typed' }, i, h('button', { type: 'button', onclick: go_ }, 'Add')); };
    if (!v.type) add('type', 'size', 'What type of property is it?', chips(TYPES.map(t => [t, fullType({ type: t })]), x => setNow({ type: x })));
    if (oddNow) add('odd:' + oddNow, 'size', 'Please check the numbers', () => h('p', {}, oddNow), chips([[1, 'Change It'], [0, 'It’s Right']], x => { if (x) return unfold(/sqm/.test(oddNow) ? 'size' : 'price'); oddSeen = oddNow; later('odd:' + oddNow); }));
    const q = v.city && v.city === d.cityOk ? null : Places.doubt(v); if (q) add('city', 'place', q.text, chips(q.cities.map(c => [c, c]), c => { d.cityOk = c; setNow({ city: c }); }));
    if (g.price) add('price', 'price', 'What is the asking price?', typed('price', '85M')); if (g.rent) add('rent', 'price', 'How much is the monthly rent?', typed('rent', '90K'));
    if (g.place) add('place', 'place', 'Where is it?', typed('place', 'Village or barangay')); if (g.lot) add('lot', 'size', 'What is the lot area?', typed('lot', '300', null, { inputmode: 'decimal' }));
    for (const x of d.check || []) { const rest = () => { const c = (d.check || []).filter(y => y !== x); return c.length ? c : undefined; }; add('check:' + x, 'notes', x, /\?/.test(x) ? typed('check', 'Your answer', t => ({ remarks: [v.remarks?.replace(/\.$/, ''), `${x.match(/^[^?]*\?/)[0]} ${t}`].filter(Boolean).join('. '), check: rest() })) : chips([[1, 'I Checked It']], () => setNow({ check: rest() }))); }
    if (g.pays) { const need = ['sellerTax', 'broker'].filter(k => !payOf(v, k)); add('pays', 'price', need.length > 1 ? 'Is the price gross or net?' : need[0] === 'broker' ? 'Who pays the broker’s fee?' : 'Who pays the CGT or EWT?', need.length > 1 ? chips([['gross', 'Gross'], ['net', 'Net']], x => setNow({ basis: x })) : chips([['seller', 'Seller'], ['buyer', 'Buyer']], x => setNow({ pays: { ...v.pays, [need[0]]: x } }))); }
    if (g.tenants) add('tenants', 'state', 'Is the property tenanted?', chips(CHOICES.tenants.map(x => [x, caps(x)]), x => setNow({ tenants: x })));
    if (!v.source) add('source', 'from', 'Who gave it to you?', typed('source', 'Name', x => { d.source = F.source.value = x; knowGiver(); return { source: x }; }, { 'data-people': 'on' }));
    return list;
  };
  let asked = '', briefed = '';
  const drawLook = v => {
    const any = !!id || begun(d) || waiting.length > 0, area = [v.village || v.brgy, v.city].filter(Boolean).join(', '), keys = keyRow(v), line = any && JSON.stringify([cost(v), v.basis, kind(v), area, keyFacts(v)]); next.disabled = !any; instead.hidden = any; brief.classList.toggle('empty', !any);
    if (line !== briefed) { briefed = line; brief.replaceChildren(...(!any ? [h('p', { class: 'mut' }, 'Paste a message, add photos, or fill in the details yourself.')] : [h('p', { class: 'cost' + (v.price || v.rent ? '' : ' none') }, sells(v) && v.price ? full(v.price) : cost(v), basisTag(v)), h('p', { class: 'at' }, kind(v) + (area ? ' in ' + area : '')), keys].filter(Boolean))); }
    const qs = any ? questions(v) : [], q = qs[0], mark = q ? JSON.stringify([qs.map(x => x.k), d.asked, q.k === 'pays' && v.pays]) : '';
    if (!id && mark !== asked) { asked = mark; question.replaceChildren(...(q ? [h('section', { class: 'question', 'aria-label': 'To check' }, h('div', { class: 'of' }, h('small', {}, `${(d.asked || 0) + 1} of ${(d.asked || 0) + qs.length} to check`), h('button', { type: 'button', onclick: () => later(q.k) }, 'Skip')), h('p', { class: 'q' }, q.q), q.kids())] : [])); }
    const lines = { price: whoText(v) || (v.price || v.rent ? cost(v) + (BASIS[v.basis] ? ' ' + BASIS[v.basis] : '') : ''), place: [Parse.whole(v) || v.block, v.village || v.brgy, v.city].filter(Boolean).join(', '), size: [v.type && kind(v), ...keyFacts(v).map(x => [x[1], x[3] || x[2]].join(' '))].filter(Boolean).join(', '), state: [v.condition, v.age, v.tenants, v.furnish].filter(Boolean).map(caps).join('. '), more: v.other, from: [v.source, v.giver].filter(Boolean).join(', '), notes: [v.remarks, v.titleNote, v.titleHolder].filter(Boolean).join('. ') };
    for (const [k] of GROUPS) { const el = sections[k]; if (!el) continue; const mineQ = qs.find(x => x.group === k); el.querySelector('span small').textContent = lines[k] || (mineQ ? mineQ.q : 'Nothing yet'); el.querySelector('.todo').hidden = !mineQ; }
  };
  // For browsers that do not size a text box by themselves.
  const grow = () => { if (F.raw && !CSS.supports('field-sizing', 'content')) { F.raw.style.height = 'auto'; F.raw.style.height = F.raw.scrollHeight + 'px'; } };
  // The filled-in details are shown from the top after a paste.
  if (F.raw) F.raw.onpaste = e => { setTimeout(() => here() && scrollTo({ top: 0, behavior: 'smooth' }), 60); const f = [...e.clipboardData.files].filter(x => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); addFiles(f); } };
  saver = btn(id ? 'Save changes' : 'Save listing', async e => {
      if (reading()) return toast('Still reading. The details will fill in soon.', 'Save anyway', () => { anyway = true; progress(); saver.click(); });
      const b = saver, v = read();
      if (F.price.value.trim() && !v.price) return unfold('price', 'price'), toast('Check the price. Try 85M or 85,000,000.');
      if (F.deal.value && F.rent.value.trim() && !v.rent) return unfold('price', 'rent'), toast('Check the monthly rent. Try 90K or 90,000.');
      if (F.lastPrice.value.trim() && !v.lastPrice) return unfold('notes', 'lastPrice'), toast('Check the lowest price. Try 82M or 82,000,000.');
      if (!id && !v.type && !v.village && !v.brgy && !v.city && !v.lot && !v.price && !v.rent && !v.address && !v.house && !waiting.length && !v.raw) return toast('Paste a message or fill in something first.');
      if (d.reading && !hurry) return toast('AI is still reading. Wait a moment, or save without it.', 'Save Now', () => { hurry = true; saver.click(); });
      if (smart && !aiSeen && !pending.hidden) { aiSeen = true; open('check'); return toast('Check what the AI read first.'); }
      if (!v.type && !typeAsked && !d.skip?.type) { typeAsked = true; if (id) { ask.hidden = false; ask.scrollIntoView({ block: 'start' }); } else { delete d.skip?.type; look(); if (at !== 'look') open('look'); } return toast('What type of property is it? Tap one, or tap Save again to skip.'); }
      if (oddNow && oddSeen !== oddNow) { oddSeen = oddNow; if (id) numbers.scrollIntoView({ block: 'start' }); else if (at !== 'look') open('look'); return toast('Please check the numbers first. If they are right, tap Save again.'); }
      b.disabled = true;
      while (waiting.some(p => !p.sort)) { nameSave('Sorting the pictures…'); await sortAll(); if (!here()) return; }
      const before = F.raw?.value; if (before !== v.raw && !id && (before || '').trim() !== (v.raw || '')) { b.disabled = false; nameSave('Save Listing'); return toast('Details were just filled in from a screenshot. Check them, then save.'); }
      const old_ = id && Data.get(id), added = waiting.map(p => p.id), made = []; leave = null;
      const l = id ? await Data.save({ id, ...v }) : await Data.make('listing', { status: 'active', photos: [], ...v });
      const n = waiting.length; if (n) await attachAll(l);
      if (!id) await addAsk(l.id);
      // After an edit, Undo puts every detail back and takes the new pictures off again.
      const undo = async () => { for (const x of made) await Data.remove(x); for (const x of added) await Store.removePhoto(x); await Data.save({ id, ...Object.fromEntries(Object.keys(v).map(k => [k, old_[k]])) }, now => ({ photos: (now.photos || []).filter(p => !added.includes(p.id)), ...(now.docs ? { docs: now.docs.filter(p => !added.includes(p.id)) } : {}) })); toast('Your changes were undone.'); render(); };
      const say = text => id ? toast(text, 'Undo', undo) : toast(text);
      if (!id) { draft = null; keepDraft(); } say(n ? `Saved. ${plural(n, 'file')} going to Drive. You can use your phone.` : 'Saved.');
      // Back goes to where you were before, not to an empty form.
      const deep = !id && history.state?.n; if (deep) { mine.done = true; await new Promise(ok => { addEventListener('hashchange', ok, { once: true }); setTimeout(ok, 600); history.go(-deep); }); }
      history.replaceState(null, '', '#l-' + l.id); await render(); await addGiver(l.id, say, made);
    }, id ? 'main save' : 'main finish');
  Object.assign(F, { house: inp('house', { placeholder: '123' }), unit: inp('unit', { placeholder: 'D' }), address: inp('address', { placeholder: 'Sample St.' }), village: inp('village'), brgy: inp('brgy'), city: inp('city'), block: inp('block', { placeholder: 'Block 1, Lot 2' }), pin: inp('pin', { inputmode: 'url' }), source: inp('source', { 'data-people': 'on', onchange: () => { knowGiver(); look(); } }), remarks: F.remarks = h('textarea', { rows: 2, class: 'line', placeholder: ' ', value: d.remarks ?? '', oninput: () => { d.remarks = F.remarks.value; look(); } }) });
  const whereRows = [h('div', { class: 'pair' }, field('House number', F.house), field('Unit', F.unit)), field('Street', F.address), h('div', { class: 'pair' }, field('Village', F.village), field('Barangay', F.brgy)), h('div', { class: 'pair' }, field('City', F.city), field('Block and lot', F.block)), field('Google Maps link', F.pin), mapNote], giverRows = [h('div', { class: 'pair' }, field('Name', F.source), field('Broker or client', F.giver)), field('Where you talk', F.via)];
  const inGroup = { price: [h('div', { class: 'pair' }, field('Listed', F.deal)), priceRow, rentRow, basisRow, payBox, boxes.price, landRow], place: [whereRows, boxes.place], size: [field('Type', F.type), boxes.size], state: boxes.state, more: boxes.more, from: giverRows, notes: [field('Private notes', F.remarks), titleRow] };
  const list = () => [h('h2', { class: 'allhead' }, 'All Details', foldAll), h('div', { class: 'grouped' }, GROUPS.map(([k, i, n]) => section(k, i, n, inGroup[k])))];
  const next = h('button', { type: 'button', class: 'round go dark', 'aria-label': 'Next', onclick: () => open(pending.hidden ? 'look' : 'check') }, ic('go'));
  const composer = h('div', { class: 'dock' }, h('div', { class: 'composer' }, thumbs, F.raw, sorting, state, h('div', { class: 'tools' }, adder('files', 'Add photos, screenshots or documents', addFiles), smart && modelPicker(tell), h('i', { class: 'gap' }), smart && (arrow = arrowButton(readAI)), id ? saver : next)));
  const out = id ? [bar('Edit listing', h('button', { type: 'button', class: 'clear', onclick: back }, 'Cancel')), reader, source, asks, ask, numbers, placeAsk, warn, list(), groups, old, composer]
    // A new listing in small steps: the message, then a look at the result, and the full list of details behind it.
    : [part('write look all', bar('New listing', h('button', { type: 'button', class: 'clear', onclick: clearAll }, 'Clear'))), part('check', bar('Check the Details')),
      part('look', hero), part('write look all', brief), part('write look', reader), part('write look', warn, pending), part('look', question), part('write look', rowTo('list', 'All Details', 'all')), part('write', source, groups, old),
      part('check', checkPage, h('div', { class: 'foot' }, btn('Use These Details', useThese))),
      part('all', instead, list()),
      part('look all', h('div', { class: 'foot' }, saver)), part('write', composer)];
  ready_ = true;
  if (id && F.type) for (const k of ['price', 'rent', 'lastPrice']) if (d[k]) F[k].value = Number(d[k]).toLocaleString('en-US');
  for (const k of ['village', 'brgy', 'address', 'house', 'city']) F[k].onchange = () => { F[k].value = d[k] = placeCaps(F[k].value); if (k === 'city') look(); else settle(); };
  setTimeout(grow, 0); drawThumbs(); if (id) settle(); else look(); layout(); if (!id) show(STEPS.includes(first) && (begun(d) || waiting.length) ? first : 'write'); if (waiting.some(p => !p.sort)) sortAll(); else if (!id && waiting.length) setTimeout(() => here() && takeDetails(), 0);
  // Nothing of an edit is kept until Save is tapped.
  if (id) { const state = () => JSON.stringify([read(), Object.values(F).map(x => x.type === 'checkbox' ? x.checked : x.value)]), first = state();
    leave = { hash: '#edit-' + id, dirty: () => here() && (waiting.length > 0 || state() !== first), ask: () => sheet(h('h2', { tabindex: -1, autofocus: true }, 'Save Your Changes?'), h('p', { class: 'mut' }, 'You changed something in this listing.'), btn('Save Changes', () => { closeSheet(); saver.click(); }), btn('Discard Changes', async () => { closeSheet(); leave = null; for (const p of waiting) await Store.removePhoto(p.id); history.back(); }, 'soft bad'), btn('Keep Editing', closeSheet, 'plain')) }; }
  return out;
}

// ---- Send ----
let sendTo = '';
// Details that can go out. The ones marked 0 start hidden every single time.
const PARTS = [['price', 'Price', 1, l => sells(l) && l.price], ['rent', 'Monthly Rent', 1, l => rents(l) && l.rent], ...Object.entries(FIELDS).filter(([k]) => k !== 'class').map(([k, f]) => [k, f[0], 1, l => l[k]]), ['landOnly', 'Lot Value Only', 1, l => l.landOnly], ['who', 'Who Pays', 1, l => whoText(l)], ['each', 'Price per Sqm', 1, each], ['photos', 'Photos', 1, l => l.photos?.length], ['card', 'Listing Card', 0, () => true], ['pin', 'Map Pin', 0, l => l.pin], ['ejs', 'EJS', 0, l => l.ejs], ['titleNote', 'Land Title', 0, l => titleOf(l)]];
const STYLES = [['labels', 'Labels'], ['short', 'Short'], ['line', 'Quick List']];
const CLOSING = 'Message me for more details or to schedule a viewing.';
// Your closing line and sign-off are kept in Drive with everything else, never in this public code.
const me = () => Data.get('me') || {};
const ending = () => [me().closing ?? CLOSING, me().sign].filter(Boolean).join('\n\n');
// The street alone. A house number typed in the street box still never goes out with it.
function roadOf(l) {
  if (!(l.v >= 6)) return streetOf(l.address);
  return Parse.apart(Parse.noBlock((l.address || '').split(',')[0])).address.replace(/(\S+\s+(?:street|st|drive|dr|lane|ln)\b\.?)\s+#?\d[\w-]*$/i, '$1').replace(/^unit\s*\S+\s*/i, '');
}
// How much of the location to give. It starts at the village or barangay every time.
const PLACES = [['full', 'Full Address', l => l.address || l.house || l.block], ['street', 'Street Only', roadOf], ['village', 'Village', l => l.village], ['brgy', 'Barangay', l => l.brgy], ['city', 'City Only', l => l.city]];
function streetOf(address = '') {
  const kind = '(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|extension|ext|highway|hwy)\\b\\.?';
  const numbered = address.match(new RegExp('\\b\\d+(?:st|nd|rd|th)\\s+' + kind, 'i'));
  if (numbered) return numbered[0];
  const bare = Parse.noBlock(address).match(/^#?\d{1,5}[a-z]?\s+([a-zñ][a-zñ.'’ -]*)$/i); if (bare) return bare[1].trim();
  const plain = address.replace(/\b(?:unit|blk|block|lot|no|house)\b\.?\s*#?\s*\w+(?:-\w+)*\b/gi, ',').replace(/#?\b\d[\w-]*/g, ',');
  return plain.match(new RegExp("[a-zñ][a-zñ.'’-]*(?:\\s+[a-zñ][a-zñ.'’-]*){0,4}?\\s+" + kind, 'i'))?.[0] || '';
}
// "Pasig City", while Manila, Pateros and towns like Cainta stay as they are.
const CITIES = new RegExp('^(?:' + 'Pasig|San Juan|Mandaluyong|Makati|Taguig|Quezon|Marikina|Pasay|Parañaque|Paranaque|Las Piñas|Las Pinas|Muntinlupa|Caloocan|Malabon|Navotas|Valenzuela|Antipolo|Tagaytay|Bacoor|Imus|Dasmariñas|General Trias|Trece Martires|Carmona|Santa Rosa|Biñan|Calamba|San Pedro|Cabuyao|San Pablo|Lipa|Tanauan|Baguio|Angeles|San Jose del Monte|Malolos|Meycauayan' + ')$', 'i');
// However it was typed, "Pasig", "Pasig City" and "City of Pasig" all come out as "Pasig City".
const cityName = c => { const t = (c || '').trim(), bare = t.replace(/^city of\s+/i, '').replace(/(?:\s+city)+$/i, '').trim().replace(/^\p{Ll}/u, c => c.toUpperCase()); return !bare ? t : /^manila$/i.test(bare) ? bare : CITIES.test(bare) || bare !== t ? bare + ' City' : t; };
const placeKey = x => Parse.flat(x).replace(/^(?:city of|brgy|barangay)\s+/, '').replace(/(?:\s+city)+$/, '');
// A village, barangay or city typed after the street is taken off there, because the message adds it by itself. "12 San Juan" stays, that is the street.
function justRoad(road, areas) {
  for (let was; was !== road;) { was = road; for (const x of areas.filter(Boolean)) { const m = road.match(new RegExp('^(.*?)(,?)\\s+(?:city of\\s+|brgy\\.?\\s+|barangay\\s+)?' + placeKey(x).split(' ').map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).join('[^\\p{L}\\p{N}]+') + '(?:\\s+city)*[.,\\s]*$', 'iu')); if (m && /\p{L}/u.test(m[1]) && (m[2] || areas.some(y => y && y !== x && Parse.flat(m[1]).endsWith(' ' + placeKey(y))) || /\b(?:st|street|ave|avenue|rd|road|dr|drive|ln|lane|blvd|boulevard|ext|extension|hwy|highway)\.?$/i.test(m[1]))) road = m[1]; } }
  return road;
}
// The same word twice in a row, like "City City", "St. St." or "Facing: Facing East". Only words that never repeat in a real name.
const once = t => t.split('\n').map(x => /https?:/.test(x) ? x : x.replace(/₱(?:\s*₱)+/g, '₱').replace(/(?<![\p{L}\p{N}])(city|sqm|street|avenue|road|drive|lane|village|subdivision|barangay|unit|block|lot|floor|cars?|gross|net|negotiable|until)(?:\s+\1)+(?![\p{L}\p{N}])/giu, '$1').replace(/\b(st|ave|rd|dr|ln|blvd|brgy)\.?(?:\s+\1\b\.?)+(?=\s*(?:,|\||$))/gi, '$1.').replace(/^([\p{L}][\p{L} &]*): \1:?\s+(?=\S)/iu, '$1: ').replace(/(Until): until\s+/i, '$1: ')).join('\n');
// "House & Lot in Valle Verde 1". A village or barangay comes with its city: "in Valle Verde 1, Pasig". It never says more than the Location choice allows.
function headline(l, level, bare) {
  const unit = (l.unit || '').replace(/^unit\s*/i, ''); let road = '';
  if (level === 'full') road = unit && /^#?\d+(?:\s|$)/.test(Parse.whole(l)) && atHouse(l) && /^[a-z]$/i.test(unit) ? Parse.whole(l).replace(/^(#?\d+)/, `$1-${unit}`) : [l.unit, !atHouse(l) && l.block, Parse.whole(l)].filter(Boolean).join(', ');
  if (level === 'street') road = roadOf(l);
  const area = l.village && ['full', 'street', 'village'].includes(level) ? [l.village, l.city] : level === 'city' ? [l.city] : [l.brgy, l.city];
  const seen = new Set(), at = [...justRoad(road, area).split(',').map(x => [x.trim(), Parse.flat(x)]), ...area.map((x, i) => x && (i === area.length - 1 ? [cityName(x), 'city'] : placeKey(x) !== placeKey(area.at(-1) || '') && [x.trim(), 'area'])).filter(Boolean)].filter(([x, k]) => x && !seen.has(k) && seen.add(k)).map(x => x[0]).join(', ');
  if (bare) return at;
  return kind(l) + (at ? (road ? level === 'street' ? ' along ' : ' at ' : ' in ') + at : '');
}
// "2-car garage, can be converted to a 4-car garage" goes with the parking, so the garage is not named twice.
function garage(l) {
  let extra = ''; const facts = Parse.cutUp(l.other).filter(x => { const m = l.cars && !extra && x.match(/^(\d+)(?:-car garage| parking slots?), (can be converted to|can fit|can be increased to) (?:a )?(\d+)/i); if (!m || Number(m[1]) !== l.cars) return true; extra = /fit/i.test(m[2]) ? ` (Can Fit ${m[3]})` : ` (${caps(m[2])} ${m[3]})`; return false; });
  return { extra, facts };
}
// Details in a message get capital letters too. Only a long sentence stays a sentence.
const neatly = t => { t = String(t).trim().replace(/^./, c => c.toUpperCase()); return t.split(/\s+/).length > 14 ? t : caps(t); };
// The Taxes words are left out of a message when the who-pays line already says all of it.
const sameTaxes = l => { const got = Parse.whoPays(l.taxes || ''); return !!got.pays && !/\b(?:some|certain|half|split|share|\d+ ?%|until|if)\b/i.test(l.taxes) && Object.entries(got.pays).every(([k, v]) => payOf(l, k) === (v === 'unknown' ? '' : v)); };
// The house number never slips out through another detail.
const tellsHouse = (l, x, level) => { if (level === 'full') return false; const t = ' ' + Parse.flat(x) + ' ', at = Parse.flat(Parse.whole(l)); return (/^\d/.test(at) && t.includes(' ' + at + ' ')) || (l.house && roadOf(l) && t.includes(` ${Parse.flat(l.house)} ${Parse.flat(roadOf(l)).split(' ')[0]} `)) || (!!l.block && Parse.flat(Parse.blockOf(x)) === Parse.flat(l.block)); };
// The location is one choice for a single listing, or one for each when several go together.
function message(ls, on, style, closing, levels = 'village') {
  const levelOf = l => typeof levels === 'string' ? levels : levels[l.id] || 'city';
  const has = (k, l) => on[k] && (!['each', 'who'].includes(k) || on.price) && !(k === 'taxes' && ((on.who && on.price && sameTaxes(l)) || (!on.ejs && /\bejs\b|extra[- ]?judicial|estate tax/i.test(l.taxes || '')))) && PARTS.find(p => p[0] === k)[3](l), value = (k, l) => FIELDS[k][2] ? FIELDS[k][2](['lot', 'floor'].includes(k) ? size(k, l) : caps(l[k])) : nice(l[k]);
  const head = l => headline(l, levelOf(l)), told = l => { const g = has('cars', l) && has('other', l) ? garage(l) : { extra: '', facts: Parse.cutUp(l.other) }; g.facts = g.facts.filter(x => !tellsHouse(l, x, levelOf(l))); return { extra: g.extra, facts: has('other', l) ? g.facts.map(neatly) : [] }; };
  const nego = l => (['gross', 'net'].includes(l.basis) ? ' ' + BASIS[l.basis] : '') + (l.nego ? (['gross', 'net'].includes(l.basis) ? ', Negotiable' : ' Negotiable') : '') , join = (a, by) => a.filter(Boolean).join(by);
  const payers = l => { if (!has('who', l)) return ''; const w = whoLines(l); return [w.seller && 'Seller Pays: ' + w.seller, w.buyer && 'Buyer Pays: ' + w.buyer].filter(Boolean).join('\n'); };
  // Says what is really in the message: hide the sale price of a listing that is for sale or rent, and it goes out as a rental.
  const word = l => { const lease = ['Lot', 'Commercial'].includes(l.type) ? 'LEASE' : 'RENT', sale = !!has('price', l), rent = !!has('rent', l); return !rents(l) || (l.deal === 'both' && sale && !rent) ? 'FOR SALE' : l.deal === 'rent' || (rent && !sale) ? 'FOR ' + lease : 'FOR SALE OR ' + lease; };
  const rentText = l => has('rent', l) ? monthly(l.rent) + (l.nego && !has('price', l) ? ' Negotiable' : '') : '', heads = [...new Set(ls.map(word))], mixed = heads.length > 1;
  const one = (l, i) => {
    const no = i === undefined ? '' : i + 1 + '. ' + (mixed ? word(l) + ': ' : ''), ks = fieldsOf(l).filter(k => k !== 'class' && has(k, l) && !(k === 'until' && has('tenants', l)) && !(k === 'condition' && has('age', l) && Parse.flat(l.age).includes(Parse.flat(l.condition).split(' ').pop()))), occupied = until => (l.tenants && has('tenants', l) ? caps(l.tenants) : 'Occupied') + (until ? ' Until ' + neatly(l.until) : ''), extra = [style !== 'line' && has('landOnly', l) && 'Note: Lot Value Only', has('ejs', l) && 'EJS: Extrajudicial Settlement' + (whoText(l, EJS_LINES) ? ` (${whoText(l, EJS_LINES)})` : ''), has('titleNote', l) && 'Title: ' + titleOf(l), has('pin', l) && 'Map: ' + l.pin];
    const { extra: more, facts } = told(l), slots = k => k === 'cars' ? (['Condo', 'Commercial'].includes(l.type) ? plural(l.cars, 'Parking Slot') : value(k, l)) + more : k === 'tenants' ? occupied(has('until', l)) : value(k, l), sizing = ks.filter(k => ['lot', 'floor'].includes(k)), text = k => k === 'until' ? occupied(true) : neatly(l[k]);
    if (style === 'line') return join([no + head(l), join([...sizing.map(k => `${nameOf(k, l)}: ${size(k, l)} sqm`), rooms(Object.fromEntries(['type', 'beds', 'baths', 'powder', 'cars'].filter(k => k === 'type' || has(k, l)).map(k => [k, l[k]]))), has('price', l) && short(l.price) + (BASIS[l.basis] && l.basis !== 'mixed' ? ' ' + BASIS[l.basis] : ''), rentText(l), has('landOnly', l) && 'Lot Value Only'], ' | '), ...extra], '\n');
    // Numbers and short facts share a line. Anything that reads as a sentence gets its own.
    const words = ks.filter(k => WIDE.includes(k) && k !== 'other');
    if (style === 'short') return join([no + head(l), sizing.map(k => nameOf(k, l) + ': ' + valueOf(k, l)).join(' | '), ks.filter(k => !sizing.includes(k) && !words.includes(k) && k !== 'other').map(slots).join(' | '), ...words.map(text), ...facts, has('price', l) && short(l.price) + nego(l) + (has('each', l) ? ` (${each(l)} per sqm)` : ''), rentText(l), payers(l), ...extra], '\n');
    const where = headline(l, levelOf(l), true); return join([ls.length > 1 ? no + head(l) : word(l) + (where && ': ' + where), join([ls.length < 2 && l.type && 'Type: ' + kind(l), ks.filter(k => k !== 'other' || facts.length).map(k => ['gate', 'guard'].includes(k) ? l[k] : nameOf(k, l) + ': ' + (k === 'other' ? facts.join('. ') : k === 'cars' ? (['Condo', 'Commercial'].includes(l.type) ? l.cars : valueOf(k, l)) + more : k === 'tenants' ? occupied(has('until', l)) : words.includes(k) ? neatly(l[k]) : valueOf(k, l))).join('\n')], '\n'), join([has('price', l) && 'Price: ' + full(l.price) + nego(l), has('each', l) && 'Price per Sqm: ' + each(l), has('rent', l) && 'Monthly Rent: ' + rentText(l).replace('/Month', ''), payers(l)], '\n'), join(extra, '\n')], ls.length > 1 ? '\n' : '\n\n');
  };
  return join([ls.length > 1 ? (mixed ? '' : heads[0] + '\n\n') + ls.map((l, i) => once(one(l, i))).join('\n\n') : once(one(ls[0])), closing], '\n\n');
}
async function viewSend(ids) {
  const ls = ids.split(',').map(Data.get).filter(Boolean);
  if (!ls.length) return [bar('Send'), h('p', { class: 'mut' }, 'Nothing to send.')];
  const kept = await Store.get('parts') || {}, on = {}, has = PARTS.filter(p => (p[0] !== 'card' || navigator.share) && ls.some(l => p[3](l)));
  const papers = ls.flatMap(l => (l.docs || []).filter(d => !isChat(d)).map((d, i, all) => { const n = d.kind || 'Document', twins = all.filter(x => (x.kind || 'Document') === n); return [d, n + (twins.length > 1 ? ' ' + (twins.indexOf(d) + 1) : ''), l]; })); has.push(...papers.map(([d, n]) => ['doc-' + d.id, n, 0, () => true]));
  // Who Pays starts ticked every time, so buyers are not surprised later. Private details always start hidden, even if they were sent last time.
  for (const [k, , d] of has) on[k] = d ? k === 'who' || kept[k] !== false : false;
  const many = ls.length > 1 ? 'styleMany' : 'styleOne', closing = ending(), offers = l => PLACES.filter(p => p[2](l)), level = Object.fromEntries(ls.map(l => [l.id, ['village', 'brgy', 'city'].find(x => offers(l).some(p => p[0] === x)) || 'city'])), placed = ls.filter(l => offers(l).length);
  const setPlace = (l, v) => { level[l.id] = v; edited = false; draw(); if (on.card) load(); };
  const places = h('div', { class: ls.length > 1 ? 'eachplace' : 'chips wrap' }), pickPlace = () => places.replaceChildren(...(ls.length > 1 ? placed.map(l => { const s = choose(offers(l).map(([v, n]) => [v, n]), level[l.id]); s.onchange = () => setPlace(l, s.value); return h('label', {}, h('span', {}, titled(l)), s); }) : offers(ls[0]).map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(v === level[ls[0].id]), onclick: () => { setPlace(ls[0], v); pickPlace(); } }, n))));
  let style = await Store.get(many) || (ls.length > 1 ? 'short' : 'labels');
  const styles = h('div', { class: 'chips' }), pickStyle = () => styles.replaceChildren(...STYLES.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(v === style), onclick: () => { style = v; Store.set(many, v); edited = false; pickStyle(); draw(); } }, n)));
  let edited = false, files = null, wanted = 0;
  const text = h('textarea', { rows: 13, class: 'msg', 'aria-label': 'Message', oninput: () => { edited = true; } });
  const hidden = h('p', { class: 'mut' }), remind = followTick(), who = namePicker(sendTo ? [sendTo] : [], on => { remind.el.hidden = !on; }), noted = new Set(); sendTo = '';
  const count = ls.reduce((n, l) => n + (l.photos?.length || 0), 0);
  const draw = () => { if (!edited) text.value = message(ls, on, style, closing, level); const off = [...new Set(has.filter(p => !on[p[0]] && !p[2]).map(p => ls.length > 1 && p[0].startsWith('doc-') ? 'Documents' : p[1]))]; hidden.textContent = [style === 'line' && 'Quick List shows only the size, rooms, parking and price.', off.length && 'Hidden: ' + off.join(', ') + '.'].filter(Boolean).join(' '); };
  // Chrome allows at most 10 files and 50 MB in one share, documents included. You pick which photos go, starting from your last choice, or the first ones of each listing.
  const MOST = 10, ready = new Map(), shots = ls.flatMap(l => l.photos || []), chosen = new Set(), cardOn = () => on.card && !more ? Card.pages(ls.length) : 0, papersOn = () => more ? [] : papers.map(p => p[0]).filter(d => on['doc-' + d.id]);
  // Starred photos come first, then your last choice, or the first ones of each listing.
  { const lists = ls.map(l => { const mine = (l.photos || []).filter(p => !isPrivate(p)), last = l.chosen?.length ? mine.filter(p => p.star || l.chosen.includes(p.id)) : []; return [...(last.length ? last : mine)].sort((a, b) => !!b.star - !!a.star); });
    for (let i = 0; chosen.size < MOST && lists.some(x => i < x.length); i++) for (const x of lists) if (x[i] && chosen.size < MOST) chosen.add(x[i].id); }
  // After the first share, the photos left over can go out as a second one, without the words or documents.
  let more = false, rest = [];
  const picks = h('div', { class: 'picks' }), pickNote = h('div'), pickBox = h('div', {}, h('h2', {}, 'Photos to Send', h('small', {})), pickNote, picks);
  const fitLimit = () => { let cut = 0; for (const p of [...shots].reverse().sort((a, b) => !!a.star - !!b.star)) if (chosen.size && chosen.size + papersOn().length + cardOn() > MOST && chosen.delete(p.id)) cut++; if (cut && on.photos) toast(`${MOST} files at most, so ${plural(cut, 'photo')} ${cut > 1 ? 'were' : 'was'} left out. Tap to change which.`); };
  const drawPicks = () => {
    const room = MOST - papersOn().length - cardOn(), open = shots.filter(p => !isPrivate(p)).length, many = !more && open > room;
    pickBox.hidden = !on.photos; pickBox.querySelector('h2').firstChild.textContent = more ? 'Send the Other Photos' : many ? `Choose up to ${room} of ${open} Photos` : 'Photos to Send'; pickBox.querySelector('small').textContent = many ? `${chosen.size} of ${room} picked` : `${chosen.size} of ${shots.length}`;
    for (const [i, b] of [...picks.children].entries()) b.setAttribute('aria-pressed', String(chosen.has(shots[i].id)));
    pickNote.replaceChildren(...(rest.length ? [h('p', {}, `Sent. ${plural(rest.length, 'photo')} did not go out.`), h('div', { class: 'chips' }, h('button', { type: 'button', onclick: () => { more = true; chosen.clear(); rest.slice(0, MOST).forEach(p => chosen.add(p.id)); rest = []; drawPicks(); load(); } }, rest.length > 1 ? `Send the Other ${Math.min(rest.length, MOST)}` : 'Send the Other One'))]
      : [h('p', { class: 'mut' }, more ? 'Check these first, in case you left some out on purpose. Then tap Share again. Only photos go this time.' : (many ? `Only ${MOST} files fit in one share. Tap photos to change which ones go. ` : '') + 'Check for a facade, gate or house number you would rather not show.')]));
  };
  picks.append(...shots.map((p, i) => h('button', { type: 'button', 'aria-label': `Photo ${i + 1}`, onclick: () => {
    if (chosen.has(p.id)) chosen.delete(p.id); else if (chosen.size + papersOn().length + cardOn() >= MOST) return toast(`${MOST} at most in one share. Tap one off first.`); else chosen.add(p.id);
    rest = []; drawPicks(); if (navigator.share) load();
  } }, photo(p, ''), h('i', { 'aria-hidden': 'true' }, '✓'), (p.star || isPrivate(p)) && h('small', {}, p.star ? '★' : 'Private'))));
  const forShare = async (f, paper) => { if (!f.type.startsWith('image/')) return f; try { return new File([await Data.small(f, b => (paper ? 4000 : 2560) / Math.max(b.width, b.height))], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }); } catch { throw new Error('Its location could not be removed'); } };
  const word = list => plural(list.length, list.every(f => f.type.startsWith('image/')) ? 'Photo' : 'File');
  const tip = h('p', { class: 'mut tip', hidden: true }, 'The message gets copied. Paste it after the photos.');
  const showShare = () => { share.disabled = false; share.lastChild.textContent = files?.length ? 'Share ' + word(files) : 'Share'; tip.hidden = !files?.length || more; };
  // The card is made from the same words as the message, so a detail that is hidden there can never show here.
  const cardPics = h('div', { class: 'cardpics' }), cardBox = h('div', { hidden: true }, h('h2', {}, 'Listing Card'), cardPics, h('p', { class: 'mut' }, 'It shows the details you ticked. Changes you type in the message do not show here.'), !me().sign && h('p', {}, h('a', { href: '#settings' }, 'Add Your Name and Number')));
  const forCard = async l => {
    const lines = message([l], on, 'labels', '', level).split('\n'), line = n => lines.find(x => x.startsWith(n + ': '))?.slice(n.length + 2), money = t => { const m = t?.match(/^(\S+)\s*(.*)$/); return m && [m[1], m[2]]; }, rent = money(line('Monthly Rent'));
    const p = on.photos && (l.photos || []).find(x => chosen.has(x.id) && !isPrivate(x)); let photo = null; if (p) { if (!ready.has(p.id)) ready.set(p.id, await forShare(await Data.original(p))); photo = ready.get(p.id); }
    const facts = [['lot', 'Lot Area'], ['floor', nameOf('floor', l)], ['beds', 'Beds'], ['baths', 'Baths'], ['cars', 'Parking']].map(([k, n]) => [line(nameOf(k, l))?.replace(/ ?sqm\b/g, ' m²').replace(/ \(.*$/, ''), n]).filter(x => x[0]);
    return { photo, land: isLand(l), tag: lines[0].split(':')[0], prices: [money(line('Price')), rent && [rent[0], ['a month', rent[1]].filter(Boolean).join(', ')]].filter(Boolean), title: headline(l, level[l.id]), facts: facts.slice(0, 4), note: line('Note') || '' };
  };
  const makeCards = async my => {
    const list = []; for (const l of ls) list.push(await forCard(l)); const made = await Card.make(list, (me().sign || '').split('\n').map(x => x.trim()).filter(Boolean));
    if (my === wanted) { for (const i of cardPics.children) URL.revokeObjectURL(i.src); cardPics.replaceChildren(...made.map((f, i) => h('img', { class: 'cardpic', alt: 'Listing card' + (i ? ' ' + (i + 1) : ''), src: URL.createObjectURL(f) }))); } return made;
  };
  const load = () => {
    cardBox.hidden = !on.card; fitLimit(); drawPicks(); const want = [...Array.from({ length: cardOn() }, (_, i) => ['card', i]), ...papersOn().map(d => [d, true]), ...(on.photos ? shots.filter(p => chosen.has(p.id)) : []).map(p => [p, false])];
    const my = ++wanted; files = []; if (!want.length) return showShare();
    files = null; share.disabled = true; const got = [], left = want.map((w, i) => [...w, i]), cards = cardOn() ? makeCards(my) : null; cards?.catch(() => {}); let failed = '', n = 0;
    const say = () => { if (my === wanted) share.lastChild.textContent = `Getting ${n} of ${want.length}…`; }; say();
    Promise.all(Array.from({ length: 4 }, async () => { for (let w; my === wanted && (w = left.shift());) { try { if (w[0] === 'card') { got[w[2]] = (await cards)[w[1]]; continue; } if (!ready.has(w[0].id)) ready.set(w[0].id, await forShare(await Data.original(w[0]), w[1])); got[w[2]] = ready.get(w[0].id); } catch (e) { failed = e.message; } n++; say(); } }))
      .then(() => { if (my !== wanted) return; files = got.filter(Boolean); showShare(); if (files.length < want.length) toast(`${plural(want.length - files.length, 'file')} could not be loaded. ${failed}.`, 'Try again', load); });
  };
  // Each name is noted once, even when you share and then copy.
  const log = async () => {
    const names = who.names().filter(n => !noted.has(n.name)); for (const n of names) noted.add(n.name);
    return noteSent(ls, names, { follow: remind.i.checked, parts: l => has.filter(x => on[x[0]] && (!x[0].startsWith('doc-') || papers.some(p => 'doc-' + p[0].id === x[0] && p[2] === l))).map(x => x[0].startsWith('doc-') ? x[1] : x[0]).concat('place: ' + level[l.id]) });
  };
  let logged = false;
  const done = async msg => { const more = await log(); logged = true; toast(msg + more); };
  const share = btn('Share', async () => {
    const now = files || [];
    // Viber puts the words under every photo, so photos go alone. The words are copied, to paste once.
    let copied = false; if (!more) try { await Promise.race([navigator.clipboard.writeText(text.value).then(() => { copied = true; }), new Promise(ok => setTimeout(ok, 800))]); } catch {}
    const size = now.reduce((n, f) => n + f.size, 0), why = size > 50 * 1024 * 1024 ? 'These files are over 50 MB together. Take one off and try again.' : now.length && navigator.canShare && !navigator.canShare({ files: now }) ? 'This browser cannot share these files.' : '';
    try {
      if (why) throw new Error(why);
      const gone = new Set(chosen); await navigator.share(now.length ? { files: now } : { text: text.value });
      if (on.photos && !logged) for (const l of ls) { const open = (l.photos || []).filter(p => !isPrivate(p)), mine = open.filter(p => gone.has(p.id)).map(p => p.id); if (mine.length || l.chosen?.length) await Data.save({ id: l.id, chosen: mine.length < open.length ? mine : [] }); }
      if (on.photos && now.length && !more) { rest = shots.filter(p => !gone.has(p.id) && !isPrivate(p)); drawPicks(); if (rest.length) pickBox.scrollIntoView({ block: 'center' }); }
      if (more || !now.length) return await done('Shared.');
      const plan = await log(); logged = true;
      $('toast').classList.remove('on'); if (!share.isConnected) return;
      const sendWords = () => navigator.share({ text: text.value }).then(closeSheet).catch(() => {});
      sheet(h('h2', { tabindex: -1, autofocus: true }, copied ? 'Now Paste the Message' : 'Now Send the Message'), h('p', {}, copied ? 'It is copied. In the same chat, press and hold the message box, then tap Paste.' : 'The photos went out without it.'), plan && h('p', { class: 'mut' }, plan.trim()), copied ? [btn('Done', closeSheet), btn('Share the Message Instead', sendWords, 'soft', 'send')] : [btn('Share the Message', sendWords, 'main', 'send'), btn('Not Now', closeSheet, 'plain')]);
    } catch (e) {
      if (e.name === 'AbortError') return;
      const reason = why || (e.name === 'NotAllowedError' ? 'Your phone did not accept the share (' + e.message.replace(/^Failed to execute 'share' on 'Navigator': /, '').replace(/\.$/, '') + ').' : 'Sharing stopped: ' + e.message.replace(/\.$/, '') + '.');
      toast(reason + (copied ? ' The words are copied.' : ''), now.length ? 'Send words only' : 'Try again', async () => { try { await navigator.share({ text: text.value }); } catch {} });
    }
  }, 'main', 'send');
  const copy = btn('Copy text', async () => { try { await navigator.clipboard.writeText(text.value); await done('Copied. Paste it in any chat.'); } catch { text.select(); toast('Press and hold the message to copy it.'); } }, navigator.share ? 'soft' : 'main', 'copy');
  const ejsOnes = ls.filter(l => l.ejs && EJS_LINES.some(k => payOf(l, k) !== 'seller'));
  const netOnes = ls.filter(l => l.basis === 'net' && l.price);
  const partTick = ([k, n, d]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on[k], id: 'part-' + k, disabled: ['each', 'who'].includes(k) && !on.price, onchange: async e => { on[k] = e.target.checked; edited = false; draw(); if (k === 'price') for (const x of ['each', 'who']) if ($('part-' + x)) $('part-' + x).disabled = !on.price; if ((on.card || ['photos', 'card'].includes(k) || k.startsWith('doc-')) && navigator.share) load(); if (d) { kept[k] = on[k]; await Store.set('parts', kept); } if (k.startsWith('doc-')) countDocs(); } }), (FIELDS[k] && ls.length === 1 ? nameOf(k, ls[0]) : n) + (k === 'photos' ? ` (${count})` : ''));
  // Documents of several listings stay folded, under the name of each listing.
  const docFold = fold('Documents', 'None Ticked', ls.map(l => { const mine = papers.filter(p => p[2] === l); return mine.length > 0 && [h('h3', {}, titled(l)), h('div', { class: 'ticks' }, mine.map(([d, n]) => partTick(['doc-' + d.id, n, 0])))]; }));
  const countDocs = () => { const n = papers.filter(p => on['doc-' + p[0].id]).length; docFold.querySelector('summary small').textContent = n ? n + ' Ticked' : 'None Ticked'; };
  if (navigator.share) load(); else drawPicks();
  draw(); pickStyle(); pickPlace();
  return [bar(ls.length > 1 ? `Send ${ls.length} listings` : 'Send listing'), h('h2', { class: 'big' }, 'What should they see?'),
    h('div', { class: 'ticks' }, has.filter(p => ls.length < 2 || !p[0].startsWith('doc-')).map(partTick)),
    ls.length > 1 && papers.length > 0 && docFold,
    shots.length > 0 && pickBox, cardBox,
    placed.length > 0 && [h('h2', {}, 'Location'), places],
    ls.some(held) && h('div', { class: 'warnbox askbox' }, h('div', {}, h('b', {}, ls.length > 1 ? `On Hold: ${ls.filter(held).map(titled).join(', ')}` : 'This listing is on hold'), h('span', { class: 'odd' }, 'You can still send it.'))),
    netOnes.length > 0 && h('div', { class: 'warnbox askbox' }, h('div', {}, h('b', {}, ls.length > 1 ? `${netOnes.map(titled).join(', ')}: net price` : 'This price is net to owner'), h('span', { class: 'odd' }, (ls.length === 1 ? whoText(ls[0]) + '. ' : '') + 'Most buyers prefer to know the gross price.'))),
    ls.filter(l => l.check?.length).map(l => checkBox(l.check, null, ls.length > 1 ? 'Check first: ' + titled(l) : 'Check this before you send')),
    ejsOnes.length > 0 && h('div', { class: 'warnbox askbox' }, h('div', {}, h('b', {}, ls.length > 1 ? `${ejsOnes.map(titled).join(', ')}: EJS` : 'This is an EJS listing'), ejsOnes.map(l => { const buyer = EJS_LINES.filter(k => payOf(l, k) === 'buyer').map(k => PAYS[k]), open = EJS_LINES.filter(k => !payOf(l, k)).map(k => PAYS[k]); return h('span', { class: 'odd' }, [buyer.length && `The buyer pays ${and(buyer)}.`, open.length && `Not stated who pays ${and(open)}.`].filter(Boolean).join(' ')); }), h('span', { class: 'odd' }, 'EJS stays out of the message unless you tick it above.'))),
    h('h2', {}, 'Message'), styles, text, hidden, !me().sign && h('p', {}, h('a', { href: '#settings' }, 'Add Your Name and Number to Every Message')), who.el, remind.el, h('div', { class: 'foot two' }, navigator.share && tip, copy, navigator.share && share)];
}

// ---- People ----
const wantText = (w = {}) => [w.rent && 'To Rent', w.types?.map(t => fullType({ type: t })).join(' or '), w.areas && 'in ' + w.areas, w.minLot && `${w.minLot} sqm and up`, w.max && 'up to ' + (w.rent ? monthly(w.max) : short(w.max)), w.text].filter(Boolean).join(', ');
let tab = 'All', only = '';
let peopleQuery = '';
function viewPeople() {
  const list = h('div', {}), chips = h('div', { class: 'chips' }), sub = h('div', { class: 'chips sub', role: 'group', 'aria-label': 'Kind of client' }), draw = () => { const q = peopleQuery.trim(); chips.hidden = !!q; sub.hidden = !!q || tab !== 'Clients'; list.replaceChildren(...peopleRows(q).flat(9).filter(Boolean)); };
  chips.append(...['All', 'Clients', 'Cobrokers'].map(r => h('button', { type: 'button', 'aria-pressed': String(r === tab), onclick: () => { tab = r; only = ''; render(); } }, r)));
  sub.append(...CLIENT.map(t => h('button', { type: 'button', 'aria-pressed': String(t === only), onclick: () => { only = only === t ? '' : t; render(); } }, t + 's')));
  const search = h('input', { type: 'search', value: peopleQuery, placeholder: 'Search a name or number', 'aria-label': 'Search people', oninput: e => { peopleQuery = e.target.value; draw(); } }); draw();
  return [head('People', iconBtn('plus', 'Add a person', () => go('pe-new'))), search, chips, sub, list, noteCard()];
}
function peopleRows(q) {
  const all = Data.list('person').sort((a, b) => a.name.localeCompare(b.name)), show = q ? suggest.find(q, 100) : all.filter(p => tab === 'All' || (tab === 'Cobrokers' ? has(p, 'Cobroker') : only ? has(p, only) : CLIENT.some(t => has(p, t))));
  return [!show.length && h('p', { class: 'mut' }, q ? 'Nobody by that name.' : tab === 'Clients' && only === 'Buyer' ? 'No buyers yet. Tap + and write what they want. Listings that fit will show here.' : 'Nobody here yet.'),
    h('div', {}, show.map(p => {
      const fit = has(p, 'Buyer') ? listings().filter(l => Parse.fits(p.wants || {}, l)) : [];
      return h('section', { class: 'person' }, h('button', { type: 'button', class: 'body', onclick: () => go('p-' + p.id) }, h('b', {}, p.name), h('small', {}, [!only && tab !== 'Cobrokers' && roleText(p), has(p, 'Buyer') && wantText(p.wants)].filter(Boolean).join('. ') || p.phone || 'Last contact ' + when(p.last || p.created))),
        fit.length > 0 && h('div', { class: 'fit' }, fit.slice(0, 3).map(l => h('button', { type: 'button', 'aria-label': titled(l), onclick: () => go('l-' + l.id) }, picture(l))), btn(`Send ${plural(fit.length, 'listing')}`, () => { sendTo = p.name; go('send-' + fit.map(l => l.id).join(',')); }, 'link')));
    }))];
}
function viewPerson(id) {
  const p = Data.get(id);
  if (!p) return [bar('Person'), h('p', { class: 'mut' }, 'This person is not here any more.')];
  const leads = leadsOf(x => x.person === id || x.broker === id), mine = tasks().filter(t => (t.person === id || t.people?.includes(id) || t.with?.includes(id)) && !t.lead), sent = listings().flatMap(l => (l.sent || []).filter(s => Parse.flat(s.to) === Parse.flat(p.name)).map(s => [titled(l), stamp(s.at), s.at])).sort((a, b) => b[2] - a[2]);
  const fit = has(p, 'Buyer') ? listings().filter(l => Parse.fits(p.wants || {}, l) && !leads.some(x => x.listing === l.id)) : [], tel = (p.phone || '').replace(/[^\d+]/g, '');
  return [bar('', btn('Edit', () => go('pe-' + id), 'small')), h('h1', {}, p.name), roleText(p) && h('p', { class: 'lead' }, roleText(p)), facts([['Wants', has(p, 'Buyer') && wantText(p.wants)], ['Phone', tel && h('a', { href: 'tel:' + tel }, p.phone)], ['Where you talk', p.via], ['Last contact', when(p.last || p.created)]]),
    leads.length > 0 && [h('h2', {}, leads.every(x => x.broker === id) ? 'Listings Their Buyers Want' : 'Listings They Want'), h('ul', { class: 'rows' }, leads.map(x => leadRow(x, id)))],
    fit.length > 0 && [h('h2', {}, 'Listings that fit'), h('div', { class: 'grid cards' }, fit.map(l => h('button', { type: 'button', class: 'card', onclick: () => go('l-' + l.id) }, picture(l), h('b', {}, cost(l)), h('span', {}, titled(l))))), btn(`Send ${plural(fit.length, 'listing')}`, () => { sendTo = p.name; go('send-' + fit.map(l => l.id).join(',')); }, 'soft', 'send')],
    mine.length > 0 && [h('h2', {}, 'Next'), h('ul', { class: 'rows' }, mine.map(taskRow))], sent.length > 0 && [h('h2', {}, 'You sent'), facts(sent.slice(0, 10))],
    p.log?.length > 0 && [h('h2', {}, 'Notes'), h('ul', { class: 'log' }, [...p.log].reverse().slice(0, 30).map(x => h('li', {}, h('small', {}, when(x.at)), x.text)))],
    h('div', { class: 'foot two' }, btn('Appointment', () => editTask({ type: 'viewing', person: id }), 'soft', 'plus'), btn('Reminder', () => editTask({ type: 'followup', person: id }), 'main', 'plus'))];
}
function viewEditPerson(id) {
  const p = id === 'new' ? { tags: tab === 'Cobrokers' ? ['Cobroker'] : tab === 'Clients' ? [only || 'Buyer'] : [] } : Data.get(id); if (!p) return viewPerson(id);
  const w = p.wants || {}, t = (v, o = {}) => h('input', { type: 'text', autocomplete: 'off', value: v ?? '', ...o });
  const name = t(p.name, id === 'new' ? { 'data-people': 'open' } : {}); name.addEventListener('person', e => { history.replaceState(null, '', '#pe-' + e.detail.id); render(); toast(e.detail.name + ' is already in People. You can edit the details here.'); });
  const mine = new Set(tagsOf(p)), kinds = h('div', { class: 'chips', role: 'group', 'aria-label': 'They are' }, TAGS.map(x => h('button', { type: 'button', 'aria-pressed': String(mine.has(x)), onclick: e => { mine.has(x) ? mine.delete(x) : mine.add(x); e.currentTarget.setAttribute('aria-pressed', String(mine.has(x))); show(); } }, x === 'Seller' ? 'Seller or Lessor' : x))), phone = t(p.phone, { inputmode: 'tel' }), via = choose(VIAS, p.via, 'Choose'), areas = t(w.areas, { placeholder: 'San Juan, Addition Hills' }), max = t(w.max?.toLocaleString('en-US'), { placeholder: '90M' }), min = t(w.minLot, { inputmode: 'decimal' }), other = t(w.text, { placeholder: 'Bigger garden' }), types = TYPES.map(x => [x, h('input', { type: 'checkbox', checked: w.types?.includes(x) })]);
  const lease = h('input', { type: 'checkbox', checked: !!w.rent, onchange: () => { most.firstChild.textContent = lease.checked ? 'Highest Monthly Rent' : 'Highest Price'; max.placeholder = lease.checked ? '90K' : '90M'; } }), most = field(w.rent ? 'Highest monthly rent' : 'Highest price', max); if (w.rent) max.placeholder = '90K';
  const wants = h('div', {}, h('h2', {}, 'What they want'), h('label', { class: 'check' }, lease, 'Looking to rent, not buy'), h('div', { class: 'ticks' }, types.map(([x, i]) => h('label', { class: 'check' }, i, fullType({ type: x })))), field('Areas', areas, 'Use commas for more than one.'), h('div', { class: 'pair' }, most, field('Smallest lot, sqm', min)), field('Other wishes', other));
  const show = () => { wants.hidden = !mine.has('Buyer'); }; show();
  return [bar(id === 'new' ? 'New person' : 'Edit person'), field('Name', name), h('div', { class: 'field' }, h('span', {}, 'They Are (Tap All That Fit)')), kinds, h('div', { class: 'pair' }, field('Phone (optional)', phone), field('Where you talk', via)), wants,
    id !== 'new' && btn('Delete this person', () => sheet(h('h2', {}, `Delete ${p.name}?`), btn('Delete', async () => { closeSheet(); await Data.remove(id); history.replaceState(null, '', '#buyers'); render(); }), btn('Cancel', closeSheet, 'plain')), 'plain'),
    h('div', { class: 'foot' }, btn('Save', async () => {
      const n = name.value.trim(), m = (lease.checked ? Parse.monthly : Parse.amount)(max.value); if (!n) return toast('Add a name first.'); if (max.value.trim() && !m) return toast(lease.checked ? 'Check the monthly rent. Try 90K.' : 'Check the price. Try 90M.');
      const twin = person(n); if (twin && twin.id !== id) return toast('You already have someone with that name. Add a last initial.');
      const o = { name: n, tags: TAGS.filter(x => mine.has(x)), phone: phone.value.trim(), via: via.value, wants: mine.has('Buyer') ? { types: types.filter(x => x[1].checked).map(x => x[0]), rent: lease.checked || undefined, areas: areas.value.trim(), max: m, minLot: Number(min.value) || undefined, text: other.value.trim() } : p.wants };
      const s = id === 'new' ? await Data.make('person', { ...o, last: Date.now() }) : await Data.save({ id, ...o });
      history.replaceState(null, '', '#p-' + s.id); render();
    }))];
}

// ---- Note ----
let noteText = '';
function describe(u) {
  const l = u.listing && Data.get(u.listing);
  if (u.do === 'followup') return [u.who ? 'Follow up: ' + u.who : 'Follow up', [u.what, dayText(u.date)].filter(Boolean).join(' ')];
  if (u.do === 'viewing') return [visit(u) + (u.who ? ' with ' + u.who : ''), [l && titled(l), u.what, dayText(u.date) + ' ' + clock(u.time)].filter(Boolean).join('. ')];
  if (u.do === 'wants') return ['Update what ' + u.who + ' wants', wantText(u)];
  if (u.do === 'log') return ['Add to ' + u.who + '’s notes', u.text];
  return [{ price: 'Change the price', rent: 'Change the monthly rent', lastPrice: 'Save the lowest price', status: 'Change the status', remarks: 'Add a private note', nego: 'Change the price terms' }[u.field], `${titled(l)}: ${u.field === 'nego' ? (u.value ? 'Negotiable' : 'Not negotiable') : u.field === 'rent' ? monthly(u.value) : /rice/.test(u.field) ? short(u.value) + (u.field === 'lastPrice' ? ', kept private' : '') : u.field === 'status' ? ({ active: 'Active', hold: 'On Hold', off: 'Off the Market' })[u.value] || caps(u.value) : u.value}`];
}
async function apply(u) {
  if (u.do === 'listing' && u.field === 'status') return setStatus(u.listing, u.value);
  if (u.do === 'listing') return Data.save({ id: u.listing }, o => ({ [u.field]: u.field === 'remarks' && o.remarks ? o.remarks + '. ' + u.value : u.value }));
  const gs = []; if (u.do === 'viewing' && !person(u.who)) for (const n of (u.who || '').split(/[,;]+/)) { const x = await personFor(n, u.meet ? '' : 'Buyer'); if (x && !gs.includes(x.id)) gs.push(x.id); }
  const p = gs.length ? { id: gs[0] } : await personFor(u.who, 'Buyer');
  if (u.do === 'log') return Data.save({ id: p.id, last: Date.now() }, o => ({ log: [...(o.log || []), { at: Date.now(), text: u.text }] }));
  if (u.do === 'wants') await addTag(p.id, 'Buyer');
  if (u.do === 'wants') return Data.save({ id: p.id }, o => ({ wants: { ...o.wants, ...Object.fromEntries(Object.entries({ types: u.types.length ? u.types : undefined, rent: u.rent, areas: u.areas, max: u.max, minLot: u.minLot, text: u.text }).filter(x => x[1])) } }));
  return Data.make('task', { type: u.do, ...(u.do === 'viewing' ? { meet: !!u.meet, cal: true, with: gs.length > 1 ? gs : [] } : {}), person: p?.id || '', listing: u.listing || '', what: u.what, date: u.date, time: u.time || '' });
}
// ---- The AI box ----
// The same box on every tab and in a deal: one slim line that grows when you tap it. The arrow is the only thing that asks Google AI.
// o: words (what was typed before), save (keeps it), name, plain (handles text that needs no AI, and says so), run (reads it), bare (without a key), other (a way out when the AI fails), add (the + button, given paste).
function aiBox(o) {
  let busy = false; const box = h('textarea', { rows: 1, value: o.words, placeholder: 'What’s the latest?', 'aria-label': 'Update', oninput: () => { o.save(box.value); oops.hidden = true; tell(); } }), oops = h('div', { class: 'oops', role: 'alert', hidden: true }), models = modelPicker(null, true);
  const tell = () => { const none = !box.value.trim(); slim.classList.toggle('slim', none && !busy && document.activeElement !== box); models.hidden = !aiKey; send.disabled = none || busy; send.setAttribute('aria-label', busy ? 'Reading your update' : 'Save Update'); send.replaceChildren(busy ? h('i', { class: 'spin', 'aria-hidden': 'true' }) : ic('go')); };
  const write = t => { box.value = t; o.save(t); tell(); }, clear = t => { if (box.value.trim() === t) write(''); };
  // A phone keyboard can cut a long paste. This takes the whole text from the clipboard.
  const paste = async () => { let text = ''; try { text = (await navigator.clipboard.readText()).trim(); } catch { box.focus(); return toast('Allow Broker Butler to see the clipboard, then tap Paste again.'); } if (!text) return toast('Nothing is copied yet.'); write(text); if (!o.pasted?.(text)) box.focus(); };
  const send = h('button', { type: 'button', class: 'round go dark', onclick: async () => {
    const text = box.value.trim(); if (!text || busy) return; box.blur(); oops.hidden = true; if (o.plain?.(text)) return; if (!aiKey) return o.bare(text); busy = true; tell();
    try { const then = await o.run(text); busy = false; tell(); await then?.(); } catch (e) { oops.replaceChildren(h('p', {}, e.message + '.'), btn('Try Again', () => send.click(), 'plain'), btn(o.other[0], () => { oops.hidden = true; o.other[1](text); }, 'plain')); oops.hidden = false; }
    busy = false; tell();
  } });
  const slim = h('div', { class: 'composer note slim' }, h('i', { class: 'aimark' }, ic('spark')), oops, box, h('div', { class: 'tools', onmousedown: e => { if (document.activeElement === box) e.preventDefault(); } }, o.add(navigator.clipboard?.readText && ['copy', 'Paste', paste]), models, h('i', { class: 'gap' }), send));
  box.addEventListener('focus', tell); slim.addEventListener('focusout', e => { if (!slim.contains(e.relatedTarget)) setTimeout(tell); }); tell();
  return { el: h('div', { class: 'dock' }, slim), slim, write, clear, tell };
}
// The words of a deal or a listing that a message can name: the number and the street.
const namedIn = (text, name) => { const a = Parse.flat(String(name).split(',')[0]).replace(/\b(?:st|street|ave|avenue|road|rd|drive)\b/g, '').replace(/\s+/g, ' ').trim(); return a.length > 3 && ` ${Parse.flat(text).replace(/\b(?:st|street|ave|avenue|road|rd|drive)\b/g, '').replace(/\s+/g, ' ')} `.includes(` ${a} `); };
// A message that names one open deal, and no listing or other person, goes straight to that deal.
function loneDeal(text) {
  const deals = Data.list('deal').filter(dealOpen), hit = deals.filter(d => namedIn(text, dealName(d))); if (hit.length !== 1) return null; const d = hit[0], own = [d.person, d.seller, d.broker, d.listing];
  return Data.list('person').some(p => !own.includes(p.id) && p.name.includes(' ') && namedIn(text, p.name)) || listings().some(l => !own.includes(l.id) && !namedIn(dealName(d), titled(l)) && namedIn(text, titled(l))) || listings().some(l => namedIn(text, titled(l))) && /\b(?:price|asking|negotiable|nego|listing|sold|off the market|on hold)\b/i.test(text) ? null : d;
}
// Saves many changes as one, so one Undo takes them all back.
async function saveAll(run, say) {
  const KINDS = ['person', 'listing', 'task', 'deal', 'lead'], now = () => new Map(KINDS.flatMap(k => Data.list(k)).map(r => [r.id, r])), was = now(); await run(); const undo = [];
  for (const [id, r] of now()) { const old = was.get(id); if (!old) undo.push(() => Data.remove(id)); else if (r !== old) { const keys = [...new Set([...Object.keys(r), ...Object.keys(old)])].filter(k => k !== 'updated' && JSON.stringify(r[k]) !== JSON.stringify(old[k])); if (keys.length) undo.push(() => Data.save({ id, ...Object.fromEntries(keys.map(k => [k, old[k]])) })); } }
  toast(say, 'Undo', async () => { for (const f of undo.reverse()) await f(); render(); }); render();
}
// Reads a message from any tab. A small change is saved right away with Undo. Several changes are shown first. News about a deal is read again with that deal's own steps.
async function readNews(text, clear) {
  const alone = loneDeal(text); if (alone) { const talk = dealTalk(alone.id, clear, true), plain = dealPlain(text, alone); return plain ? () => talk.show(text, plain) : talk.run(text); }
  const want = modelNow(true), got = await AI.ask(text, aiKey, want.id, onTab()), by = readBy(want);
  // The AI is asked here. What it gives back shows or saves the answer.
  const end = async (o, told = []) => {
    const ups = o.updates.filter(u => !['deal', 'new'].includes(u.do)), fresh = o.updates.find(u => u.do === 'new'), deals = o.updates.filter(u => u.do === 'deal');
    if (!ups.length && !deals.length && fresh) { return () => { if (begun(draft)) return toast('You have an unfinished listing. Save or clear it first, then try again.', 'Open It', () => go('add')); draft = { raw: text }; clear(text); go('add'); }; }
    if (!ups.length && deals.length === 1) { const talk = dealTalk(deals[0].deal, clear, true); return talk.run(text); }
    const rows = ups.map(u => ({ say: describe(u), run: () => apply(u) }));
    for (const x of deals) { const d = Data.get(x.deal), talk = dealTalk(d.id, clear, true), r = await talk.ask(x.text, told, true), deed = r.updates.find(u => u.do === 'notarized')?.date || d.notary; if (!r.updates.length) rows.push({ say: [dealName(d) + ': Note', x.text], run: () => dealKeep(d.id, [], x.text) }); for (const u of r.updates) rows.push({ say: dealDescribe(d, u, deed).map((t, i) => i ? t : dealName(d) + ': ' + t), deal: d.id, u, text: x.text }); }
    if (!rows.length) return () => toast(o.question ? 'It can’t answer questions yet. For now it only saves updates.' : 'Nothing to save was found. Try adding a name or a date.');
    const save = on => { clear(text); return saveAll(async () => { for (const r of on) if (r.run) await r.run(); for (const id of new Set(on.filter(r => r.deal).map(r => r.deal))) { const mine = on.filter(r => r.deal === id); await dealKeep(id, mine.map(r => r.u), mine[0].text); } }, on.length > 1 ? 'Saved: ' + on.map(r => r.say[0]).join('. ') + '.' : on[0].say.filter(Boolean).join('. ').split('\n')[0].replace(/\.?$/, '.')); };
    if (rows.length < 4 && !fresh) return () => save(rows);
    const ticks = rows.map(r => [r, h('input', { type: 'checkbox', checked: true })]);
    return () => sheet(h('h2', { tabindex: -1, autofocus: true }, 'Save These?'), h('ul', { class: 'rows' }, ticks.map(([r, c]) => h('li', {}, h('label', { class: 'check tall' }, c, h('span', {}, h('b', {}, r.say[0]), r.say[1] && h('small', {}, r.say[1])))))), fresh && h('p', { class: 'mut' }, 'It also has a new property. Add that one in Listings.'), h('p', { class: 'mut by' }, by),
      btn('Save', () => { const on = ticks.filter(x => x[1].checked).map(x => x[0]); if (!on.length) return toast('Tick what to save first.'); closeSheet(); return save(on); }), btn('Cancel', closeSheet, 'plain'));
  };
  if (!got.ask.length) return end(got);
  return () => dealAsk(got.ask.length > 1 ? 'A Few Questions' : 'One Question', got.ask, async more => { const then = await end(await AI.ask(text, aiKey, want.id, onTab(), more), more); if ($('sheet').open) { closeSheet(); await then(); } }, async () => { closeSheet(); try { await (await end(got))(); } catch (e) { toast(e.message + '. Your words are still here.'); } });
}
const onTab = () => TABS.find(t => t[0] === shown)?.[1] || 'Today';
// Files from a tab go where you say.
function placeFiles(files) {
  const ok = files.filter(f => f.size && f.size <= MAX), pics = ok.filter(docFiles), to = (icon, name, run) => ({ icon, name, run });
  if (!ok.length) return toast('Files under 30 MB work.');
  const fresh = pics.length === ok.length && to('home', 'New Listing', async () => { const all = []; for (const f of pics) try { all.push(await Store.addPhoto(f, all.length)); } catch {} if (begun(draft)) await oldDraft(all); go('add'); }), kit = to('kit', 'Toolkit', () => kitAdd(ok)), deals = Data.list('deal').filter(dealOpen).map(d => to('deal', dealName(d), async () => { go('deal-' + d.id); await dealAddFiles(d.id, ok); }));
  const rows = (shown === 'kit' ? [kit, ...deals, fresh] : shown === 'deals' ? [...deals, fresh, kit] : [fresh, ...deals, kit]).filter(Boolean);
  sheet(dealGrab(), h('h2', { tabindex: -1, autofocus: true }, 'Where Does This Go?'), rows.map(r => h('button', { type: 'button', class: 'menurow', onclick: () => { closeSheet(); r.run(); } }, ic(r.icon), h('span', {}, r.name))));
}
// The box of the tabs. It is built once, so what you typed stays when you go from one tab to another.
// Only the grey hint changes with the tab.
let noteBox = null;
const HINTS = { today: 'What just happened?', listings: 'Price change? New details?', deals: 'What’s the latest on a deal?', buyers: 'Who did you talk to?', kit: 'Anything to remember?' };
function noteCard() {
  if (!noteBox) { const later = async text => { noteBox.clear(text); const t = await Data.make('task', { type: 'followup', person: '', what: text, date: inDays(1) }); render(); toast('Saved for tomorrow.', 'Change', () => editTask(Data.get(t.id)), 'Undo', async () => { await Data.remove(t.id); if (!noteText.trim()) noteBox.write(text); render(); }); };
    const sheetIn = text => { if (!isDealSheet(text)) return false; const all = Data.list('deal').filter(dealOpen), hit = all.filter(d => namedIn(text, dealName(d))), open = d => { dealTalk(d.id, () => noteBox.clear(text), true).sheetIn(text); }; if (!all.length) { toast('Add the deal in Transactions first, then paste the sheet there.'); return true; } if (hit.length === 1) { open(hit[0]); return true; } sheet(dealGrab(), h('h2', { tabindex: -1, autofocus: true }, 'Which Deal Is This For?'), all.map(d => h('button', { type: 'button', class: 'menurow', onclick: () => { closeSheet(); open(d); } }, ic('deal'), h('span', {}, dealName(d))))); return true; };
    noteBox = aiBox({ words: noteText, save: t => { noteText = t; }, plain: sheetIn, pasted: sheetIn, run: text => readNews(text, t => noteBox.clear(t)), bare: later, other: ['Save as a Reminder', later], add: paste => adder('tab-files', 'Add files', placeFiles, '', true, paste) }); }
  noteBox.el.querySelector('textarea').placeholder = HINTS[location.hash.slice(1)] || HINTS.today; noteBox.tell(); noteBox.el.hidden = false; return noteBox.el;
}

// ---- Settings and connection ----
function readCode(text, newKey) {
  text = text.replace(/\s+/g, '');
  try {
    const o = text.startsWith('https:') ? { url: text, key: newKey } : JSON.parse(atob(text)), u = new URL(o.url);
    if (u.protocol === 'https:' && u.hostname === 'script.google.com' && u.pathname.endsWith('/exec') && o.key) return { url: u.href, key: o.key, ai: typeof o.ai === 'string' ? o.ai : '' };
  } catch {}
  return null;
}
function viewConnect() {
  const code = h('textarea', { id: 'code', rows: 4, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }), msg = h('p', { id: 'connect-msg', class: 'bad', role: 'status' });
  const b = h('button', { class: 'main', id: 'connect-btn' }, 'Connect');
  return [brand(), h('h1', {}, 'Connect to Your Drive'), h('p', { class: 'mut' }, 'You do this once on each device.'), h('p', {}, h('a', { class: 'button', href: 'setup.html' }, 'First time? Start the Google setup')),
    h('form', { onsubmit: async e => {
      e.preventDefault(); const got = readCode(code.value, await Store.get('newKey'));
      if (!got) { msg.textContent = code.value.includes('script.google.com') ? 'Use the address that ends with /exec, on the same device you did the setup on.' : 'That is not complete. Copy all of it and paste again.'; return; }
      b.disabled = true; msg.textContent = 'Checking…';
      try { await Data.script({ action: 'hello' }, got); if (got.ai) { aiKey = got.ai; await Store.set('ai', aiKey); } link = { url: got.url, key: got.key }; await Store.set('link', link); Data.connect(link); go('today'); render(); }
      catch (err) { msg.textContent = err.message === 'Wrong connection code' ? 'Your Google script answered, but its code was not copied for this app. Tap “Start the Google setup” above, tap Copy the code, and paste it over everything in Code.gs. Save. Then choose Deploy, Manage deployments, the pencil, New version, Deploy. Come back and tap Connect again with the same address.' : `Google did not answer correctly. Check that the web app is set to run as you, with access for Anyone. (${err.message})`; }
      b.disabled = false;
    } }, field('Web app address, or the code from another device', code), msg, b)];
}
const driveState = () => { const s = Data.status; return s.old ? 'Photos are saving to Drive. Your listings, people and notes are only on this device until you do one short update.' : s.sync === 'error' ? 'Not up to date. ' + s.error + '.' : s.sync === 'done' ? 'Everything is saved in Drive.' + (s.copied ? ` Last weekly copy: ${dayText(s.copied)}.` : '') : 'Checking…'; };
// How much of Google's free readings is used today. An estimate, because Google does not tell the app what is left.
const resetText = () => { const d = new Date(AI.usage().resets), day = dayText(AI.day(d)); return clock(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`) + (day === 'Today' ? ' today' : ' ' + low(day)); };
function aiMeter() {
  const u = AI.usage(), left = u.main.max - u.main.used, bar_ = h('div', { class: 'meter' + (u.main.out || left <= 0 ? ' full' : left <= 5 ? ' low' : ''), role: 'progressbar', 'aria-label': 'Free readings used today', 'aria-valuemin': 0, 'aria-valuemax': u.main.max, 'aria-valuenow': u.main.used }, h('i')); bar_.firstChild.style.width = Math.round(u.main.used / u.main.max * 100) + '%';
  return h('div', { class: 'use' }, h('div', { class: 'usehead' }, h('b', {}, 'Main AI'), h('span', {}, `${u.main.out ? '' : 'About '}${u.main.used} of ${u.main.max} used today`)), bar_,
    h('p', { class: 'mut' }, `${u.main.out ? u.backup.out ? 'Both limits are used up. The app reads by itself until ' : 'Used up. The backup AI is reading until ' : 'The main AI is reading. Resets at '}${resetText()}.`), h('p', { class: 'mut' }, `Backup AI: about ${u.backup.used} of ${u.backup.max} used.`),
    h('p', { class: 'mut' }, 'This is an estimate. It counts readings on this device only. ', h('a', { href: 'https://aistudio.google.com/rate-limit', target: '_blank', rel: 'noopener' }, 'See Google’s own count')));
}
function viewSettings() {
  const s = Data.status, closingBox = h('textarea', { rows: 2, value: me().closing ?? CLOSING }), signBox = h('textarea', { rows: 3, value: me().sign || '' });
  return [bar('Settings'), h('h2', {}, 'Google Drive'), h('p', { id: 'drive-state' }, driveState()),
    s.old ? btn('Do the update', () => go('update')) : btn('Sync now', () => Data.sync(), 'soft'), !s.old && s.calendar === false && btn('Set Up Google Calendar', () => go('update'), 'soft'), h('h2', {}, 'Google AI'), h('p', {}, aiKey ? 'Google’s free AI is connected.' : 'Connect Google’s free AI to read messages, screenshots and notes.'), aiKey && aiMeter(), btn(aiKey ? 'Change the key' : 'Connect it', () => go('ai'), 'soft'),
    h('h2', {}, 'End of your messages'), field('Closing line', closingBox), field('Your name, number and license', signBox), btn('Save', async () => { await Data.save({ id: 'me', kind: 'me', closing: closingBox.value.trim(), sign: signBox.value.trim() }); document.activeElement?.blur(); toast('Saved.'); }, 'soft'),
    h('h2', {}, 'This device'), btn('Copy code for another device', async () => { try { await navigator.clipboard.writeText(btoa(JSON.stringify({ ...link, ai: aiKey }))); toast('Copied. Keep this code private. It works like a password.'); } catch { toast('Copying was blocked on this device.'); } }, 'soft'),
    h('p', { class: 'mut', id: 'version' }, `Broker Butler, version ${VERSION}`), btn('Check for an Update', async () => { toast('Checking…'); if (!(await checkUpdate(true))) toast(navigator.onLine ? `You have the newest version, ${VERSION}.` : 'Connect to the internet first.'); }, 'soft'),
    btn('Disconnect this device', () => sheet(h('h2', {}, 'Disconnect this device?'), h('p', { class: 'mut' }, s.old || s.sync === 'error' || s.left ? 'Some things are not in Drive yet. They stay on this device, and go to Drive when you connect again.' : 'Everything stays in Drive.'), btn('Disconnect', async () => { closeSheet(); await Store.set('newKey', link.key); await Store.set('link', undefined); link = null; Data.connect(null); render(); }), btn('Cancel', closeSheet, 'plain')), 'plain')];
}
function viewUpdate() {
  const files = {}, copy = (name, file, fill) => { const b = btn('Copy the ' + name, async () => { try { await navigator.clipboard.writeText(files[file]); toast('Copied. Now paste it in the script.'); } catch { toast('Copying was blocked here.'); } }, 'soft', 'copy'); b.disabled = true;
    fetch('script/' + file, { cache: 'no-cache' }).then(r => r.ok ? r.text() : Promise.reject()).then(t => { files[file] = fill(t); b.disabled = false; }).catch(() => toast('The code did not load. Check your internet.')); return b; };
  const step = (t, ...k) => h('li', {}, h('b', {}, t), ...k), extra = 'If it will not save on a phone, delete the one extra } at the very end.';
  return [bar('Google Calendar Setup'), h('p', { class: 'mut' }, 'Do this once, in the same script you made before. It lets the app add your appointments to a calendar named Broker. It cannot see your other calendars, and your connection stays the same.'), h('ol', { class: 'steps' },
    step('Open Your Script', h('p', {}, 'Open the project you made for this app. On a phone, tick Desktop site in the Chrome menu.'), h('a', { class: 'button', href: 'https://script.google.com/home', target: '_blank', rel: 'noopener' }, 'Open Google Apps Script')),
    step('Replace the Code', h('p', {}, 'In Code.gs, select everything, delete it, and paste.'), copy('Code', 'Code.gs', t => t.replace('PASTE-KEY', link.key))),
    step('Replace the Settings', h('p', {}, 'In appsscript.json, do the same, then save with the disk icon. If you do not see that file, tap the gear on the left and tick Show "appsscript.json".'), copy('Settings', 'appsscript.json', t => JSON.stringify(JSON.parse(t))), h('p', { class: 'mut' }, extra)),
    step('Allow the Calendar', h('p', {}, 'Go back to Code.gs. At the top, pick connectCalendar and tap Run. Then tap Review permissions, choose your account, and allow. If Google says the app is not verified, tap Advanced, then Go to your project.')),
    step('Turn It On', h('p', {}, 'Choose Deploy, then Manage deployments. Tap the pencil. Under Version, pick New version, then tap Deploy. Do not make a new deployment.')),
    step('Check It', btn('Check Now', async e => { const b = e.currentTarget, s = Data.status; b.disabled = true; Data.renew(); await Data.sync(); b.disabled = false; const bad = s.sync === 'error' ? s.error : s.calError; toast(s.old || s.calendar === false ? 'Still the old version. Check step 5: New version.' : bad ? bad + '.' : 'Done. Your appointments now go to Google Calendar.'); if (!bad && !s.old && s.calendar) go('today'); })),
    step('See It on Your Phone', h('p', {}, 'In the Google Calendar app, open the menu and tick Broker. If it is not there, open Settings, tap Show more, then Broker, and turn on Sync.')))];
}
// Sends made-up messages to the real Google AI, with the key on this device, and compares the answers. The result holds no key and nothing of yours.
let testing = null;
async function viewTest() {
  if (typeof Samples === 'undefined') await new Promise((ok, no) => { const x = h('script', { src: 'samples.js' + (document.querySelector('script[src*="app.js"]').src.match(/\?.*/)?.[0] || '') }); x.onload = ok; x.onerror = () => no(new Error('No connection')); document.head.append(x); }).catch(() => {});
  if (typeof Samples === 'undefined') return [bar('Test the reading'), h('p', {}, 'Connect to the internet to open this.')];
  const SET = 10, saved = await Store.get('aitest') || {}, box = h('div', { role: 'status' }), left = () => Samples.LIST.filter(s => !saved[s.id]);
  const text = () => { const all = Object.entries(saved), n = r => all.filter(x => x[1].result === r).length; return [`${all.length} of ${Samples.LIST.length} messages tested. Right: ${n('right')}. Asked me to check: ${n('asked')}. Wrong without asking: ${n('wrong')}.`, ...all.map(([id, x]) => `${id} (${x.model}${x.why ? ', after ' + x.why : ''}): ${x.result}${x.miss.length ? '. ' + x.miss.join('; ') : ''}`)].join('\n'); };
  const draw = () => {
    const all = Object.values(saved), n = r => all.filter(x => x.result === r).length;
    box.replaceChildren(...[aiMeter(), all.length > 0 && h('div', {}, facts([['Tested', `${all.length} of ${Samples.LIST.length}`], ['Right', String(n('right'))], ['Asked you to check', String(n('asked'))], ['Wrong without asking', String(n('wrong'))]]), btn('Copy the result', async () => { try { await navigator.clipboard.writeText(text()); toast('Copied. Paste it to Claude in your project.'); } catch { toast('Copying was blocked here.'); } }, 'soft', 'copy')),
      testing && h('p', { class: 'mut' }, testing), left().length > 0 && !testing && btn(all.length ? `Test ${Math.min(SET, left().length)} more` : `Test ${SET} messages`, run), all.length > 0 && !testing && btn('Start over', async () => { for (const k in saved) delete saved[k]; await Store.set('aitest', saved); draw(); }, 'plain')].filter(Boolean));
  };
  const run = async () => {
    // A mix each time: every fourth message, so each round has Tagalog, Taglish and English.
    const todo = left(), some = todo.filter((_, i) => i % Math.max(1, Math.floor(todo.length / SET)) === 0).slice(0, SET); let i = 0;
    for (const s of some) {
      testing = `Reading message ${++i} of ${some.length}. Keep the app open. It takes about 3 minutes.`; draw();
      const began = Date.now(); try { const got = await AI.listing(s.t, aiKey), g = Samples.grade(s, Parse.merge(s.t, got)); saved[s.id] = { result: g.result, miss: g.miss, model: AI.model(), why: AI.trouble() }; await Store.set('aitest', saved); } catch (e) { testing = null; draw(); return toast(e.message + '. What was tested is kept. Try the rest later.'); }
      if (i < some.length) await new Promise(ok => setTimeout(ok, Math.max(0, (window.testPace ?? 13000) - (Date.now() - began))));
    }
    testing = null; draw(); toast('Done. Copy the result and paste it to Claude.');
  };
  draw();
  return [bar('Test the reading'), h('p', {}, 'This sends made-up messages in English, Tagalog and Taglish to Google AI, and checks the answers. Nothing of yours is sent, and your key stays on this phone.'), h('p', { class: 'mut' }, 'Ten messages use about half of the best free readings for one day.'), aiKey ? box : btn('Connect Google AI first', () => go('ai'))];
}
function viewAI() {
  const key = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', value: '' });
  return [bar('Google AI'), h('p', {}, 'Google’s free AI reads only when you tap. Look for the sparkle: it reads messages, chat screenshots, titles and lot plans. You need a free key once.'), h('p', { class: 'mut' }, 'Google may keep and review what you send on the free plan. The app sends your note, the names of your people, and your listings’ types, street names, places, sizes and prices. It does not send house numbers, phone numbers, addresses from your records, or your property photos. It does send the messages you paste and chat screenshots as they are, with any names, numbers and addresses in them, the titles and lot plans you ask it to read, and the steps, dates and things to settle of a deal when it reads your update. The names of that deal’s buyer and seller are taken out first. A deal’s PDF or photo is sent as it is, with the names and numbers in it, only when you ask it to read that file.'),
    h('ol', { class: 'steps' }, h('li', {}, h('b', {}, 'Get a Key'), h('p', {}, 'Sign in and accept the terms. If a key is already there, copy it. If not, tap Create API key, then copy it.'), h('a', { class: 'button', href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener' }, 'Open Google AI Studio')), h('li', {}, h('b', {}, 'Paste It Here'), key,
      btn('Save the key', async () => { const k = key.value.trim(); if (!/^[\w.-]{20,500}$/.test(k)) return toast('That does not look like a full key.'); aiKey = k; await Store.set('ai', k); toast('Saved.'); go(draft?.seen ? 'add' : 'aitest'); }))), aiKey && btn('Test how well it reads', () => go('aitest'), 'soft'), aiKey && btn('Remove the key', async () => { aiKey = ''; await Store.set('ai', undefined); toast('Removed.'); render(); }, 'plain')];
}

// Brings records saved by earlier versions up to date. Each step takes the record as it is and returns what changes.
const UPGRADES = [
  [l => l.gross, o => ({ gross: undefined, basis: o.basis || 'gross' })],
  [l => l.carsNote, o => ({ carsNote: undefined, other: [o.other, o.carsNote].filter(Boolean).join('. ') })],
  // Moves listings saved by the first version into the separate address fields, and adds what that version missed.
  [l => !l.v, l => {
    const got = l.raw ? Parse.listing(l.raw) : {}, at = Parse.split(l.address), place = l.area ? { [Parse.isVillage(l.area) ? 'village' : 'brgy']: l.area } : {};
    const known = [place.village, place.brgy, l.city].filter(Boolean).map(Parse.flat);
    at.address = at.address.split(',').filter((x, i) => !i || !known.includes(Parse.flat(x).replace(/^(brgy|barangay) | city$/g, ''))).join(',').trim();
    // The first version guessed "House and lot" when the message did not say.
    const guessed = l.raw && l.type === 'House and lot' && !got.type;
    return { v: 2, area: undefined, corner: undefined, ...place, ...(guessed ? { type: undefined } : {}), unit: l.unit || at.unit, address: at.address || got.address, tenants: l.tenants || got.tenants, nego: l.nego || got.nego };
  }],
  // Lots got a classification, and houses their gate or compound. A commercial listing becomes a lot only if its words say it is land and nothing about a building was filled in.
  [l => l.v === 2, l => {
    const got = Parse.listing([l.raw, l.other, l.zoning && 'Zoning: ' + l.zoning].filter(Boolean).join('\n')), land = got.type === 'Lot' && got.class, built = ['floor', 'beds', 'baths', 'powder', 'maid', 'cars', 'floors', 'building', 'level', 'furnish'].some(k => l[k]);
    const type = l.type === 'Commercial' && land && !built ? 'Lot' : l.type, gate = l.gate || (['House and lot', 'Townhouse'].includes(type) ? got.gate : undefined), guard = l.guard || (['House and lot', 'Townhouse'].includes(type) ? got.guard : undefined);
    return { v: 3, type, class: l.class || (type === 'Lot' && land) || undefined, gate, guard, other: (gate || guard) && l.other ? l.other.split(/(?<=\D)\.\s+/).filter(x => !Parse.onlyGate(x)).join('. ') || undefined : l.other };
  }],
  // Takes repeats and chat lines out of the details and notes of listings saved before. Anything not copied from the message stays, and the message itself is kept.
  [l => l.v === 3, o => {
    if (!o.raw) return { v: 4 };
    const raw = Parse.flat(o.raw), now = Parse.neat({ ...o }), keep = k => { const own = Parse.cutUp(o[k]).filter(x => !raw.includes(Parse.flat(x))), left = Parse.cutUp(now[k]); return [...left, ...own.filter(x => !left.some(y => Parse.flat(y) === Parse.flat(x)))].join('. ') || undefined; };
    return { v: 5, other: keep('other'), remarks: keep('remarks'), taxes: now.taxes };
  }],
  // Saved details that lost their subject, such as "Can be transformed to 4 cars".
  [l => l.v === 4, o => ({ v: 5, ...(o.other ? { other: Parse.clear(o.other, o) } : {}) })],
  // The house number gets its own field, only the first number of the street moves.
  [l => l.v === 5, o => { const n = Parse.stored(o); return { v: 6, house: n.house, address: n.address || undefined }; }],
  // A lot with an old house on it is a House & Lot now, sold at lot value.
  [l => l.v === 6, o => { const n = Parse.resettle(o); return { v: 7, structure: undefined, type: n.type, class: n.class, landOnly: n.landOnly, other: n.other, condition: n.condition, remarks: n.remarks }; }],
  // Occupancy, condition, facing, shape and zoning are picked from a list now. Words that do not fit move to the private notes.
  [l => l.v === 7, o => { const n = Parse.picked(o); return { v: 8, ...Object.fromEntries([...Object.keys(Parse.PICKS), 'until', 'age', 'remarks'].map(k => [k, n[k]])) }; }],
];
function upgrade(l) { let out = null; for (const [when, step] of UPGRADES) { const now = { ...l, ...out }; if (when(now)) out = { ...out, ...step(now) }; } return out; }
function closable(t) {
  if (t.done) return null;
  // A question list closes by itself once everything important is known.
  if (t.ask) { const l = Data.get(t.listing); if (l && !mustAsk(l)) return { done: Date.now(), closed: true }; }
  // A reminder to complete someone's details closes once there is a number.
  if (t.fill && (t.people ? !folks(t).length : Data.get(t.person)?.phone)) return { done: Date.now() };
  return null;
}
// Everything that needs a change is saved together, once. Without this, each save would start the next one.
let tidying = false, tidyNext = false;
async function tidy() {
  if (tidying) { tidyNext = true; return; }
  const old = Data.list('listing').filter(l => UPGRADES.some(([when]) => when(l))), ids = (old.length ? old : Data.list('task').filter(closable)).map(r => r.id); if (!ids.length) return;
  tidying = true; tidyNext = false; let ok = false;
  try { await Data.change(ids, old.length ? upgrade : closable); ok = true; } catch {} finally { tidying = false; }
  if (ok && tidyNext) tidy();
}
// ---- routing ----
let dropFiles = null, turn = 0, shown = '';
const VIEWS = { ap: [viewAppt, 1], aitest: [viewTest], ask: [viewAsk], deals: [viewDeals, 1], deal: [viewDeal, 1], dealx: [viewDealPage, 1], dealnew: [viewNewDeal], today: [viewToday, 1], listings: [viewListings, 1], l: [viewListing, 1], add: [viewAdd], edit: [async id => { const l = Data.get(id); return l ? form(id, { ...l }, []) : viewListing(id); }], send: [viewSend], buyers: [viewPeople, 1], kit: [viewKit, 1], p: [viewPerson, 1], pe: [viewEditPerson], note: [viewToday, 1], settings: [viewSettings], update: [viewUpdate], ai: [viewAI] };
// Puts the new parts in place without touching the ones that are already there, so the photo row and the note box never jump.
function place(kids) {
  const keep = new Set(kids); for (const c of [...main.childNodes]) if (!keep.has(c)) c.remove();
  let at = main.firstChild; for (const k of kids) if (k === at) at = at.nextSibling; else main.insertBefore(k, at);
}
const print = kids => kids.map(k => k.outerHTML.replace(/ src="[^"]*"/g, '') + [k, ...k.querySelectorAll('input,select,textarea')].map(x => x.type === 'checkbox' ? x.checked : x.value ?? '').join('|')).join('');
let printed = '';
async function render(quiet) {
  const my = ++turn, hash = location.hash.slice(1) || 'today', i = hash.indexOf('-'), name = i < 0 ? hash : hash.slice(0, i), route = VIEWS[name] ? name : 'today';
  suggest.hide(); dropFiles = null; shownForm = null; leave = null; live = link && VIEWS[route][1] ? route : null;
  if (route !== 'listings') picked = null;
  const kids = link ? await VIEWS[route][0](i < 0 ? '' : hash.slice(i + 1)) : viewConnect();
  if (my !== turn) return;
  const y = scrollY, same = shown === hash, was = main.querySelector('.strip'), x = was?.scrollLeft, all = kids.flat(9).filter(Boolean), now = print(all), open = same ? [...main.querySelectorAll('details')].map(d => d.open) : []; shown = hash;
  // A save or a sync in the background that changes nothing you can see leaves the screen alone.
  if (quiet && same && now === printed) return badge(); printed = now;
  if (route !== 'add') document.body.removeAttribute('data-solo'); place(all); [...main.querySelectorAll('details')].forEach((d, i) => { if (open[i]) d.open = true; }); main.className = link ? route : 'connect'; frame(route); badge(); scrollTo(0, same ? y : 0);
  const strip = main.querySelector('.strip'); if (strip && !(same && strip === was)) strip.scrollLeft = same && x || 0;
}
let soon = 0, touching = false, moved = 0, touched = 0;
// Nothing is redrawn under your finger, or while a list or the photos are still moving.
for (const [t, on] of [['touchstart', true], ['touchend', false], ['touchcancel', false]]) addEventListener(t, () => { touching = on; touched = Date.now(); }, { passive: true, capture: true });
addEventListener('scroll', () => { moved = Date.now(); }, { passive: true, capture: true }); addEventListener('pointerdown', () => { touched = Date.now(); }, { capture: true });
// ---- updates ----
// Looks for a new version when the app is opened or comes back to the front. If you have not started anything, it updates by itself. Otherwise a bar on top offers it.
let checking = null, newest = 0;
function reloadApp() { sessionStorage.setItem('back', JSON.stringify({ hash: shown, y: scrollY, x: main.querySelector('.strip')?.scrollLeft || 0, from: VERSION, to: newest })); location.reload(); }
function checkUpdate(byHand) {
  return checking ||= (async () => {
    const began = Date.now(); try {
      const page = await (await fetch('./index.html?now=' + began, { cache: 'no-store' })).text(), n = Number(page.match(/app\.js\?v=(\d+)/)?.[1] || 0); if (!(n > VERSION)) return false;
      // The whole new version is saved on the device first, so old and new parts never mix.
      const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update().catch(() => {}); const w = reg?.installing || reg?.waiting;
      if (w && w.state !== 'activated') await Promise.race([new Promise(ok => w.addEventListener('statechange', () => { if (['activated', 'redundant'].includes(w.state)) ok(); })), new Promise(ok => setTimeout(ok, 20000))]);
      newest = n; const tried = sessionStorage.getItem('tried') === String(n), calm = live && !$('sheet').open && !noteText.trim() && !picked && !document.hidden && touched < began;
      if (byHand || (calm && !tried)) { sessionStorage.setItem('tried', n); reloadApp(); } else badge(); return true;
    } catch { return false; } finally { checking = null; }
  })();
}
setInterval(() => { if (!document.hidden && ready) checkUpdate(); }, 15 * 60000);
Data.onChange(() => { tidy(); badge(); if (shown === 'settings') $('drive-state')?.replaceChildren(driveState()); if (!live || document.activeElement?.matches('input,textarea') || picked) return; clearTimeout(soon); const later = () => { if (!live || picked || document.activeElement?.matches('input,textarea')) return; if (touching || Date.now() - moved < 500) { soon = setTimeout(later, 300); return; } render(true); }; soon = setTimeout(later, 60); });
let ready = false; // The first screen is drawn once, after everything is loaded.
addEventListener('hashchange', () => { if (!ready) return; if ($('sheet').open) closeSheet();
  // An older message does not cover the buttons on top of a form.
  if (/^#(?:edit|add|send|ask|pe)\b/.test(location.hash) && touched > toastAt) $('toast').className = '';
  if (/^#add\b/.test(location.hash) && /^add\b/.test(shown || '') && shownForm?.step) { shown = location.hash.slice(1); return shownForm.step(shown.slice(4)); }
  if (leave && location.hash !== leave.hash && leave.dirty()) { history.pushState(null, '', leave.hash); return leave.ask(); }
  render(); });
addEventListener('beforeunload', e => { if (leave?.dirty()) e.preventDefault(); });
for (const t of ['dragover', 'drop']) addEventListener(t, e => { e.preventDefault(); if (t === 'drop' && link && e.dataTransfer.files.length) { const f = [...e.dataTransfer.files]; if (dropFiles) dropFiles(f); else { go('add'); setTimeout(() => dropFiles?.(f), 300); } } });
// While the keyboard is up, the tabs step aside. The message box sits right above the keys, and leaves too while another field is typed in.
const view = window.visualViewport, tallest = {};
function keyboard() {
  const w = Math.round(innerWidth), tall = view ? view.height * view.scale : innerHeight; tallest[w] = Math.max(tallest[w] || 0, tall);
  const up = matchMedia('(pointer: coarse)').matches && tallest[w] - tall > 140, at = document.activeElement, rose = up && !document.body.classList.contains('typing');
  document.body.classList.toggle('typing', up); document.body.classList.toggle('field-on', up && !!at?.matches('input:not([type=checkbox]):not([type=file]),textarea,select') && !at.closest('.dock'));
  if (rose && at?.closest('.grouped') && at.getBoundingClientRect().bottom > tall - 8) at.scrollIntoView({ block: 'center' });
  // Safari lays the keyboard over the page instead of making the page shorter.
  document.body.style.setProperty('--keys', (up && view ? Math.max(0, Math.round(innerHeight - view.height - view.offsetTop)) : 0) + 'px');
}
for (const t of ['resize', 'scroll']) view?.addEventListener(t, keyboard); addEventListener('resize', keyboard); for (const t of ['focusin', 'focusout']) addEventListener(t, () => setTimeout(keyboard, 0)); keyboard();
let day = inDays(0);
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (day !== inDays(0)) { day = inDays(0); render(); } if (link) Data.sync(); checkUpdate(); });
addEventListener('online', () => link && Data.sync());

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  link = await Store.get('link') || null; aiKey = await Store.get('ai') || ''; aiPick = await Store.get('aipick') || ''; notePick = await Store.get('notepick') || ''; await AI.loadUse();
  try { draftWas = await Store.get('draft') || ''; draft = draftWas ? JSON.parse(draftWas) : null; } catch { draft = null; }
  await Data.start(link);
  // Pictures from an edit that was never saved.
  for (const p of await Store.photos()) if (p.edit && !p.listing && Date.now() - p.at > DAY) await Store.removePhoto(p.id);
  const q = new URLSearchParams(location.search), missed = q.get('missed');
  if (q.has('shared') || missed) history.replaceState(null, '', './#add'); else if (!location.hash) history.replaceState(null, '', './#today');
  if (link && q.has('shared') && begun(draft)) { const pics = (await Store.photos()).filter(p => !p.listing && !p.edit); if (pics.some(p => !draft.pics?.includes(p.id))) await oldDraft(pics); }
  ready = true; tidy(); await render();
  if (missed) toast('Some shared photos did not arrive. Please share them again.');
  let was = null; try { was = JSON.parse(sessionStorage.getItem('back')); sessionStorage.removeItem('back'); } catch {}
  if (was?.hash === shown) { scrollTo(0, was.y); const s = main.querySelector('.strip'); if (s) s.scrollLeft = was.x; }
  if (was && VERSION > was.from) toast(`Updated to version ${VERSION}.`);
  checkUpdate(); navigator.storage?.persist?.();
})();
