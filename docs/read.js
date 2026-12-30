// Reads the words in a screenshot or photo, on this device. The picture is not sent anywhere.
const Reader = (() => {
  const TIME = /(?:^|\s)\d{1,2}[:.]\d\d\s?(?:[ap]\.?\s?m\.?)?\W{0,6}$/i;
  const SEEN = /\b(?:last seen|active (?:now|\d)|online\b|typing)/i;
  const DAY = /^\W*(?:today|yesterday|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?)\b[\s,\d]*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?[a-z]*[\s,\d]*\W*$/i;
  const CHAT = /^\W*(?:hi|hello|hey|good (?:morning|afternoon|evening|day)|merry|happy|blessed|thanks?|thank you|noted|ok(?:ay)?|sure|yes|no|type a message|message|aa)\b/i;
  const tidy = t => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/(^|[\s,.(])[|l](?=\s+[a-z])/g, '$1I').replace(/\s*[|\\_~«»<>]+\s*$/g, '').replace(/^\s*[|\\_~«»<>]+\s*/g, '')
    .replace(/\bs[qg9]{1,2}\.?\s?m\b/gi, 'sqm').replace(/[#£€¥](?=\d{1,3}(?:,\d{3})+|\d[\d.]*\s*[mk]\b)/gi, '₱').replace(/\s+[()]\s*$/, '').replace(/\s+/g, ' ').trim();
  // A date between messages, even if its first letters came out wrong.
  const DATED = /^.{0,14}\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\W*\w?\W*$/i;

  // Buttons, link previews and links. A link in a picture is never used: one wrong letter opens another place.
  const LINK = /^\W*(?:https?:\/*\S*|\S*(?:goo\.gl|maps\.app)\S*|\/\S{6,})\W*$/i, BUTTON = /^\W*(?:message|type a message|suggest replies|google maps|forwarded(?: message)?|read more|see more|edited|(?:\d+ )?unread messages?|reply|share|aa)\W*$/i;
  // Takes lines with their positions. Gives whole messages, newest first, with wrapped lines joined again.
  function messages(lines, width) {
    const out = []; let now = [], name = '', timed = false, link = false;
    // Words inside a map or a photo come out unsure, or much smaller than the chat itself.
    const wide = l => l.letter || (l.x1 - l.x0) / Math.max(1, l.text.trim().length), sizes = lines.filter(l => l.confidence >= 85 && l.text.trim().length > 7).map(wide).sort((a, b) => a - b), usual = sizes[sizes.length >> 1] || 0;
    const unclear = l => l.confidence < 62 || (l.confidence < 78 && /[©®{}=<>@§¢¥]/.test(l.text)) || (l.text.trim().length > 7 && wide(l) < usual * .75);
    const end = () => { if (now.length) out.push(now); now = []; };
    lines.forEach((l, i) => {
      const text = tidy(l.text);
      if (i < 8 && !out.length && SEEN.test(text)) { name = tidy(lines[i - 1]?.head ?? lines[i - 1]?.text ?? ''); now = []; return; }
      if (DAY.test(text) || (DATED.test(text) && l.x0 > width * .25 && l.x1 < width * .75)) return end();
      if (!(l.confidence < 62) || /https?:|goo\.gl/i.test(text)) if (LINK.test(text)) { link = true; return; }
      if (BUTTON.test(text)) return;
      const t = !(l.confidence < 50) && text.match(TIME), rest = t ? text.slice(0, t.index).trim() : text;
      if ((rest.match(/[a-zñ0-9]/gi) || []).length > 1 && !unclear(l)) now.push({ ...l, text: rest });
      if (t) { timed = true; end(); }
    });
    end();
    const mine = new Set(), texts = out.map(m => {
      const right = Math.max(...m.map(l => l.x1), ...out.filter(o => Math.abs(o[0].x0 - m[0].x0) < width * .03).flat().map(l => l.x1));
      let s = '';
      m.forEach((l, i) => {
        const p = m[i - 1]; if (!p) { s = l.text; return; }
        const tall = p.y1 - p.y0, gap = l.y0 - p.y1 > tall * 1.6;
        // A line was wrapped if the next word would not have fitted on it.
        const wrapped = !gap && p.x1 + (l.first || 0) + tall * .3 > right * .985 && !/^[-•*]/.test(l.text);
        s += (gap ? '\n\n' : wrapped ? ' ' : '\n') + l.text;
      });
      // Your own messages sit on the right.
      if ([...m].sort((a, b) => a.x0 - b.x0)[m.length >> 1].x0 > width * .22) mine.add(s);
      return s;
    }).filter((t, i, a) => a.indexOf(t) === i);
    const info = t => Object.keys(Parse.listing(t)).some(k => k !== 'remarks' && k !== 'priceNote') || Parse.perSqm(t);
    const useful = texts.filter(t => info(t) || !(CHAT.test(t) || t.split(/\s+/).length < 3));
    name = name.replace(/^[^a-zñ]+|[^a-zñ.)]+$/gi, '').replace(/,?\s*(?:19|20)\d\d$/, '').trim();
    const told = useful.filter(info); if (told.length && told.every(t => mine.has(t))) name = '';
    // Your own questions and replies are not part of what they told you.
    if (told.some(t => !mine.has(t))) for (let i = useful.length; i--;) if (mine.has(useful[i])) useful.splice(i, 1);
    return { link, name: /[a-z]{2}/i.test(name) ? name : '', messages: (timed ? useful.reverse() : useful).filter((t, i, a) => info(t) || a.length > 1 || t.length > 20) };
  }
  // Messages about the same property stay together. A different village, address or lot size starts another one.
  function group(list) {
    const groups = [];
    for (const text of list) {
      const p = Parse.listing(text), differs = (g, k) => g[k] && p[k] && Parse.flat(String(g[k])) !== Parse.flat(String(p[k]));
      const fit = groups.find(g => !['village', 'brgy', 'address', 'unit', 'lot'].some(k => differs(g.p, k)));
      if (fit) { fit.text += '\n\n' + text; fit.p = { ...p, ...fit.p }; } else groups.push({ text, p });
    }
    return groups.filter(g => Object.keys(g.p).length || Parse.perSqm(g.text)).map(g => g.text);
  }

  // Dark chats and big photos read better as a plain light picture of a normal size.
  async function prepare(blob, max = 0, turn = 0) {
    const bmp = await createImageBitmap(blob), long = Math.max(bmp.width, bmp.height), k = max ? Math.min(1, max / long) : bmp.width < 700 ? Math.min(2, 1080 / bmp.width) : Math.min(1, Math.max(3000 / long, Math.min(1, 1080 / bmp.width)));
    const c = document.createElement('canvas'); const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), side = turn % 180 !== 0; c.width = side ? h : w; c.height = side ? w : h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.translate(c.width / 2, c.height / 2); g.rotate(turn * Math.PI / 180); g.drawImage(bmp, -w / 2, -h / 2, w, h); bmp.close();
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) { const v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; d[i] = v; sum += v; }
    const dark = sum / (d.length / 4) < 110;
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = dark ? 255 - d[i] : d[i];
    g.putImageData(im, 0, 0); return c;
  }
  let engine = null, stop = 0;
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('The text reader did not load. It needs internet the first time.')); }; document.head.append(s); });
  function start() {
    const at = new URL('ocr/', location.href.split('#')[0]).href;
    return engine ??= (async () => {
      if (!self.Tesseract) await load(at + 'tesseract.min.js');
      return Tesseract.createWorker('eng', 1, { workerPath: at + 'worker.min.js', corePath: at + 'tesseract-core-simd-lstm.wasm.js', langPath: at, workerBlobURL: false, cacheMethod: 'none', gzip: true });
    })().catch(e => { engine = null; throw e instanceof Error ? e : new Error('The text reader did not load. It needs internet the first time.'); });
  }
  async function look(w, blob, max, turn) {
    const c = await prepare(blob, max, turn), { data } = await w.recognize(c, {}, { blocks: true });
    const raw = (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).filter(l => l.words.length), words = raw.flatMap(l => l.words);
    // The part of a line with the most letters, so buttons beside a name are left out.
    const head = l => { const runs = []; l.words.forEach((x, i) => { const p = l.words[i - 1]; if (!p || x.bbox.x0 - p.bbox.x1 > (l.bbox.y1 - l.bbox.y0) * .7) runs.push([]); runs[runs.length - 1].push(x.text); }); return runs.map(r => r.join(' ')).sort((a, b) => (b.match(/[a-zñ]/gi) || []).length - (a.match(/[a-zñ]/gi) || []).length)[0]; };
    const lines = raw.map(l => ({ text: l.text, head: head(l), letter: l.words.reduce((n, x) => n + x.bbox.x1 - x.bbox.x0, 0) / l.words.reduce((n, x) => n + x.text.length, 0), confidence: l.confidence, ...l.bbox, first: l.words[0].bbox.x1 - l.words[0].bbox.x0, x1: Math.max(...l.words.filter(x => /[a-z0-9]/i.test(x.text)).map(x => x.bbox.x1), l.bbox.x0) }));
    return { lines, width: c.width, all: words.length, clear: words.filter(x => x.confidence > 60 && /^\W*[a-z]{3,}\W*$/i.test(x.text)).length, text: raw.map(l => l.text).join(' ').replace(/\s+/g, ' ') };
  }
  const PAPERS = [
    ['CCT', /condominium certificate|condominium unit no/gi],
    ['TCT', /certificate of title|transfer certificate|registry of deeds|register of deeds|land registration|fee simple|technical description|bounded on the|encumbrance|property registration/gi],
    ['Tax Declaration', /tax declaration|declaration of real|assessor|assessed value|assessment level|property (?:identification|index) n/gi],
    ['Tax Receipt', /official receipt|treasurer|real property tax receipt|tax clearance/gi],
    ['Lot Plan', /geodetic|vicinity map|lot plan|location plan|as surveyed|subdivision plan of/gi],
    ['Subdivision Map', /subdivision map|village map|site development plan|(?:subdivision|homeowners|village)[^.]{0,30} map/gi],
  ];
  function paper(text) {
    const hits = PAPERS.map(([k, re]) => [k, new Set((text.toLowerCase().match(re) || [])).size]).sort((a, b) => b[1] - a[1]);
    if (/condominium certificate/i.test(text)) return 'CCT';
    return hits[0][1] ? hits[0][0] : '';
  }
  // Says what a picture is. A page with words is never called a property photo, even if it is sideways or unclear.
  async function sort(blob) {
    const w = await start(); let r = await look(w, blob, 1000), turn = 0;
    if (r.clear < 3 && r.all >= 25) { const side = await look(w, blob, 1000, 90); if (side.clear >= 3) { r = side; turn = 90; } else if (side.clear) { const other = await look(w, blob, 1000, 270); if (other.clear >= 3) { r = other; turn = 270; } } }
    if (r.clear < 3) return { kind: 'photo', sure: true };
    if (r.clear < 12 && !paper(r.text)) for (const t of [180, turn || 90]) { const more = await look(w, blob, 1400, (turn + t) % 360); if (more.clear > r.clear) { r = more; turn = (turn + t) % 360; } }
    let kind = paper(r.text);
    if (!kind) {
      const f = await look(w, blob, 0, turn); kind = paper(f.text);
      if (!kind) {
        const m = messages(f.lines, f.width), list = group(m.messages);
        const full = list.filter(t => Object.keys(Parse.listing(t)).filter(k => !['remarks', 'priceNote'].includes(k)).length >= 3);
        if (full.length) return { kind: 'Screenshot', sure: true, name: m.name, link: m.link, listings: list };
        if (m.name || f.lines.filter(l => TIME.test(l.text)).length > 1) return { kind: 'Screenshot', sure: true, name: m.name, link: m.link, listings: [] };
      }
    }
    // A map of the lots, with its block numbers.
    if (!kind) { const n = (r.text.match(/\b(?:blk|block)\b/gi) || []).length; if (n) kind = n > 2 ? 'Subdivision Map' : 'Lot Plan'; }
    return { kind: kind || 'Other', sure: !!kind };
  }
  // One picture at a time. The reader is put away after a minute without work.
  let line = Promise.resolve();
  const next = job => { clearTimeout(stop); const run = line.then(job); line = run.catch(() => {}).then(() => { clearTimeout(stop); stop = setTimeout(async () => { const e = engine; engine = null; (await e)?.terminate(); }, 60000); }); return run; };
  return { sort: b => next(() => sort(b)), messages, group, paper };
})();
if (typeof module !== 'undefined') module.exports = Reader;
