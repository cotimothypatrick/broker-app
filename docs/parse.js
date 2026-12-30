// Reads a messy listing message without sending it anywhere.
const Parse = (() => {
  const place = typeof require === 'function' ? require('./places.js') : Places, flat = place.flat;
  const BRGYS = ['Addition Hills', 'Little Baguio', 'Greenhills', 'Wack-Wack Greenhills', 'Corazon de Jesus', 'Balong-Bato', 'Santa Lucia', 'San Perfecto', 'Pasadeña', 'Maytunas', 'Ermitaño', 'Kabayanan', 'Salapan', 'Isabelita', 'Progreso', 'Rivera', 'Tibagan', 'West Crame', 'St. Joseph', 'Onse', 'Batis', 'Highway Hills', 'Plainview', 'Barangka', 'Hulo', 'Mauway', 'Malamig', 'New Zañiga', 'Old Zañiga', 'Pag-asa', 'Vergara', 'Hagdang Bato', 'Buayang Bato', 'Namayan', 'Mabini-J. Rizal', 'Kapitolyo', 'Oranbo', 'Bagong Ilog', 'Ugong Norte', 'Ugong', 'Loyola Heights', 'Matandang Balara', 'Batasan Hills'];
  const isVillage = a => !!place.find(a, true) || /village|subd/i.test(a);
  const CITIES = [['San Juan', /san\s*juan|\bsjc\b/i], ['Mandaluyong', /mandaluyong|\bmanda\b/i], ['Quezon City', /quezon\s*city|\bq\.?c\.?\b/i], ['Makati', /makati/i], ['Pasig', /pasig/i], ['Taguig', /taguig/i], ['Manila', /(?<!metro |new )manila/i], ['Marikina', /marikina/i], ['Parañaque', /para[nñ]aque/i], ['Muntinlupa', /muntinlupa/i], ['Las Piñas', /las\s*pi[nñ]as/i], ['Pasay', /pasay/i]];
  const num = s => Number(String(s).replace(/,/g, ''));
  const N = '(\\d[\\d,]*(?:\\.\\d+)?)', SQM = '(?:\\s*(?:sq\\.?\\s*m(?:trs?|eters?)?\\b\\.?|sqms?\\b|m2\\b|m²|square meters?))';

  function money(t) {
    // "Price includes 3% commission" is not a price.
    t = t.replace(/\d+(?:\.\d+)?\s*%/g, ' ');
    const each = t.match(new RegExp(`(?:₱|php|p)?\\s*${N}\\s*(k|thousand)?\\s*(?:(?:/|per)\\s*(?:sq\\.?\\s*m|sqm|m2)|psm\\b)`, 'i'));
    const per = each ? { each: num(each[1]) * (each[2] ? 1000 : 1) } : {}, rest = each ? t.replace(each[0], ' ') : t;
    const U = '\\s*(m|mm|mil|million|millions)?\\b(?!²|2)';
    const tries = [
      new RegExp(`(?:₱|php\\.?|\\bp)[ \\t]*${N}${U}`, 'i'),
      new RegExp(`(?:price|asking|ask|sp|selling)[^\\d\\n]{0,15}${N}${U}`, 'i'),
      /\b(\d{1,3}(?:,\d{3}){2,})\b/,
      new RegExp(`${N}\\s*(m|mm|mil|million|millions)\\b(?!²|2)(?!\\s*(?:wide|front|x\\b|by\\b|deep))`, 'i'),
    ];
    for (const re of tries) { const m = rest.match(re); if (m) { let v = num(m[1]); if (m[2] || v < 1000) v *= 1e6; if (v >= 1e5) return { price: Math.round(v), ...per }; } }
    return per;
  }
  function pick(t, list) { for (const re of list) { const m = t.match(re); if (m) { const v = num(m[1]); if (v > 0) return v; } } }

  // "929-D Sample St" and "Unit D, 929 Sample St" are the same place.
  function split(address = '') {
    let m = address.match(/^\s*unit\s*#?\s*([\w-]+)\s*,?\s+(?=\S)(.*)$/i);
    if (m) return { unit: 'Unit ' + m[1].toUpperCase(), address: m[2].trim() };
    m = address.match(/^\s*(#?\d{1,5})\s*-\s*([A-Z])\b\s*(.*)$/i);
    return m ? { unit: 'Unit ' + m[2].toUpperCase(), address: (m[1] + ' ' + m[3]).trim() } : { address: address.trim() };
  }
  const STREET = '(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|extension|ext)\\b\\.?';

  // "Block 4, Lot 15" says where a lot is, not how big it is.
  const NO = '\\.?\\s*(?:no\\.?|#)?\\s*(\\d{1,3}(?:-?[a-z])?)\\b(?!\\s*(?:sq|m2|m²|[,.]\\d))', BLOCK = new RegExp(`\\b(?:block|blk|b)${NO}\\s*[,/&-]?\\s*(?:and\\s+)?(?:lot|l)${NO}|\\b(?:lot|l)${NO}\\s*[,/&-]?\\s*(?:and\\s+)?(?:block|blk|b)${NO}`, 'i');
  const blockOf = s => { const m = (s || '').match(BLOCK); return m ? `Block ${(m[1] || m[4]).toUpperCase()}, Lot ${(m[2] || m[3]).toUpperCase()}` : ''; };
  // A street without a house number, at the start of a line or after a comma.
  // Broker's fee, commission, broker's commission, comm, professional fee and PF are all the same thing.
  const FEE = "(?:(?:brokers?|agents?|brokerage)['’]?s?['’]? |professional )?(?:commissions?|comms?|comm\\.)|(?:brokers?|agents?|brokerage)['’]?s?['’]? (?:professional )?(?:fees?|share|pf)|professional fees?|p\\.?f\\b", HASFEE = new RegExp(`\\b(?:${FEE})`, 'i'), PCT = /(\d+(?:\.\d+)?(?:\s*(?:-|to)\s*\d+(?:\.\d+)?)?)\s*(?:%|percent\b|pct\b)/i;
  const CLASSES = ['Residential', 'Commercial', 'Industrial', 'Agricultural'], GATES = ['Own Gate', 'Inside a Compound', 'Inside a Compound, Own Gate'], GUARDS = ['With Guard', 'No Guard'];
  const CLASS = 'residential|commercial|industrial|agricultur(?:al|e)|agri|farm ?(?:land|lot)s?|rice ?(?:land|field)s?', classOf = x => ({ r: /^ri/i.test(x) ? 'Agricultural' : 'Residential', c: 'Commercial', i: 'Industrial', a: 'Agricultural', f: 'Agricultural' })[x[0].toLowerCase()];
  const LAND = /\b(residential|commercial|industrial|agricultural|agri|farm|rice)[ \t]+(?:(?:vacant|corner|prime|titled|raw)[ \t]+)*(?:lots?|lands?)\b(?!\s*(?:area|size))/i;
  // What it is only near to says nothing about the property itself.
  const NEAR = /\b(?:near|beside|behind|across|walking distance (?:to|from)|minutes? (?:to|from)|close to)\b[^,\n]*/gi;
  const GUARD = /\b(?:(?:with|has|have|no|without|there is)[ \t]+)?(?:(?:a|security|roving)[ \t]+)*(?:un)?guard(?:s|ed|[ \t]?house)?\b/gi;
  const OWN = /\b(?:(?:its|their|with|has)[ \t]+)?(?:own|private|separate|individual|exclusive)[ \t]+(?:(?:main|pedestrian|car|entrance)[ \t]+)*gates?\b|\bth-?g\b|\bgates?[ \t]+of[ \t]+its[ \t]+own\b/gi, INSIDE = /\bth-?c\b|\b(?:gated[ \t]+)?compound\b(?![ \t]+(?:interest|street|st|road|rd)\b)|\b(?:shared|common)[ \t]+gates?\b/gi;
  const LEAD = /^(?:(?:house(?: ?(?:and|&) ?lot)?|h&l|lots?|vacant|townhouse|condo|property|for sale|fs|rush|brand new|new|old|corner|location|address|located|situated|along|at|in|on|of|the|prime|modern|commercial|building|residential)\b[\s:,-]*)+/i;
  function streetIn(t) {
    for (const part of t.split(/[,;\n•|()]+/)) {
      const m = part.trim().replace(LEAD, '').match(new RegExp("^(?:(?:\\d{1,3}(?:st|nd|rd|th)|[a-zñ][\\w.'’ñ-]*)[ \\t]+){1,4}?" + STREET, 'i'));
      if (m && /^[A-ZÑ\d]/.test(m[0]) && !/\b(?:wide|main|access|private|concrete|cemented|right|way|test|long|short|quiet)\b/i.test(m[0])) return m[0];
    }
  }

  // ---- Who pays which taxes and fees ----
  // Only what the message says. Lines nobody mentioned stay empty.
  const EJS = /\bejs\b|\bextra[- ]?judicial|\bestate tax|\bsettlement of (?:the )?estate|\bestate settlement/i, EJ = '(?:ejs|extra[- ]?judicial(?: settlement)?(?: of (?:the )?estate)?)(?:(?: |-)(?:and|&|related|processing|fees?|expenses?|costs?|taxes|process|publication))*';
  const ITEMS = [['ejsAll', `(?:all|any|everything|whole|entire)\\b[^,;.\\n]{0,40}?\\b${EJ}`], ['estate', 'estate tax(?:es)?'], ['ejsFees', EJ], ['moving', "(?:all |any )?(?:the )?(?:fees|costs|expenses)[^,;.\\n]{0,24}\\btransfer(?: of (?:the )?title)?|(?:title transfer|transfer of (?:the )?title) (?:fees|costs|expenses)|transfer (?:costs|expenses)"], ['vat', "(?:12% )?(?:vat|value[- ]added(?: tax)?)"], ['sellerTax', "cgt|capital gains?(?: tax(?:es)?)?|c[/ ]?ewt|cwt|ewt|(?:creditable |expanded )*withholding(?: tax(?:es)?)?|(?:seller|owner|vendor)['’]?s['’]? (?:tax(?:es)?|share)"], ['broker', `(?:${FEE})(?! ?(?:sharing|split|shared))`], ['dst', "dst|doc(?:umentary)?[. ]*stamps?(?: tax(?:es)?)?"], ['transfer', 'transfer (?:tax(?:es)?|fees?)|transfer(?= (?:and|&) registration)'], ['registration', 'registration(?: fees?)?|rod fees?'], ['notary', 'notar(?:y|ial|ization)(?: fees?)?'], ['misc', 'misc(?:ellaneous)?(?: (?:transfer |transfer of title )?(?:fees?|expenses?|costs?))?'], ['all', "(?:all|any)(?: of)?(?: the)? (?:taxes(?: and (?:other )?(?:fees|expenses))?|taxes (?:&|\\/) fees|fees and taxes|expenses|other (?:taxes|fees|expenses)(?: and fees)?)|the rest|everything else"]];
  const ITEM = new RegExp(ITEMS.map(([k, re]) => `(?<${k}>\\b(?:${re})\\b)`).join('|') + "|(?<seller>\\b(?:seller|owner|vendor)s?\\b)|(?<buyer>\\b(?:buyer|vendee|purchaser)s?\\b)", 'gi');
  const TITLE = ['dst', 'transfer', 'registration', 'notary', 'misc'], LINES = ['sellerTax', 'broker', ...TITLE];
  function whoPays(raw) {
    const pays = {}, open = [], t = raw.replace(/https?:\/+\S+/gi, ' ').replace(/[^\n.?!]*\?/g, ' ').replace(/\b(misc|doc)\./gi, '$1').replace(/\b(?:non|no)[- ]?vat(?:able)?\b/gi, ' ').replace(/\bdirect(?: to)?(?: the)? (?:seller|owner|buyer)s?\b/gi, ' ');
    const put = (k, who) => { if (k === 'all') open.push(who); else if (k === 'moving') { for (const x of TITLE) pays[x] ??= who; } else if (k === 'ejsAll') { pays.estate ??= who; pays.ejsFees ??= who; } else pays[k] ??= who; };
    for (const part of t.split(/[\n;•*|]+|\.(?=\s|$)/)) {
      const m = [...part.matchAll(ITEM)].map(x => { const k = Object.keys(x.groups).find(k => x.groups[k]); return { k, at: x.index, end: x.index + x[0].length }; });
      const said = m.filter(x => ['seller', 'buyer'].includes(x.k)), items = m.filter(x => !['seller', 'buyer'].includes(x.k)); if (!items.length) continue;
      if (!said.length) { const inc = part.match(/\b(inclusive|includes?|including|included)\b/i), exc = part.match(/\bexclusive\b|\bexcluding\b|\bon top\b|\bnot included\b|(?:\bplus\b|\+)\s*(?:\d+(?:\.\d+)? ?% ?)?(?:vat|value|comm|pf\b|p\.f|professional|broker)/i); if (exc || inc) for (const x of items) put(x.k, exc ? 'buyer' : 'seller'); continue; }
      // "Seller pays CGT" names the payer first. "CGT for buyer" names the payer last.
      const first = x => /^\s*(?:(?:will|shall|to|only|also|has to|must|can|agrees? to|is|are)\s+)*(?:(?:not|only|also)\s+)*(?:pays?|paying|shoulders?|shouldering|covers?|covering|handles?|settles?|process(?:es)?|takes? care|pass|:|-|=|for\b)/i.test(part.slice(x.end)) || /^\s*(?:won['’]?t|does ?n['’]?t|do(?:es)? not|will not)/i.test(part.slice(x.end));
      const lead = said.map(first);
      for (const it of items) {
        const before = said.map((x, i) => [x, i]).filter(([x, i]) => x.at < it.at && lead[i]).pop(), after = said.map((x, i) => [x, i]).find(([x, i]) => x.at > it.at && !lead[i]);
        const comma = (a, b) => /,|\b(?:while|but)\b/i.test(part.slice(a, b)), pick = before && after && comma(before[0].end, it.at) && !comma(it.end, after[0].at) ? after : before || after; if (!pick) continue;
        const between = part.slice(Math.min(pick[0].end, it.end), Math.max(pick[0].at, it.at));
        put(it.k, /\b(?:not|won['’]?t|n['’]t|never|except)\b/i.test(between) ? 'unknown' : pick[0].k);
      }
    }
    // "All taxes" never covers VAT, estate tax or EJS costs. They are too large to assume.
    for (const who of open) for (const k of LINES) pays[k] ??= who;
    const cgt = /\bcgt\b|capital gains/i.test(t), cwt = /\b(?:c[/ ]?ewt|cwt|ewt)\b|withholding/i.test(t), vat = /\bvat\b|value[- ]added|\bvatable\b/i.test(t);
    if (vat) pays.vat ??= 'unknown';
    // CGT is for capital assets. Withholding tax is for ordinary assets, sometimes with VAT.
    const taxKind = cgt === cwt ? undefined : cgt ? 'CGT' : 'CWT';
    return { pays: Object.keys(pays).length ? pays : undefined, taxKind, ejs: EJS.test(t) || undefined };
  }

  function listing(raw) {
    let t = raw.replace(/\u00a0/g, ' ').replace(/https?:\/+\S+/gi, ' ').replace(/[*_~]/g, ''); const o = {}, block = blockOf(t);
    if (block) t = t.replace(BLOCK, ' ');
    let mixed;
    const demolish = t.match(/[^\n.;•,]*\b(?:demolition|demolish(?:ed)?|tear[- ]?down|sold as (?:a )?lot|lot value)\b[^\n.;•,]*/i);
    o.lot = pick(t, [new RegExp(`(?:\\blot[ \\t]*(?:area|size)?|\\bla\\b|land[ \\t]*area)[ \\t]*[:=\\-–]?[ \\t]*(?:is )?${N}(?!\\s*(?:m|mil|million|k)\\b)`, 'i'), new RegExp(`${N}${SQM}[ \\t]*(?:lot|land)`, 'i')]);
    o.floor = pick(t, [new RegExp(`(?:(?<!(?:st|nd|rd|th)[ \\t]*)floor[ \\t]*(?:area|size)?|\\bf\\.?[al]\\b\\.?|\\bgfa\\b)[ \\t]*[:=\\-–]?[ \\t]*${N}`, 'i'), new RegExp(`${N}${SQM}[ \\t]*(?:floor|fa\\b)`, 'i')]);
    // "250-300 sqm" is kept as a range.
    for (const [k, w] of [['lot', '\\blot[ \\t]*(?:area|size)?|\\bla\\b|land[ \\t]*area'], ['floor', 'floor[ \\t]*(?:area|size)?|\\bf\\.?[al]\\b\\.?|\\bgfa\\b']]) {
      const m = t.match(new RegExp(`(?:${w})[^\\d\\n]{0,12}${N}\\s*(?:-|–|to)\\s*${N}${SQM}`, 'i')) || t.match(new RegExp(`${N}\\s*(?:-|–|to)\\s*${N}${SQM}[ \\t]*(?:${w})`, 'i'));
      if (m && num(m[2]) > num(m[1])) { o[k] = num(m[1]); o[k + 'Max'] = num(m[2]); }
    }
    o.beds = pick(t, [/(\d+)\s*(?:\+\s*1\s*)?(?:br\b|bed)/i, /(?:br|bedrooms?)\s*[:=\-–]\s*(\d+)/i]);
    o.baths = pick(t, [/(\d+(?:\.5)?)\s*(?:tb\b|t\s*&\s*b|t\/b|bath|cr\b|toilet)/i, /(?:t\s*&\s*b|t\/b|toilets?(?:\s*(?:&|and)\s*bath)?|bath(?:room)?s?)\s*[:=\-–]\s*(\d+(?:\.5)?)/i]);
    // What the garage could become is not what it is now.
    o.cars = pick(t.replace(/\b(?:(?:can|could|may)[ \t]+(?:still[ \t]+)?(?:be[ \t]+)?)?(?:convertible|expand[ai]ble|transformed|converted|expanded|extended|increased|fit|accommodate)\b[^\n.;•*|]*?\d+[ \t-]*(?:cars?|slots?)\b/gi, ' '), [/(\d+)\s*[- ]?(?:cars?\b|cg\b|ps\b|parking|carport|garage|slots?)/i, /(?:parking|garage|carport|car\s*garage|\bcg|\bps)\s*[:=\-–]?\s*(\d+)/i]);
    o.front = pick(t, [/(\d+(?:\.\d+)?)\s*(?:m|meters?|mtrs?)?\s*(?:wide\s*)?front(?:age)?/i, /front(?:age)?\s*[:=\-–]?\s*(?:of\s*)?(\d+(?:\.\d+)?)/i]);
    const face = t.match(/(?:facing|orientation\s*[:=\-–]?)\s*((?:north|south)?\s*-?\s*(?:east|west)|north|south)\b/i);
    if (face) o.facing = face[1].toLowerCase().replace(/\s*-?\s*(east|west)$/, (m, d, i) => (i ? '' : '') + d).replace(/^./, c => c.toUpperCase());
    if (!o.lot) { const ha = t.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:hectares?|has?\.?)(?=[\s,.;)]|$)(?!\s+(?:a|an|been|tenants?|existing)\b)/i); if (ha) o.lot = Math.round(num(ha[1]) * 1e4); }
    // "Lot Area" says nothing about the type. If the message does not say what it is, the app asks.
    const T = [['Townhouse', /town\s*(?:house|home)|\bth\b/i], ['Condo', /condo|penthouse|\bstudio (?:unit|type)\b/i], ['House and lot', /\bh\s*(?:&|and|\/|n)\s*l\b|\bhouse\b|\bduplex|\bbungalow|\bvillas?\b/i], ['Commercial', /commercial|\bbuilding|\bbldg|warehouse|\boffice\b/i], ['Lot', /\blot\b(?!\s*(?:area|size|cut|[:=\-–]?\s*\d))|\bvacant (?:land|lots?)\b(?!\s*(?:area|size))|\bland for sale\b/i]];
    o.type = (T.find(([, re]) => re.test(t)) || [])[0];
    // A house to be torn down is sold for its land.
    if (demolish) o.type = 'Lot';
    // A commercial, industrial or farm lot is a lot. "Commercial" is for buildings, offices and shops.
    const near = t.replace(NEAR, ' '), land = /\blots?\b(?!\s*(?:area|size|[:=\-–]?\s*\d))/i.test(near) || LAND.test(near);
    if ((o.type === 'Commercial' || !o.type) && land && !/\bbuilding|\bbldg|warehouse|\boffices?\b|\bshop|showroom/i.test(near)) o.type = 'Lot';
    if ((o.beds || o.floor) && o.type === 'Lot' && !demolish) { if (/commercial|industrial/i.test(near)) o.type = 'Commercial'; else delete o.type; }
    if (o.type === 'Lot') {
      const both = near.match(new RegExp(`[^\\n.;•,]*\\b(?:${CLASS})\\s*(?:/|or|and|&|-)\\s*(?:${CLASS})\\b[^\\n.;•,]*`, 'i')), lot = near.match(LAND), zone = near.match(/\bzon\w*\s*[:=\-–]?\s*([RCI])-?\s?\d\b/i) || near.match(/\b([RCI])-?\d\s*zon/i), all = [...new Set([...near.matchAll(new RegExp(`\\b(?:${CLASS})\\b`, 'gi'))].map(m => classOf(m[0])))];
      if (both) mixed = both[0]; else o.class = lot ? classOf(lot[1]) : all.length === 1 ? all[0] : zone && !all.length ? { R: 'Residential', C: 'Commercial', I: 'Industrial' }[zone[1].toUpperCase()] : undefined;
    }
    if (o.type !== 'Condo') { const yes = re => [...t.matchAll(re)].some(m => !/\b(?:no|not|without|never|isn['’]?t)\b[^\n.;,]*$/i.test(t.slice(0, m.index))), own = yes(OWN), inside = yes(INSIDE); o.gate = own && inside ? GATES[2] : own ? GATES[0] : inside ? GATES[1] : undefined;
      const guard = [...t.matchAll(GUARD)].map(m => m[0]); if (guard.length) o.guard = guard.some(x => /^(?:no|without)\b|unguard/i.test(x)) ? GUARDS[1] : GUARDS[0]; }
    // Places it is only near to, and street names, are not where it is.
    const here = t.replace(/\b(?:near|beside|behind|walking distance (?:to|from)|minutes? (?:to|from)|close to)\b[^,\n]*/gi, ' ');
    const f = ' ' + flat(here.replace(new RegExp("[A-ZÑ][\\w.'’ñ-]*(?:[ \\t]+[A-ZÑ][\\w.'’ñ-]*){0,3}[ \\t]+" + STREET, 'g'), ' | ').replace(new RegExp("\\b(\\w+)[ \\t]+" + STREET, 'gi'), ' ')) + ' ';
    const known = list => list.find(a => f.includes(' ' + flat(a) + ' '));
    const bm = here.match(/\b(?:brgy|barangay|bgy)\b\.?[ \t]*([A-ZÑ][\w.ñ'’-]*(?:[ \t]+[A-ZÑ][\w.ñ'’-]*){0,3})/i), vm = here.match(/((?:[A-ZÑ][\wñ'’-]*[ \t]+){1,3}(?:Village|Subdivision|Subd))\b/);
    // "Valle Verde 1" and "Valle Verde 5" are different villages.
    const numbered = v => { const m = v && here.match(new RegExp(v.replace(/ /g, '\\s+') + '[ \\t]+(?:(?:phase|ph\\.?)[ \\t]*)?(\\d{1,2}|[IVX]{1,4})\\b(?![ \\t]*(?:sq|br|bed|car|m\\b|storey|t&b|%|[-.,/]?\\d))', 'i')); return m ? v + ' ' + m[1].toUpperCase() : v; };
    o.city = (CITIES.find(([, re]) => re.test(here)) || [])[0];
    const at = place.find(here);
    o.village = at?.village || place.smaller(f.trim(), o.city) || numbered(vm && vm[1].trim()) || undefined;
    o.brgy = (/(?:^| )addition hills?(?= |$)/.test(flat(here)) ? 'Addition Hills' : known(BRGYS.filter(b => !o.village || !flat(o.village).includes(flat(b))))) || (bm && !CITIES.some(([, re]) => re.test(bm[1])) ? bm[1].trim() : undefined);
    if (!o.brgy && !o.village) o.brgy = / gh /.test(f) ? 'Greenhills' : / wack wack /.test(f) ? 'Wack-Wack Greenhills' : undefined;
    Object.assign(o, place.complete(o, here));
    if (!o.city && /alabang/i.test(here)) o.city = 'Muntinlupa';
    if (!o.lot) { const m = t.match(new RegExp(N + SQM, 'i')); if (m && !(o.floor && num(m[1]) === o.floor)) { if (o.type === 'Condo') o.floor ??= num(m[1]); else o.lot = num(m[1]); } }
    const p = money(t.replace(/(?:assoc\w*|condo|monthly)?\s*dues\D{0,15}\d[\d,]*\s*k?/ig, ' '));
    if (p.price) o.price = p.price; else if (p.each && o.lot) { o.price = Math.round(p.each * o.lot); o.priceNote = '₱' + p.each.toLocaleString('en-US') + ' per sqm'; }
    if (/\bnego/i.test(t) && !/\b(?:non|not|no)\b[- ]*nego/i.test(t)) o.nego = true;
    // Gross: usually the seller pays the CGT and the broker's fee. Net: net to the owner, the buyer pays taxes and fees.
    const tags = [...t.matchAll(/(?<![\w-])(gross|net|nett)\b(?!\s*(?:floor|area|leas|usable|income|worth|rent|yield))/gi)].map(m => ({ word: /^g/i.test(m[1]) ? 'gross' : 'net', at: m.index })), amount = t.search(/\d[\d,.]*\s*(?:m|mil|million)\b(?!²|2)|\d{1,3}(?:,\d{3}){2,}/i);
    if (tags.length) o.basis = tags.sort((a, b) => Math.abs(a.at - amount) - Math.abs(b.at - amount))[0].word;
    if (new Set(tags.map(x => x.word)).size > 1) { const m = t.match(new RegExp(`[^\\n;•*|]*\\b${o.basis === 'net' ? 'gross' : 'nett?'}\\b[^\\n;•*|]*`, 'i')); if (m) o.remarks = 'The message has two prices: ' + m[0].trim(); }
    const ad = t.match(new RegExp("(?:\\bunit[ \\t]*#?[ \\t]*[\\w-]+[ \\t]*,?[ \\t]+)?#?\\b\\d{1,5}(?:[ \\t]*-[ \\t]*[a-z]\\b|[a-z]\\b)?[ \\t]+(?!sq|m\\b|br|car|bed|floor|lot)(?:[a-zñ0-9][\\w.'’ñ-]*[ \\t]+){1,4}?" + STREET, 'i'));
    if (ad) Object.assign(o, split(ad[0]));
    // "123 Hoover, Addition Hills" is an address even without the word street.
    else if (o.brgy === 'Addition Hills') { const m = here.match(/(?:^|[\s,])(#?\d{1,5}(?:[ \t]*-[ \t]*[a-z]\b)?[ \t]+[A-Za-z][A-Za-z. ]*?)(?=[,\n]|[ \t]+(?:brgy|barangay|addition)\b|$)/i); if (m && place.streets(m[1]).length) Object.assign(o, split(m[1])); }
    if (!o.address) { const s = streetIn(here); if (s) o.address = s; }
    if (block) o.block = block;
    if (o.address && o.brgy === 'Addition Hills') o.address = place.street(o.address);
    if (!o.unit) { const u = t.match(/\b[Uu](?:nit|NIT)[ \t]*#?[ \t]*(\d+[A-Z]?|[A-Z]-?\d*)\b(?![ \t]*(?:sq|br|bed))/); if (u) o.unit = 'Unit ' + u[1]; }
    const te = t.match(/\b(?:tenanted|(?:with|has)[ \t]+(?:an?[ \t]+)?(?:existing[ \t]+)?tenants?|leased|rented|occupied|occupants?|vacant(?![ \t]*(?:lot|land))|unoccupied)\b(?:(?!\.\s+[A-Z])[^\n;*•|])*/i);
    if (te && !/\b(?:not|non|un)[- ]*$/i.test(t.slice(0, te.index))) o.tenants = te[0].trim().replace(/[.,\s]+$/, '').slice(0, 90).replace(/^./, c => c.toUpperCase());
    if (/\bcorner\b/i.test(t)) o.shape = 'Corner';
    const count = re => { const m = t.match(re); return m ? Number(m[1]) || 1 : undefined; };
    o.powder = count(/(?:(\d+)\s*)?powder/i);
    o.maid = count(/(?:(\d+)\s*)?(?:maid|helper)/i);
    const st = t.match(/\b(\d|two|three|four)[- ]*(?:storey|story|stories|storeys)\b/i);
    if (st) o.floors = Number(st[1]) || { two: 2, three: 3, four: 4 }[st[1].toLowerCase()];
    const fu = t.match(/\b(?:(fully|semi|un)[- ]*furnished|bare\b|(furnished))/i);
    if (fu) o.furnish = { fully: 'Fully furnished', semi: 'Semi-furnished', un: 'Unfurnished' }[(fu[1] || '').toLowerCase()] || (fu[2] ? 'Furnished' : 'Bare');
    const co = t.match(/\b(?:brand[- ]*new|(?:newly|fully)[- ]*renovated|pre[- ]?owned|\d+[- ]*(?:years?|yrs?)[- ]*old)\b/i);
    if (co) o.condition = co[0].toLowerCase().replace(/^./, c => c.toUpperCase());
    const lv = t.match(/\b(\d{1,2})(?:st|nd|rd|th)\s*(?:floor|flr)\b/i);
    if (lv && o.type === 'Condo') o.level = lv[0].toLowerCase().replace('flr', 'floor');
    const du = t.match(/(?:assoc\w*|condo|monthly)?\s*dues\D{0,15}(\d[\d,]*)\s*(k)?/i);
    if (du) o.dues = num(du[1]) * (du[2] ? 1000 : 1);
    if (/clean\s*title/i.test(t)) o.titleNote = 'Clean title';
    const own = t.match(/\b(?:tct|cct|title|owned|registered|owner)\b[^\n.;]{0,30}\b(corp\w*|company|individuals?)\b/i) || t.match(/\b(corporate|individual)[ -]*(?:owned|title)\b/i);
    if (own && !/individuals?\s+or\s|corp\w*\s+or\s/i.test(t.slice(own.index, own.index + 90))) o.titleHolder = /^indiv/i.test(own[1]) ? 'Individual/s' : 'Corporation';
    const pin = raw.match(/https?:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s*<>"]{4,}/i);
    if (pin) o.pin = pin[0].replace(/[).,]+$/, '');
    const di = t.match(/direct\s*(?:to\s*)?(?:the\s*)?(owner|seller)/i);
    if (di) o.remarks = [o.remarks, 'Direct to ' + di[1].toLowerCase()].filter(Boolean).join('. ');
    // Facts for you alone, in clean words.
    const parts = t.split(/\n|(?<=\D)\.(?=\s|$)|(?<=\?)|[;•|]|,?\s+but\s+/), rate = parts.find(x => PCT.test(x) && HASFEE.test(x) && !/\?/.test(x));
    if (rate) o.remarks = [o.remarks, feeText(rate)].filter(Boolean).join('. ');
    if (parts.some(x => /\btax(?:es)?\b|\bcgt\b|\bcwt\b|\bewt\b/i.test(x) && /\b(?:yet to|not yet|still to|still being|to be|tba|for)\b[^\n]{0,20}\b(?:final\w*|comput\w*|confirm\w*|determin\w*|settled|announced)|\btba\b/i.test(x))) o.remarks = [o.remarks, 'The seller’s tax amount is not final yet'].filter(Boolean).join('. ');
    const first = x => x.trim().replace(/[.,\s]+$/, '').slice(0, 120).replace(/^./, c => c.toUpperCase());
    const built = t.match(/\b(?:(?:built|constructed)(?:[ \t]+(?:in|on|around|about|circa|last|since))?|(?:re)?(?:novated|modeled)[ \t]+(?:in|on|around|about|last|since|just))[ \t]+(?:the[ \t]+)?[^\n.;•*|]*/i);
    if (built && /\d|year|last|recent/i.test(built[0])) o.condition = first(built[0].split(/\s+(?:LA|FA|lot|floor)\b/)[0]);
    const pk = t.match(/\b(?:(?:can|could|may)[ \t]+(?:still[ \t]+)?(?:be[ \t]+)?)?(?:convertible|expandable|expandible|transformed|converted|expanded|extended|made|increased|fit|accommodate)\b[^\n.;•*|]*?\d+[ \t-]*(?:cars?|slots?)\b/i);
    if (demolish || pk || mixed) o.other = [demolish?.[0], pk?.[0], mixed].filter(Boolean).map(first).join('. ');
    const tx = t.match(/\b(?:buyer|seller|owner|vendor|vendee|net|exclusive|inclusive|all|plus)\b[^\n.;•*|]*\b(?:tax(?:es)?|cgt|dst|transfer fees?)\b(?![ \t]*dec)[^\n.;•*|]*/i) || t.match(/\b(?:cgt|dst|capital gains|transfer tax)\b[^\n.;•*|]*/i);
    if (tx) o.taxes = first(tx[0]);
    Object.assign(o, whoPays(raw)); if (!o.basis && o.pays && new Set(LINES.concat('vat').map(k => o.pays[k]).filter(x => x && x !== 'unknown')).size > 1) o.basis = 'mixed';
    for (const k in o) if (o[k] === undefined) delete o[k];
    return o;
  }

  // "3% PF included" reads "The price includes a 3% commission". Anything else in the same words is kept as it is.
  function feeText(x) {
    const n = x.match(PCT)[1].replace(/\s+/g, ''), raw = x.trim().replace(/^[\s*\-–]+/, '').slice(0, 120), extra = x.replace(PCT, ' ').replace(new RegExp(FEE, 'gi'), ' ').replace(/\b(?:the|a|an|of|is|are|at|in|on|to|with|and|already|price|selling|total|contract|tcp|top|not|yet|incl|inclusive|includes?|including|included|exclusive|excludes?|excluding|excluded|excl|plus|add|added|for|sellers?|owners?|pays?|will|our|your|us|we|have|get|gets|this)\b/gi, ' ').replace(/[^a-z0-9ñ]+/gi, '');
    if (extra || /\bshar|split/i.test(x)) return raw;
    return /\bnot\b|exclu|\bexcl\b|on top|\bplus\b|\badd/i.test(x) ? `A ${n}% commission is added on top of the price` : /\binclu|\bincl\b/i.test(x) ? `The price includes a ${n}% commission` : /seller|owner/i.test(x) ? raw : `The commission is ${n}%`;
  }
  // Details that lost their subject when the message was cut into facts.
  const CAN = /^(?:(?:with|the|a|an|it|its|is|has|current|currently|existing|\d+)[- ]+|cars?[- ]+)*(?:(?:car )?(?:garage|parking|carport|parking slots?)(?: area| space)?)?[\s,]*(?:(?:but|and|which|that|it)\s+)*(?:(?:can|could|may)\s+|(?=convertible|expand[ai]ble))(?:(?:convertible|expandable|expandible|still|also|easily|be|up|to|into|for|a|an|the|more|transformed|converted|expanded|extended|made|increased|turned|fit|accommodate|hold|garage|parking)\s+)*(\d+)[- ]*(?:cars?|slots?)?(?:[- ]*(?:garage|parking|carport|slots?|cars?))?$/i;
  function clear(other, o) {
    return cutUp(other).map(x => {
      const m = x.match(CAN), fits = /\b(?:fit|accommodate|hold)\b/i.test(x) && !/transform|conver|expand|extend|turned/i.test(x), slots = ['Condo', 'Commercial'].includes(o.type);
      if (m && /\bcars?\b|\bslots?\b|garage|parking/i.test(x)) { const n = m[1], now = o.cars !== Number(n) && o.cars; return slots ? `${now ? `${now} parking slot${now > 1 ? 's' : ''}` : 'Parking'}, can be increased to ${n}` : `${now ? now + '-car garage,' : 'Garage'} ${fits ? `can fit ${n} cars` : `can be converted to a ${n}-car garage`}`; }
      return x.replace(/(?<=\S )(?:are |is )?all (?:in|on) the (\w+) floor\b/i, 'are all on the $1 floor');
    }).join('. ');
  }

  const near = (a, b, k) => a && b && Math.abs(a - b) <= Math.max(a, b) * k;
  // Says why it may be the same property, or returns nothing.
  function same(a, b) {
    const A = split(a.address), B = split(b.address), ah = place.isAH(a.brgy) || place.isAH(b.brgy), ua = flat(a.unit || A.unit), ub = flat(b.unit || B.unit), block = x => flat(x.block || blockOf(x.address)), street = x => flat((ah ? place.street(x.address) : x.address || '').replace(BLOCK, '').split(',').map(y => y.trim()).filter(Boolean)[0]).replace(/ (?:street|st|avenue|ave|road|rd|drive|dr|lane|ln)$/, ''), road = x => street(x).replace(/^\d+[a-z]? /, ''), numbered = x => /\d/.test(street(x));
    if (ua && ub && ua !== ub) return;
    // A street alone is not one address.
    if (numbered(A) && street(A) === street(B)) return 'Same address';
    if (numbered(A) && numbered(B) && road(A) === road(B)) return;
    const at = x => [x.village, x.brgy, x.area].filter(Boolean).map(v => flat(place.canon(v.replace(/ \(.*\)$/, '')))), pa = at(a), pb = at(b);
    if (!(pa.length && pb.length ? pa.some(x => pb.includes(x)) : a.city && b.city && flat(a.city) === flat(b.city))) return;
    if (a.city && b.city && flat(a.city) !== flat(b.city)) return;
    // Block numbers start again in every village.
    if (block(a) && block(b)) return block(a) === block(b) ? 'Same block and lot' : undefined;
    if (near(a.lot, b.lot, .02) && (!a.price || !b.price || near(a.price, b.price, .15))) return 'Same area and lot size' + (near(a.price, b.price, .01) ? ', same price' : '');
    if (!a.lot && !b.lot && near(a.floor, b.floor, .02) && near(a.price, b.price, .1)) return 'Same area, floor size and price';
  }

  function fits(want, l) {
    if ((l.status || 'active') !== 'active') return false;
    const any = want.types?.length || want.areas || want.max || want.minLot || want.maxLot;
    if (!any) return false;
    if (want.types?.length && !want.types.includes(l.type) && !(l.type === 'Lot' && l.class === 'Commercial' && want.types.includes('Commercial'))) return false;
    if (want.areas) { const here = flat([l.village, l.brgy, l.area, l.city, l.address].filter(Boolean).join(' ')); if (!want.areas.split(/,| or |\//).some(a => flat(a) && (here.includes(flat(a)) || here.includes(flat(place.canon(a)))))) return false; }
    if (want.max && l.price && l.price > want.max) return false;
    if (want.minLot && (l.lot || 0) < want.minLot) return false;
    if (want.maxLot && l.lot > want.maxLot) return false;
    return true;
  }
  const amount = s => { s = String(s || '').trim(); if (!s) return; const m = s.replace(/[₱,\s]|php/gi, '').match(/^(\d+(?:\.\d+)?)(k|m|mil|million)?$/i); if (!m) return; let v = Number(m[1]); if (m[2]) v *= /k/i.test(m[2]) ? 1e3 : 1e6; else if (v < 1000) v *= 1e6; return Math.round(v); };
  const perSqm = t => !!money(t).each;
  const CHATTER = /^\W*(?:hi|hello|hey|good (?:morning|afternoon|evening|day)|merry|happy|blessed|thanks?|thank you|noted|(?:pls|please)\b|let me know|for sale|fs|rush|details?|dm|pm|message me|available)\b/i;
  // Words that are only a link, a button or unreadable are not details.
  const junk = x => { const w = x.match(/[a-zñ']+/gi) || []; return /[©®™{}§¢¥|~\\]|(?:^|\s)=|=(?:\s|$)|google maps|maps\.app|goo\.gl/i.test(x) || w.filter(y => y.length > 2).length < w.length * .4; };
  const skipped = raw => (raw = raw.replace(/https?:\/+(?:maps\.app\.)?(?:goo\.gl|(?:www\.|maps\.)?google\.)\S*/gi, ' ').replace(BLOCK, ' ')).split('\n').flatMap(line => { const parts = line.split(/(?<=\D)\.\s+|[;,•*]\s*|\s+but\s+/), hello = /^\W*(?:hi|hello|hey|good )/i.test(line); return parts.filter((x, i) => !(hello && i === 1 && x.trim().split(/\s+/).length === 1)); })
    .map(x => x.replace(/^[\s*•\-–]+/, '').replace(/[\s.]+$/, '')).filter(x => /[a-z]{3}/i.test(x) && !CHATTER.test(x) && !perSqm(x) && !junk(x) && !Object.keys(listing(x)).length);
  // A detail said about the rooms or the parking, such as "3 bedrooms all on the second floor".
  const about = raw => raw.split('\n').flatMap(line => line.split(/(?<=\D)\.\s+|[;•*]\s*|\s+but\s+/)).map(x => x.replace(/^[\s*•\-–]+/, '').replace(/[\s.]+$/, '')).filter(x => {
    const m = x.match(/^.*\b(?:t\s*&\s*b|baths?|bathrooms?|bedrooms?|br|cars?|garage|parking|carport)\b/i), rest = m && x.slice(m[0].length).trim();
    return rest && !/\d|[,:|/]/.test(rest) && rest.split(/\s+/).length > 2 && !CHATTER.test(rest) && !Object.keys(listing(rest)).length && !Object.keys(listing(x)).some(k => ['address', 'village', 'price', 'other', 'tenants', 'condition', 'type', 'brgy', 'city'].includes(k));
  }).map(x => x.replace(/\b\d+(?:\.5)?\s*(?=\w)/g, '').replace(/t\s*&\s*b/i, 'T&B').replace(/\bbr\b/i, 'bedrooms'));
  // Every listing is different. Whatever has no field of its own goes to Other Details, so nothing is lost.
  // Words about the deal, and phone numbers, go to the private notes.
  const PRIVATE = /professional fee|\bp\.?f\b|brokerage|\bejs\b|extra-?\s?judicial|estate tax|commission|\bcomm\b|co-?\s?brok|sharing|last price|lowest|bottom price|net (?:to|price)|motivated|urgent|\bowner\b|\bseller\b|\bagents?\b|\bbrokers?\b|\bbuyers?\b|\bcontact\b|\bcall\b|\btext\b|viber|whatsapp|telegram|@|https?:|\+?\d[\d\s-]{8,}/i;
  function read(raw) {
    const o = listing(raw), up = x => x.trim().replace(/^./, c => c.toUpperCase()), uniq = a => [...new Map(a.filter(Boolean).map(x => [flat(x), up(x)])).values()], left = skipped(raw);
    const other = uniq([o.other, ...about(raw), ...gated(raw), ...left.filter(x => !PRIVATE.test(x))]).join('. '), remarks = uniq([o.remarks, ...left.filter(x => PRIVATE.test(x))]).join('. ');
    if (other) o.other = other; if (remarks) o.remarks = remarks;
    return neat(o);
  }
  // Takes out what another field already says, and chat that is not a fact. The whole message is always kept with the listing.
  const EVERYDAY = new Set('the a an and with in on of to for is are was were it its this that has have by at all only but also being sold sale selling fs around about ago year years built constructed renovated house property unit sqm sq m psm per square meter meters price priced asking php p area size la fa located situated i we you'.split(' '));
  const ASK = /\?\s*$|^\W*which\b|^\W*(?:pls|please|kindly)\b|\blet (?:me|us) know\b|\bmessage me\b|\bif you have (?:a|any)\b|\bsen[dt]\b[^.]{0,20}\b(?:pics?|photos?|pictures?)\b/i;
  const cutUp = s => (s || '').split(/(?<=\D)\.\s+|\n+|(?<=\?)\s+/).map(x => x.trim().replace(/[.\s]+$/, '')).filter(Boolean);
  const heavy = x => flat(x.replace(new RegExp(`\\b(?:${FEE})`, 'gi'), 'commission')).split(' ').filter(w => (w.length > 2 || /\d/.test(w)) && !EVERYDAY.has(w) && !['price', 'listing', 'yet', 'not'].includes(w)).map(w => w.slice(0, 5));
  const alike = (a, b) => { const x = [...new Set(heavy(a))], y = [...new Set(heavy(b))], [s, l] = x.length < y.length ? [x, y] : [y, x]; return !s.length || (s.filter(w => l.includes(w)).length / s.length >= .6 && x.concat(y).filter(w => /\d/.test(w)).every(w => !/\d/.test(s.join()) || (x.includes(w) && y.includes(w)))); };
  const together = list => list.reduce((out, x) => out.some(y => alike(x, y)) ? out : [...out, x], []);
  function neat(o) {
    // 3.5 T&B is 3 T&B and a powder room.
    if (o.baths > 1 && o.baths % 1) { o.baths = Math.floor(o.baths); o.powder ??= 1; }
    for (const k of ['condition', 'tenants', 'other', 'remarks', 'taxes']) if (o[k]) o[k] = o[k].replace(/[ \t]+/g, ' ');
    const known = new Set(flat(['type', 'class', 'condition', 'tenants', 'village', 'brgy', 'city', 'address', 'unit', 'block', 'furnish', 'facing', 'shape', 'gate', 'guard', 'building', 'level', 'zoning', 'titleNote', 'titleHolder'].map(k => o[k] || '').join(' ')).split(' ')), add = (on, words) => { if (on) for (const w of words.split(' ')) known.add(w); };
    for (const k of NUMS) if (o[k]) known.add(flat(String(o[k])));
    add(o.beds, 'br bedroom bedrooms'); add(o.baths, 't b tb bath baths bathroom bathrooms toilet toilets cr'); add(o.cars, 'cg ps car cars garage parking slot slots carport'); add(o.maid, 'maid maids room rooms'); add(o.powder, 'powder room'); add(o.floors, 'storey storeys story floors'); add(o.lot, 'lot'); add(o.floor, 'floor');
    const each = o.price && o.lot ? Math.round(o.price / o.lot) : 0, money = [o.price, each, o.lotMax && 0].filter(Boolean).flatMap(v => [v, v / 1e3 + 'k', v / 1e6 + 'm', v / 1e6]).map(v => flat(String(v)));
    const said = (x, more) => { const tax = o.pays && /\btax|\bcgt\b|\bcwt\b|\bewt\b|\bdst\b/i.test(x); return flat(x.replace(/(\d),(?=\d{3})/g, '$1').replace(/[₱]/g, '').replace(/\bP(?=\d)/gi, '')).split(' ').every(w => EVERYDAY.has(w) || known.has(w) || money.includes(w) || (more && tax && /^(?:s|some|tax|taxes|pass\w*|pays?|paying|shoulders?|sellers?|buyers?|owners?|wants?|also|cgt|cwt|ewt|dst)$/.test(w))); };
    const other = together(cutUp(o.other).filter(x => !ASK.test(x) && !said(x)).map(x => x.replace(/^(?:with )?(?:a )?\d+[- ]*(?:cars?|slots?)?[- ]*(?:garage|parking|carport)?\s+but\s+/i, '').replace(/^./, c => c.toUpperCase())));
    const remarks = together(cutUp(o.remarks).filter(x => (!ASK.test(x) || /\d[\d\s-]{7,}/.test(x)) && !said(x, true)).map(x => x.replace(/^./, c => c.toUpperCase())));
    if (other.length) o.other = clear(other.join('. '), o); else delete o.other; if (remarks.length) o.remarks = remarks.join('. '); else delete o.remarks;
    // "Taxes" is only for what the who-pays lines cannot say, such as a split.
    if (o.taxes && !/\b(?:certain|half|split|share|\d+ ?%|until|if)\b/i.test(o.taxes)) { if (o.basis === 'net' && /\bnet\b/i.test(o.taxes) && /\b(?:all|lahat)\b/i.test(o.taxes)) delete o.taxes; }
    if (o.taxes && o.pays && !/\b(?:certain|half|split|share|\d+ ?%|until|if)\b/i.test(o.taxes)) { const got = whoPays(o.taxes).pays; if (got ? Object.entries(got).every(([k, v]) => o.pays[k] === v) : /\bsome\b/i.test(o.taxes)) delete o.taxes; }
    return o;
  }
  // "Inside a compound of 6 townhouses" says more than the choice does, so the words are kept too.
  const plain = x => x.replace(GUARD, ' ').replace(OWN, ' ').replace(INSIDE, ' ').replace(/\b(?:located|situated|inside|within|in|with|has|have|having|and|but|its|it|is|a|an|the|of|on|own|private|quiet|property|unit|house|townhouse|lot|for sale|h&l)\b/gi, ' ').replace(/[^a-zñ0-9]+/gi, ' ').trim();
  const hasGate = x => new RegExp(OWN.source + '|' + INSIDE.source + '|' + GUARD.source, 'i').test(x), onlyGate = x => hasGate(x) && !/\b(?:no|not|without)\b/i.test(x.replace(GUARD, ' ')) && !plain(x);
  const gated = raw => raw.split(/\n|(?<=\D)\.\s+|[;,•*]\s*/).map(x => x.replace(/^[\s\-–]+/, '').replace(/[\s.]+$/, '')).filter(x => hasGate(x) && plain(x) && !Object.keys(listing(plain(x))).length && !PRIVATE.test(x) && !junk(x));
  const noBlock = s => (s || '').replace(BLOCK, ' ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+/g, ' ');
  // Numbers that do not add up. Most mistakes in reading a message show up here.
  function doubts(v, raw = '') {
    const out = [], n = x => Math.round(x).toLocaleString('en-US'), said = money(raw.replace(/https?:\/+\S+/gi, ' ')).each, size = v.type === 'Condo' ? v.floor || v.lot : v.lot || v.floor;
    if (said && v.price && size) {
      const near = x => x && [x, v.lotMax && x === v.lot ? v.lotMax : 0, v.floorMax && x === v.floor ? v.floorMax : 0].some(y => y && Math.abs(v.price / y / said - 1) < .03);
      if (!near(v.lot) && !near(v.floor)) { out.push(`₱${n(v.price)} for ${n(size)} sqm is ₱${n(v.price / size)} per sqm, but the message says ₱${n(said)}. Check the area and the price.`); return out; }
    }
    if (v.lot && v.lot < 25 && v.type !== 'Condo') out.push(`A lot of ${v.lot} sqm is very small.`);
    else if (v.lot && v.price && v.type !== 'Condo' && v.price / v.lot > 2e6) out.push(`That is ₱${n(v.price / v.lot)} per sqm of lot, which is very high.`);
    if (v.lot && v.price && v.price / v.lot < 3000 && v.class !== 'Agricultural') out.push(`That is only ₱${n(v.price / v.lot)} per sqm of lot.`);
    if (v.floor && v.floor < 12) out.push(`A floor area of ${v.floor} sqm is very small.`);
    if (v.beds > 20 || v.baths > 25) out.push('That is a lot of rooms.');
    return out;
  }

  // Puts what Google AI understood together with what the rules found. A number or name that is not in the message is not used.
  const TEXTS = ['condition', 'building', 'level', 'shape', 'zoning', 'tenants', 'taxes', 'unit', 'address', 'village', 'brgy', 'city', 'titleNote'], NUMS = ['lot', 'lotMax', 'floor', 'floorMax', 'beds', 'baths', 'powder', 'maid', 'cars', 'floors', 'dues', 'front'];
  function merge(raw, ai) {
    const o = read(raw), text = ' ' + flat(raw.replace(/https?:\/+\S+/gi, ' ')) + ' ', has = new Set(), words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1, with: 1 };
    for (const m of raw.replace(/https?:\/+\S+/gi, ' ').matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|m|mil|million|thousand)?/gi)) { const v = num(m[1]); has.add(v); if (m[2]) has.add(Math.round(v * (/^(?:k|t)/i.test(m[2]) ? 1e3 : 1e6))); }
    for (const w in words) if (text.includes(' ' + w + ' ')) has.add(words[w]);
    const real = (v, share = .6) => { if (typeof v !== 'string' || !v.trim() || v.length > 1500) return false; const w = flat(v).split(' '); return w.filter(x => text.includes(x)).length >= w.length * share; };
    const clean = v => v.trim().replace(/[.,\s]+$/, '').replace(/^./, c => c.toUpperCase());
    for (const k of NUMS) { const v = Number(ai[k]); if (v > 0 && has.has(v)) { o[k] = v; if (['lot', 'floor'].includes(k) && !(Number(ai[k + 'Max']) > v)) delete o[k + 'Max']; } }
    const each = money(raw).each, price = Number(ai.price); if (price > 0 && (has.has(price) || (each && o.lot && Math.abs(price / o.lot / each - 1) < .01))) o.price = Math.round(price);
    if (typeof ai.block === 'string') { const b = blockOf(ai.block); if (b && b.match(/\d+/g).every(x => has.has(Number(x)))) o.block = b; }
    if (['Lot', 'House and lot', 'Townhouse', 'Condo', 'Commercial'].includes(ai.type) && !(ai.type === 'Commercial' && o.type === 'Lot')) o.type = ai.type;
    if (o.type !== 'Lot') delete o.class; else if (CLASSES.includes(ai.class) && [...raw.matchAll(new RegExp(`\\b(?:${CLASS})\\b`, 'gi'))].some(m => classOf(m[0]) === ai.class)) o.class = ai.class;
    if (GATES.includes(ai.gate) && (ai.gate === GATES[0] || /compound|(?:shared|common) gate|\bth-?c\b/i.test(raw)) && (ai.gate === GATES[1] || /\bgates?\b|\bth-?g\b/i.test(raw))) o.gate = ai.gate;
    if (GUARDS.includes(ai.guard) && /guard/i.test(raw)) o.guard = ai.guard;
    if (['Fully furnished', 'Semi-furnished', 'Unfurnished', 'Furnished', 'Bare'].includes(ai.furnish) && /furnish|bare/i.test(raw)) o.furnish = ai.furnish;
    if (/^(?:(?:north|south)(?:east|west)?|east|west)$/i.test(ai.facing || '') && /facing|north|south|east|west|orient/i.test(raw)) o.facing = clean(ai.facing.toLowerCase());
    if (['Individual/s', 'Corporation'].includes(ai.titleHolder) && /title|tct|cct|corp|individual|owner/i.test(raw)) o.titleHolder = ai.titleHolder;
    // Places the app already knows keep its own spelling.
    for (const k of TEXTS) if (!(['village', 'brgy', 'city', 'titleNote'].includes(k) && o[k]) && real(ai[k], .99)) o[k] = clean(ai[k]);
    const v = o.village && place.find(o.village, true); if (v) o.village = v.village;
    if (o.address) o.address = noBlock(o.address); if (!o.address) delete o.address; else if (place.isAH(o.brgy)) o.address = place.street(o.address);
    Object.assign(o, place.complete(o, raw));
    if (ai.nego === true && /nego/i.test(raw)) o.nego = true; else if (ai.nego === false) delete o.nego;
    if (['gross', 'net'].includes(ai.basis) && new RegExp(`\\b${ai.basis}`, 'i').test(raw)) o.basis = ai.basis; else if (ai.basis === '') delete o.basis;
    if (ai.taxes === '' && ai.pays && Object.values(ai.pays).some(Boolean)) delete o.taxes;
    if (ai.pays && typeof ai.pays === 'object') {
      const pays = { ...o.pays }; // Where the message plainly says who pays, Google cannot turn it around.
      for (const [k, re] of ITEMS) if (['seller', 'buyer'].includes(ai.pays[k]) && !['seller', 'buyer'].includes(pays[k]) && !['all', 'ejsAll', 'moving'].includes(k) && new RegExp(`\\b(?:${re}${LINES.includes(k) ? '|' + ITEMS.find(x => x[0] === 'all')[1] : k === 'estate' ? '|' + EJ : ''})\\b`, 'i').test(raw)) pays[k] = ai.pays[k];
      if (Object.keys(pays).length) o.pays = pays;
    }
    // Leftovers: Google's split between details and private notes, but private words never move to Other Details.
    if ([ai.other, ai.private].every(x => typeof x === 'string' || Array.isArray(x))) {
      // Google words these itself, so every number must be in the message, and most of the words.
      const mine = new Set(flat(raw).split(' ').map(w => w.slice(0, 5))), true_ = x => { const w = heavy(x); return w.length && w.filter(y => mine.has(y)).length >= w.length * .5 && !(/\bdirect/i.test(x) && !/\bdirect/i.test(raw)); }, checked = x => true_(x) && (x.match(/\d[\d,]*(?:\.\d+)?/g) || []).every(n => has.has(num(n))), cut = v => [v].flat().filter(x => typeof x === 'string').flatMap(cutUp).filter(checked), sure = cutUp(listing(raw).remarks), left = cutUp(o.remarks);
      const keep = cut(ai.other).filter(x => !PRIVATE.test(x)), hide = [...sure, ...cut(ai.private), ...cut(ai.other).filter(x => PRIVATE.test(x)), ...left];
      if (keep.length) o.other = together(keep.map(clean)).join('. '); else delete o.other; if (hide.length) o.remarks = together(hide.map(clean)).join('. '); else delete o.remarks;
    }
    return neat(o);
  }
  return { split, whoPays, TITLE, doubts, merge, blockOf, noBlock, isVillage, skipped, read, perSqm, listing, same, fits, amount, flat, CLASSES, GATES, GUARDS, onlyGate, neat, clear, cutUp };
})();
if (typeof module !== 'undefined') module.exports = Parse;
