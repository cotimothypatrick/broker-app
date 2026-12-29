// Reads a messy listing message without sending it anywhere.
const Parse = (() => {
  const AREAS = ['Addition Hills', 'Little Baguio', 'North Greenhills', 'Northeast Greenhills', 'West Greenhills', 'East Greenhills', 'Greenhills', 'Wack Wack', 'Corazon de Jesus', 'Balong-Bato', 'Santa Lucia', 'San Perfecto', 'Pasadeña', 'Maytunas', 'Ermitaño', 'Kabayanan', 'Salapan', 'Isabelita', 'Progreso', 'Rivera', 'Tibagan', 'West Crame', 'St. Joseph', 'Onse', 'Batis', 'Highway Hills', 'Plainview', 'Barangka', 'Hulo', 'Mauway', 'Malamig', 'New Zañiga', 'Old Zañiga', 'Pag-asa', 'Vergara', 'Hagdang Bato', 'Buayang Bato', 'Namayan', 'Mabini-J. Rizal', 'New Manila', 'Valle Verde', 'Corinthian Gardens', 'Dasmariñas Village', 'Forbes Park', 'San Lorenzo', 'Bel-Air', 'Magallanes', 'Ayala Alabang', 'BGC', 'Rockwell', 'Ortigas'];
  const CITIES = [['San Juan', /san\s*juan|\bsjc\b/i], ['Mandaluyong', /mandaluyong|\bmanda\b/i], ['Quezon City', /quezon\s*city|\bq\.?c\.?\b/i], ['Makati', /makati/i], ['Pasig', /pasig/i], ['Taguig', /taguig|\bbgc\b/i], ['Manila', /(?<!metro |new )manila/i], ['Marikina', /marikina/i], ['Parañaque', /para[nñ]aque/i], ['Muntinlupa', /muntinlupa|alabang/i], ['Las Piñas', /las\s*pi[nñ]as/i], ['Pasay', /pasay/i]];
  const flat = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9&]/g, ' ').replace(/\s+/g, ' ').trim();
  const num = s => Number(String(s).replace(/,/g, ''));
  const N = '(\\d[\\d,]*(?:\\.\\d+)?)', SQM = '(?:\\s*(?:sq\\.?\\s*m(?:trs?|eters?)?\\b\\.?|sqms?\\b|m2\\b|m²|square meters?))';

  function money(t) {
    const each = t.match(new RegExp(`(?:₱|php|p)?\\s*${N}\\s*(k|thousand)?\\s*(?:/|per)\\s*(?:sq\\.?\\s*m|sqm|m2)`, 'i'));
    const rest = each ? t.replace(each[0], ' ') : t;
    const U = '\\s*(m|mm|mil|million|millions)?\\b(?!²|2)';
    const tries = [
      new RegExp(`(?:₱|php\\.?|\\bp)[ \\t]*${N}${U}`, 'i'),
      new RegExp(`(?:price|asking|ask|sp|selling)[^\\d\\n]{0,15}${N}${U}`, 'i'),
      /\b(\d{1,3}(?:,\d{3}){2,})\b/,
      new RegExp(`${N}\\s*(m|mm|mil|million|millions)\\b(?!²|2)(?!\\s*(?:wide|front|x\\b|by\\b|deep))`, 'i'),
    ];
    for (const re of tries) { const m = rest.match(re); if (m) { let v = num(m[1]); if (m[2] || v < 1000) v *= 1e6; if (v >= 1e5) return { price: Math.round(v) }; } }
    return each ? { each: num(each[1]) * (each[2] ? 1000 : 1) } : {};
  }
  function pick(t, list) { for (const re of list) { const m = t.match(re); if (m) { const v = num(m[1]); if (v > 0) return v; } } }

  function listing(raw) {
    const t = raw.replace(/\u00a0/g, ' ').replace(/[*_~]/g, ''), o = {};
    o.lot = pick(t, [new RegExp(`(?:\\blot[ \\t]*(?:area|size)?|\\bla\\b|land[ \\t]*area)[ \\t]*[:=\\-–]?[ \\t]*(?:is )?${N}(?!\\s*(?:m|mil|million|k)\\b)`, 'i'), new RegExp(`${N}${SQM}[ \\t]*(?:lot|land)`, 'i')]);
    o.floor = pick(t, [new RegExp(`(?:(?<!(?:st|nd|rd|th)[ \\t]*)floor[ \\t]*(?:area|size)?|\\bf\\.?[al]\\b\\.?|\\bgfa\\b)[ \\t]*[:=\\-–]?[ \\t]*${N}`, 'i'), new RegExp(`${N}${SQM}[ \\t]*(?:floor|fa\\b)`, 'i')]);
    o.beds = pick(t, [/(\d+)\s*(?:\+\s*1\s*)?(?:br\b|bed)/i, /(?:br|bedrooms?)\s*[:=\-–]\s*(\d+)/i]);
    o.baths = pick(t, [/(\d+(?:\.5)?)\s*(?:tb\b|t\s*&\s*b|t\/b|bath|cr\b|toilet)/i, /(?:t\s*&\s*b|t\/b|toilets?(?:\s*(?:&|and)\s*bath)?|bath(?:room)?s?)\s*[:=\-–]\s*(\d+(?:\.5)?)/i]);
    o.cars = pick(t, [/(\d+)\s*[- ]?(?:cars?\b|parking|carport|garage|slots?)/i, /(?:parking|garage|carport|car\s*garage)\s*[:=\-–]?\s*(\d+)/i]);
    o.front = pick(t, [/(\d+(?:\.\d+)?)\s*(?:m|meters?|mtrs?)?\s*(?:wide\s*)?front(?:age)?/i, /front(?:age)?\s*[:=\-–]?\s*(?:of\s*)?(\d+(?:\.\d+)?)/i]);
    const face = t.match(/(?:facing|orientation\s*[:=\-–]?)\s*((?:north|south)?\s*-?\s*(?:east|west)|north|south)\b/i);
    if (face) o.facing = face[1].toLowerCase().replace(/\s*-?\s*(east|west)$/, (m, d, i) => (i ? '' : '') + d).replace(/^./, c => c.toUpperCase());
    const T = [['Townhouse', /town\s*house|\bth\b/i], ['Condo', /condo|penthouse|\bstudio unit\b/i], ['Commercial', /commercial|building|warehouse|office/i], ['House and lot', /h\s*(?:&|and|\/|n)\s*l\b|house|duplex|bungalow|villa/i], ['Lot', /\blot\b|vacant|land/i]];
    o.type = (T.find(([, re]) => re.test(t)) || [])[0];
    if (o.type === 'Commercial' && /\blot\b/i.test(t) && !/building|warehouse|office/i.test(t)) o.type = 'Lot';
    if ((o.beds || o.floor) && (!o.type || o.type === 'Lot')) o.type = 'House and lot';
    const f = ' ' + flat(t) + ' ';
    o.area = AREAS.find(a => f.includes(' ' + flat(a) + ' '));
    o.city = (CITIES.find(([, re]) => re.test(t)) || [])[0];
    if (!o.lot) { const m = t.match(new RegExp(N + SQM, 'i')); if (m && !(o.floor && num(m[1]) === o.floor)) { if (o.type === 'Condo') o.floor ??= num(m[1]); else o.lot = num(m[1]); } }
    const p = money(t.replace(/(?:assoc\w*|condo|monthly)?\s*dues\D{0,15}\d[\d,]*\s*k?/ig, ' '));
    if (p.price) o.price = p.price; else if (p.each && o.lot) { o.price = Math.round(p.each * o.lot); o.priceNote = '₱' + p.each.toLocaleString('en-US') + ' per sqm'; }
    if (/\bnego/i.test(t)) o.nego = true;
    const ad = t.match(/(?:#\s*)?\b\d{1,4}[A-Z]?[ \t]+(?!sq|m\b|br|car|bed|floor|lot)(?:[A-Z][\w.'ñÑ]*[ \t]+){1,3}(?:st|street|ave|avenue|rd|road|drive|dr|lane|ln|blvd|ext)\b\.?/i);
    if (ad) o.address = ad[0].trim();
    if (/\bcorner\b/i.test(t)) o.shape = 'Corner';
    const count = re => { const m = t.match(re); return m ? Number(m[1]) || 1 : undefined; };
    o.powder = count(/(?:(\d+)\s*)?powder/i);
    o.maid = count(/(?:(\d+)\s*)?(?:maid|helper)/i);
    const st = t.match(/\b(\d|two|three|four)[- ]*(?:storey|story|stories|storeys)\b/i);
    if (st) o.floors = Number(st[1]) || { two: 2, three: 3, four: 4 }[st[1].toLowerCase()];
    const fu = t.match(/\b(?:(fully|semi|un)[- ]*furnished|bare\b)/i);
    if (fu) o.furnish = { fully: 'Fully furnished', semi: 'Semi-furnished', un: 'Unfurnished' }[(fu[1] || '').toLowerCase()] || 'Bare';
    const co = t.match(/\b(?:brand[- ]*new|(?:newly|fully)[- ]*renovated|pre[- ]?owned|\d+[- ]*(?:years?|yrs?)[- ]*old)\b/i);
    if (co) o.condition = co[0].toLowerCase().replace(/^./, c => c.toUpperCase());
    const lv = t.match(/\b(\d{1,2})(?:st|nd|rd|th)\s*(?:floor|flr)\b/i);
    if (lv && o.type === 'Condo') o.level = lv[0].toLowerCase().replace('flr', 'floor');
    const du = t.match(/(?:assoc\w*|condo|monthly)?\s*dues\D{0,15}(\d[\d,]*)\s*(k)?/i);
    if (du) o.dues = num(du[1]) * (du[2] ? 1000 : 1);
    if (/clean\s*title/i.test(t)) o.titleNote = 'Clean title';
    const pin = t.match(/https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)\S+/i);
    if (pin) o.pin = pin[0];
    if (/direct\s*(?:to\s*)?(?:the\s*)?owner/i.test(t)) o.source = 'Direct to owner';
    for (const k in o) if (o[k] === undefined) delete o[k];
    return o;
  }

  const near = (a, b, k) => a && b && Math.abs(a - b) <= Math.max(a, b) * k;
  // Says why it may be the same property, or returns nothing.
  function same(a, b) {
    if (a.address && b.address && flat(a.address).replace(/\bstreet\b/, 'st') === flat(b.address).replace(/\bstreet\b/, 'st')) return 'Same address';
    const place = a.area && b.area ? flat(a.area) === flat(b.area) : a.city && b.city && flat(a.city) === flat(b.city);
    if (!place) return;
    if (a.city && b.city && flat(a.city) !== flat(b.city)) return;
    if (near(a.lot, b.lot, .02) && (!a.price || !b.price || near(a.price, b.price, .15))) return 'Same area and lot size' + (near(a.price, b.price, .01) ? ', same price' : '');
    if (!a.lot && !b.lot && near(a.floor, b.floor, .02) && near(a.price, b.price, .1)) return 'Same area, floor size and price';
  }

  function fits(want, l) {
    if ((l.status || 'active') !== 'active') return false;
    const any = want.types?.length || want.areas || want.max || want.minLot || want.maxLot;
    if (!any) return false;
    if (want.types?.length && !want.types.includes(l.type)) return false;
    if (want.areas) { const here = flat([l.area, l.city, l.address].filter(Boolean).join(' ')); if (!want.areas.split(/,| or |\//).some(a => flat(a) && here.includes(flat(a)))) return false; }
    if (want.max && l.price && l.price > want.max) return false;
    if (want.minLot && (l.lot || 0) < want.minLot) return false;
    if (want.maxLot && l.lot > want.maxLot) return false;
    return true;
  }
  const amount = s => { s = String(s || '').trim(); if (!s) return; const m = s.replace(/[₱,\s]|php/gi, '').match(/^(\d+(?:\.\d+)?)(k|m|mil|million)?$/i); if (!m) return; let v = Number(m[1]); if (m[2]) v *= /k/i.test(m[2]) ? 1e3 : 1e6; else if (v < 1000) v *= 1e6; return Math.round(v); };
  return { listing, same, fits, amount, flat };
})();
if (typeof module !== 'undefined') module.exports = Parse;
