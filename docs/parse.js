// Reads a messy listing message without sending it anywhere.
const Parse = (() => {
  const place = typeof require === 'function' ? require('./places.js') : Places, flat = place.flat;
  const BRGYS = ['Addition Hills', 'Little Baguio', 'Greenhills', 'Wack-Wack Greenhills', 'Corazon de Jesus', 'Balong-Bato', 'Santa Lucia', 'San Perfecto', 'Pasadeña', 'Maytunas', 'Ermitaño', 'Kabayanan', 'Salapan', 'Isabelita', 'Progreso', 'Rivera', 'Tibagan', 'West Crame', 'St. Joseph', 'Onse', 'Batis', 'Highway Hills', 'Plainview', 'Barangka', 'Hulo', 'Mauway', 'Malamig', 'New Zañiga', 'Old Zañiga', 'Pag-asa', 'Vergara', 'Hagdang Bato', 'Buayang Bato', 'Namayan', 'Mabini-J. Rizal', 'Kapitolyo', 'Oranbo', 'Bagong Ilog', 'Ugong Norte', 'Ugong', 'Loyola Heights', 'Matandang Balara', 'Batasan Hills'];
  const isVillage = a => !!place.find(a, true) || /village|subd/i.test(a);
  // "Border of San Juan & Mandaluyong" and "San Juan and Mandaluyong border" say what it is next to, not the city it is in.
  const TOWN = '(?:san\\s*juan|mandaluyong|quezon|q\\.?c\\.?|makati|pasig|taguig|manila|marikina|pasay|para[nñ]aque|cainta|antipolo)(?:[ \\t]+city)?', BORDER = new RegExp(`\\b(?:border(?:s|ing|line)?|boundary|boundaries)\\b(?!\\s*wall)[^,.\\n]*|\\b${TOWN}(?:[ \\t]*(?:&|/|-|–|and|at)[ \\t]*${TOWN})*[ \\t]+(?:border|boundary)\\b[^,.\\n]*`, 'gi');
  const CITIES = [['San Juan', /san\s*juan|\bsjc\b/i], ['Mandaluyong', /mandaluyong|\bmanda\b/i], ['Quezon City', /quezon\s*city|\bq\.?c\.?\b/i], ['Makati', /makati/i], ['Pasig', /pasig/i], ['Taguig', /taguig/i], ['Manila', /(?<!metro |new )manila/i], ['Marikina', /marikina/i], ['Parañaque', /para[nñ]aque/i], ['Muntinlupa', /muntinlupa/i], ['Las Piñas', /las\s*pi[nñ]as/i], ['Pasay', /pasay/i]];
  // With more than one city in the message, the one on the line with the address wins.
  const cityIn = t => { const named = x => CITIES.filter(([, re]) => re.test(x)).map(c => c[0]), all = named(t); if (all.length < 2) return all[0];
    for (const line of t.split('\n')) if (new RegExp(STREET, 'i').test(line) || place.find(line) || /addition hills/i.test(line)) { const on = named(line.replace(new RegExp("\\b(?:san[ \\t]+)?\\w+[ \\t]+" + STREET, 'gi'), ' ')); if (on.length) return on[0]; }
    return all[0]; };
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
  // The house number is kept apart from the street, so "Road 3", "24th Ave." and "10 de Octubre St." stay whole.
  function apart(address = '') {
    const m = address.match(/^\s*(?:no\.?\s*)?#?\s*(\d{1,5}[a-z]?(?:\s*[-\/&]\s*(?:\d{1,5}[a-z]?|[a-z]\d?)(?=[\s,]))*)[\s,]+(?!de\s)(?=\S*[a-zñ0-9])(.+)$/i);
    if (m) return { house: m[1].replace(/\s+/g, ''), address: m[2].trim() };
    const n = address.match(/^\s*(?:no\.?\s*)?#?\s*(\d{1,5}[a-z]?)\s*$/i); return n ? { house: n[1], address: '' } : { address: address.trim() };
  }
  const whole = l => [l.house, l.address].filter(Boolean).join(' ');
  // Listings saved before had the number inside the street.
  const numbered_ = l => !!l.house || (!(l.v >= 6) && /\d/.test((l.address || '').replace(/\b\d{1,3}(?:st|nd|rd|th)\b/gi, '')));
  // Any house on the property makes it a House & Lot, however old. When only the land is being paid for, it is "Lot Value Only".
  // Whether the house will be torn down is an assumption, so that stays in the private notes.
  const TORN = /\bdemoli\w*|\btear(?:ing)?[- ]?down\b|\btorn[- ]?down\b|\bpa-?giba\b|\bgi(?:gi)?bain\b/i, OLD = /\b(?:old(?! (?:balara|sta\b|santa|capitol))|existing|dilapidated|unliv\w+|abandoned|lumang)\b[^.\n]{0,24}\b(?:house|bungalow|home|residence|structure|bahay)\b|\bbahay na luma\b/i, NOT_HOME = /warehouse|bodega|building|bldg|factory|pabrika/i;
  const VALUE = /\b(?:lot|land) value\b|\bsold as (?:a |the )?(?:lot|land)\b|\b(?:house|structure|bungalow)\b[^.\n]{0,20}\bno value\b|\b(?:price|value|presyo)\b[^.\n]{0,20}\b(?:lot|land|lote|lupa) (?:only|lang)\b/i;
  const AS_LOT = /(?<!\b(?:house|bahay|h)\s*(?:and|&|at|n|\/)\s*)\b(?:lot|land|lote|lupa) (?:for sale|sa|in|only)\b|\b(?:for sale|fs|selling|benta|binebenta|ibinebenta)\b[^.\n\w]*(?:(?:po|ang|an?|this) )*(?:lot|land|lote|lupa)\b/i;
  function landed(o, raw = '', told = false) {
    if (o.type && !['Lot', 'House and lot'].includes(o.type) || o.deal === 'rent') return o;
    const all = [raw, o.other, o.condition].filter(Boolean).join('\n'), torn = (all.match(/[^\n.;•]+/g) || []).filter(x => TORN.test(x)).some(x => /\bhouse\b|bahay|bungalow/i.test(x) || !NOT_HOME.test(x)), old = OLD.test(all) && !/\b(?:no|without|walang?) (?:old|existing|lumang)\b/i.test(all), value = VALUE.test(all);
    if (!torn && !old && !value && !told) return o;
    if (torn || value || told || o.type === 'Lot' || (old && AS_LOT.test(all))) o.landOnly = true;
    if (/^(?:Commercial|Industrial)$/.test(o.class || '')) o.other = [o.class + ' lot', o.other].filter(Boolean).join('. ');
    o.type = 'House and lot'; delete o.class; if (!o.landOnly) return o;
    const moved = []; for (const k of ['other', 'condition']) { const left = cutUp(o[k]).filter(x => !(TORN.test(x) || OLD.test(x) || VALUE.test(x)) || (NOT_HOME.test(x) && !/\bhouse\b/i.test(x)) || !moved.push(x)); if (left.length) o[k] = left.join('. '); else delete o[k]; }
    const notes = [o.remarks, ...moved.filter(x => !(VALUE.test(x) && x.split(/\s+/).length < 7) && !flat(o.remarks || '').includes(flat(x)))].filter(Boolean).join('. '), seen = /\b(?:old|existing|dilapidated|demoli\w*|torn|tear)\b/i.test(notes);
    const full = [notes, !seen && (torn ? 'Old house for demolition' : old && 'Old house on the lot')].filter(Boolean).join('. '); if (full) o.remarks = full;
    return o;
  }
  // What a buyer reads about the state of a property must have been said by whoever gave the listing. Anything only implied stays in the private notes.
  const CLAIMS = [
    [/\b(?:old|older|aging|ageing|dated)\b/i, /\bold\b|luma|matanda|aging|dated|\d+\s*-?\s*(?:yrs?|years?|taon)|\b(?:19|20)\d\d\b|\b\d0['’]?s\b/i],
    [/\b(?:new|newly|brand[- ]new)\b/i, /\bnew|\bbago|\brfo\b|just (?:built|finished)|turn ?over|never (?:been )?(?:used|lived)|\bbn\b/i],
    [/\b(?:renovat|remodel|refurbish|upgrad)\w*/i, /reno|remodel|refurb|upgrad|updat|ayos|repaint|pagawa/i],
    [/\b(?:livable|liveable|habitable|move-?in ready|well[- ](?:maintained|kept|cared)|good condition|excellent condition|presentable)\b/i, /live?able|habitable|move[- ]?in|condition|maintain|well[- ]?kept|alaga|maayos|maganda|presentable|ready|tirahan|titirhan/i],
    [/\b(?:demoli\w*|tear[- ]?down|torn down|unliv\w*|uninhabit\w*|dilapidated|fixer|run[- ]down|poor condition|(?:needs?|for|requires?) (?:repairs?|renovation|work))\b/i, /demoli|tear|torn|giba|unliv|dilapid|fixer|repair|sira|ayos|ayus|\btlc\b|needs|bulok|reno/i],
    [/\b(?:structurally|sturdy|solid|sound structure|no (?:leaks?|cracks?|flood\w*)|flood[- ]free)\b/i, /structur|sturdy|solid|matibay|sound|leak|tulo|crack|bitak|flood|baha/i],
  ];
  function unsaid(o, raw) {
    const out = []; for (const k of ['condition', 'other']) { if (!o[k]) continue; const left = cutUp(o[k]).filter(x => !CLAIMS.some(([says, needs]) => says.test(x) && !needs.test(raw)) || !out.push(x)); if (left.length) o[k] = left.join('. '); else delete o[k]; }
    if (out.length) o.remarks = [o.remarks, ...out.map(x => `Not stated in the message: ${x}`)].filter(Boolean).join('. '); return o;
  }
  // Whoever gave the listing: another broker, or the client who owns it. Only when the message makes it clear.
  const CLIENT = /\b(?:i am|i['’]?m|we are|ako|kami)(?: po)?(?: mismo)?(?: ang| the)? (?:registered |direct )?(?:owners?|seller|may[- ]?ari)\b|\bowner here\b|\b(?:selling|leasing|ibinebenta ko|benta ko)(?: po)? (?:my|our|ang aking|ang aming)\b|(?<!\b(?:near|beside|behind|from|to|sa) )\b(?:my|our) (?:own )?(?:house|lot|property|condo|unit|townhouse|home|parents['’]? (?:house|lot))\b|\b(?:bahay|lupa|lote|condo|property) (?:ko|namin)(?: mismo)?\b|\baming (?:bahay|lupa|lote|condo)\b/i;
  const AGENT = /\bdirect (?:po )?(?:ako )?(?:to|sa|with) (?:the )?(?:owner|seller|may[- ]?ari)|\bako(?: mismo)? (?:ang )?(?:kausap|ka-?usap) ng (?:may[- ]?ari|owner)|\bco-?\s?brok|\bcomm(?:ission)? (?:shar\w*|split)|\bshar(?:e|ing) (?:of |the )?comm|\b(?:my|our) (?:client|listing|principal)\b|\bclient ko\b|\bfellow (?:broker|agent)|\b(?:prc|reb)\b[^\n]{0,12}\d{4}|\blicensed (?:real estate )?broker\b/i;
  const giver = raw => { const c = CLIENT.test(raw), a = AGENT.test(raw); return a === c ? undefined : a ? 'Broker' : 'Client'; };
  // Listings saved while an old house was a line on a Lot.
  function resettle(o) {
    const { structure, ...x } = o; if (x.type !== 'Lot') return x; const s = structure || '';
    return /^old house/i.test(s) ? landed({ ...x, other: [x.other, /demolition/i.test(s) ? 'Old house for demolition' : 'Old house on the lot'].filter(Boolean).join('. ') }) : /^vacant/i.test(s) ? x : landed({ ...x }, x.raw);
  }
  // Details with a natural set of answers are picked from a list, so they can be filtered. What does not clearly fit is left open, and its words are kept in the private notes.
  const PICKS = {
    tenants: ['Tenanted', 'Not tenanted'], condition: ['Brand new', 'Newly renovated', 'Renovated', 'Well maintained', 'Livable', 'Needs renovation'],
    facing: ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'], shape: ['Rectangular', 'Square', 'Irregular', 'L-shaped', 'Triangular', 'Flag lot'],
    zoning: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'C-1', 'C-2', 'C-3', 'I-1', 'I-2', 'I-3', 'Residential', 'Commercial', 'Industrial', 'Mixed use', 'Agricultural'],
  };
  const only = a => [...new Set(a)].length === 1 ? a[0] : undefined, rest = (t, re) => flat(t.replace(re, ' ')).split(' ').filter(w => w && !/^(?:the|a|an|is|it|its|was|and|in|on|of|to|currently|now|still|with|has|existing|zone|zoned|zoning|lot|shaped?|facing|unit|house|property|occupancy|condition)$/.test(w)).length > 0;
  const PICK = {
    tenants(t, o) {
      const till = t.match(/\b(?:until|till?|'til|up to|hanggang)\s+((?:[^.;,(\n]|,(?=\s*(?:19|20)\d\d))+)/i), date = till && till[1].replace(/\s+(?:at|for|with|paying|and|but|rent(?:ed|ing)?)\b.*$/i, '').replace(/^the\s+/i, '').trim();
      const yes = /\b(?:tenant(?:s|ed)?|leased|lessees?|rented|renting|renters?|umuupa|nangungupahan)\b/i.test(t) && !/\b(?:no|not|without|walang?|never)\b[^.;,]{0,12}\b(?:tenant|leas|rent)/i.test(t), no = /\b(?:vacant|unoccupied|untenanted|empty|bakante|owner[- ](?:lived|occupied)|no (?:existing |current )?tenants?|not (?:tenanted|rented|leased))\b|\bowners?\b[^.;,]{0,20}\b(?:liv|stay|occup|resid)/i.test(t) && !/\b(?:will|to) be vacant|vacant (?:by|on|from|in|starting|after)\b/i.test(t);
      if (date && /\d|end|mid|year/i.test(date) && !no) o.until ||= date.replace(/^./, c => c.toUpperCase());
      return [yes ? 'Tenanted' : no ? 'Not tenanted' : undefined, rest(t.replace(o.until ? till?.[0].slice(0, till[0].indexOf(till[1])) + date : /^$/, ' '), /\b(?:no (?:existing |current )?tenants?|not tenanted|tenanted|tenants?|leased(?: out)?|rented(?: out)?|occupied|occupants?|until|by)\b/gi)];
    },
    condition(t, o) {
      const need = /\b(?:needs?|for|requires?)\b[^.;,]{0,20}\b(?:repairs?|renovat\w*|work|tlc|repaint\w*)|\bfixer/i.test(t), v = need ? 'Needs renovation' : /\b(?:not|never|un)[- ]?(?:yet )?(?:been )?renovated/i.test(t) ? undefined : /brand[- ]?new|newly[- ](?:built|constructed)|just (?:built|finished)|never (?:been )?(?:used|lived)/i.test(t) ? 'Brand new' : /(?:newly|just|freshly)[- ](?:renovated|remodell?ed|refurbished)/i.test(t) ? 'Newly renovated' : /renovated|remodell?ed|refurbished/i.test(t) ? 'Renovated' : /well[- ](?:maintained|kept|cared)|(?:good|excellent|great) condition/i.test(t) ? 'Well maintained' : /live?able|move[- ]?in ready/i.test(t) ? 'Livable' : undefined;
      if (/\d|\b(?:year|decade)/i.test(t)) { o.age ||= t; return [v, false]; }
      return [v, rest(t, /\b(?:brand[- ]?new|new|newly|just|freshly|built|constructed|renovated|remodell?ed|refurbished|well|maintained|kept|livable|liveable|good|needs?|renovation)\b/gi)];
    },
    facing(t) { const all = [...t.matchAll(/\b(north|south)?[- ]?(east|west)\b|\b(north|south)\b/gi)].map(m => m[0].toLowerCase().replace(/[- ]/g, '').replace(/^./, c => c.toUpperCase())); return [only(all), rest(t, /\b(?:north|south)?[- ]?(?:east|west)\b|\b(?:north|south)\b/gi)]; },
    shape(t) { const all = [[/rectang/i, 0], [/\bsquare(?!\s*m)/i, 1], [/irregular|\bodd\b/i, 2], [/\bl[- ]?shape/i, 3], [/triang/i, 4], [/\bflag/i, 5]].filter(x => x[0].test(t)).map(x => PICKS.shape[x[1]]); return [only(all), rest(t, /\b(?:rectang\w*|square|irregular\w*|l[- ]?shaped?|triang\w*|flag)\b/gi)]; },
    zoning(t) { const codes = [...t.matchAll(/\b([rci])[- ]?([1-5])\b/gi)].map(m => `${m[1].toUpperCase()}-${m[2]}`), words = [[/residential/i, 'Residential'], [/commercial/i, 'Commercial'], [/industrial/i, 'Industrial'], [/mixed/i, 'Mixed use'], [/agric/i, 'Agricultural']].filter(x => x[0].test(t)).map(x => x[1]), v = codes.length ? only(codes) : words.includes('Mixed use') ? 'Mixed use' : only(words); return [PICKS.zoning.includes(v) ? v : undefined, rest(t, /\b[rci][- ]?[1-5]\b|\b(?:residential|commercial|industrial|mixed|use|agricultural)\b/gi)]; },
  };
  const PICK_NAME = { tenants: 'Occupancy', condition: 'Condition', facing: 'Facing', shape: 'Shape', zoning: 'Zoning' };
  function picked(x) {
    const o = { ...x }, notes = [];
    for (const k in PICKS) { const t = typeof o[k] === 'string' ? o[k].trim() : ''; if (!t || PICKS[k].includes(t)) continue;
      const same = PICKS[k].find(v => flat(v) === flat(t)); if (same) { o[k] = same; continue; }
      const [v, more] = PICK[k](t, o); if (v) o[k] = v; else delete o[k];
      if ((more || (!v && !(k === 'tenants' && o.until) && !(k === 'condition' && o.age))) && !flat(o.remarks || '').includes(flat(t))) notes.push(`${PICK_NAME[k]}: ${t}`); }
    if (notes.length) o.remarks = [o.remarks, ...notes].filter(Boolean).join('. '); return o;
  }
  // What a message says, the way a listing is saved.
  const stored = y => { const x = picked(y); return x.address && !x.house ? { ...x, ...apart(x.address) } : x; };
  function split(address = '') {
    let m = address.match(/^\s*unit\s*#?\s*([\w-]+)\s*,?\s+(?=\S)(.*)$/i);
    if (m) return { unit: 'Unit ' + m[1].toUpperCase(), address: m[2].trim() };
    m = address.match(/^\s*(#?\d{1,5})\s*-\s*([A-Z])\b\s*(.*)$/i);
    return m ? { unit: 'Unit ' + m[2].toUpperCase(), address: (m[1] + ' ' + m[3]).trim() } : { address: address.trim() };
  }
  const STREET = '(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|extension|ext)\\b\\.?';

  // "Block 9, Lot 27" says where a lot is, not how big it is.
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

  // ---- Rentals ----
  // For Sale is the normal case. A message is a rental only if it says so. A tenant who is already there does not make it one.
  const GOOD = '(?<!\\b(?:good|ideal|perfect|suitable|great|best|potential) )', FORRENT = new RegExp(`${GOOD}\\bfor[ \\t]+(?:(?:long|short)[- ]term[ \\t]+)?(?:rent|lease)\\b|^\\W*FR\\b|\\b(?:rent|lease)[ \\t]*(?:or|/|and|&)[ \\t]*(?:for[ \\t]+)?sale\\b|\\b(?:sale|sell)[ \\t]*(?:or|/|and|&)[ \\t]*(?:for[ \\t]+)?(?:rent|lease)\\b|\\b(?:asking|monthly)[ \\t]+(?:rent|rental|lease)\\b[ \\t]*[:=]|\\b(?:rental|lease|rent)[ \\t]+(?:rate|price)\\b`, 'im'), PAUPAHAN = /\b(?:pinapaupahan|pinauupahan|ipinapaupa|ipapaupa|papaupahan|paupahan|pinaparent(?:ahan)?|pa-?rent|paparentahan)\b/i;
  const FORSALE = /\bsale\b|\bfs\b|\b(?:pina|bine|ipina)?(?:pa)?benta\b|\bselling\b|\bsell\b/i, TENANT = /tenant|leased|rented|occupied|nangungupahan|umuupa|income|kumikita|currently (?:for )?(?:rent|leas)/i;
  const AMT = `(?:₱|php\\.?|\\bp)?[ \\t]*${N}[ \\t]*(k|m|mil|million|thousand)?\\b(?![,.]?\\d)`, MONTH = '(?:(?:/|per|a|kada|every|isang)[ \\t]*(?:mos?|months?|buwan)\\b\\.?|monthly\\b)';
  const MONTHLY = new RegExp(`${AMT}[ \\t]*(?:pesos)?[ \\t]*${MONTH}`, 'gi'), RENTIS = new RegExp(`\\b(?:rent(?:al)?|lease|upa)\\b(?:[ \\t]*(?:rate|price|only))?[^\\d\\n]{0,15}?${AMT}(?![ \\t]*(?:sq|m2|br\\b|bed|storey|floor|year|yr|month|mos|%|/))`, 'gi');
  const worth = m => { const u = (m[2] || '').toLowerCase(), v = num(m[1]) * (/^(?:k|t)/.test(u) ? 1e3 : u ? 1e6 : 1); return v >= 3000 ? Math.round(v) : 0; };
  const noDues = t => t.replace(/(?:assoc\w*|condo|monthly)?\s*dues[^\d,\n]{0,15}\d[\d,]*(?:\.\d+)?\s*k?(?:[ \t]*(?:\/|per)[ \t]*(?:month|mo|sqm)\b)*/ig, ' ');
  function dealOf(raw) {
    const t = noDues(raw.replace(/https?:\/+\S+/gi, ' ').replace(/[*_~]/g, '')), sale = FORSALE.test(t);
    if (FORRENT.test(t) || (!sale && PAUPAHAN.test(t))) return sale || (money(t.replace(MONTHLY, ' ').replace(RENTIS, ' ')).price || 0) >= 5e6 ? 'both' : 'rent';
    // "Condo BGC 2BR 90k/month, 2 deposit 1 advance" does not say for rent, but it is.
    if (!sale && !TENANT.test(t) && [...t.matchAll(MONTHLY)].some(worth) && !(money(t.replace(MONTHLY, ' ')).price)) return 'rent';
  }
  function rentIn(t, deal, o) {
    t = noDues(t); const all = [...t.matchAll(MONTHLY), ...t.matchAll(RENTIS)].map(worth).filter(Boolean); if (all.length) return all[0];
    const rate = money(t).each, size = o.type === 'Lot' ? o.lot || o.floor : o.floor || o.lot; if (rate && size && (deal === 'rent' || rate < 5000)) return Math.round(rate * size);
    if (deal === 'rent') return [...t.matchAll(new RegExp(`(?:₱|php\\.?|\\bp)[ \\t]*${N}[ \\t]*(k|m|mil|million|thousand)?\\b|${N}[ \\t]*(k|thousand)\\b`, 'gi'))].map(m => worth([0, m[1] || m[3], m[2] || m[4]])).find(Boolean);
  }
  const months = n => `${n} Month${Number(n) === 1 ? '' : 's'}`;
  function terms(t, o) {
    const by = w => { const m = t.match(new RegExp(`\\b(\\d{1,2}|one|two|three|isang|dalawang)[ -]*(?:mos?\\b\\.?|months?|buwang?)?[ -]*(?:na )?(?:of )?(?:security |sec\\.? )?${w}`, 'i')) || t.match(new RegExp(`\\b${w}\\w*[ \\t]*[:=-][ \\t]*(\\d{1,2})\\b`, 'i')); return m && (WORDS[m[1].toLowerCase()] || Number(m[1])); };
    const adv = by('adv'), dep = by('dep'); if (adv || dep) o.upfront = [adv && months(adv) + ' Advance', dep && months(dep) + ' Deposit'].filter(Boolean).join(', ');
    const te = t.match(/\bmin(?:imum|\.)?[ \t]+(?:of[ \t]+)?(?:(?:lease|contract|term|stay)[ \t]*(?:term|of|is|:)?[ \t]*)*(\d{1,2}|one|two|three)[- ]*(years?|yrs?|months?|mos)\b/i) || t.match(/\b(\d{1,2}|one|two|three)[- ]*(years?|yrs?|months?|mos)[ \t]*(?:minimum|min\b|(?:lease|contract)\b)/i) || t.match(/\b(?:lease|contract)[ \t]*(?:term|period)?[ \t]*[:=-]?[ \t]*(\d{1,2}|one|two|three)[- ]*(years?|yrs?|months?|mos)\b/i);
    if (te) { const n = WORDS[te[1].toLowerCase()] || Number(te[1]), w = /^y/i.test(te[2]) ? 'Year' : 'Month'; o.term = `${n} ${w}${n === 1 ? '' : 's'}`; }
    const mv = t.match(/\b(?:available|move[- ]?in|ready|vacant)\b[^\n.,;]{0,12}\b(?:immediate(?:ly)?|now|anytime|by|from|starting|on|after|date|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[^\n.,;]*/i) || t.match(/\bready for (?:occupancy|move[- ]?in)\b|\bvacant na\b|\bpwede (?:na )?lipat\w*[^\n.,;]*/i);
    if (mv) o.movein = mv[0].trim().slice(0, 80).replace(/^./, c => c.toUpperCase());
    const fix = [...t.matchAll(/[^\n.;,]*\b(?:as[- ]is(?:[- ,]+where[- ]is)?|(?:willing|open|ok|okay|payag|pwede|can|will|not|tenant|lessee|owner|lessor)\b[^\n.;,]*\b(?:repairs?|repaint\w*|renovat\w*|furnish\b|fit[- ]?out|improve\w*)|(?:repairs?|renovations?|fit[- ]?out)\b[^\n.;,]*\b(?:tenant|lessee|owner|lessor|account))\b[^\n.;,]*/gi)].map(m => m[0].trim().replace(/^./, c => c.toUpperCase()));
    const bare = x => /^\W*as[- ]is(?:[- ,]+where[- ]is)?\W*$/i.test(x); if (fix.some(bare) && !o.furnish) o.furnish = 'As-is, where-is';
    const rest = o.furnish === 'As-is, where-is' ? fix.filter(x => !bare(x)) : fix; if (rest.length) o.repairs = rest.join('. ').slice(0, 300);
    if (/(?:\bplus|\+)[ \t]*(?:12%[ \t]*)?vat\b|\bvat[- ]ex|\bexclusive of vat/i.test(t)) o.other = [o.other, 'Plus VAT'].filter(Boolean).join('. ');
  }
  // What belongs to a sale stays out of a rental, and the other way around. The two amounts are never swapped.
  const SALE_ONLY = ['price', 'priceNote', 'lastPrice', 'basis', 'pays', 'taxKind', 'ejs', 'titleHolder', 'titleNote', 'taxes', 'landOnly'], RENT_ONLY = ['rent', 'upfront', 'term', 'movein', 'repairs'];
  const sided = o => { for (const k of o.deal === 'rent' ? SALE_ONLY : o.deal === 'both' ? [] : RENT_ONLY) delete o[k]; return o; };

  function listing(raw, deal = dealOf(raw)) {
    let t = raw.replace(/\u00a0/g, ' ').replace(/https?:\/+\S+/gi, ' ').replace(/[*_~]/g, ''); const o = {}, block = blockOf(t);
    if (block) t = t.replace(BLOCK, ' ');
    let mixed;
    const demolish = t.match(/[^\n.;•,]*\b(?:demolition|demolish(?:ed)?|tear[- ]?down|sold as (?:a )?lot|lot value)\b[^\n.;•,]*/i);
    o.lot = pick(t, [new RegExp(`(?:\\blot[ \\t]*(?:area|size)?|\\bla\\b|land[ \\t]*area)[ \\t]*[:=\\-–]?[ \\t]*(?:is )?${N}(?!\\s*(?:m|mil|million|k)\\b)`, 'i'), new RegExp(`${N}${SQM}[ \\t]*(?:lot|land)`, 'i')]);
    o.floor = pick(t, [new RegExp(`(?:(?<!(?:st|nd|rd|th)[ \\t]*)floor[ \\t]*(?:area|size)?|\\bf\\.?[al]\\b\\.?|\\bgfa\\b)[ \\t]*[:=\\-–]?[ \\t]*${N}`, 'i'), new RegExp(`${N}${SQM}[ \\t]*(?:floor|fa\\b)`, 'i')]);
    // "250-300 sqm" is kept as a range.
    for (const [k, w] of [['lot', '\\blot[ \\t]*(?:area|size)?|\\bla\\b|land[ \\t]*area'], ['floor', 'floor[ \\t]*(?:area|size)?|\\bf\\.?[al]\\b\\.?|\\bgfa\\b']]) {
      const m = t.match(new RegExp(`(?:${w})[^\\d\\n,;]{0,12}${N}\\s*(?:-|–|to)\\s*${N}${SQM}`, 'i')) || t.match(new RegExp(`${N}\\s*(?:-|–|to)\\s*${N}${SQM}[ \\t]*(?:${w})`, 'i'));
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
    // Land with a building to be torn down. If it is a house, landed() makes it a House & Lot.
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
    const here = t.replace(/\b(?:near|beside|behind|walking distance (?:to|from)|minutes? (?:to|from)|close to)\b[^,\n]*/gi, ' ').replace(BORDER, ' ');
    const f = ' ' + flat(here.replace(new RegExp("[A-ZÑ][\\w.'’ñ-]*(?:[ \\t]+[A-ZÑ][\\w.'’ñ-]*){0,3}[ \\t]+" + STREET, 'g'), ' | ').replace(new RegExp("\\b(\\w+)[ \\t]+" + STREET, 'gi'), ' ')) + ' ';
    const known = list => list.find(a => f.includes(' ' + flat(a) + ' '));
    const bm = here.match(/\b(?:brgy|barangay|bgy)\b\.?[ \t]*([A-ZÑ][\w.ñ'’-]*(?:[ \t]+[A-ZÑ][\w.ñ'’-]*){0,3})/i), vm = here.match(/((?:[A-ZÑ][\wñ'’-]*[ \t]+){1,3}(?:Village|Subdivision|Subd))\b/);
    // "Valle Verde 1" and "Valle Verde 5" are different villages.
    const numbered = v => { const m = v && here.match(new RegExp(v.replace(/ /g, '\\s+') + '[ \\t]+(?:(?:phase|ph\\.?)[ \\t]*)?(\\d{1,2}|[IVX]{1,4})\\b(?![ \\t]*(?:sq|br|bed|car|m\\b|storey|t&b|%|[-.,/]?\\d))', 'i')); return m ? v + ' ' + m[1].toUpperCase() : v; };
    o.city = cityIn(here);
    const at = place.find(here);
    o.village = at?.village || place.smaller(f.trim(), o.city) || numbered(vm && vm[1].trim()) || undefined;
    o.brgy = (/(?:^| )addition hills?(?= |$)/.test(flat(here)) ? 'Addition Hills' : known(BRGYS.filter(b => !o.village || !flat(o.village).includes(flat(b))))) || (bm && !CITIES.some(([, re]) => re.test(bm[1])) ? bm[1].trim() : undefined);
    if (!o.brgy && !o.village) o.brgy = / gh /.test(f) ? 'Greenhills' : / wack wack /.test(f) ? 'Wack-Wack Greenhills' : undefined;
    Object.assign(o, place.complete(o, here));
    if (!o.city && /alabang/i.test(here)) o.city = 'Muntinlupa';
    if (!o.lot) { const m = t.match(new RegExp(N + SQM, 'i')); if (m && !(o.floor && num(m[1]) === o.floor)) { if (o.type === 'Condo' || (deal && o.type === 'Commercial')) o.floor ??= num(m[1]); else o.lot = num(m[1]); } }
    const p = money(noDues(t).replace(MONTHLY, ' ').replace(deal ? RENTIS : /$^/, ' ')); if (deal === 'both' && p.each < 5000) delete p.each;
    if (p.price) o.price = p.price; else if (p.each && o.lot) { o.price = Math.round(p.each * o.lot); o.priceNote = '₱' + p.each.toLocaleString('en-US') + ' per sqm'; }
    if (/\bnego|\btumawad|tawad pa|(?:pwede|puwede)[^\n.]{0,12}(?:pag-?usapan|tawad)|mapag-?uusapan|usap na lang/i.test(t) && !/\b(?:non|not|no)\b[- ]*nego/i.test(t)) o.nego = true;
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
    const du = t.match(/(?:assoc\w*|condo|monthly)?\s*dues[^\d,\n]{0,15}(\d[\d,]*)\s*(k)?/i);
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
    if (deal) { const low = t.match(/\b(?:last|lowest|sagad)\b[^.\n;]{0,25}\d[\d,.]*\s*k?\b/i); if (low) o.remarks = [o.remarks, low[0].trim()].filter(Boolean).join('. '); o.deal = deal; o.rent = rentIn(t, deal, o); terms(t, o); if (o.price && o.price === o.rent) delete o.price; if (o.tenants && o.tenants === o.movein) delete o.tenants; if (deal === 'rent' && o.taxes && !/plus vat/i.test(o.other || '')) o.other = [o.other, o.taxes].filter(Boolean).join('. '); }
    sided(o); landed(o, t);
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
    const own = x => ({ ...x, num: numbered_(x), address: whole(x) }); a = own(a); b = own(b);
    const A = split(a.address), B = split(b.address), ah = place.isAH(a.brgy) || place.isAH(b.brgy), ua = flat(a.unit || A.unit), ub = flat(b.unit || B.unit), block = x => flat(x.block || blockOf(x.address)), street = x => flat((ah ? place.street(x.address) : x.address || '').replace(BLOCK, '').split(',').map(y => y.trim()).filter(Boolean)[0]).replace(/ (?:street|st|avenue|ave|road|rd|drive|dr|lane|ln)$/, ''), road = x => street(x).replace(/^\d+[a-z]? /, ''), numbered = x => x.num;
    if (ua && ub && ua !== ub) return;
    // A street alone is not one address.
    if (numbered(a) && numbered(b) && street(A) === street(B)) return 'Same address';
    if (numbered(a) && numbered(b) && road(A) === road(B)) return;
    const at = x => [x.village, x.brgy, x.area].filter(Boolean).map(v => flat(place.canon(v.replace(/ \(.*\)$/, '')))), pa = at(a), pb = at(b);
    if (!(pa.length && pb.length ? pa.some(x => pb.includes(x)) : a.city && b.city && flat(a.city) === flat(b.city))) return;
    if (a.city && b.city && flat(a.city) !== flat(b.city)) return;
    // Block numbers start again in every village.
    if (block(a) && block(b)) return block(a) === block(b) ? 'Same block and lot' : undefined;
    if (near(a.lot, b.lot, .02) && (!a.price || !b.price || near(a.price, b.price, .15))) return 'Same area and lot size' + (near(a.price, b.price, .01) ? ', same price' : '');
    if (!a.lot && !b.lot && near(a.floor, b.floor, .02) && (near(a.price, b.price, .1) || near(a.rent, b.rent, .1))) return 'Same area, floor size and price';
  }

  function fits(want, l) {
    if ((l.status || 'active') !== 'active') return false;
    const any = want.types?.length || want.rent || want.areas || want.max || want.minLot || want.maxLot;
    if (!any) return false;
    if (want.types?.length && !want.types.includes(l.type) && !(l.landOnly && want.types.includes('Lot')) && !(l.type === 'Lot' && l.class === 'Commercial' && want.types.includes('Commercial'))) return false;
    if (want.areas) { const here = flat([l.village, l.brgy, l.area, l.city, l.address].filter(Boolean).join(' ')); if (!want.areas.split(/,| or |\//).some(a => flat(a) && (here.includes(flat(a)) || here.includes(flat(place.canon(a)))))) return false; }
    if (want.rent ? !['rent', 'both'].includes(l.deal) : l.deal === 'rent') return false;
    const cost = want.rent ? l.rent : l.price; if (want.max && cost && cost > want.max) return false;
    if (want.minLot && (l.lot || 0) < want.minLot) return false;
    if (want.maxLot && l.lot > want.maxLot) return false;
    return true;
  }
  const amount = s => { s = String(s || '').trim(); if (!s) return; const m = s.replace(/[₱,\s]|php/gi, '').match(/^(\d+(?:\.\d+)?)(k|m|mil|million)?$/i); if (!m) return; let v = Number(m[1]); if (m[2]) v *= /k/i.test(m[2]) ? 1e3 : 1e6; else if (v < 1000) v *= 1e6; return Math.round(v); };
  const perSqm = t => !!money(t).each;
  const CHATTER = /^\W*(?:hi|hello|hey|good (?:morning|afternoon|evening|day)|merry|happy|blessed|thanks?|thank you|noted|(?:pls|please)\b|let me know|for sale|fs|rush|details?|dm|pm|message me|available)\b/i;
  // Words that are only a link, a button or unreadable are not details.
  const junk = x => { const w = x.match(/[a-zñ']+/gi) || []; return /[©®™{}§¢¥|~\\]|(?:^|\s)=|=(?:\s|$)|google maps|maps\.app|goo\.gl/i.test(x) || w.filter(y => y.length > 2).length < w.length * .4; };
  const skipped = (raw, deal) => (raw = raw.replace(/https?:\/+(?:maps\.app\.)?(?:goo\.gl|(?:www\.|maps\.)?google\.)\S*/gi, ' ').replace(BLOCK, ' ')).split('\n').flatMap(line => { const parts = line.split(/(?<=\D)\.\s+|(?:[;•*]|,(?!\d{3}))\s*|\s+but\s+/), hello = /^\W*(?:hi|hello|hey|good )/i.test(line); return parts.filter((x, i) => !(hello && i === 1 && x.trim().split(/\s+/).length === 1)); })
    .map(x => x.replace(/^[\s*•\-–]+/, '').replace(/[\s.]+$/, '')).filter(x => /[a-z]{3}/i.test(x) && !CHATTER.test(x) && !perSqm(x) && !junk(x) && !Object.keys(listing(x, deal || null)).filter(k => k !== 'deal').length);
  // A detail said about the rooms or the parking, such as "3 bedrooms all on the second floor".
  const about = raw => raw.split('\n').flatMap(line => line.split(/(?<=\D)\.\s+|[;•*]\s*|\s+but\s+/)).map(x => x.replace(/^[\s*•\-–]+/, '').replace(/[\s.]+$/, '')).filter(x => {
    const m = x.match(/^.*\b(?:t\s*&\s*b|baths?|bathrooms?|bedrooms?|br|cars?|garage|parking|carport)\b/i), rest = m && x.slice(m[0].length).trim();
    return rest && !/\d|[,:|/]/.test(rest) && rest.split(/\s+/).length > 2 && !CHATTER.test(rest) && !Object.keys(listing(rest)).length && !Object.keys(listing(x)).some(k => ['address', 'village', 'price', 'other', 'tenants', 'condition', 'type', 'brgy', 'city'].includes(k));
  }).map(x => x.replace(/\b\d+(?:\.5)?\s*(?=\w)/g, '').replace(/t\s*&\s*b/i, 'T&B').replace(/\bbr\b/i, 'bedrooms'));
  // Every listing is different. Whatever has no field of its own goes to Other Details, so nothing is lost.
  // Words about the deal, and phone numbers, go to the private notes.
  const PRIVATE = /\b(?:arrang\w*|schedul\w*|appointments?|notice)\b.{0,60}\b(?:view(?:ings?)|visits?|ocular|tripping)\b|\b(?:viewings?|visits?|ocular|tripping)\b.{0,60}\b(?:arrang\w*|schedul\w*|appointments?|notice|coordinat\w*)|\b(?:days?|hours?|hrs?)['’]?s?\b.{0,12}\bnotice\b|\bcaretaker\b|may[- ]?ari|ahente|professional fee|\bp\.?f\b|brokerage|\bejs\b|extra-?\s?judicial|estate tax|commission|\bcomm\b|co-?\s?brok|sharing|last price|lowest|bottom price|net (?:to|price)|motivated|urgent|\bowner\b|\bseller\b|\bagents?\b|\bbrokers?\b|\bbuyers?\b|\bcontact\b|\bcall\b|\btext\b|viber|whatsapp|telegram|@|https?:|\+?\d[\d\s-]{8,}/i;
  // "9 Pine" alone on a line is an address, and "2 Kitchens" is not.
  const THINGS = /^(?:kitchen|storey|story|floor|lot|unit|hectare|bed|bath|room|toilet|parking|slot|car|garage|carport|aircon|split|title|tct|sqm|sq|m2|meter|metre|million|thousand|k|m|yr|year|month|week|day|hour|hr|min|minute|sec|door|gate|phase|block|blk|building|bldg|balcon|terrace|lanai|den|office|helper|maid|driver|living|dining|family|master|powder|closet|cabinet|pool|garden|tower|level|deck|broker|agent|buyer|owner|pax|person|seater|km|kilometer|percent|kva|hp|ton|solar|panel|genset|tank|water|adv|dep|pdc|check|new|big|small|large|spacious|bedroom|br|tb|cr)/i;
  const spotted = x => { const m = x.match(/^(?:(address|location|add)\s*[:\-]\s*)?#?(\d{1,4}[a-z]?)\s+([a-zñ][a-zñ.'’-]+(?:\s+[a-zñ][a-zñ.'’-]+){0,2})$/i); return m && (m[1] || (!THINGS.test(m[3]) && !/s$/i.test(m[3]) && m[3].split(/\s+/).length < 3)) ? { at: `${m[2].toUpperCase()} ${m[3]}`, sure: !!m[1] || /^[A-ZÑ]/.test(m[3]) } : null; };
  function read(raw, deal) {
    const o = listing(raw, deal || dealOf(raw)), up = x => x.trim().replace(/^./, c => c.toUpperCase()), uniq = a => [...new Map(a.filter(Boolean).map(x => [flat(x), up(x)])).values()], left = skipped(raw, o.deal), spots = []; let place_ = '';
    for (const [i, x] of [...left].entries()) { const s = spotted(x); if (!s) continue; left[i] = ''; if (s.sure && !o.address && !place_) place_ = s.at; else if (!flat(o.address || place_).includes(flat(s.at))) spots.push('Address: ' + s.at); }
    if (place_) o.address = place_;
    const other = uniq([o.other, ...about(raw), ...gated(raw), ...left.filter(x => !PRIVATE.test(x))]).join('. '), remarks = uniq([o.remarks, ...left.filter(x => PRIVATE.test(x)), ...spots]).join('. ');
    if (other) o.other = other; if (remarks) o.remarks = remarks; const two = twoPrices(raw, o.price); if (two) o.check = [two]; if (giver(raw)) o.giver = giver(raw);
    return landed(neat(o), raw);
  }
  // "Occupant till mid 2028" reads "Occupied until mid 2028".
  const occupancy = t => (t || '').replace(/^(?:currently[ \t]+)?(?:(?:with|has)[ \t]+)?(?:an?[ \t]+)?(?:existing[ \t]+)?(occupants?|occupied|tenants?|tenanted|leased(?:[ \t]+out)?|rented(?:[ \t]+out)?)[\s,:-]*(?:until|till?|'til|up to|hanggang)[ \t]+/i, (m, w) => (/^occ/i.test(w) ? 'Occupied' : /^ten/i.test(w) ? 'Tenanted' : /^lea/i.test(w) ? 'Leased' : 'Rented') + ' until ');
  // Takes out what another field already says, and chat that is not a fact. The whole message is always kept with the listing.
  const EVERYDAY = new Set('the a an and with in on of to for is are was were it its this that has have by at all only but also being sold sale selling fs around about ago year years built constructed renovated house property unit sqm sq m psm per square meter meters price priced asking php p area size la fa located situated i we you'.split(' '));
  const ASK = /\?\s*$|^\W*which\b|^\W*(?:pls|please|kindly)\b|\blet (?:me|us) know\b|\bmessage me\b|\bif you have (?:a|any)\b|\bsen[dt]\b[^.]{0,20}\b(?:pics?|photos?|pictures?)\b/i;
  const cutUp = s => (s || '').split(/(?<=\D)\.\s+|\n+|(?<=\?)\s+/).map(x => x.trim().replace(/[.\s]+$/, '')).filter(Boolean);
  const heavy = x => flat(x.replace(new RegExp(`\\b(?:${FEE})`, 'gi'), 'commission')).split(' ').filter(w => (w.length > 2 || /\d/.test(w)) && !EVERYDAY.has(w) && !['price', 'listing', 'yet', 'not'].includes(w)).map(w => w.slice(0, 5));
  const alike = (a, b) => { const x = [...new Set(heavy(a))], y = [...new Set(heavy(b))], [s, l] = x.length < y.length ? [x, y] : [y, x]; return !s.length || (s.filter(w => l.includes(w)).length / s.length >= .6 && x.concat(y).filter(w => /\d/.test(w)).every(w => !/\d/.test(s.join()) || (x.includes(w) && y.includes(w)))); };
  // The same fact, also in other words.
  const sameFact = (a, b) => flat(a) === flat(b) || (heavy(a).length > 0 && heavy(b).length > 0 && alike(a, b));
  const together = list => list.reduce((out, x) => out.some(y => alike(x, y)) ? out : [...out, x], []);
  function neat(o) {
    // 3.5 T&B is 3 T&B and a powder room.
    if (o.baths > 1 && o.baths % 1) { o.baths = Math.floor(o.baths); o.powder ??= 1; }
    for (const k of ['condition', 'tenants', 'other', 'remarks', 'taxes']) if (o[k]) o[k] = o[k].replace(/[ \t]+/g, ' ');
    if (o.tenants) o.tenants = occupancy(o.tenants);
    const known = new Set(flat(['type', 'class', 'condition', 'tenants', 'village', 'brgy', 'city', 'address', 'unit', 'block', 'furnish', 'facing', 'shape', 'gate', 'guard', 'building', 'level', 'zoning', 'titleNote', 'titleHolder', 'upfront', 'term', 'movein', 'repairs'].map(k => o[k] || '').join(' ')).split(' ')), add = (on, words) => { if (on) for (const w of words.split(' ')) known.add(w); };
    for (const k of NUMS) if (o[k]) known.add(flat(String(o[k])));
    add(o.beds, 'br bedroom bedrooms'); add(o.baths, 't b tb bath baths bathroom bathrooms toilet toilets cr'); add(o.cars, 'cg ps car cars garage parking slot slots carport'); add(o.maid, 'maid maids room rooms'); add(o.powder, 'powder room'); add(o.floors, 'storey storeys story floors'); add(o.lot, 'lot'); add(o.floor, 'floor'); add(o.deal, 'rent rental lease monthly month'); add(o.upfront, 'adv dep mos months month security'); add(o.term, 'min minimum lease contract term yr yrs year');
    const each = o.price && o.lot ? Math.round(o.price / o.lot) : 0, money = [o.price, o.rent, each, o.lotMax && 0].filter(Boolean).flatMap(v => [v, v / 1e3 + 'k', v / 1e6 + 'm', v / 1e6]).map(v => flat(String(v)));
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
    const out = [], n = x => Math.round(x).toLocaleString('en-US'), each_ = money(raw.replace(/https?:\/+\S+/gi, ' ')).each, said = v.deal && each_ < 5000 ? 0 : each_, size = v.type === 'Condo' ? v.floor || v.lot : v.lot || v.floor;
    if (said && v.price && size) {
      const near = x => x && [x, v.lotMax && x === v.lot ? v.lotMax : 0, v.floorMax && x === v.floor ? v.floorMax : 0].some(y => y && Math.abs(v.price / y / said - 1) < .03);
      if (!near(v.lot) && !near(v.floor)) { out.push(`₱${n(v.price)} for ${n(size)} sqm is ₱${n(v.price / size)} per sqm, but the message says ₱${n(said)}. Check the area and the price.`); return out; }
    }
    if (v.lot && v.lot < 25 && v.type !== 'Condo') out.push(`A lot of ${v.lot} sqm is very small.`);
    else if (v.lot && v.price && v.type !== 'Condo' && v.price / v.lot > 2e6) out.push(`That is ₱${n(v.price / v.lot)} per sqm of lot, which is very high.`);
    if (v.lot && v.price && v.price / v.lot < 3000 && v.class !== 'Agricultural') out.push(`That is only ₱${n(v.price / v.lot)} per sqm of lot.`);
    if (v.price && v.price < 3e5) out.push(`A sale price of ₱${n(v.price)} is very low. Is it the monthly rent?`);
    if (v.rent && (v.rent < 3000 || v.rent > 5e6)) out.push(`A monthly rent of ₱${n(v.rent)} is very ${v.rent < 3000 ? 'low' : 'high. Is it the sale price?'}`.replace(/low$/, 'low.'));
    if (v.floor && v.floor < 12) out.push(`A floor area of ${v.floor} sqm is very small.`);
    if (v.beds > 20 || v.baths > 25) out.push('That is a lot of rooms.');
    return out;
  }

  // ---- A second look at the price ----
  // Finds every amount that could be the asking price, whatever Google AI says. An old price, a lowest price, a loan or a cost is set aside.
  const SETASIDE = /\b(?:dati|dating|was|were|before|previous\w*|former\w*|original\w*|old|from|una|noon|nung|last|lowest|sagad|bottom|minimum|can do|kaya|as low|balance|loan|mortgag\w*|\w*sangla|utang|bank|bangko|zonal|apprais\w*|assess\w*|market value|nag-?offer|offered|an offer|tax|cgt|ewt|dst|vat (?:is|of)|fees?|comm\w*|down ?payment|dp|equity|reservation|amort\w*|income|renovation|spent|worth|sold (?:for|at)|neighbou?r)\b/i;
  const sums = (raw, main) => {
    const t = noDues(raw.replace(/https?:\/+\S+/gi, ' ').replace(/[*_~]/g, '')).replace(MONTHLY, ' ').replace(/(\d)\s*(or|o|\/|-|–|to)\s*(?=(?:₱|php|p)?\s*\d[\d.]*\s*(?:m|mil\w*)\b)/gi, (m, d, w) => d + 'M ' + w + ' ').replace(/(\d+M) (?:-|–|\/) /g, '$1 or ');
    const all = [...t.matchAll(/(?:₱|php\.?|\bp)?\s*(?:(\d[\d,]*(?:\.\d+)?)\s*(?:mm|m|mil|millions?|milyong?)\b(?![²2])(?!\s*(?:wide|front|x\b|by\b|deep|ceiling|high|tall|road|away|from|depth|long))|(\d{1,3}(?:,\d{3}){2,}|\d{7,10}\b))(?!\s*(?:\/|per)\s*(?:sq|m2))/gi)].map(m => ({ v: Math.round(m[1] ? num(m[1]) * 1e6 : num(m[2])), at: m.index, end: m.index + m[0].length }));
    const edge = /[\n;]|[.,?!](?=\s|$)|\b(?:but|pero|now|ngayon|tapos|then|or|o)\b/i;
    return all.map((x, i) => {
      const before = t.slice(all[i - 1]?.end || 0, x.at).split(edge).pop().slice(-45), after = t.slice(x.end, all[i + 1]?.at ?? t.length).split(edge)[0].slice(0, 45), kind = (before.match(/\b(gross|net)\b[^a-z]*$/i) || after.match(/^\W*(gross|net)\b/i) || [])[1];
      return { v: x.v, kind: kind?.toLowerCase() || '', aside: SETASIDE.test(before) || (!kind && SETASIDE.test(after.split(/\s+/).slice(0, 5).join(' '))) };
    }).filter(x => x.v >= 1e6 && (!main || (x.v >= main * .4 && x.v <= main * 2.5)));
  };
  function twoPrices(raw, price) {
    if (!price) return ''; const all = sums(raw, price), main = [...new Map(all.filter(x => !x.aside).map(x => [x.v, x])).values()], say = x => '₱' + comma(x.v) + (x.kind ? ' ' + x.kind : ''), list = main.map(say);
    if (main.length > 1) return `The message gives ${main.length === 2 ? 'two' : 'several'} prices: ${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}. Which one should the listing show?`;
    return main.length && main[0].v !== price && all.some(x => x.v === price) ? `Which is the asking price now, ₱${comma(price)} or ${say(main[0])}?` : '';
  }

  // Google AI does the reading. The rules only check it: a number must be in the message, a private fact never becomes a public one,
  // and where the two plainly disagree on who pays, it stays open and the broker is asked. Without Google AI, read() is used by itself.
  const TEXTS = ['condition', 'building', 'level', 'shape', 'zoning', 'tenants', 'taxes', 'unit'], NUMS = ['lot', 'lotMax', 'floor', 'floorMax', 'beds', 'baths', 'powder', 'maid', 'cars', 'floors', 'dues', 'front'];
  const LABEL = { price: 'price', lot: 'lot area', floor: 'floor area', beds: 'number of bedrooms', baths: 'number of baths', cars: 'number of cars', dues: 'monthly dues', floors: 'number of floors', front: 'frontage', lastPrice: 'lowest price', rent: 'monthly rent' };
  const LINE = { sellerTax: 'the CGT/EWT', vat: 'the VAT', broker: 'the broker’s fee', dst: 'the documentary stamp tax', transfer: 'the transfer tax', registration: 'the registration fees', notary: 'the notary fees', misc: 'the misc. fees', estate: 'the estate tax', ejsFees: 'the EJS costs' };
  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, isa: 1, isang: 1, dalawa: 2, dalawang: 2, tatlo: 3, tatlong: 3, apat: 4, lima: 5, limang: 5, anim: 6, pito: 7, pitong: 7, walo: 8, walong: 8, siyam: 9, sampu: 10, sampung: 10, dos: 2, tres: 3, kwatro: 4, singko: 5, onse: 11, dose: 12, dalawampu: 20, dalawampung: 20, tatlumpu: 30, tatlumpung: 30, apatnapu: 40, apatnapung: 40, limampu: 50, limampung: 50 };
  const TAGALOG = /\b(?:ang|ng|mga|sa|po|na|yung|ito|yan|pa|kay|si|daw|lang|kasama|sagot|bahala|may|hindi)\b/gi, isTagalog = t => (t.match(TAGALOG) || []).length > 1;
  const SHORT_CITY = { qc: 'Quezon City', sj: 'San Juan', sjc: 'San Juan', manda: 'Mandaluyong', maynila: 'Manila', kyusi: 'Quezon City', paranaque: 'Parañaque', 'las pinas': 'Las Piñas' };
  const comma = n => n.toLocaleString('en-US');
  // With a reply to questions, the rules only read the reply, so the questions themselves are never taken for facts.
  function merge(raw, ai, said = raw, fixed) {
    const rental = fixed || dealOf(said), r = read(said, rental), bare = raw.replace(/https?:\/+\S+/gi, ' '), text = ' ' + flat(bare) + ' ', has = new Set([1]), o = {}, flags = [], plainly = !isTagalog(bare) && !/\b(?:except|other than|but not|unless)\b/i.test(bare);
    const hectares = bare.match(new RegExp(`\\b(\\d+(?:\\.\\d+)?|${Object.keys(WORDS).join('|')})[ -]+(?:hectares?|ektarya)`, 'i')), land = hectares && (WORDS[hectares[1].toLowerCase()] || Number(hectares[1])) * 1e4; if (land) has.add(land);
    for (const m of bare.matchAll(/(\d[\d,]*(?:\.\d+)?)[ \t]*(k\b|m\b|mm\b|mil|million|thousand|ha\b|hectares?|ektarya)?/gi)) { const v = num(m[1]), u = m[2] || ''; has.add(v); if (v < 20 && v % 1) has.add(Math.floor(v)); if (u) has.add(Math.round(v * (/^[kt]/i.test(u) ? 1e3 : /^[he]/i.test(u) ? 1e4 : 1e6))); else if (v >= 1 && v < 1000) has.add(Math.round(v * 1e6)); }
    for (const w in WORDS) if (text.includes(' ' + w + ' ')) has.add(WORDS[w]);
    const spelled = /\b(?:million|milyon|milyong|libo|libong|thousand|hundred|daan|daang|hectares?|ektarya)\b/i.test(bare);
    const real = (v, share = .99) => { if (typeof v !== 'string' || !v.trim() || v.length > 1500) return false; const w = flat(v).split(' '); return w.filter(x => text.includes(x)).length >= w.length * share; };
    const clean = v => v.trim().replace(/[.,;\s]+$/, '').replace(/^./, c => c.toUpperCase());
    // Google writes in English, so its words can differ from the message, but every number has to come from it.
    const fair = v => typeof v === 'string' && !!v.trim() && v.length < 400 && (v.match(/\d[\d,]*(?:\.\d+)?/g) || []).every(n => has.has(num(n)) || text.includes(flat(n)));
    const number = k => {
      const v = Number(ai[k]); if (!(v > 0)) return;
      if (has.has(v)) { o[k] = v; return; }
      if (spelled && v >= 100 && ['price', 'lastPrice', 'lot', 'dues'].includes(k)) { o[k] = v; flags.push([k, `The message spells out the ${LABEL[k]}. Is ${comma(v)} right?`]); return; }
      if (r[k]) o[k] = r[k]; if (LABEL[k]) flags.push([k, `Please check the ${LABEL[k]}. Google AI read ${comma(v)}, but that is not in the message.`]);
    };
    // For Sale unless the message says otherwise. The rent a tenant pays now is not an offer to rent it out.
    const deal = fixed || (['rent', 'both'].includes(ai.deal) && /rent|leas|upa|month|buwan|\bmo\b|\bfr\b/i.test(raw) ? ai.deal : ai.deal === 'sale' ? undefined : rental); if (deal) o.deal = deal;
    if (ai.deal === 'sale' && !fixed && rental) flags.push(['price', `Is it for sale${rental === 'both' ? ' only, or also for rent' : ' or for rent'}?`]);
    if (deal === 'rent' && !(Number(ai.rent) > 0) && Number(ai.price) > 0) ai = { ...ai, rent: ai.price }; if (deal === 'rent') ai = { ...ai, price: undefined, lastPrice: undefined };
    for (const k of NUMS) number(k); for (const k of ['beds', 'baths', 'cars', 'dues']) if (plainly && ai[k] === undefined && !o[k] && r[k]) o[k] = r[k];
    if (land && !o.lot && !(Number(ai.lot) > 0)) o.lot = land; for (const k of ['lot', 'floor']) if (!(o[k + 'Max'] > o[k])) delete o[k + 'Max'];
    // Sizes and the price are too important to lose. If only the rules found one, it is used, and the broker is asked.
    for (const [k, other] of [['lot', 'floor'], ['floor', 'lot']]) if (!o[k] && r[k] && r[k] !== o[other]) { o[k] = r[k]; if (r[k + 'Max']) o[k + 'Max'] = r[k + 'Max']; flags.push([k, `Is ${comma(r[k])} sqm the ${LABEL[k]}?`]); }
    if (['Lot', 'House and lot', 'Townhouse', 'Condo', 'Commercial'].includes(ai.type)) o.type = ai.type; else if (r.type) o.type = r.type;
    if (o.type === 'Townhouse' && o.lot > o.floor * 1.5) flags.push(['lot', `Is ${comma(o.lot)} sqm the lot area and ${comma(o.floor)} sqm the floor area? That is unusual for a townhouse.`]);
    if (o.type === 'Commercial' && r.type === 'Lot' && !o.floor) o.type = 'Lot';
    const rate = has.has(Number(ai.perSqm)) && Number(ai.perSqm) > 1 ? Number(ai.perSqm) : money(raw).each, lease = deal === 'rent' || (deal === 'both' && rate < 5000), each = lease ? 0 : rate, size = o.type === 'Condo' ? o.floor || o.lot : o.lot || o.floor, by = each && size ? Math.round(each * size) : 0;
    if (deal) {
      const area = o.type === 'Lot' ? o.lot || o.floor : o.floor || o.lot, v = Number(ai.rent), sum = lease && rate && area ? Math.round(rate * area) : 0; for (const x of [...has]) if (x > 2 && x < 1000) has.add(Math.round(x * 1000));
      if (sum && (!(v > 0) || Math.abs(v / sum - 1) < .01 || v === rate)) o.rent = sum; else number('rent');
      if (!o.rent && r.rent) { o.rent = r.rent; flags.push(['price', `Is ₱${comma(r.rent)} the monthly rent?`]); }
      for (const k of ['upfront', 'term', 'movein', 'repairs']) if (fair(ai[k])) o[k] = clean(ai[k]); else if (plainly && r[k]) o[k] = r[k];
    }
    if (deal === 'rent') delete r.price;
    if (Number(ai.price) > 0 && by && Math.abs(ai.price / by - 1) < .01) o.price = Math.round(ai.price); else number('price');
    if (!o.price && by) { o.price = by; o.priceNote = `₱${comma(each)} per sqm`; } else if (!o.price && r.price) { o.price = r.price; flags.push(['price', `Is ₱${comma(r.price)} the asking price?`]); }
    if (o.price && o.price === r.price && r.priceNote) o.priceNote = r.priceNote;
    number('lastPrice'); if (o.lastPrice && o.price && o.lastPrice >= o.price) delete o.lastPrice;
    if (o.type === 'Lot') { if (CLASSES.includes(ai.class) && ([...raw.matchAll(new RegExp(`\\b(?:${CLASS})\\b`, 'gi'))].some(m => classOf(m[0]) === ai.class) || ({ Agricultural: /farm|bukid|palayan|taniman|sakahan/i, Industrial: /bodega|pabrika|factory/i })[ai.class]?.test(raw))) o.class = ai.class; else if (r.class) o.class = r.class; }
    else {
      if (GATES.includes(ai.gate) && (ai.gate === GATES[0] || /compound|(?:shared|common) gate|\bth-?c\b/i.test(raw)) && (ai.gate === GATES[1] || /\bgates?\b|\bth-?g\b|\bgeyt\b/i.test(raw))) o.gate = ai.gate; else if (r.gate) o.gate = r.gate;
      if (GUARDS.includes(ai.guard) && /guard|gwardiya|bantay|security/i.test(raw)) o.guard = ai.guard; else if (r.guard) o.guard = r.guard;
    }
    if (['Fully furnished', 'Semi-furnished', 'Unfurnished', 'Furnished', 'Bare', 'As-is, where-is'].includes(ai.furnish) && /furnish|bare|as[- ]is|\bf\/?f\b|gamit|muwebles/i.test(raw)) o.furnish = ai.furnish;
    if (/^(?:(?:north|south)(?:east|west)?|east|west)$/i.test(ai.facing || '') && /facing|north|south|east|west|orient|harap|silangan|kanluran|hilaga|timog/i.test(raw)) o.facing = clean(ai.facing.toLowerCase());
    if (['Individual/s', 'Corporation'].includes(ai.titleHolder) && /titl|titul|tct|cct|corp|individual|owner|may[- ]?ari|\binc\b/i.test(raw)) o.titleHolder = ai.titleHolder; else if (r.titleHolder) o.titleHolder = r.titleHolder;
    if (r.titleNote) o.titleNote = r.titleNote; else if (fair(ai.titleNote) && /titl|titul|tct|cct|mortgag|sanla|loan|bank|bangko|inherit|mana|heirs|estate|tax dec/i.test(raw)) o.titleNote = ai.titleNote.trim();
    for (const k of TEXTS) if (fair(ai[k])) o[k] = clean(ai[k]); else if (plainly && ai[k] === undefined && ['condition', 'tenants'].includes(k) && r[k]) o[k] = r[k];
    // Names of places are never translated, so they must be in the message. Places the app already knows keep its own spelling.
    const named = k => { if (k === 'city' && typeof ai.city === 'string') ai = { ...ai, city: ai.city.split(',')[0].trim() }; const v = k === 'city' && typeof ai.city === 'string' && text.includes(' ' + flat(ai.city) + ' ') && SHORT_CITY[flat(ai.city)] || (k === 'city' && ai.city === r.city ? r.city : ai[k]); if (typeof v !== 'string' || !v.trim()) return ''; if (k === 'city' && (v === r.city || v !== ai.city || Object.entries(SHORT_CITY).some(([s, c]) => c === v && text.includes(' ' + s + ' ')))) return v; const c = place.find(v, true)?.village; return c && c === r.village ? c : real(v) ? clean(v) : r[k] && flat(r[k]) === flat(v) ? r[k] : ''; };
    for (const k of ['village', 'brgy', 'city']) { const v = named(k); if (v) o[k] = k === 'city' ? v.split(',')[0].trim() : v; }
    const b_ = o.village && BRGYS.find(x => flat(x) === flat(o.village)); if (b_ && !place.find(o.village, true)) { delete o.village; o.brgy ||= b_; }
    if (!o.village && !o.brgy && !o.city) for (const k of ['village', 'brgy', 'city']) if (r[k]) o[k] = r[k];
    if (!o.brgy && r.brgy && r.village === o.village) o.brgy = r.brgy; if (!o.city && r.city && r.village === o.village) o.city = r.city;
    if (real(ai.address, .8)) o.address = clean(ai.address); else if (r.address) o.address = r.address;
    if (o.unit && !real(o.unit)) delete o.unit; if (!o.unit && r.unit) o.unit = r.unit;
    const b = typeof ai.block === 'string' && blockOf(ai.block); if (b && b.match(/\d+/g).every(x => has.has(Number(x)))) o.block = b; else if (r.block) o.block = r.block;
    const known = o.village && place.find(o.village, true); if (known) o.village = known.village;
    if (o.address) o.address = noBlock(o.address); if (!o.address) delete o.address; else if (place.isAH(o.brgy)) o.address = place.street(o.address);
    Object.assign(o, place.complete(o, raw));
    if (/nego|\bneg\b|usap|tawad|tumawad|flexib|offer|discount|pwede pa|adjust/i.test(raw) && (ai.nego === true || r.nego)) o.nego = true;
    if (['gross', 'net'].includes(ai.basis) && (ai.basis === 'gross' ? /gross|\bgrs+\b|inclusive|kasama|included|lahat|all[- ]?in/i : /\bnett?\b|clean|malinis|owner|may[- ]?ari|seller|take/i).test(raw)) o.basis = ai.basis; else if (ai.basis === undefined && ['gross', 'net'].includes(r.basis)) o.basis = r.basis;
    // Who pays. Where the message plainly says the opposite of what Google understood, neither is used.
    const about = /\btax|capital|gains|komisyon|buwis|\bfees?\b|expens|gastos|bayarin|transfer|lipat|\bcgt|ewt\b|\bcwt|\bvat\b|\bdst\b|stamp|regist|notar|comm|\bpf\b|broker|ahente|\bejs\b|estate|lahat|\ball\b/i, broad = /\ball\b|all[- ]in|lahat|\brest\b|\biba\b|every|gastos|bayarin|\bfees\b|expens|transfer|lipat|except|taxes|buwis/i, pays = {}, open = [];
    const theirs = ai.pays && typeof ai.pays === 'object' && about.test(raw) ? ai.pays : {}, any = Object.values(theirs).some(x => ['seller', 'buyer'].includes(x)), side = x => ['seller', 'buyer'].includes(x) ? x : '';
    for (const k of Object.keys(LINE)) {
      const a = broad.test(raw) || new RegExp(`\\b(?:${ITEMS.find(x => x[0] === k)[1]}${k === 'broker' ? '|komisyon|ahente|brkr\\w*|comm\\w*' : k === 'sellerTax' ? '|cap\\w* gain\\w*|tax' : k === 'transfer' ? '|tt|trans\\w*' : k === 'registration' ? '|reg\\w*' : ''})\\b`, 'i').test(raw) ? side(theirs[k]) : '', c = plainly ? side(r.pays?.[k]) : '';
      if (['vat', 'estate', 'ejsFees'].includes(k) && a && !c && !new RegExp(`\\b(?:${ITEMS.find(x => x[0] === k)[1]})\\b`, 'i').test(raw)) continue;
      if (a && c && a !== c) { pays[k] = 'unknown'; open.push(LINE[k]); } else if (a) pays[k] = a; else if (c && !any && !ai.taxes) pays[k] = c; else if (plainly && r.pays?.[k] === 'unknown') pays[k] = 'unknown';
    }
    if (open.length) flags.push(['pays', `Who pays ${open.length > 2 ? 'the taxes and fees' : open.join(' and ')}? The message can be read both ways.`]);
    if (Object.keys(pays).length) o.pays = pays;
    if (!o.basis && new Set(LINES.concat('vat').map(k => side(pays[k])).filter(Boolean)).size > 1) o.basis = 'mixed';
    for (const k of ['pin', 'taxKind']) if (r[k]) o[k] = r[k]; if (r.ejs || ai.ejs === true) o.ejs = true;
    // Details and notes. Each one comes with the words it was taken from, and those must be in the message.
    const mine = new Set(flat(raw).split(' ').map(w => w.slice(0, 5)));
    const list = v => [v].flat().flatMap(x => typeof x === 'string' ? cutUp(x).map(say => ({ say })) : x && typeof x.say === 'string' ? [x] : []).filter(x => {
      if (!fair(x.say)) return false;
      if (typeof x.from === 'string' && x.from.trim()) return real(x.from, .7);
      if (/\bdirect\b/i.test(x.say) && !/direct|direkt|mismo|kausap/i.test(raw)) return false;
      const w = heavy(x.say); return w.length > 0 && w.filter(y => mine.has(y)).length >= w.length * .5;
    }).map(x => clean(x.say));
    // Another price in the message is for the broker only, so it never goes into the details for buyers.
    const spare = sums(raw).map(x => x.v).filter(v => v !== o.price), secret = x => PRIVATE.test(x) || !!spotted(x) || sums(x).some(y => spare.includes(y.v));
    const shown = list(ai.other), hide = [...list(ai.private), ...shown.filter(secret)], show = shown.filter(x => !secret(x));
    // What must never get lost: the commission, a second price, and phone numbers.
    for (const x of cutUp(r.remarks)) if ((PCT.test(x) && HASFEE.test(x) && !hide.some(y => PCT.test(y))) || /^The message has two prices/.test(x)) hide.push(x);
    for (const m of bare.matchAll(/(?:\+?63|\b0)[ -]?9\d{2}[ -]?\d{3}[ -]?\d{4}\b/g)) if (!hide.some(y => y.replace(/\D/g, '').includes(m[0].replace(/\D/g, '').slice(-9)))) hide.push('Contact number: ' + m[0]);
    if (ai.other === undefined && r.other) o.other = r.other; else if (show.length) o.other = show.join('. ');
    if (hide.length) o.remarks = hide.join('. '); else if (ai.private === undefined && r.remarks) o.remarks = r.remarks;
    if (deal === 'rent' && fair(ai.taxes)) o.other = [o.other, clean(ai.taxes)].filter(Boolean).join('. ');
    if (o.price && o.price === o.rent) delete o.price; sided(o); neat(o); unsaid(o, raw); { const g = { broker: 'Broker', client: 'Client' }[ai.giver], mine = giver(raw), hint = g === 'Client' ? /\b(?:my|our|i|we|ko|ako|namin|kami|amin|owner)\b/i : /direct|direkta|comm|brok|agent|ahente|\bpf\b|listing|client|kausap/i; if (mine) o.giver = mine; else if (g && hint.test(raw) && !(CLIENT.test(raw) && AGENT.test(raw))) o.giver = g; } landed(o, raw, ai.landOnly === true && (TORN.test(raw) || OLD.test(raw) || VALUE.test(raw) || /\bluma|\bsira/i.test(raw)));
    const asked = [ai.check].flat().filter(x => x && typeof x.ask === 'string' && x.ask.trim() && x.ask.length < 220 && (typeof x.from !== 'string' || !x.from.trim() || real(x.from, .7))).map(x => x.ask.trim()), rank = k => { const i = ['price', 'pays', 'lot', 'floor'].indexOf(k); return i < 0 ? 9 : i; };
    const ours = flags.sort((x, y) => rank(x[0]) - rank(y[0])).filter(([k]) => !asked.some(y => k === 'price' ? /price|₱/i.test(y) : k === 'pays' ? /pay|tax|fee|commission/i.test(y) : false)).map(x => x[1]);
    // Two prices always come first, unless Google already asked about those same two.
    const two = twoPrices(said, o.price), named_ = [...two.matchAll(/₱([\d,]+)/g)].map(m => num(m[1]) / 1e6), same2 = two && asked.find(y => named_.every(v => flat(y.replace(/,/g, '')).includes(flat(String(v))) || y.includes(comma(v * 1e6)))), check = [same2 || two, ...asked.filter(y => y !== same2), ...ours].filter(Boolean).slice(0, 2);
    if (check.length) o.check = check;
    for (const k in o) if (o[k] === undefined || o[k] === '') delete o[k];
    return o;
  }

  const monthly = s => { const v = amount(s); return v && /^\D*\d{1,3}(?:\.\d+)?\s*$/.test(String(s)) ? v / 1000 : v; };
  return { sameFact, isTagalog, apart, whole, numbered: numbered_, resettle, giver, PICKS, picked, stored, occupancy, twoPrices, sided, monthly, dealOf, split, whoPays, TITLE, doubts, merge, blockOf, noBlock, isVillage, skipped, read, perSqm, listing, same, fits, amount, flat, CLASSES, GATES, GUARDS, onlyGate, neat, clear, cutUp };
})();
if (typeof module !== 'undefined') module.exports = Parse;
