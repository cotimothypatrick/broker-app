// Reads the words in a screenshot or photo, on this device. The picture is not sent anywhere.
const Reader = (() => {
  const TIME = /(?:^|\s)\d{1,2}[:.]\d\d\s?(?:[ap]\.?\s?m\.?)?\W{0,6}$/i;
  const SEEN = /\b(?:last seen|active (?:now|\d)|online\b|typing)/i;
  const DAY = /^\W*(?:today|yesterday|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?)\b[\s,\d]*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?[a-z]*[\s,\d]*\W*$/i;
  const CHAT = /^\W*(?:hi|hello|hey|good (?:morning|afternoon|evening|day)|merry|happy|blessed|thanks?|thank you|noted|ok(?:ay)?|sure|yes|no|type a message|message|aa)\b/i;
  const tidy = t => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/(^|[\s,.(])[|l](?=\s+[a-z])/g, '$1I').replace(/\s*[|\\_~«»<>]+\s*$/g, '').replace(/^\s*[|\\_~«»<>]+\s*/g, '')
    .replace(/\bs[qg9]{1,2}\.?\s?m\b/gi, 'sqm').replace(/[#£€¥](?=\d{1,3}(?:,\d{3})+|\d[\d.]*\s*[mk]\b)/gi, '₱').replace(/\s+/g, ' ').trim();

  // Takes lines with their positions. Gives whole messages, newest first, with wrapped lines joined again.
  function messages(lines, width) {
    const out = []; let now = [], name = '', timed = false;
    const end = () => { if (now.length) out.push(now); now = []; };
    lines.forEach((l, i) => {
      const text = tidy(l.text);
      if (i < 8 && !out.length && SEEN.test(text)) { name = now.map(x => x.text).pop() || ''; now = []; return; }
      if (DAY.test(text)) return end();
      const t = text.match(TIME), rest = t ? text.slice(0, t.index).trim() : text;
      if ((rest.match(/[a-zñ0-9]/gi) || []).length > 1 && !(l.confidence < 40)) now.push({ ...l, text: rest });
      if (t) { timed = true; end(); }
    });
    end();
    const texts = out.map(m => {
      const right = Math.max(...m.map(l => l.x1), ...out.filter(o => Math.abs(o[0].x0 - m[0].x0) < width * .03).flat().map(l => l.x1));
      let s = '';
      m.forEach((l, i) => {
        const p = m[i - 1]; if (!p) { s = l.text; return; }
        const tall = p.y1 - p.y0, gap = l.y0 - p.y1 > tall * 1.6;
        // A line was wrapped if the next word would not have fitted on it.
        const wrapped = !gap && p.x1 + (l.first || 0) + tall * .3 > right * .985 && !/^[-•*]/.test(l.text);
        s += (gap ? '\n\n' : wrapped ? ' ' : '\n') + l.text;
      });
      return s;
    }).filter((t, i, a) => a.indexOf(t) === i);
    const info = t => Object.keys(Parse.listing(t)).some(k => k !== 'remarks' && k !== 'priceNote') || Parse.perSqm(t);
    const useful = texts.filter(t => info(t) || !(CHAT.test(t) || t.split(/\s+/).length < 3));
    name = name.replace(/^[^a-zñ]+|[^a-zñ.)]+$/gi, '').replace(/,?\s*(?:19|20)\d\d$/, '').trim();
    return { name: /[a-z]{2}/i.test(name) ? name : '', messages: (timed ? useful.reverse() : useful).filter((t, i, a) => info(t) || a.length > 1 || t.length > 20) };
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
  async function prepare(blob) {
    const bmp = await createImageBitmap(blob), long = Math.max(bmp.width, bmp.height), k = bmp.width < 700 ? Math.min(2, 1080 / bmp.width) : Math.min(1, Math.max(3000 / long, Math.min(1, 1080 / bmp.width)));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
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
  async function read(blobs) {
    clearTimeout(stop); const w = await start(), all = []; let name = '';
    try {
      for (const b of blobs) {
        const c = await prepare(b), { data } = await w.recognize(c, {}, { blocks: true });
        const lines = (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => ({ text: l.text, confidence: l.confidence, ...l.bbox, first: l.words[0] ? l.words[0].bbox.x1 - l.words[0].bbox.x0 : 0, x1: Math.max(...l.words.filter(x => /[a-z0-9]/i.test(x.text)).map(x => x.bbox.x1), l.bbox.x0) }));
        const r = messages(lines, c.width); name ||= r.name; all.push(...r.messages.filter(m => !all.includes(m)));
      }
    } finally { stop = setTimeout(() => { engine = null; w.terminate(); }, 60000); }
    return { name, listings: group(all) };
  }
  return { read, messages, group };
})();
if (typeof module !== 'undefined') module.exports = Reader;
