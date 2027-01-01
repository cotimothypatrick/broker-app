// The Listing Card: a picture of one listing, or a numbered list of several, for clients. It shows only the details that were ticked, and the broker’s own name. The app's name is never on it.
const Card = (() => {
  const W = 1080, PAD = 60, ROOM = W - 2 * PAD, MOST = 5, BLUE = '#1b2f5b', GOLD = '#e1b157', INK = '#14161c', MUT = '#626773', font = (w, s) => `${w} ${s}px Figtree, Roboto, system-ui, sans-serif`;
  // Breaks words over lines of about the same length. The last line ends in … when there is more.
  function wrap(c, text, width, most) {
    const cut = w => { const out = ['']; for (const x of String(text).split(/\s+/)) { const t = (out.at(-1) + ' ' + x).trim(); if (c.measureText(t).width <= w || !out.at(-1)) out[out.length - 1] = t; else out.push(x); } return out; };
    let out = cut(width); if (out.length > 1 && out.length <= most) for (let w = width; w > width / 2; w -= 20) { const t = cut(w); if (t.length > out.length || t.some(x => c.measureText(x).width > width)) break; out = t; }
    if (out.length > most) { out.length = most; out[most - 1] += '…'; }
    return out.map(x => { while (c.measureText(x).width > width && x.length > 2) x = x.replace(/.…?$/u, '') + '…'; return x; });
  }
  const put = (c, text, x, y, color, weight, size, width = ROOM) => { do c.font = font(weight, size); while (c.measureText(text).width > width && (size -= 2) > 24); c.fillStyle = color; c.fillText(text, x, y); return c.measureText(text).width; };
  const box = (c, x, y, w, h, r, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const open = photo => photo ? createImageBitmap(photo).catch(() => null) : null;
  function cover(c, pic, x, y, w, h, r = 0) { const k = Math.max(w / pic.width, h / pic.height), a = w / k, b = h / k; c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip(); c.drawImage(pic, (pic.width - a) / 2, (pic.height - b) / 2, a, b, x, y, w, h); c.restore(); pic.close(); }
  const fonts = () => Promise.all([400, 600, 700].map(w => document.fonts.load(font(w, 40), 'A₱'))).catch(() => {});
  // The broker's own logo for clients, drawn in a 765 x 730 box: white, with a gold doorknob.
  const LOGO = 'M51.6 1H381.8L395 70.7H388.5C378.1 43.7 360.9 12.5 304.8 12.5H237.8V228C302.2 220.8 353.7 224.5 425.8 245.6C508.6 269.8 543.4 289 593.8 289C667.6 289 718.8 230 718.8 150.4C718.8 84.8 677.1 14.9 593.9 14.9H495.8V237.5L454.1 223.5V54C454.1 26.7 446.3 7.8 421.9 7.8V1H592.8C700.8 1 764.3 67.1 764.3 151.9C764.3 241.9 690.2 302.2 599.6 302.2C562.8 302.2 531.5 291.4 495.8 280.9V504.8C495.8 530.5 503.7 546.9 527.8 546.9V553.4H421.9V546.9C441.7 546.9 454.1 537 454.1 503.3V352.1C454.1 293.4 413.3 242 343.7 242C282.3 242 237.8 290.8 237.8 349V506.6C237.8 535.1 249.1 546.9 270 546.9V553.4H164.2V546.9C183.1 546.9 196.2 536.9 196.2 500.9V12.5H127.5C60.1 12.5 49.2 64.6 44.9 70.7H39.2ZM167.8 245.6V264.6C95.6 298.3 47.6 381.9 47.6 480.5C47.6 608.2 129 717.6 253.7 717.6C329.6 717.6 395.1 684.1 417.4 617H424.4L417.7 689.7C363.2 717.6 309.1 729.4 256 729.4C100.7 729.4 0.5 617.8 0.5 478.7C0.5 366.4 69.7 276.1 167.8 245.6Z', TALL = 140, SIDE = PAD + 147 + 40;
  function logo(c, x, y) { c.save(); c.translate(x, y); c.scale(TALL / 730, TALL / 730); c.fillStyle = '#fff'; c.fill(new Path2D(LOGO)); c.fillStyle = GOLD; c.beginPath(); c.arc(405.3, 410.9, 17, 0, 7); c.fill(); c.restore(); }
  // The name, then the other lines of the sign-off, joined where they fit.
  const under = sign => { const c = start()[1], out = []; c.font = font(400, 38); for (const s of sign.slice(1)) { const t = out.length ? out.at(-1) + ' · ' + s : s; if (out.length && c.measureText(t).width <= W - PAD - SIDE) out[out.length - 1] = t; else out.push(s); } return out; };
  const textOf = sign => 50 + under(sign).length * 52, footOf = sign => !sign.length ? 0 : 8 + 96 + Math.max(TALL, textOf(sign));
  function foot(c, sign, y) { if (!sign.length) return; const h = footOf(sign), mid = y + 8 + (h - 8) / 2, t = mid - textOf(sign) / 2; c.fillStyle = BLUE; c.fillRect(0, y, W, h); c.fillStyle = GOLD; c.fillRect(0, y, W, 8); logo(c, PAD, mid - TALL / 2); put(c, sign[0], SIDE, t + 42, '#fff', 700, 52, W - PAD - SIDE); under(sign).forEach((s, i) => put(c, s, SIDE, t + 92 + i * 52, '#e8ebf2', 400, 38, W - PAD - SIDE)); }
  function start() { const el = document.createElement('canvas'); return [el, el.getContext('2d')]; }
  function paper(el, c, h) { el.width = W; el.height = h; c.fillStyle = '#fff'; c.fillRect(0, 0, W, h); }
  const file = async (el, n) => { const b = await new Promise(ok => el.toBlob(ok, 'image/jpeg', .92)); if (!b) throw new Error('The card could not be made'); return new File([b], `listing-card${n ? '-' + (n + 1) : ''}.jpg`, { type: 'image/jpeg' }); };

  async function one({ photo, tag, prices, title, facts, note, sign }) {
    const [el, c] = start(), pic = await open(photo); c.font = font(600, 52); const names = wrap(c, title, ROOM, 2); c.font = font(400, 40); const notes = note ? wrap(c, note, ROOM, 2) : [];
    const body = 44 + (pic ? 0 : 102) + prices.reduce((n, p) => n + (p[1] ? 164 : 112), 0) + 12 + names.length * 60 + notes.length * 50 + (facts.length ? 186 : 0) + 44, top = pic ? Math.max(560, 1350 - body - footOf(sign)) : 0;
    paper(el, c, top + body + footOf(sign)); if (pic) cover(c, pic, 0, 0, W, top);
    let y = top + 44; if (tag) { c.font = font(700, 40); const w = c.measureText(tag).width + 60, at = pic ? 54 : y; box(c, PAD, at, w, 74, 37, BLUE); put(c, tag, PAD + 30, at + 51, '#fff', 700, 40); } if (!pic) y += 102;
    for (const [big, small] of prices) { put(c, big, PAD, y + 88, BLUE, 700, 104); y += 112; if (small) { put(c, small, PAD, y + 32, MUT, 400, 40); y += 52; } }
    y += 12; for (const t of names) { put(c, t, PAD, y + 48, INK, 600, 52); y += 60; }
    for (const t of notes) { put(c, t, PAD, y + 40, MUT, 400, 40); y += 50; }
    if (facts.length) { const gap = 18, w = (ROOM - gap * (facts.length - 1)) / facts.length; y += 30; facts.forEach(([v, n], i) => { const x = PAD + i * (w + gap); box(c, x, y, w, 156, 24, '#f3f4f7'); put(c, v, x + 22, y + 72, INK, 700, 52, w - 40); put(c, n, x + 22, y + 122, MUT, 400, 38, w - 40); }); }
    foot(c, sign, el.height - footOf(sign)); return file(el, 0);
  }
  // A plain drawing stands in for a listing without a photo.
  function sketch(c, land, x, y, w, h) { box(c, x, y, w, h, 26, '#e9edf7'); const at = (px, py) => [x + w * px, y + h * py]; c.beginPath(); (land ? [[.3, .3], [.68, .22], [.74, .72], [.36, .78]] : [[.5, .22], [.76, .44], [.7, .44], [.7, .78], [.3, .78], [.3, .44], [.24, .44]]).forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(...p))); c.closePath(); c.fillStyle = '#c3cde6'; c.fill(); c.strokeStyle = BLUE; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); }
  async function page(list, from, all, sign, n) {
    const [el, c] = start(), tags = new Set(all.map(l => l.tag)), x = PAD + 306, width = W - PAD - x, what = tags.size === 1 && all[0].tag ? ' ' + all[0].tag.toLowerCase().replace(/(^|\s)(for|sale|rent|lease)/g, (m, a, b) => a + (b === 'for' ? b : b[0].toUpperCase() + b.slice(1))) : '';
    const rows = list.map(l => { c.font = font(600, 43); const names = wrap(c, l.title, width, 2), small = [tags.size > 1 && l.tag && l.tag[0] + l.tag.slice(1).toLowerCase(), ...l.prices.map(p => p[1])].filter(Boolean).join(' · '), facts = l.facts.slice(0, 2).map(([v, k]) => k + ' ' + v).join(' · '); return { l, names, small, facts, tall: l.prices.length * 74 + names.length * 50 + (small ? 48 : 0) + (facts ? 48 : 0) + 8 }; }).map(r => ({ ...r, h: Math.max(230, r.tall) + 56 }));
    const pics = await Promise.all(list.map(l => open(l.photo))); paper(el, c, 150 + rows.reduce((s, r) => s + r.h, 0) + 16 + footOf(sign)); put(c, `${all.length} Properties${what}`, PAD, 116, BLUE, 700, 72);
    let y = 150; rows.forEach((r, i) => {
      const mid = y + (r.h - 230) / 2; if (pics[i]) cover(c, pics[i], PAD, mid, 270, 230, 26); else sketch(c, r.l.land, PAD, mid, 270, 230); c.fillStyle = BLUE; c.beginPath(); c.arc(PAD + 45, mid + 45, 33, 0, 7); c.fill(); c.textAlign = 'center'; put(c, String(from + i + 1), PAD + 45, mid + 59, '#fff', 700, 38); c.textAlign = 'left';
      let t = y + (r.h - r.tall) / 2; for (const [big] of r.l.prices) { put(c, big, x, t + 58, BLUE, 700, 68, width); t += 74; } for (const s of r.names) { put(c, s, x, t + 38, INK, 600, 43, width); t += 50; } for (const s of [r.small, r.facts]) if (s) { put(c, s, x, t + 38, MUT, 400, 40, width); t += 48; }
      y += r.h; if (i < rows.length - 1) { c.fillStyle = '#e9eaee'; c.fillRect(PAD, y - 1, ROOM, 3); }
    });
    foot(c, sign, el.height - footOf(sign)); return file(el, n);
  }
  const pages = n => n < 2 ? n : Math.ceil(n / MOST);
  // Long lists are split over several pictures of about the same length, and the numbers go on.
  async function make(list, sign) {
    await fonts(); if (list.length === 1) return [await one({ ...list[0], sign })];
    const per = Math.ceil(list.length / pages(list.length)), out = []; for (let i = 0; i < list.length; i += per) out.push(await page(list.slice(i, i + per), i, list, sign, out.length)); return out;
  }
  return { make, pages };
})();
