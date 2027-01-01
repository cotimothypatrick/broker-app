// The Listing Card: one picture of a listing for clients, with only the details that were ticked, and the broker’s own name. The app's name is never on it.
const Card = (() => {
  const W = 1080, PAD = 64, BLUE = '#1b2f5b', GOLD = '#e1b157', INK = '#14161c', MUT = '#626773', font = (w, s) => `${w} ${s}px Figtree, Roboto, system-ui, sans-serif`;
  // Breaks words over lines. The last line ends in … when there is more.
  function wrap(c, text, width, most) {
    const out = ['']; for (const w of String(text).split(/\s+/)) { const t = (out.at(-1) + ' ' + w).trim(); if (c.measureText(t).width <= width || !out.at(-1)) out[out.length - 1] = t; else out.push(w); }
    if (out.length > most) { out.length = most; out[most - 1] += '…'; }
    for (const i of out.keys()) while (c.measureText(out[i]).width > width && out[i].length > 2) out[i] = out[i].replace(/.…?$/u, '') + '…';
    return out;
  }
  function fit(c, text, weight, size, width) { do c.font = font(weight, size); while (c.measureText(text).width > width && (size -= 2) > 24); return size; }
  async function make({ photo, tag, prices = [], title, facts = [], note = '', sign = [] }) {
    await Promise.all([400, 600, 700].map(w => document.fonts.load(font(w, 40), 'A₱'))).catch(() => {});
    const el = document.createElement('canvas'), c = el.getContext('2d'), pic = photo && await createImageBitmap(photo).catch(() => null), room = W - 2 * PAD;
    c.font = font(600, 44); const names = wrap(c, title, room, 2); c.font = font(400, 34); const notes = note ? wrap(c, note, room, 2) : [];
    const body = 56 + (pic ? 0 : 84) + prices.length * 92 + names.length * 56 + notes.length * 44 + (facts.length ? 166 : 0) + 50, foot = sign.length ? (sign.length > 1 ? 168 : 124) : 0, top = pic ? Math.max(560, 1350 - body - foot) : 0;
    el.width = W; el.height = top + body + foot; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.fillRect(0, 0, W, el.height);
    const pill = (x, y) => { c.font = font(700, 32); const w = c.measureText(tag).width + 48; c.fillStyle = BLUE; c.beginPath(); c.roundRect(x, y, w, 60, 30); c.fill(); c.fillStyle = '#fff'; c.fillText(tag, x + 24, y + 41); };
    let y = top + 56;
    if (pic) { const k = Math.max(W / pic.width, top / pic.height), w = W / k, t = top / k; c.drawImage(pic, (pic.width - w) / 2, (pic.height - t) / 2, w, t, 0, 0, W, top); pic.close(); if (tag) pill(PAD, 48); }
    else { if (tag) pill(PAD, y); y += 84; }
    for (const [big, small] of prices) { c.fillStyle = BLUE; c.font = font(400, 34); const side = small ? c.measureText(small).width + 24 : 0; fit(c, big, 700, 80, room - side); c.fillText(big, PAD, y + 68); const at = PAD + c.measureText(big).width + 24; c.font = font(400, 34); c.fillStyle = MUT; if (small) c.fillText(small, at, y + 68); y += 92; }
    c.fillStyle = INK; c.font = font(600, 44); for (const t of names) { c.fillText(t, PAD, y + 46); y += 56; }
    c.fillStyle = MUT; c.font = font(400, 34); for (const t of notes) { c.fillText(t, PAD, y + 38); y += 44; }
    if (facts.length) { const gap = 20, w = (room - gap * (facts.length - 1)) / facts.length; y += 30; facts.forEach(([v, n], i) => { const x = PAD + i * (w + gap); c.fillStyle = '#f3f4f7'; c.beginPath(); c.roundRect(x, y, w, 136, 24); c.fill(); c.fillStyle = INK; fit(c, v, 700, 46, w - 40); c.fillText(v, x + 20, y + 66); c.fillStyle = MUT; fit(c, n, 400, 30, w - 40); c.fillText(n, x + 20, y + 110); }); }
    if (foot) { const f = el.height - foot; c.fillStyle = BLUE; c.fillRect(0, f, W, foot); c.fillStyle = GOLD; c.fillRect(0, f, W, 8); c.fillStyle = '#fff'; fit(c, sign[0], 700, 46, room); c.fillText(sign[0], PAD, f + 76); if (sign.length > 1) { const t = sign.slice(1).join(' · '); fit(c, t, 400, 34, room); c.fillText(t, PAD, f + 126); } }
    const b = await new Promise(ok => el.toBlob(ok, 'image/jpeg', .92)); if (!b) throw new Error('The card could not be made'); return new File([b], 'listing-card.jpg', { type: 'image/jpeg' });
  }
  return { make };
})();
