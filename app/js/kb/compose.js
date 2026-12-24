// The composer: content written by the AI (roles + text) -> finished Deckly slides, following the knowledge base
// (kb/knowledge.mjs). The AI never places anything: every position, size, colour, font, icon, photo, animation and
// transition is decided here, from rules measured on human-made templates.
import { STYLES, GRID, KB_VERSION } from './knowledge.mjs';
import { uid, newSlide } from '../store.js';
import { packs, photoUrl } from '../assets.js';
import { pickIcon, pickObject, setWords, WORDS } from './iconwords.mjs';
import { lib, loadNames, loadPack, searchPackNames, isMono, sticker3dUrl } from '../library.js';
import { tableDefaults } from '../elements/table.js';
import { chartDefaults } from '../elements/chart.js';
import { makeLine } from '../elements/line.js';
import { EFFECTS, TRANSITIONS } from '../anim.js';
import { escapeHtml } from '../sanitize.js';
import { searchPhotos, pickPhoto, downloadPhoto } from '../webimages.js';
import { clipScores } from '../clip.js';
import { libPut } from '../store.js';
import { guessLanguage } from '../ai-core.mjs';

const W = GRID.w, H = GRID.h, M = GRID.mx, MY = GRID.my, G = GRID.gutter;

// ---------- colours ----------
const hex = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const lum = (c) => { const v = hex(c); if (!v) return /rgba\(255/.test(c) ? 1 : 0.9; const [r, g, b] = v.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const isDark = (c) => lum(c) < 0.22;
const alpha = (c, a) => { const v = hex(c); return v ? `rgba(${v[0]},${v[1]},${v[2]},${a})` : c; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// the colours of one slide, from its background
function palette(st, bgKey) {
  const C = st.colors, bg = C[bgKey] || C.bg;
  if (!isDark(bg)) {
    const accent = contrast(C.accent, bg) >= 2.4 ? C.accent : C.text;
    return { bg, dark: false, text: C.text, muted: C.muted, accent, accent2: C.accent2, line: C.line, soft: bgKey === 'soft' ? C.alt : C.soft, onAccent: C.onDark, accentFill: C.accent };
  }
  const accent = contrast(C.accent, bg) >= 2.6 ? C.accent : contrast(C.accent2, bg) >= 2.6 ? C.accent2 : C.onDark;
  return { bg, dark: true, text: C.onDark, muted: alpha(C.onDark, 0.72), accent, accent2: C.accent2, line: alpha(C.onDark, 0.28), soft: alpha(C.onDark, 0.08), onAccent: isDark(accent) ? C.onDark : C.dark, accentFill: accent };
}

// ---------- measuring text (canvas, with the real fonts) ----------
const cv = document.createElement('canvas').getContext('2d');
const width = (t, font, size, bold, spacing) => { cv.font = `${bold ? 700 : 400} ${size}px "${font}"`; return cv.measureText(t).width + (spacing / 100) * size * t.length; };
function lineCount(text, o, size) {
  let n = 0;
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { n++; continue; }
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (line && width(o.upper ? t.toUpperCase() : t, o.font, size, o.bold, o.spacing || 0) > o.w) { n++; line = w; } else line = t;
    }
    n++;
  }
  return n;
}
// largest size (<= size) that fits the box; returns {size, lines, h}
const longest = (text, o, size) => Math.max(0, ...String(text).split(/\s+/).filter(Boolean).map((w) => width(o.upper ? w.toUpperCase() : w, o.font, size, o.bold, o.spacing || 0)));
function fit(text, o) {
  let size = o.size, lines = lineCount(text, o, size);
  // never a word cut in the middle: the longest word must fit on one line
  const ok = () => (!o.maxH || lines * size * o.lh <= o.maxH) && (!o.maxLines || lines <= o.maxLines) && longest(text, o, size) <= o.w;
  while (!ok() && size > o.min) { size = Math.max(o.min, Math.floor(size * 0.93)); lines = lineCount(text, o, size); }
  return { size, lines, h: Math.ceil(lines * size * o.lh), fits: ok() };
}

// ---------- element makers (all in 1920 x 1080; tagged for the choreography) ----------
const esc = (s) => escapeHtml(String(s ?? ''));
function T(text, x, y, w, size, o = {}) {
  const font = o.font, lh = o.lh || 1.25, spacing = o.spacing || 0;
  const f = o.fit === false ? { size, lines: lineCount(text, { font, w, bold: o.bold, spacing, upper: o.upper }, size) } : fit(text, { font, w, bold: !!o.bold, spacing, upper: o.upper, size, min: o.min || Math.round(size * 0.6), lh, maxH: o.maxH, maxLines: o.maxLines });
  // a hyphenated word (CS-LR, e-mail) never breaks at its hyphen (only in the text, never in the tags)
  const html = (o.html || esc(text).replace(/\n/g, '<br>')).replace(/(^|>)([^<]+)/g, (m, a, t) => a + t.replace(/(?<=[\p{L}\d])-(?=[\p{L}\d])/gu, '-\u2060').replace(/(?<=\d) (?=\d{3}(?!\d))/g, '\u00a0'));
  const el = { id: uid(), type: 'text', html, x, y, w, h: Math.ceil(f.lines * f.size * lh), size: f.size, font, color: o.color, bold: !!o.bold, italic: !!o.italic, align: o.align || 'left', lineHeight: lh, spacing, upper: !!o.upper, rot: 0, opacity: o.op ?? 1, _r: o.r || 'body', _g: o.g };
  if (o.effect) el.effect = o.effect;
  if (o.valign === 'bottom') el.y = y - el.h; // y given as the baseline of the block
  return el;
}
const R = (shape, x, y, w, h, fill, o = {}) => ({ id: uid(), type: 'shape', shape, x, y, w, h, fill, radius: o.radius, strokeWidth: o.stroke || 0, stroke: o.strokeColor, gradient: o.gradient, rot: o.rot || 0, opacity: o.op ?? 1, _r: o.r || 'deco', _g: o.g });
const L = (x1, y1, x2, y2, color, o = {}) => ({ ...makeLine(x1, y1, x2, y2, { stroke: color, strokeWidth: o.width || 3, ...(o.dash ? { dash: o.dash } : {}) }), id: uid(), rot: 0, opacity: o.op ?? 1, _r: o.r || 'deco', _g: o.g });
const pf = (st) => (st.photo.gray ? { grayscale: 100 } : {});
const IMG = (want, x, y, w, h, o = {}) => ({ id: uid(), type: 'image', src: '', _want: want, x, y, w, h, frame: o.frame || 'rect', radius: o.radius || 0, filters: o.filters || {}, rot: 0, opacity: 1, _r: 'image', _g: o.g });

// ---------- icons: the style's own rich pack, searched by the AI's word ----------
const iconCache = new Map();
let wordsP = null;
const loadWords = () => (wordsP ||= fetch('assets/kb/iconwords.json?v=' + KB_VERSION).then((r) => r.json()).then(setWords).catch(() => {}));
async function findIcon(pack, prefer, word, alt = 0) {
  const key = pack + '|' + prefer + '|' + word + '|' + alt;
  if (iconCache.has(key)) return iconCache.get(key);
  await Promise.all([loadNames(), loadWords()]);
  const hit = pickIcon(searchPackNames, pack, word, { prefer, alt });
  let data = null;
  if (hit) { const icons = await loadPack(pack); const d = icons?.[hit]; if (d) data = { b: d.b, w: d.w || 24, h: d.h || 24, x: d.x, y: d.y }; }
  const out = data ? { name: `${pack}:${hit}`, data } : null;
  iconCache.set(key, out);
  return out;
}
// an icon element (resolved later, in bulk); color only applies to one-colour packs
const ICON = (word, x, y, s, color, o = {}) => ({ id: uid(), type: 'icon', _icon: word || 'circle', _illus: !!o.illus, _mono: !!o.mono, x, y, w: s, h: s, color, sw: 2, rot: 0, opacity: 1, _r: o.r || 'icon', _g: o.g });
// one colour per item (as human templates colour-code their cards): the style's two accents, then friendly hues
const EXTRA = ['#2BAE66', '#F2994A', '#8E5CF7', '#E5484D', '#0EA5B7'];
function itemColor(st, c, g) {
  const list = [st.colors.accent, st.colors.accent2, ...EXTRA].filter((x, i, a) => a.indexOf(x) === i && contrast(x, c.bg) >= 1.4);
  return list[(g || 0) % list.length] || c.accent;
}
const colourSet = (st) => !isMono(st.icon.pack);
// icon inside the style's container. Colour sets (Fluent, Plump, IconPark...) sit on a soft tint of the item colour;
// one-colour sets are drawn white on the item colour
function iconBox(st, c, word, x, y, s, g) {
  const box = st.icon.box, out = [];
  const multi = colourSet(st);
  let fill = multi ? itemColor(st, c, g) : st.icon.fill === 'accent2' ? st.colors.accent2 : st.icon.fill === 'text' ? c.text : c.accent;
  if (contrast(fill, c.bg) < 1.6) fill = c.dark ? '#FFFFFF' : c.text; // an accent circle on an accent card would vanish
  const shape = box === 'square' ? 'rounded' : 'circle';
  if (multi) {
    out.push(R(shape, x, y, s, s, c.dark ? alpha('#FFFFFF', 0.92) : alpha(fill, 0.16), { radius: 22, r: 'icon', g }));
    out.push(ICON(word, x + s * 0.2, y + s * 0.2, s * 0.6, fill, { g }));
    return out;
  }
  if (box === 'circle') { out.push(R('circle', x, y, s, s, fill, { r: 'icon', g })); out.push(ICON(word, x + s * 0.25, y + s * 0.25, s * 0.5, isDark(fill) ? '#FFFFFF' : st.colors.dark, { g })); }
  else if (box === 'ring') { out.push(R('circle', x, y, s, s, 'transparent', { stroke: 3, strokeColor: fill, r: 'icon', g })); out.push(ICON(word, x + s * 0.27, y + s * 0.27, s * 0.46, fill, { g })); }
  else if (box === 'square') { out.push(R('rect', x, y, s, s, fill, { r: 'icon', g })); out.push(ICON(word, x + s * 0.24, y + s * 0.24, s * 0.52, isDark(fill) ? '#FFFFFF' : st.colors.dark, { g })); }
  else out.push(ICON(word, x, y, s * 0.8, fill, { g }));
  return out;
}
// a point's icon word, with the variant asked for a repeated word ("gear#1" = the second drawing of a gear)
const iw = (p) => (p.icon || p.title ? (p.icon || '') + (p.alt ? '#' + p.alt : '') + '@' + String(p.title || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z\s-]/g, '') : '');
// the 3D object for a word: exact name, then a name that holds the word (never the same object twice in a deck)
// the 3D object: the style's own 3dicons look first (clay, gradient, premium: names "rocket-dyn-clay"), then Fluent 3D
function obj3d(word, used, look) {
  const all = Object.keys(lib.st3d || {});
  const fluent = all.filter((n) => !n.includes('-dyn-'));
  const inLook = (lk, strict) => {
    const tail = '-dyn-' + lk, base = all.filter((n) => n.endsWith(tail)).map((n) => n.slice(0, -tail.length));
    const hit = pickObject(base, word, new Set([...used].filter((n) => n.endsWith(tail)).map((n) => n.slice(0, -tail.length))), { strict });
    return hit ? hit + tail : null;
  };
  // the exact object first, in the deck's look, then Fluent, then the 3dicons colour look; a near one only after that
  for (const strict of [true, false]) {
    const hit = (look && inLook(look, strict)) || pickObject(fluent, word, used, { strict }) || (look !== 'color' && inLook('color', strict));
    if (hit) { used.add(hit); return sticker3dUrl(hit); }
  }
  return null;
}
// a large 3D object (Fluent 3D) standing for the idea; a soft disc and a dashed ring behind it, as in human decks
const OBJ = (url, x, y, sz, o = {}) => ({ id: uid(), type: 'image', src: url, x, y, w: sz, h: sz, frame: 'rect', radius: 0, filters: {}, rot: 0, opacity: 1, _r: 'image', _obj: true, _g: o.g });
function objectBlock(st, c, url, cx, cy, sz) {
  return [
    R('circle', cx - sz * 0.62, cy - sz * 0.62, sz * 1.24, sz * 1.24, 'transparent', { stroke: 3, strokeColor: alpha(c.accent, 0.45), r: 'deco' }),
    R('circle', cx - sz * 0.5, cy - sz * 0.5, sz, sz, c.dark ? alpha('#FFFFFF', 0.08) : alpha(st.colors.accent, 0.1), { r: 'deco' }),
    R('circle', cx + sz * 0.42, cy - sz * 0.55, sz * 0.14, sz * 0.14, st.colors.accent2, { r: 'deco' }),
    // the emoji-style objects are 192 px images: drawn larger than about 1.6 times, they blur on a projector
    ...(() => { const k = /-dyn-/.test(url) ? 0.42 : 0.31; return [OBJ(url, cx - sz * k, cy - sz * k, sz * k * 2)]; })(),
  ];
}

// ---------- photos: the built-in library, never the same photo twice in a deck ----------
function findPhoto(words, used) {
  const terms = String(words || '').toLowerCase().split(/[\s,]+/).filter((t) => t.length > 2);
  const list = packs.photos;
  let best = null, bestScore = 0;
  for (const p of list) {
    if (used.has(p.file)) continue;
    const hay = (p.cat + ' ' + p.title).toLowerCase();
    let sc = 0; for (const t of terms) { if (p.cat.toLowerCase() === t) sc += 3; else if (hay.includes(t)) sc += 2; else if (hay.includes(t.slice(0, -1))) sc += 1; }
    if (sc > bestScore) { bestScore = sc; best = p; }
  }
  // nothing of the subject in the library: a neutral sky or texture (never a wrong subject such as a snowy city for a canteen)
  if (!best || bestScore < 2) { const free = (re) => list.filter((p) => !used.has(p.file) && re.test(p.cat)); let pool = free(/Abstract|Sky|Texture/); if (!pool.length) pool = free(/Nature|Ocean|Mountains/); best = pool[(terms.join('').length * 7) % Math.max(1, pool.length)] || best || list[0]; }
  if (best) used.add(best.file);
  return best ? photoUrl(best) : '';
}

// ---------- titles (the style's title pattern) ----------
// lower-case styles keep acronyms (CS-LR, PME) and names written with an inner capital (TerangaKitchen, iPhone)
const caseOf = (st, t) => (st.head.lower ? String(t).replace(/[\p{L}\d-]+/gu, (w) => (/\p{Lu}.*\p{Lu}/u.test(w) || /^\p{Ll}+\p{Lu}/u.test(w) ? w : w.toLowerCase())) : t);
function titleHtml(text, hl, color) {
  const e = esc(text);
  if (!hl) return e;
  const i = text.toLowerCase().indexOf(hl.toLowerCase());
  if (i < 0) return e;
  return esc(text.slice(0, i)) + `<span style="color:${color}">${esc(text.slice(i, i + hl.length))}</span>` + esc(text.slice(i + hl.length));
}
// returns {els, bottom}
const PILL = new Set(['corporate', 'geo', 'report', 'fresh']);
function titleBlock(st, c, s, x, y, w, o = {}) {
  const els = [], size = o.size || 92, align = o.align || 'left', mode = o.mode || st.title;
  const text = caseOf(st, s.title || '');
  let yy = y;
  const kicker = s.kicker || o.kicker;
  if (mode === 'rule') {
    // tracked uppercase label + thin rule; the title itself becomes the label (quiet serif style)
    els.push(T(text, x, yy, w, st.label.size + 6, { font: st.label.font, bold: true, upper: true, spacing: st.label.spacing, color: c.text, r: 'title', maxLines: 2, align }));
    yy += els[0].h + 18; els.push({ ...L(x, yy, x + w, yy, c.line, { width: 2 }), _r: 'title' }); yy += 40;
    return { els, bottom: yy };
  }
  const shortKicker = kicker && String(kicker).split(/\s+/).length <= 5 && width(String(kicker).toUpperCase(), st.label.font, st.label.size, true, st.label.spacing) + st.label.size * 2.2 <= w;
  if (kicker && mode !== 'rule' && PILL.has(st.id) && shortKicker) {
    const fs = st.label.size, tw = width(String(kicker).toUpperCase(), st.label.font, fs, true, st.label.spacing) + fs * 2.2, ph = Math.round(fs * 2);
    const px = align === 'center' ? x + (w - tw) / 2 : x;
    els.push(R('pill', px, yy, tw, ph, c.dark ? st.colors.accent2 : st.colors.dark, { r: 'kicker' }));
    els.push(T(kicker, px, yy + (ph - fs * 1.25) / 2, tw, fs, { font: st.label.font, bold: true, upper: true, spacing: st.label.spacing, color: c.dark ? st.colors.dark : '#FFFFFF', align: 'center', maxLines: 1, min: 14, r: 'kicker' }));
    yy += ph + 22;
  } else if (kicker && mode !== 'rule') { const k = T(kicker, x, yy, w, st.label.size, { font: st.label.font, bold: st.label.bold, upper: true, spacing: st.label.spacing, color: mode === 'kicker' ? c.text : c.accent, r: 'kicker', maxLines: 2, min: 16, align }); els.push(k); yy += k.h + 10; }
  const color = mode === 'kicker' ? c.accent : c.text;
  const hl = mode === 'highlight' || o.highlight ? s.highlight || lastWord(text) : null;
  const t = T(text, x, yy, w, size, { font: st.head.font, bold: st.head.bold, upper: st.head.upper, spacing: st.head.spacing, lh: st.head.lh, color, html: titleHtml(text, hl, c.accent), r: 'title', maxLines: o.maxLines || 3, min: o.min || Math.round(size * 0.55), align });
  els.push(t); yy += t.h;
  if (mode === 'bar' || mode === 'highlight' || mode === 'thinBar') { const bw = mode === 'thinBar' ? 70 : 110, bh = mode === 'thinBar' ? 3 : 8; yy += 22; els.push(R('rect', align === 'center' ? x + (w - bw) / 2 : x, yy, bw, bh, c.accent, { r: 'title' })); yy += bh; }
  if (mode === 'centerBar') { yy += 20; els.push(R('rect', x + (w - 120) / 2, yy, 120, 6, c.accent, { r: 'title' })); yy += 6; }
  return { els, bottom: yy + (o.gap ?? 48) };
}
// a figure is one unit: no line break at its dash or slash
const noBreak = (v) => String(v ?? '').replace(/([\u2013\u2014\-\/])/g, '$1\u2060').replace(/ (?=\S{1,4}$)/, '\u00a0');
// "Title" in bold + its text, as one block
const rich = (p, color) => ({ text: [p.title, p.text].filter(Boolean).join(' '), html: p.title && p.text ? `<span style="font-weight:700;color:${color}">${esc(p.title)}</span><br>${esc(p.text)}` : esc(p.title || p.text) });
const lastWord = (t) => { const w = String(t).split(/\s+/).filter((x) => x.length > 3); return w.length > 1 ? w[w.length - 1] : null; };

// body text of a column
const body = (st, c, text, x, y, w, o = {}) => T(text, x, y, w, Math.max(Math.min(30, o.min || 30), o.size || st.body.size), { html: o.html, font: st.body.font, lh: st.body.lh, color: o.color || c.muted, maxH: o.maxH, maxLines: o.maxLines, min: o.min || 20, align: o.align, r: 'body', g: o.g });
const label = (st, c, text, x, y, w, o = {}) => T(text, x, y, w, o.size || st.label.size, { font: st.label.font, bold: st.label.bold, upper: true, spacing: st.label.spacing, color: o.color || c.accent, maxLines: o.maxLines || 2, align: o.align, r: o.r || 'body', g: o.g });
const itemTitle = (st, c, text, x, y, w, o = {}) => T(text, x, y, w, o.size || Math.round(st.body.size * 1.25), { font: st.head.font, bold: true, lh: 1.15, color: o.color || c.text, maxLines: o.maxLines || 2, min: 22, align: o.align, r: 'body', g: o.g });
// rows of "title + text": one title size and one text size for all, each text right under its title, inside its row
function titledRows(st, c, items, o = {}) {
  const mk = (it, size) => (it.p.title ? itemTitle(st, c, it.p.title, it.x, it.y, it.w, { g: it.i, maxLines: 1, align: o.align, size }) : null);
  const ts0 = items.map((it) => mk(it));
  const tsize = Math.min(999, ...ts0.filter(Boolean).map((t) => t.size));
  const ts = items.map((it) => mk(it, tsize));
  const by = (k) => (ts[k] ? ts[k].y + ts[k].h + 6 : items[k].y + 14);
  const room = (k) => items[k].y + items[k].h - 14 - by(k);
  const bs = Math.min(...items.map((it, k) => body(st, c, it.p.text || '', it.x, by(k), it.w, { maxLines: 2, size: st.body.size, maxH: room(k), min: 26 }).size));
  return items.flatMap((it, k) => [ts[k], it.p.text ? body(st, c, it.p.text, it.x, by(k), it.w, { g: it.i, maxLines: 2, size: bs, maxH: room(k), min: 26, align: o.align }) : null].filter(Boolean));
}
// side-by-side "title + text" items: one title size and one text size for all, every text under the tallest title
// items: [{p, x, y, w, i}]; o: {align, size (title), maxH (title + text), color, pal}
function columnsText(st, c, items, o = {}) {
  const pal = o.pal || c;
  const mk = (it, size) => (it.p.title ? itemTitle(st, pal, it.p.title, it.x, it.y, it.w, { align: o.align, g: it.i, size, maxLines: 2 }) : null);
  const ts0 = items.map((it) => mk(it, o.size));
  const tsize = Math.min(o.size || 999, ...ts0.filter(Boolean).map((t) => t.size));
  const ts = items.map((it) => mk(it, tsize));
  const th = Math.max(0, ...ts.map((t) => (t ? t.h : 0)));
  const room = (o.maxH || 400) - (th ? th + 18 : 0);
  const bopt = (it) => ({ align: o.align, g: it.i, maxLines: 5, maxH: room, size: st.body.size, min: 24, color: o.color });
  const bs = Math.min(...items.map((it) => body(st, pal, it.p.text || '', it.x, 0, it.w, bopt(it)).size));
  return items.flatMap((it, k) => [ts[k], it.p.text ? body(st, pal, it.p.text, it.x, it.y + (th ? th + 18 : 0), it.w, { ...bopt(it), size: bs, min: bs }) : null].filter(Boolean));
}
// bulleted "title + text" points stacked under each other, one size for all, all inside [y, bottom]
function stackPoints(st, c, pts, x, y, w, bottom) {
  const make = (size) => { let yy = y; const out = []; for (const [i, p] of pts.entries()) { const r = rich(p, c.text); const t = body(st, c, r.text, x + 36, yy, w - 36, { html: r.html, maxLines: 4, g: i, size, min: size, fit: false }); out.push(R('rect', x, yy + size * 0.5, 10, 10, c.accent, { r: 'body', g: i }), t); yy += t.h + Math.round(size * 0.7); } return { out, end: yy }; };
  let size = st.body.size, res = make(size);
  while (res.end > bottom && size > 26) { size -= 2; res = make(size); }
  return res.out;
}
function number(st, c, i, x, y, s, g) {
  const n = String(i + 1).padStart(2, '0');
  if (st.num === 'disc') return [R('circle', x, y, s, s, c.dark ? alpha('#FFFFFF', 0.14) : st.colors.soft, { r: 'icon', g }), T(String(i + 1), x, y + s * 0.18, s, s * 0.5, { font: st.head.font, bold: true, color: c.accent, align: 'center', fit: false, r: 'icon', g })];
  if (st.num === 'pill') return [R('pill', x, y, s * 1.5, s * 0.62, 'transparent', { stroke: 2, strokeColor: c.text, r: 'icon', g }), T(n, x, y + s * 0.1, s * 1.5, s * 0.34, { font: st.body.font, bold: true, color: c.text, align: 'center', fit: false, r: 'icon', g })];
  if (st.num === 'outline') return [T(n, x, y - s * 0.2, s * 2, s * 1.2, { font: st.head.font, color: c.accent, effect: 'hollow', fit: false, r: 'icon', g })];
  if (st.num === 'square') return [R('rect', x, y, s, s, st.colors.accent2, { r: 'icon', g }), T(String(i + 1), x, y + s * 0.18, s, s * 0.5, { font: st.head.font, bold: true, color: st.colors.dark, align: 'center', fit: false, r: 'icon', g })];
  if (st.num === 'italic') return [T(n, x, y, s * 2, s * 0.62, { font: st.head.font, italic: true, color: c.muted, fit: false, r: 'icon', g })];
  return [T(n, x, y, s * 2, s * 0.56, { font: st.head.font, bold: true, color: c.accent, fit: false, r: 'icon', g })];
}

// ---------- motifs drawn on every slide ----------
function motifs(st, c, ctx, kind) {
  const out = [];
  const full = kind === 'cover' || kind === 'section' || kind === 'closing';
  const photo = kind === 'figure' || kind === 'gallery'; // decorations never sit on the photos
  for (const m of st.motifs) {
    if (m === 'footerBar' && !full) out.push(R('rect', M, H - MY + 30, 150, 10, c.accent));
    if (m === 'pageNum' && !full) out.push(T(String(ctx.index + 1).padStart(2, '0'), W - M - 80, H - 70, 80, 18, { font: st.label.font, bold: true, color: c.muted, align: 'right', fit: false, r: 'deco' }));
    if (m === 'logoTop') out.push(T(ctx.brand, M, 56, 700, 20, { font: st.label.font, bold: true, color: c.text, maxLines: 1, fit: false, r: 'deco' }));
    if (m === 'glow' && !c.dark) { out.push(R('circle', W - 760, -420, 1200, 1000, alpha(st.colors.accent2, 0.5), { gradient: { type: 'radial', stops: [[alpha(st.colors.accent2, 0.55), 0], [alpha(st.colors.accent2, 0), 100]] } })); out.push(R('circle', -380, H - 420, 900, 760, alpha('#FFFFFF', 0.6), { gradient: { type: 'radial', stops: [[alpha('#FFFFFF', 0.7), 0], [alpha('#FFFFFF', 0), 100]] } })); }
    if (m === 'cornerMark') out.push(R('cornerSquare', W - M - 34, 54, 34, 34, c.accent));
    if (!photo && m === 'dots' && (ctx.index % 2 === 0)) for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) out.push(R('circle', W - 64 - k * 26, H - 60 - r * 26, 9, 9, alpha(c.accent, 0.55)));
    if (!photo && m === 'cornerArc' && ctx.index % 3 === 1) out.push(R('circle', W - 150, -150, 300, 300, st.colors.soft));
    if (m === 'blobs' && !photo) {
      // never the same pair on every slide: the place, the shape and the count change; dense slides get none
      const k = (ctx.index * 7 + ctx.seed) % 6, sh = ['blob2', 'blob5', 'blob3', 'blob7'], a1 = alpha(st.colors.accent2, 0.18), a2 = alpha(st.colors.accent2, 0.13);
      if (!full && ctx.dense) { /* tables, charts, five columns: nothing */ }
      else if (k === 0) { out.push(R(sh[ctx.seed % 4], W - 330, -120, 460, 380, a1, { rot: 20 })); out.push(R(sh[(ctx.seed + 1) % 4], -160, H - 230, 420, 360, a2, { rot: -15 })); }
      else if (k === 1) out.push(R(sh[(ctx.index + ctx.seed) % 4], W - 300, H - 260, 420, 380, a1, { rot: -30 }));
      else if (k === 2) out.push(R(sh[(ctx.index + 1) % 4], -180, -140, 460, 400, a2, { rot: 40 }));
      else if (k === 3 && !full) { /* a quiet slide */ }
      else if (k === 4) out.push(R('circle', W - 190, -190, 380, 380, a2));
      else out.push(R(sh[(ctx.seed + 2) % 4], -150, H - 300, 400, 420, a1, { rot: 10 }));
    }
    if (m === 'organic' && !photo) {
      const set = [['blob3', st.colors.alt], ['leafShape', st.colors.dark], ['burst', st.colors.accent2], ['sun', st.colors.accent2], ['blob7', st.colors.soft], ['petal', st.colors.alt]];
      const a = set[ctx.index % set.length], b = set[(ctx.index + 2) % set.length];
      const ca = a[1] === c.bg ? st.colors.soft : a[1], cb = b[1] === c.bg ? st.colors.soft : b[1];
      out.push(R(a[0], -120 + (ctx.index % 2) * (W - 260), -110, 380, 340, ca, { rot: ctx.index * 37 % 60 - 30, op: 0.9 }));
      out.push(R(b[0], (ctx.index % 2 ? -90 : W - 250), H - 260, 330, 330, cb, { rot: ctx.index * 23 % 50 - 25, op: 0.85 }));
    }
    if (m === 'shapesXO' && !full) { out.push(R('xmark', W - M - 60, 60, 44, 44, st.colors.accent2)); out.push(R('ring', W - M - 130, 60, 44, 44, c.accent)); }
    if (m === 'diagonal') { out.push(R('rtriangle', W - 300, 0, 300, 300, st.colors.accent, { rot: 180 })); if (!full) out.push(R('rtriangle', 0, H - 140, 140, 140, c.dark ? st.colors.accent : st.colors.dark)); }
    if (m === 'runningHeader' && !full) { out.push(T(ctx.brand, M, 46, 700, 17, { font: st.label.font, bold: true, color: c.text, maxLines: 1, fit: false, r: 'deco' })); out.push(T(ctx.date, W - M - 400, 46, 400, 17, { font: st.label.font, color: c.text, align: 'right', fit: false, r: 'deco' })); out.push(T(String(ctx.index + 1).padStart(2, '0'), W - M - 100, H - 62, 100, 17, { font: st.label.font, color: c.muted, align: 'right', fit: false, r: 'deco' })); }
    if (m === 'logoMark' && !full) { out.push(R('squircle', W - M - 30, H - 80, 30, 30, 'transparent', { stroke: 2, strokeColor: c.text })); out.push(T(ctx.brand, W - M - 330, H - 76, 285, 18, { font: st.label.font, bold: true, color: c.text, align: 'right', maxLines: 1, fit: false, r: 'deco' })); }
    // the footer many human decks carry: a hairline, the deck's name, the page number
    if (m === 'footer' && !full) {
      out.push(L(M, H - 74, W - M, H - 74, c.line, { width: 1 }));
      out.push(T(ctx.brand, M, H - 60, 900, 18, { font: st.label.font, color: c.muted, maxLines: 1, fit: false, r: 'deco' }));
      out.push(T(String(ctx.index + 1), W - M - 120, H - 60, 120, 18, { font: st.label.font, bold: true, color: c.muted, align: 'right', fit: false, r: 'deco' }));
    }
    if (m === 'underTitle') { /* drawn by the title (highlight + bar) */ }
  }
  return out;
}
// background of a slide
function background(st, key) {
  const C = st.colors;
  if (st.motifs.includes('glowDark')) {
    const spots = ['88% 6%', '10% 92%', '92% 88%', '6% 8%'];
    return { type: 'gradient', value: `radial-gradient(circle at ${spots[key.n % 4]}, ${alpha(C.accent, 0.5)} 0%, ${alpha(C.accent2, 0.16)} 18%, ${C.bg} 46%)` };
  }
  return { type: 'color', value: C[key.k] || C.bg };
}

// ---------- the layouts of each role (variants are rotated so the deck never repeats itself) ----------
const V = {};
V.cover = {
  split: (st, s, c, ctx) => {
    const els = [IMG(s.image || ctx.topic, 1010, 0, 910, H, { frame: st.photo.frame === 'circle' ? 'rect' : 'rect', filters: st.photo.gray ? { grayscale: 100 } : {} })];
    els.push(R('rect', 980, 0, 30, H, c.accent));
    const tb = titleBlock(st, c, s, M, 300, 800, { size: 120, maxLines: 4, gap: 36 });
    els.push(...tb.els);
    if (s.subtitle) els.push(body(st, c, s.subtitle, M, tb.bottom, 760, { size: 32, maxLines: 3 }));
    return els;
  },
  hero: (st, s, c) => {
    const els = [];
    const t = T(caseOf(st, s.title), M, H - 140, 1250, 230, { font: st.head.font, bold: true, spacing: st.head.spacing, lh: 0.92, color: c.text, maxLines: 2, min: 110, r: 'title', valign: 'bottom' });
    els.push(t);
    if (s.subtitle) els.push(body(st, c, s.subtitle, 1430, H - 270, 370, { size: 30, color: c.text, maxLines: 4 }));
    if (s.kicker) els.push(label(st, c, s.kicker, W - M - 500, 56, 500, { color: c.text, align: 'right' }));
    return els;
  },
  poster: (st, s, c) => {
    const text = caseOf(st, s.title);
    const els = [T(text, 900, 80, 1300, 360, { font: st.head.font, upper: true, lh: 0.86, color: c.accent2, op: 0.25, effect: 'hollow', maxLines: 3, min: 200, r: 'deco' })];
    els.push(T(text, M, 110, 1250, 330, { font: st.head.font, upper: true, lh: 0.86, spacing: st.head.spacing, color: c.text, maxLines: 3, min: 150, r: 'title' }));
    if (s.subtitle) els.push(label(st, c, s.subtitle, M, H - 150, 900, { color: c.text }));
    if (s.kicker) els.push(label(st, c, s.kicker, W - M - 600, H - 150, 600, { color: c.text, align: 'right' }));
    return els;
  },
  // the picture over the whole slide, darkened toward the bottom where the title sits (the title and the subtitle
  // stacked from the bottom up, never over each other)
  fullImage: (st, s, c) => {
    const els = [IMG(s.image || 'night city', 0, 0, W, H, { filters: pf(st) }),
      R('rect', 0, H * 0.3, W, H * 0.7, 'transparent', { gradient: { type: 'linear', angle: 180, stops: [['rgba(0,0,0,0)', 0], ['rgba(0,0,0,0.78)', 100]] }, r: 'image' })];
    const t = T(caseOf(st, s.title), M, 0, 1500, 150, { font: st.head.font, bold: true, spacing: st.head.spacing, lh: 0.98, color: '#FFFFFF', maxLines: 3, min: 80, r: 'title' });
    const sub = s.subtitle ? body(st, c, s.subtitle, M + 6, 0, 1150, { size: 38, color: '#FFFFFF', maxLines: 2 }) : null;
    t.y = H - 110 - (sub ? sub.h + 30 : 0) - t.h;
    if (sub) sub.y = t.y + t.h + 30;
    if (s.kicker) els.push(label(st, c, s.kicker, M + 4, t.y - 70, 1200, { color: '#FFFFFF', r: 'kicker' }));
    return [...els, t, ...(sub ? [sub] : [])];
  },
  centered: (st, s, c) => {
    const els = [];
    const tb = titleBlock(st, c, s, 260, 330, 1400, { size: 112, align: 'center', maxLines: 3, gap: 30 });
    els.push(...tb.els);
    if (s.subtitle) els.push(body(st, c, s.subtitle, 360, tb.bottom, 1200, { size: 32, align: 'center', color: c.text, maxLines: 2 }));
    return els;
  },
  blocks: (st, s, c) => {
    const C = st.colors;
    const els = [R('rect', 0, 0, 1080, H, C.dark, { r: 'image' }), R('rect', 1080, 0, W - 1080, H, C.accent2, { r: 'image' })];
    const t = T(caseOf(st, s.title), M, 330, 860, 116, { font: st.head.font, bold: true, lh: 1.02, color: C.onDark, maxLines: 4, min: 64, maxH: 400, r: 'title' });
    els.push(t);
    if (s.subtitle) els.push(body(st, c, s.subtitle, M, Math.max(760, t.y + t.h + 40), 820, { size: 30, color: alpha(C.onDark, 0.85), maxLines: 3 }));
    for (let i = 0; i < 4; i++) els.push(R(i % 2 ? 'ring' : 'xmark', 1200 + i * 150, 160, 90, 90, C.dark));
    els.push(IMG(s.image || ctx0(s), 1200, 330, 600, 600, { frame: 'rect' }));
    return els;
  },
  diagonal: (st, s, c) => {
    const els = [IMG(s.image || 'city', 1060, 0, 860, H, {}), R('rtriangle', 1060, 0, 420, H, c.bg, { r: 'image' }), R('rtriangle', W - 260, H - 260, 260, 260, st.colors.accent, { rot: 0 })];
    const tb = titleBlock(st, c, s, M, 320, 920, { size: 116, maxLines: 3, gap: 30 });
    els.push(...tb.els);
    if (s.subtitle) els.push(body(st, c, s.subtitle, M, tb.bottom, 800, { size: 30, maxLines: 3 }));
    return els;
  },
  darkHero: (st, s, c) => {
    const els = [];
    if (s.kicker) els.push(label(st, c, s.kicker, M, 90, 900, { color: c.text }));
    els.push(T(caseOf(st, s.title), M, 380, 1300, 128, { font: st.head.font, upper: true, spacing: st.head.spacing, lh: 1.05, color: c.text, maxLines: 3, min: 70, r: 'title' }));
    if (s.subtitle) els.push(label(st, c, s.subtitle, M, H - 150, 1000, { color: c.muted }));
    return els;
  },
  quiet: (st, s, c) => {
    const els = [T(s.title, M, 300, 1300, 150, { font: st.head.font, lh: 1.05, color: c.text, maxLines: 3, min: 80, r: 'title' })];
    const y = Math.max(560, 300 + els[0].h + 40);
    els.push(L(M, y, W - M, y, c.line, { width: 2 }));
    if (s.subtitle) els.push(label(st, c, s.subtitle, M, y + 34, 1200, { color: c.text }));
    if (s.kicker) els.push(body(st, c, s.kicker, M, H - 190, 900, { size: 24, color: c.text, maxLines: 2 }));
    return els;
  },
};
const ctx0 = (s) => s.title || 'abstract';

// ---------- the designer's slides: the AI chose a human reference and placed each element itself ----------
// s.design = { bg: 'bg'|'alt'|'soft'|'dark'|'accent', ref: '<human layout id>', els: [{ r, box: [x, y, w, h] (0-1),
//   text, bullets: [...], want, align, fill, size: 'xl'|'l'|'m'|'s' }] }. The composer only draws and checks:
// text is fitted inside its box (never runs out), colours come from the deck's style.
const SIZE = { title: { xl: 132, l: 96, m: 72, s: 56 }, subtitle: { xl: 56, l: 48, m: 42, s: 36 }, body: { xl: 50, l: 44, m: 40, s: 34 }, number: { xl: 260, l: 190, m: 140, s: 100 }, label: { xl: 30, l: 26, m: 22, s: 20 }, quote: { xl: 80, l: 64, m: 52, s: 44 } };
const FILL = (c, f) => ({ accent: c.accentFill, soft: c.soft, dark: '#111418', line: c.line, accent2: c.accent2 }[f]);
function designEls(st, s, c) {
  const els = [];
  for (const e of (s.design?.els || []).slice(0, 12)) {
    const b = (e.box || []).map(Number);
    if (b.length !== 4 || b.some((v) => !Number.isFinite(v))) continue;
    const x = Math.round(Math.max(0, Math.min(1, b[0])) * W), y = Math.round(Math.max(0, Math.min(1, b[1])) * H);
    const w = Math.round(Math.max(0.02, Math.min(1 - b[0], b[2])) * W), h = Math.round(Math.max(0.02, Math.min(1 - b[1], b[3])) * H);
    const sz = (k) => SIZE[k][e.size] || SIZE[k].l;
    const fill = FILL(c, e.fill);
    // text on a filled shape or on a picture: the colour that reads on it
    const on = fill ? palette({ ...st, colors: { ...st.colors, bg: fill } }, 'bg') : c;
    const align = ['left', 'center', 'right'].includes(e.align) ? e.align : 'left';
    if (e.r === 'image') { els.push(IMG(String(e.want || s.image || s.title || 'abstract'), x, y, w, h, { radius: st.photo.radius || 0, filters: pf(st) })); continue; }
    if (e.r === 'shape') { if (fill) els.push(R(e.round ? 'circle' : 'rect', x, y, w, h, fill, { radius: e.round ? undefined : st.card?.radius || 0, r: 'deco' })); continue; }
    if (e.r === 'line') { els.push(L(x, y, x + w, y + Math.max(0, h - 4), c.accent, { width: 4 })); continue; }
    const text = e.bullets?.length ? '' : String(e.text || '').trim();
    if (!text && !e.bullets?.length) continue;
    const col = e.color === 'accent' ? c.accent : e.color === 'muted' ? on.muted : on.text;
    if (e.r === 'title') els.push(T(caseOf(st, text), x, y, w, sz('title'), { font: st.head.font, bold: st.head.bold, spacing: st.head.spacing, lh: st.head.lh || 1.05, color: col, align, maxH: H - 50 - y, min: Math.round(sz('title') * 0.7), r: 'title' }));
    else if (e.r === 'number') els.push(T(text, x, y, w, sz('number'), { font: st.head.font, bold: true, spacing: -3, lh: 1, color: e.color ? col : c.accent, align, maxLines: 1, min: Math.round(sz('number') * 0.6), r: 'stat' }));
    else if (e.r === 'label') els.push(label(st, c, text, x, y, w, { color: e.color ? col : c.accent, align }));
    else if (e.r === 'quote') els.push(T(text, x, y, w, sz('quote'), { font: /Serif|Playfair|Fraunces/.test(st.head.font) ? st.head.font : 'Playfair Display', italic: true, lh: 1.3, color: col, align, maxH: H - 50 - y, min: Math.round(sz('quote') * 0.75), r: 'title' }));
    else {
      const html = e.bullets?.length ? e.bullets.slice(0, 7).map((t) => '• ' + esc(String(t))).join('<br>') : undefined;
      const t = html ? e.bullets.slice(0, 7).map((x) => '• ' + x).join('\n') : text;
      els.push(T(t, x, y, w, e.r === 'subtitle' ? sz('subtitle') : sz('body'), { html, font: st.body.font, lh: st.body.lh, color: e.r === 'subtitle' ? (e.color ? col : on.muted) : col, align, maxH: H - 50 - y, min: 30, r: 'text' }));
    }
  }
  // text keeps its size, so a title that grew pushes down the text under it in the same column (never text over text)
  const texts = els.filter((e) => e.type === 'text').sort((p, q) => p.y - q.y);
  texts.forEach((t, k) => {
    for (const u of texts.slice(0, k)) if (u.x < t.x + t.w && t.x < u.x + u.w && u.y <= t.y && u.y + u.h + 20 > t.y) t.y = u.y + u.h + 28;
  });
  // blocks and pictures under the text, whatever order the AI wrote them in
  const z = (e) => (e.type === 'shape' ? 0 : e.type === 'image' ? 1 : e.type === 'line' ? 2 : 3);
  return els.map((e, k) => [e, k]).sort((a, b) => z(a[0]) - z(b[0]) || a[1] - b[1]).map((x) => x[0]);
}
V.closing = V.cover;

V.section = {
  any: (st, s, c, ctx) => {
    const n = String(ctx.section).padStart(2, '0');
    const kind = st.section;
    const els = [];
    if (kind === 'image' || kind === 'fullImage') {
      els.push(IMG(s.image || ctx.topic, 0, 0, W, H, { filters: { brightness: 45, ...(st.photo.gray ? { grayscale: 100 } : {}) } }));
      if (kind === 'image') els.push(R('rect', 0, 0, W, H, alpha(st.colors.dark, 0.55), { r: 'image' }));
      els.push(T(caseOf(st, s.title), 260, 430, 1400, 120, { font: st.head.font, bold: st.head.bold, upper: st.head.upper, spacing: kind === 'image' ? 8 : st.head.spacing, lh: 1.05, color: '#FFFFFF', align: 'center', maxLines: 2, min: 64, r: 'title' }));
      if (s.subtitle) els.push(body(st, c, s.subtitle, 460, 700, 1000, { size: 30, color: '#FFFFFF', align: 'center', maxLines: 2 }));
      return els;
    }
    if (kind === 'darkCenter' || kind === 'quiet') {
      els.push(T(caseOf(st, s.title), 260, 450, 1400, kind === 'quiet' ? 110 : 96, { font: st.head.font, upper: st.head.upper, spacing: st.head.spacing, lh: 1.08, color: c.text, align: 'center', maxLines: 2, min: 60, r: 'title' }));
      els.push(R('rect', (W - 90) / 2, 450 + els[0].h + 30, 90, 3, c.accent));
      els.push(label(st, c, (s.kicker || n), 560, 360, 800, { align: 'center', color: c.muted }));
      return els;
    }
    // accent / dark / alt: huge outlined number + title
    els.push(T(n, M - 10, 150, 900, 380, { font: st.head.font, bold: true, color: c.onAccent === c.text ? c.accent : c.text, effect: 'hollow', op: 0.5, fit: false, r: 'deco' }));
    els.push(T(caseOf(st, s.title), M, 600, 1500, 120, { font: st.head.font, bold: st.head.bold, upper: st.head.upper, spacing: st.head.spacing, lh: st.head.lh, color: c.text, maxLines: 2, min: 64, r: 'title' }));
    if (s.subtitle) els.push(body(st, c, s.subtitle, M, 620 + els[1].h + 30, 1200, { size: 32, color: c.muted, maxLines: 2 }));
    return els;
  },
};

V.agenda = {
  list: (st, s, c) => {
    const els = [T(caseOf(st, s.title || 'Agenda'), M, 190, 640, 120, { font: st.head.font, bold: st.head.bold, upper: st.head.upper, spacing: st.head.spacing, lh: st.head.lh, color: c.text, maxLines: 3, min: 64, r: 'title' })];
    const pts = s.points || [], x = 960, rowH = Math.min(140, 760 / Math.max(1, pts.length)), top = (H - rowH * pts.length) / 2;
    pts.forEach((p, i) => {
      const y = top + i * rowH;
      els.push(L(x, y, W - M, y, c.line, { width: 2, g: i, r: 'body' }));
      els.push(T(String(i + 1).padStart(2, '0'), x, y + rowH * 0.28, 90, 30, { font: st.body.font, bold: true, color: c.accent, fit: false, r: 'body', g: i }));
      els.push(T(p.title || p.text, x + 110, y + rowH * 0.24, W - M - x - 110, 46, { font: st.head.font, bold: st.head.bold, color: c.text, maxLines: 1, min: 24, r: 'body', g: i }));
    });
    return els;
  },
  grid: (st, s, c) => {
    const tb = titleBlock(st, c, { ...s, title: s.title || 'Agenda' }, M, 120, W - 2 * M, { size: 100, align: 'center', mode: st.title === 'kicker' ? 'kicker' : 'centerBar', gap: 70 });
    const els = [...tb.els], pts = s.points || [], cols = pts.length > 4 ? 2 : 1, rows = Math.ceil(pts.length / cols), cw = cols === 2 ? 760 : 900, x0 = cols === 2 ? 220 : 510;
    pts.forEach((p, i) => {
      const col = Math.floor(i / rows), row = i % rows, x = x0 + col * (cw + 120), y = tb.bottom + row * 150;
      els.push(...number({ ...st, num: 'disc' }, c, i, x, y, 104, i));
      els.push(T(p.title || p.text, x + 140, y + 26, cw - 150, 48, { font: st.head.font, bold: true, color: c.text, maxLines: 1, min: 24, r: 'body', g: i }));
    });
    return els;
  },
};

V.statement = {
  // the key sentence beside a large picture (Gamma-like): only when the AI gave the slide an image
  photo: (st, s, c, ctx) => {
    const right = ctx.n % 2 === 0, ix = right ? W - 820 : 0, x = right ? M : 820 + 110, w = W - 820 - 110 - M;
    const els = [IMG(s.image, ix, 0, 820, H, { filters: pf(st) })];
    if (s.kicker) els.push(label(st, c, s.kicker, x, 300, w, { r: 'kicker' }));
    els.push(T(s.title || s.text, x, s.kicker ? 360 : 320, w, 80, { font: st.head.font, bold: st.head.bold, upper: st.head.upper, lh: 1.15, color: c.text, html: titleHtml(s.title || s.text, s.highlight, c.accent), maxLines: 6, min: 44, r: 'title' }));
    if (s.text && s.title) els.push(body(st, c, s.text, x, (s.kicker ? 360 : 320) + els[els.length - 1].h + 44, w, { maxLines: 4 }));
    return els;
  },
  object: (st, s, c) => {
    const els = [...objectBlock(st, c, s._obj, 1440, 540, 520)];
    if (s.kicker) els.push(...titleBlock(st, c, { kicker: s.kicker, title: '' }, M, 300, 1000, { size: 10 }).els.filter((e) => e._r === 'kicker'));
    els.push(T(s.title || s.text, M, 360, 1020, 84, { font: st.head.font, bold: st.head.bold, upper: st.head.upper, lh: 1.15, color: c.text, html: titleHtml(s.title || s.text, s.highlight, c.accent), maxLines: 5, min: 46, r: 'title' }));
    if (s.text && s.title) els.push(body(st, c, s.text, M, 380 + els[els.length - 1].h + 40, 960, { maxLines: 4 }));
    return els;
  },
  left: (st, s, c) => {
    const els = [];
    if (s.kicker) els.push(label(st, c, s.kicker, M, 230, 900, { r: 'kicker' }));
    const serif = /Serif|Playfair|Fraunces|Lora|Garamond/.test(st.head.font);
    els.push(T(st.head.upper ? String(s.title || s.text).toUpperCase() : s.title || s.text, M, s.kicker ? 290 : 250, 1450, serif ? 84 : st.head.upper ? 112 : 80, { font: st.head.font, bold: st.head.bold && !serif, lh: 1.18, spacing: Math.min(0, st.head.spacing), color: c.text, html: titleHtml(s.title || s.text, s.highlight, c.accent), maxLines: 5, min: 46, r: 'title' }));
    if (s.text && s.title) els.push(body(st, c, s.text, M, 300 + els[els.length - 1].h + 60, 1100, { maxLines: 3 }));
    return els;
  },
  center: (st, s, c) => {
    const els = [R('rect', (W - 90) / 2, 250, 90, 8, c.accent)];
    els.push(T(s.title || s.text, 260, 320, 1400, 96, { font: st.head.font, bold: st.head.bold, lh: 1.2, color: c.text, align: 'center', html: titleHtml(s.title || s.text, s.highlight, c.accent), maxLines: 5, min: 44, r: 'title' }));
    if (s.text && s.title) els.push(body(st, c, s.text, 410, 340 + els[1].h + 50, 1100, { align: 'center', maxLines: 3 }));
    return els;
  },
};

V.points = {
  iconRows: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 170, 620, { size: 88, maxLines: 4 });
    const els = [...tb.els], pts = s.points || [], x = 900, rowH = Math.min(190, 860 / Math.max(1, pts.length)), top = Math.max(100, (H - rowH * pts.length) / 2 + 20);
    pts.forEach((p, i) => {
      const y = top + i * rowH;
      els.push(...iconBox(st, c, iw(p), x, y, 92, i));
    });
    els.push(...titledRows(st, c, pts.map((p, i) => ({ p, i, x: x + 130, y: top + i * rowH + 2, w: W - M - x - 130, h: rowH - 2 }))));
    return els;
  },
  columns: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 150, W - 2 * M, { size: 92, maxLines: 2 });
    const els = [...tb.els], pts = s.points || [], n = pts.length, cw = (W - 2 * M - G * (n - 1)) / n, y0 = Math.max(tb.bottom + 40, 520);
    // one size for every column title, the text under the tallest one
    const ts = Math.min(...pts.map((p) => p.title ? itemTitle(st, c, p.title, 0, 0, cw - 20).size : 99));
    const tt = pts.map((p, i) => p.title ? itemTitle(st, c, p.title, M + i * (cw + G) + (i ? 10 : 0), y0 + 100, cw - 20, { g: i, size: ts }) : null);
    const th = Math.max(0, ...tt.map((t) => t ? t.h : 0));
    const bs = Math.min(...pts.map((p) => body(st, c, p.text || '', 0, 0, cw - 20, { maxLines: 4, size: st.body.size }).size));
    pts.forEach((p, i) => {
      const x = M + i * (cw + G);
      if (i) els.push(L(x - G / 2, y0, x - G / 2, y0 + 140 + th + 260, c.line, { width: 2, g: i, r: 'body' }));
      // an icon when the point has one (a number only for a pure sequence)
      if (p.icon) els.push(...iconBox(st, c, iw(p), x + (i ? 10 : 0), y0 - 30, 96, i)); else els.push(...number(st, c, i, x + (i ? 10 : 0), y0, 62, i));
      if (tt[i]) els.push(tt[i]);
      els.push(body(st, c, p.text, x + (i ? 10 : 0), y0 + 100 + (th ? th + 18 : 0), cw - 20, { g: i, maxLines: 4, size: bs }));
    });
    return els;
  },
  sidePanel: (st, s, c, ctx) => {
    const C = st.colors, left = ctx.n % 2 === 0;
    const px = left ? 0 : W - 700;
    const els = [R('rect', px, 0, 700, H, C.accent, { r: 'image' })];
    const pc = palette({ ...st, colors: { ...C, bg: C.accent } }, 'bg');
    els.push(...titleBlock(st, { ...pc, accent: C.onDark, text: C.onDark }, s, px + (left ? M : 110), 380, 480, { size: 76, maxLines: 4, mode: 'plain' }).els);
    const pts = s.points || [], x = left ? 820 : M, rowH = Math.min(200, 820 / Math.max(1, pts.length)), top = (H - rowH * pts.length) / 2;
    pts.forEach((p, i) => {
      const y = top + i * rowH, disc = left ? 700 - 48 : W - 700 - 48;
      els.push(R('circle', disc, y + 4, 96, 96, '#EDEFF3', { r: 'icon', g: i }), T(String(i + 1), disc, y + 22, 96, 50, { font: st.head.font, bold: true, color: C.dark, align: 'center', fit: false, r: 'icon', g: i }));
    });
    const tx = left ? x + 40 : x, tw = left ? W - M - x - 40 : W - 700 - 110 - x;
    els.push(...titledRows(st, c, pts.map((p, i) => ({ p, i, x: tx, y: top + i * rowH, w: tw, h: rowH })), { align: left ? 'left' : 'right' }));
    return els;
  },
};

V.cards = {
  row: (st, s, c, ctx) => {
    const tb = titleBlock(st, c, s, M, 130, W - 2 * M, { size: 84, maxLines: 2, align: st.title === 'centerBar' ? 'center' : 'left' });
    const els = [...tb.els], pts = s.points || [], n = pts.length, cw = (W - 2 * M - G * (n - 1)) / n, y0 = Math.max(tb.bottom + 20, 430), ch = H - MY - y0;
    const fillKey = st.card.fill, filled = fillKey === 'accent';
    const fill = fillKey === 'accent' ? st.colors.accent : fillKey === 'soft' ? c.soft : fillKey === 'bg' ? c.bg : 'transparent';
    const onCard = filled ? palette({ ...st, colors: { ...st.colors, bg: st.colors.accent } }, 'bg') : c;
    const illus = st.icon.illus && ctx.n % 2 === 1;
    pts.forEach((p, i) => {
      const x = M + i * (cw + G);
      els.push(R(st.card.radius ? 'rounded' : 'rect', x, y0, cw, ch, fill, { radius: st.card.radius * 3, stroke: st.card.stroke, strokeColor: c.line, r: 'card', g: i }));
      if (illus) els.push(ICON(iw(p), x + 56, y0 + 56, 150, c.accent, { illus: true, g: i }));
      else els.push(...iconBox(st, onCard, iw(p), x + 56, y0 + 56, 130, i));
    });
    els.push(...columnsText(st, c, pts.map((p, i) => ({ p, i, x: M + i * (cw + G) + 56, y: y0 + 236, w: cw - 112 })), { pal: onCard, color: onCard.muted, maxH: ch - 270 }));
    return els;
  },
};

V.process = {
  chain: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 130, W - 2 * M, { size: 84, maxLines: 2 });
    const els = [...tb.els], pts = s.points || [], n = pts.length, cw = (W - 2 * M) / n, cy = Math.max(tb.bottom + 90, 470), d = 124;
    els.push(L(M + cw / 2, cy + d / 2, W - M - cw / 2, cy + d / 2, c.line, { width: 4, dash: 'dashed' }));
    pts.forEach((p, i) => {
      const cx = M + i * cw + cw / 2;
      els.push(R('circle', cx - d / 2 - 10, cy - 10, d + 20, d + 20, c.bg, { r: 'icon', g: i }));
      els.push(...iconBox({ ...st, icon: { ...st.icon, box: st.icon.box === 'none' ? 'ring' : st.icon.box === 'square' ? 'circle' : st.icon.box } }, c, iw(p), cx - d / 2, cy, d, i));
      els.push(label(st, c, `${String(i + 1).padStart(2, '0')}`, cx - 60, cy - 60, 120, { align: 'center', g: i, size: 20 }));
    });
    // titles of 2 lines push every text down together (no title over its text), one size for all
    els.push(...columnsText(st, c, pts.map((p, i) => ({ p, i, x: M + i * cw + 20, y: cy + d + 40, w: cw - 40 })), { align: 'center', maxH: H - MY - (cy + d + 40) }));
    return els;
  },
  arrows: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 130, 560, { size: 80, maxLines: 4 });
    const els = [...tb.els], pts = s.points || [], n = pts.length, rowH = Math.min(190, 860 / n), top = Math.max(100, (H - rowH * n) / 2 + 20), x = 780;
    pts.forEach((p, i) => {
      const y = top + i * rowH;
      els.push(R('pentArrow', x, y, 300, rowH - 30, i % 2 ? st.colors.accent2 : c.accentFill, { r: 'card', g: i }));
      els.push(ICON(iw(p), x + 40, y + (rowH - 30) / 2 - 30, 60, isDark(i % 2 ? st.colors.accent2 : c.accentFill) ? '#FFFFFF' : st.colors.dark, { g: i }));
      els.push(T(String(i + 1).padStart(2, '0'), x + 140, y + (rowH - 30) / 2 - 30, 120, 52, { font: st.head.font, bold: true, color: isDark(i % 2 ? st.colors.accent2 : c.accentFill) ? '#FFFFFF' : st.colors.dark, fit: false, r: 'icon', g: i }));
    });
    els.push(...titledRows(st, c, pts.map((p, i) => ({ p, i, x: x + 340, y: top + i * rowH + 4, w: W - M - x - 340, h: rowH - 4 }))));
    return els;
  },
};

V.timeline = {
  line: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 130, W - 2 * M, { size: 84, maxLines: 2 });
    const els = [...tb.els], pts = s.points || [], n = pts.length, cw = (W - 2 * M) / n, ly = Math.max(tb.bottom + 150, 560);
    els.push(L(M, ly, W - M, ly, c.line, { width: 4 }));
    pts.forEach((p, i) => {
      const cx = M + i * cw + cw / 2;
      els.push(R('circle', cx - 20, ly - 20, 40, 40, c.accentFill, { r: 'icon', g: i }));
      els.push(R('pill', cx - 110, ly - 120, 220, 72, i === n - 1 ? c.accentFill : 'transparent', { stroke: 2, strokeColor: c.accentFill, r: 'icon', g: i }));
      els.push(T(p.label || String(i + 1), cx - 110, ly - 102, 220, 32, { font: st.body.font, bold: true, color: i === n - 1 ? c.onAccent : c.accent, align: 'center', maxLines: 1, min: 16, r: 'icon', g: i }));
    });
    // every step under the line, one size for all
    const items = pts.map((p, i) => ({ p, i, x: M + i * cw + 12, y: ly + 60, w: cw - 24 }));
    els.push(...columnsText(st, c, items, { align: 'center', size: Math.round(st.body.size * (n > 4 ? 1.25 : 1.5)), maxH: H - MY - ly - 20 }));
    return els;
  },
};

V.comparison = {
  panels: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 120, W - 2 * M, { size: 84, maxLines: 2 });
    const els = [...tb.els], y0 = Math.max(tb.bottom + 10, 360), pw = (W - 2 * M - G) / 2, ph = H - MY - y0;
    [s.left, s.right].forEach((side, k) => {
      if (!side) return;
      const x = M + k * (pw + G), strong = k === 1;
      const pc = strong ? palette({ ...st, colors: { ...st.colors, bg: c.dark ? st.colors.accent : st.colors.dark } }, 'bg') : c;
      els.push(R(st.card.radius ? 'rounded' : 'rect', x, y0, pw, ph, strong ? pc.bg : c.soft, { radius: st.card.radius * 3, r: 'card', g: k }));
      els.push(T(caseOf(st, side.title || ''), x + 60, y0 + 50, pw - 120, 52, { font: st.head.font, bold: true, upper: st.head.upper, color: strong ? pc.accent : c.accent, maxLines: 1, min: 32, r: 'body', g: k }));
      // each point under the one before (a point on two lines pushes the next one down)
      const pts = side.points || [], gap = Math.min(40, (ph - 190) / Math.max(1, pts.length) / 3);
      let y = y0 + 150;
      pts.forEach((p) => {
        const r = rich(p, pc.text), t = body(st, pc, r.text, x + 100, y, pw - 160, { html: r.html, color: pc.text, maxLines: 3, g: k, size: st.body.size, maxH: Math.max(60, y0 + ph - 40 - y) });
        els.push(R('circle', x + 60, y + t.size * 0.45, 16, 16, strong ? pc.accent : c.accent, { r: 'body', g: k }), t);
        y += t.h + gap;
      });
    });
    return els;
  },
};

V.stats = {
  band: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 140, W - 2 * M, { size: 84, maxLines: 2, align: 'center' });
    const els = [...tb.els], arr = (s.stats || []).slice(0, 4), n = arr.length, y0 = Math.max(tb.bottom + 40, 470);
    els.push(R('rect', 0, y0, W, 330, st.colors.accent, { r: 'deco' }));
    const on = palette({ ...st, colors: { ...st.colors, bg: st.colors.accent } }, 'bg');
    const cw = (W - 2 * M) / n;
    const vs = Math.min(...arr.map((x) => T(noBreak(x.value), 0, 0, cw, 130, { font: st.head.font, bold: true, maxLines: 1, min: 60 }).size));
    arr.forEach((x, i) => {
      const cx = M + i * cw;
      els.push(T(noBreak(x.value), cx, y0 + 50, cw, vs, { font: st.head.font, bold: true, lh: 1.05, color: on.text, align: 'center', maxLines: 1, min: 60, r: 'stat', g: i }));
      els.push(body(st, on, x.label, cx + 30, y0 + 210, cw - 60, { align: 'center', color: on.text, g: i, maxLines: 2 }));
    });
    return els;
  },
  open: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 140, W - 2 * M, { size: 84, maxLines: 2 });
    const els = [...tb.els], arr = (s.stats || []).slice(0, 4), n = arr.length, cw = (W - 2 * M - G * (n - 1)) / n, y0 = Math.max(tb.bottom + 70, 480);
    // every figure at the same size: the one that fits the longest; when a unit makes them small ("22 000 FCFA HT"),
    // the number stays big and the unit goes on a line of its own under it
    const fitSize = (v) => T(noBreak(v), 0, 0, cw - 20, 150, { font: st.head.font, bold: true, spacing: -2, maxLines: 1, min: 40 }).size;
    let vs = Math.min(...arr.map((x) => fitSize(x.value)));
    const parts = arr.map((x) => String(x.value).match(/^([≈~<>+−-]?\s?\d[\d\s.,]*\s?%?)\s+(\D.{0,24})$/));
    const split = vs < 110 && parts.some(Boolean);
    if (split) vs = Math.min(150, ...arr.map((x, i) => fitSize(parts[i] ? parts[i][1].trim() : x.value)));
    arr.forEach((x, i) => {
      const cx = M + i * (cw + G);
      if (i) els.push(L(cx - G / 2, y0, cx - G / 2, y0 + 300, c.line, { width: 2, r: 'body', g: i }));
      const val = split && parts[i] ? parts[i][1].trim() : x.value, unit = split && parts[i] ? parts[i][2] : '';
      const ve = T(noBreak(val), cx + (i ? 20 : 0), y0, cw - 20, vs, { font: st.head.font, bold: true, spacing: -2, lh: 1.05, color: [c.accent, c.text, c.accent, c.text][i], maxLines: 1, min: 40, r: 'stat', g: i });
      els.push(ve);
      const ue = unit ? T(unit, cx + (i ? 20 : 0), ve.y + ve.h + 4, cw - 20, 40, { font: st.head.font, bold: true, color: c.text, maxLines: 1, min: 24, r: 'stat', g: i }) : null;
      if (ue) els.push(ue);
      els.push(body(st, c, x.label, cx + (i ? 20 : 0), (split ? y0 + vs * 1.05 + 4 + 50 : y0 + ve.h) + 24, cw - 40, { color: c.muted, g: i, maxLines: 3 }));
    });
    return els;
  },
};

V.bignumber = {
  object: (st, s, c) => {
    const els = [...objectBlock(st, c, s._obj, 1480, 540, 500)];
    els.push(T(s.value || s.stats?.[0]?.value || '', M - 10, 230, 900, 300, { font: st.head.font, bold: true, spacing: -4, lh: 1, color: c.accent, maxLines: 1, min: 120, r: 'stat' }));
    els.push(T(s.label || s.title || '', M, 580, 900, 56, { font: st.head.font, bold: st.head.bold, lh: 1.15, color: c.text, maxLines: 3, min: 36, r: 'title' }));
    if (s.text) els.push(body(st, c, s.text, M, 800, 900, { maxLines: 3 }));
    return els;
  },
  split: (st, s, c, ctx) => {
    const els = [];
    els.push(T(s.value || s.stats?.[0]?.value || '', M - 10, 230, 1000, 330, { font: st.head.font, bold: true, spacing: -4, lh: 1, color: c.accent, maxLines: 1, min: 120, r: 'stat' })); // 110 px clear of the picture
    els.push(T(s.label || s.title || '', M, 640, 880, 56, { font: st.head.font, bold: st.head.bold, lh: 1.15, color: c.text, maxLines: 3, min: 36, r: 'title' }));
    if (s.text) els.push(body(st, c, s.text, M, 860, 880, { maxLines: 3 }));
    els.push(IMG(s.image || ctx.topic, 1220, 140, 580, 800, { frame: st.photo.frame === 'circle' ? 'circle' : 'rect', radius: st.photo.radius }));
    return els;
  },
  circle: (st, s, c) => {
    const els = [R('circle', 1020, 120, 980, 980, c.accentFill, { r: 'image' })];
    const on = palette({ ...st, colors: { ...st.colors, bg: c.accentFill } }, 'bg');
    // inside the visible part of the circle (it runs off the slide on the right): centred on it, 90 px from the edge
    els.push(T(s.value || s.stats?.[0]?.value || '', 1160, 420, 700, 200, { font: st.head.font, bold: true, spacing: -3, color: on.text, align: 'center', maxLines: 1, min: 70, r: 'stat' }));
    els.push(T(s.label || s.title || '', M, 300, 820, 84, { font: st.head.font, bold: st.head.bold, lh: 1.08, color: c.text, maxLines: 3, min: 44, r: 'title' }));
    if (s.text) els.push(body(st, c, s.text, M, 640, 760, { maxLines: 4 }));
    return els;
  },
};

V.quote = {
  big: (st, s, c) => {
    const els = [T('“', M - 10, 70, 400, 360, { font: 'Playfair Display', color: c.accent, fit: false, r: 'deco', op: 0.9 })];
    els.push(T(s.quote || s.title, M + 80, 330, 1500, 84, { font: /Serif|Playfair|Fraunces/.test(st.head.font) ? st.head.font : 'Playfair Display', italic: true, lh: 1.3, color: c.text, maxLines: 5, min: 40, r: 'title' }));
    if (s.author) els.push(label(st, c, '— ' + s.author, M + 80, 340 + els[1].h + 50, 1200, { color: c.muted }));
    return els;
  },
};

V.imagetext = {
  half: (st, s, c, ctx) => {
    const right = ctx.n % 2 === 0, ix = right ? W - 860 : 0;
    const els = [IMG(s.image || ctx.topic, ix, 0, 860, H, { filters: st.photo.gray ? { grayscale: 100 } : {} })];
    const x = right ? M : 860 + 120, w = 940 - 120 - (right ? 0 : 0);
    const tb = titleBlock(st, c, s, x, 210, w - 60, { size: 80, maxLines: 3 });
    els.push(...tb.els);
    if (s.points) els.push(...stackPoints(st, c, s.points.slice(0, 4), x, tb.bottom, w - 64, H - MY));
    else if (s.text) els.push(body(st, c, s.text, x, tb.bottom, w - 80, { maxLines: 7 }));
    return els;
  },
  framed: (st, s, c, ctx) => {
    const els = [];
    const frame = st.photo.frame === 'circle' ? 'circle' : 'rect';
    if (frame === 'circle') els.push(R('circle', 1010, 170, 760, 760, st.colors.soft, { r: 'deco' }), IMG(s.image || ctx.topic, 1050, 210, 680, 680, { frame: 'circle' }));
    else { els.push(R('rect', 1090, 190, 680, 720, 'transparent', { stroke: 4, strokeColor: c.accent, r: 'deco' })); els.push(IMG(s.image || ctx.topic, 1050, 150, 680, 720, { radius: st.photo.radius, filters: st.photo.gray ? { grayscale: 100 } : {} })); }
    const tb = titleBlock(st, c, s, M, 230, 780, { size: 80, maxLines: 3 });
    els.push(...tb.els);
    if (s.points) els.push(...stackPoints(st, c, s.points.slice(0, 4), M, tb.bottom, 780, H - MY));
    else if (s.text) els.push(body(st, c, s.text, M, tb.bottom, 760, { maxLines: 7 }));
    return els;
  },
};

// the picture speaks (about one human slide in five is mostly a picture): one large photo, few words
V.figure = {
  // title on top, the photo across the page, a caption under it
  wide: (st, s, c, ctx) => {
    const tb = titleBlock(st, c, s, M, 110, W - 2 * M, { size: 72, maxLines: 2 });
    const cap = s.text ? 70 : 0, y0 = tb.bottom + 10, ih = H - MY + 20 - cap - y0;
    const els = [...tb.els, IMG(s.image || ctx.topic, M, y0, W - 2 * M, ih, { radius: st.photo.radius, filters: pf(st) })];
    if (s.text) els.push(body(st, c, s.text, M, y0 + ih + 22, W - 2 * M, { size: 28, maxLines: 1, min: 22 }));
    return els;
  },
  // the photo fills the right side, the title and the caption sit in the white space on the left
  offset: (st, s, c, ctx) => {
    const els = [IMG(s.image || ctx.topic, 820, MY - 20, W - 820 - M, H - 2 * MY + 40, { radius: st.photo.radius, filters: pf(st) })];
    const tb = titleBlock(st, c, s, M, 260, 600, { size: 72, maxLines: 4 });
    els.push(...tb.els);
    if (s.text) els.push(body(st, c, s.text, M, tb.bottom + 10, 580, { maxLines: 4 }));
    return els;
  },
  // full-bleed photo, the words on a dark band at the bottom
  bleed: (st, s, c, ctx) => {
    const els = [IMG(s.image || ctx.topic, 0, 0, W, H, { filters: pf(st) }),
      R('rect', 0, H - 420, W, 420, 'transparent', { gradient: { type: 'linear', angle: 180, stops: [['rgba(0,0,0,0)', 0], ['rgba(0,0,0,0.72)', 100]] }, r: 'image' })];
    const t = T(caseOf(st, s.title || ''), M, H - 250, 1300, 72, { font: st.head.font, bold: true, spacing: st.head.spacing, lh: 1.02, color: '#FFFFFF', maxLines: 2, min: 48, r: 'title', valign: 'bottom' });
    els.push(t);
    if (s.text) els.push(body(st, c, s.text, M, H - 150, 1300, { size: 30, color: 'rgba(255,255,255,0.88)', maxLines: 2 }));
    return els;
  },
};

// several photos side by side, each with a short caption
V.gallery = {
  row: (st, s, c, ctx) => {
    const pts = (s.points || []).filter((p) => p.image).slice(0, 4), n = pts.length || 1;
    const tb = titleBlock(st, c, s, M, 120, W - 2 * M, { size: 72, maxLines: 2 });
    const els = [...tb.els], cw = (W - 2 * M - G * (n - 1)) / n, y0 = Math.max(tb.bottom + 20, 330);
    const ih = Math.min(n === 2 ? 560 : n === 3 ? 520 : 460, H - MY - y0 - 110);
    pts.forEach((p, i) => els.push(IMG(p.image, M + i * (cw + G), y0, cw, ih, { radius: st.photo.radius, filters: pf(st), g: i })));
    els.push(...columnsText(st, c, pts.map((p, i) => ({ p, i, x: M + i * (cw + G), y: y0 + ih + 26, w: cw })), { size: Math.round(st.body.size * 1.1), maxH: H - MY - y0 - ih - 10 }));
    return els;
  },
  // one large photo and the others stacked beside it, captions on the photos
  mosaic: (st, s, c, ctx) => {
    if ((s.points || []).filter((p) => p.image).length > 3) return V.gallery.row(st, s, c, ctx); // four photos: one row
    const pts = (s.points || []).filter((p) => p.image).slice(0, 3);
    const tb = titleBlock(st, c, s, M, 120, W - 2 * M, { size: 72, maxLines: 1 });
    const els = [...tb.els], y0 = Math.max(tb.bottom + 20, 300), hh = H - MY + 20 - y0, bw = 1000;
    const tag = (p, x, y, w, i) => { const tw = Math.min(w - 72, width(p.title, st.label.font, 34, true, 0) + 4); return [R('pill', x + 16, y - 18, tw + 44, 64, 'rgba(0,0,0,0.6)', { r: 'card', g: i }), T(p.title, x + 38, y - 3, tw, 34, { font: st.label.font, bold: true, color: '#FFFFFF', maxLines: 1, min: 18, r: 'body', g: i })]; };
    const boxes = pts.length < 3 ? [[M, y0, (W - 2 * M - G) / 2, hh], [M + (W - 2 * M + G) / 2, y0, (W - 2 * M - G) / 2, hh]]
      : [[M, y0, bw, hh], [M + bw + G, y0, W - 2 * M - bw - G, (hh - G) / 2], [M + bw + G, y0 + (hh + G) / 2, W - 2 * M - bw - G, (hh - G) / 2]];
    pts.forEach((p, i) => { const [x, y, w, h] = boxes[i]; els.push(IMG(p.image, x, y, w, h, { radius: st.photo.radius, filters: pf(st), g: i })); if (p.title) els.push(...tag(p, x, y + h - 62, w, i)); });
    return els;
  },
};

V.quiz = {
  list: (st, s, c) => {
    const hasObj = !!s._obj, w = hasObj ? 1060 : W - 2 * M;
    const tb = titleBlock(st, c, s, M, 130, w, { size: 72, maxLines: 3 });
    const els = [...tb.els];
    if (hasObj) els.push(...objectBlock(st, c, s._obj, 1530, 600, 420));
    const opts = s.options || [], n = opts.length, top = Math.max(tb.bottom + 10, 400), rowH = Math.min(150, (H - MY - top) / n);
    opts.forEach((t, i) => {
      const y = top + i * rowH, h = rowH - 26, col = itemColor(st, c, i);
      els.push(R('rounded', M, y, w, h, c.dark ? alpha('#FFFFFF', 0.08) : st.colors.soft.startsWith('#') ? st.colors.soft : alpha(col, 0.1), { radius: 18, r: 'card', g: i }));
      els.push(R('circle', M + 22, y + (h - 70) / 2, 70, 70, col, { r: 'icon', g: i }));
      els.push(T('ABCD'[i], M + 22, y + (h - 70) / 2 + 12, 70, 38, { font: st.head.font, bold: true, color: isDark(col) ? '#FFFFFF' : st.colors.dark, align: 'center', fit: false, r: 'icon', g: i }));
      els.push(T(t, M + 120, y + (h - 46) / 2, w - 220, 38, { font: st.body.font, bold: true, color: c.text, maxLines: 1, min: 24, r: 'body', g: i }));
      if (i === s.answer) {
        // revealed on click: green frame + check
        els.push({ ...R('rounded', M - 4, y - 4, w + 8, h + 8, alpha('#2BAE66', 0.12), { radius: 20, stroke: 4, strokeColor: '#2BAE66', r: 'card' }), _click: true });
        els.push({ ...ICON('check-circle', M + w - 86, y + (h - 60) / 2, 60, '#2BAE66', { mono: true }), _click: true });
      }
    });
    return els;
  },
};

V.chart = {
  side: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 130, W - 2 * M, { size: 80, maxLines: 2 });
    const els = [...tb.els], y0 = Math.max(tb.bottom, 330), hasText = !!s.text;
    const el = chartDefaults(s.chart?.kind || 'column', 1920);
    Object.assign(el, { id: uid(), x: M, y: y0, w: hasText ? 1120 : W - 2 * M, h: H - MY - y0, rot: 0, opacity: 1, _r: 'image' });
    if (s.chart) { el.labels = s.chart.labels; el.series = s.chart.series; }
    el.opts = { ...el.opts, font: st.body.font, color: c.text, size: 30, colors: [c.accent, st.colors.accent2, c.dark ? '#FFFFFF' : st.colors.dark, c.muted], grid: !c.dark, legend: (el.series || []).length > 1 };
    els.push(el);
    if (hasText) { els.push(R(st.card.radius ? 'rounded' : 'rect', 1340, y0 + 40, W - M - 1340, 380, c.soft, { radius: 12, r: 'card' })); els.push(body(st, c, s.text, 1380, y0 + 80, W - M - 1420, { color: c.text, maxLines: 7 })); }
    return els;
  },
};

V.table = {
  full: (st, s, c) => {
    const tb = titleBlock(st, c, s, M, 130, W - 2 * M, { size: 80, maxLines: 2 });
    const els = [...tb.els], rows = s.rows || [[''], ['']];
    const el = tableDefaults(2, 2, 'header', 1920);
    const r = rows.map((x) => x.map((v) => esc(v))); const cols = Math.max(...r.map((x) => x.length));
    Object.assign(el, { id: uid(), x: M, y: Math.max(tb.bottom, 330), w: W - 2 * M, rows: r.length, cols, cells: r.map((x) => Array.from({ length: cols }, (_, k) => ({ h: x[k] || '' }))), colW: Array(cols).fill(1 / cols), rowH: Array(r.length).fill(Math.min(r.length <= 5 ? 130 : 104, (H - MY - Math.max(tb.bottom, 330)) / r.length)), rot: 0, opacity: 1, _r: 'image' });
    el.h = el.rowH.reduce((a, b) => a + b, 0);
    el.style = { ...el.style, font: st.body.font, size: r.length <= 5 ? 34 : r.length <= 7 ? 30 : 26, color: c.text, headerFill: c.accentFill, headerColor: c.onAccent, fill: c.dark ? 'transparent' : '#FFFFFF', bandFill: c.soft, banded: true, border: 'horizontal', borderColor: c.line, borderWidth: 2, pad: 22 };
    els.push(el);
    return els;
  },
};

// which variant each style prefers for each role (rotated through as the role comes back)
const PREF = {
  corporate: { points: ['sidePanel', 'iconRows', 'columns'], stats: ['band', 'open'], imagetext: ['framed', 'half'], agenda: ['grid'], statement: ['left'], process: ['chain', 'arrows'], bignumber: ['split', 'circle'] },
  glass: { points: ['columns', 'iconRows'], stats: ['open'], imagetext: ['half', 'framed'], agenda: ['list'], statement: ['left'], bignumber: ['circle', 'split'] },
  poster: { points: ['columns'], stats: ['open'], imagetext: ['half'], agenda: ['list'], statement: ['left'], bignumber: ['split'] },
  fresh: { points: ['iconRows', 'columns'], stats: ['open', 'band'], imagetext: ['framed', 'half'], agenda: ['grid'], statement: ['center'], process: ['arrows', 'chain'], bignumber: ['split'] },
  report: { points: ['iconRows', 'columns'], stats: ['open'], imagetext: ['framed'], agenda: ['grid'], statement: ['center'], bignumber: ['split'] },
  editorial: { points: ['columns'], stats: ['open'], imagetext: ['half', 'framed'], agenda: ['list'], statement: ['left'], bignumber: ['split'] },
  organic: { points: ['iconRows', 'columns'], stats: ['open'], imagetext: ['framed'], agenda: ['list'], statement: ['center', 'left'], bignumber: ['circle'] },
  geo: { points: ['columns', 'iconRows'], stats: ['band', 'open'], imagetext: ['half'], agenda: ['grid'], statement: ['left'], process: ['arrows', 'chain'], bignumber: ['split'] },
  finance: { points: ['columns', 'iconRows'], stats: ['open'], imagetext: ['half'], agenda: ['list'], statement: ['left'], bignumber: ['split'] },
  glow: { points: ['columns'], stats: ['open'], imagetext: ['half'], agenda: ['list'], statement: ['center'], bignumber: ['split'] },
  serif: { points: ['columns'], stats: ['open'], imagetext: ['half'], agenda: ['list'], statement: ['left'], bignumber: ['split'] },
  ember: { points: ['iconRows', 'columns'], stats: ['open', 'band'], imagetext: ['half'], agenda: ['list'], statement: ['left'], process: ['arrows', 'chain'], bignumber: ['split'] },
};

// ---------- motion: the deck's choreography ----------
const ORDER = { deco: 0, image: 1, card: 2, kicker: 3, title: 4, icon: 5, stat: 5, body: 6 };
function choreograph(st, els, role) {
  const m = st.motion;
  const eff = { deco: m.deco, image: m.image, card: 'fade', kicker: 'fade', title: m.title, icon: 'pop', stat: m.stat, body: m.body };
  const base = { deco: 0, image: 0.1, card: 0.35, kicker: 0.25, title: 0.35, icon: 0.65, stat: 0.6, body: 0.75 };
  for (const e of els) {
    const r = e._r || 'body';
    let name = eff[r];
    if (r === 'image' && e.type !== 'image') name = 'fade';
    if (name === 'photoZoom' || name === 'photoFlow') if (e.type !== 'image') name = 'fade';
    if (!EFFECTS[name]) name = 'fade';
    const g = Number.isInteger(e._g) ? e._g : 0;
    const delay = +(base[r] + (['body', 'icon', 'stat', 'card'].includes(r) ? g * 0.14 : 0)).toFixed(2);
    if (e._obj && EFFECTS.pop) name = 'pop';
    e.anim = { in: name, dir: EFFECTS[name].dirs || undefined, by: r === 'title' && EFFECTS[name].text ? EFFECTS[name].text : undefined, speed: 1, delay, trigger: 'auto' };
    if (e._click) { e.anim.trigger = 'click'; e.anim.in = 'pop'; e.anim.delay = 0; }
    if (r === 'deco' && (role === 'cover' || role === 'section')) e.anim.delay = 0;
  }
  els.sort((a, b) => (ORDER[a._r] ?? 6) - (ORDER[b._r] ?? 6));
}

// ---------- balance: the content block sits in the middle of the space under the title, never stuck at the top ----------
const CONTENT = new Set(['title', 'kicker', 'body', 'icon', 'stat', 'card']);
function balance(els, role) {
  if (['cover', 'closing', 'section', 'chart', 'table', 'quiz', 'figure', 'gallery'].includes(role) || els.some((e) => e.type === 'chart' || e.type === 'table')) return;
  const items = els.filter((e) => CONTENT.has(e._r) && !(e.type === 'shape' && e.w >= W * 0.9));
  if (!items.length) return;
  const heads = items.filter((e) => (e._r === 'title' || e._r === 'kicker') && e.y < 420);
  const rest = items.filter((e) => !heads.includes(e));
  const box = (l) => l.reduce((b, e) => ({ x0: Math.min(b.x0, e.x), x1: Math.max(b.x1, e.x + e.w), y0: Math.min(b.y0, e.y), y1: Math.max(b.y1, e.y + e.h) }), { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 });
  if (!rest.length || !heads.length || ['statement', 'quote', 'bignumber', 'imagetext'].includes(role)) { // one block: centre it all
    const b = box(items), d = Math.round((MY + (H - MY)) / 2 - (b.y0 + b.y1) / 2);
    if (Math.abs(d) > 30) for (const e of items) e.y += d;
    return;
  }
  const hb = box(heads), rb = box(rest);
  if (hb.x1 < rb.x0 || rb.x1 < hb.x0) return; // title in its own column: already centred
  const top = hb.y1 + 40, d = Math.round((top + (H - MY)) / 2 - (rb.y0 + rb.y1) / 2);
  if (d > 30 && rb.y0 + d >= top) for (const e of rest) e.y += d;
  // the chart / table / photo of the slide moves with nothing: they are sized to the space already
}

// ---------- quality control (what a careful designer would check) ----------
function inspect(slide, i) {
  const issues = [];
  const texts = slide.elements.filter((e) => e.type === 'text' && e._r !== 'deco');
  for (const e of texts) {
    if (e.y + e.h > H - 20 && e._r !== 'deco') issues.push({ slide: i, kind: 'overflow-bottom', text: (e.html || '').slice(0, 40) });
    if (e.x + e.w > W + 2 || e.x < -2) issues.push({ slide: i, kind: 'overflow-side' });
  }
  for (let a = 0; a < texts.length; a++) for (let b = a + 1; b < texts.length; b++) {
    const p = texts[a], q = texts[b];
    if (p.x < q.x + q.w - 4 && q.x < p.x + p.w - 4 && p.y < q.y + q.h - 4 && q.y < p.y + p.h - 4) issues.push({ slide: i, kind: 'overlap', a: (p.html || '').slice(0, 30), b: (q.html || '').slice(0, 30) });
  }
  const sizes = new Set(texts.map((e) => Math.round(e.size / 4)));
  if (sizes.size > 5) issues.push({ slide: i, kind: 'too-many-sizes', n: sizes.size });
  return issues;
}

// ---------- the whole deck ----------
// deck = normalized AI answer; opts = {style, w, h, brand, date}
async function rateByClip(lists, wants) {
  for (let i = 0; i < lists.length; i++) {
    const cand = lists[i].filter((r) => r.thumb).slice(0, 6);
    const s = await clipScores(wants[i], cand).catch(() => null);
    if (!s) return; // not ready: the words decide
    cand.forEach((r, k) => { if (s[k] != null) r.clip = s[k]; });
    for (const r of lists[i]) if (r.clip == null && !cand.includes(r)) r.clip = 0; // not looked at: last resort only
  }
}
// the deck's own language for dates (a French deck says « décembre 2026 », whatever the browser speaks)
const LOCALES = { French: 'fr-FR', English: 'en-GB', Spanish: 'es-ES', Portuguese: 'pt-PT', German: 'de-DE', Italian: 'it-IT' };
function deckLocale(deck) {
  const text = (deck.slides || []).map((x) => [x.title, x.subtitle, x.text, ...(x.points || []).map((p) => (p.title || '') + ' ' + (p.text || p))].join(' ')).join(' ');
  return LOCALES[guessLanguage(text)] || undefined;
}
// French typography: a narrow no-break space before ! ? ; : (« mois-ci ! »), never before a time or a URL
const frPunct = (t) => String(t).replace(/([^\s\u202f\u00a0])\s?([!?;:])(?=\s|$|[»”)])/g, '$1\u202f$2');
function frenchTypography(deck) {
  const fix = (o) => { for (const k of ['title', 'subtitle', 'kicker', 'text', 'label', 'quote', 'contact']) if (typeof o[k] === 'string') o[k] = frPunct(o[k]); };
  for (const s of deck.slides || []) { fix(s); for (const p of s.points || []) fix(p); for (const x of [s.left, s.right]) if (x) { fix(x); if (Array.isArray(x.points)) x.points = x.points.map((t) => (typeof t === 'string' ? frPunct(t) : (fix(t), t))); } }
}
// the subject's colour ("color" in the AI's answer): the style keeps its light and dark values and its contrasts,
// its hues turn toward the subject's (sea blue for fishing, terracotta for the Sahel), so two subjects never share a palette
function hexHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return null;
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}
function hslHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}
export function tintColors(colors, hex) {
  const to = hexHsl(hex), from = hexHsl(colors.accent);
  if (!to || !from || to.s < 0.2 || from.s < 0.2) return colors; // a grey asked, or a style without a hue of its own
  const turn = to.h - from.h, out = {};
  for (const [k, v] of Object.entries(colors)) {
    const c = hexHsl(v);
    if (!c || c.s < 0.12) { out[k] = v; continue; }
    let h = (c.h + turn + 360) % 360;
    // orange / yellow at a dark value is brown, a muddy page: the dark colours and the text keep the style's own hue
    if (h > 15 && h < 65 && c.l < 0.35) { out[k] = v; continue; }
    if (h > 48 && h < 75 && c.l < 0.5) h = 38; // dark yellow turns olive: amber instead
    // the main colours take the subject's own vividness; the accent moves a little toward its lightness (contrast kept)
    const sat = k === 'accent' || k === 'accent2' ? Math.max(c.s, to.s * 0.9) : k === 'dark' ? Math.max(c.s, to.s * 0.6) : c.s;
    const l = k === 'accent' ? Math.max(c.l - 0.08, Math.min(c.l + 0.08, to.l)) : c.l;
    out[k] = hslHex(h, Math.min(1, sat), l);
  }
  return out;
}

// the layouts a role can take (for the judge: another one to try when a slide scores low)
export const variantsOf = (role) => Object.keys(V[role] || {}).filter((k) => k !== 'object' && k !== 'photo'); // photo: only with the AI's picture

export async function composeDeck(deck, opts = {}) {
  if (deckLocale(deck) === 'fr-FR') frenchTypography(deck);
  const styleId = STYLES[opts.style] ? opts.style : STYLES[deck.style] ? deck.style : 'corporate';
  const st = { ...STYLES[styleId], id: styleId };
  if (deck.color && opts.tint !== false) st.colors = tintColors(st.colors, deck.color);
  await Promise.all([st.head.font, st.body.font, st.label.font].flatMap((f) => [document.fonts.load(`400 40px "${f}"`), document.fonts.load(`700 40px "${f}"`)])).catch(() => {});
  const ctx = { brand: opts.brand || deck.title || '', date: opts.date || new Date().toLocaleDateString(deckLocale(deck), { month: 'long', year: 'numeric' }), topic: deck.slides?.find((x) => x.image)?.image || deck.title || 'abstract', section: 0, used: {}, seed: [...String(deck.title || '')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 97 };
  const photosUsed = new Set();
  const slides = [], report = [];
  let content = 0;
  // 3D objects: the visual the AI asked for; for a statement without one, a concrete word of its title (1 slide in 3 at most)
  await Promise.all([loadNames(), loadWords()]).catch(() => {});
  const objUsed = new Set();
  let lastObj = -9;
  deck.slides.forEach((s, i) => {
    if (!['statement', 'bignumber', 'quiz'].includes(s.role)) return;
    // the visual the AI asked for always; a guessed one never next to another object
    let url = s.visual ? obj3d(s.visual, objUsed, st.icon.obj) : null;
    if (!url && i - lastObj < 2) return;
    if (!url && s.role === 'statement') for (const w of String(s.title || '').toLowerCase().match(/[a-z]{4,}/g) || []) if (WORDS.objects[w] && (url = obj3d(w, objUsed, st.icon.obj))) break;
    if (url) { s._obj = url; lastObj = i; }
  });
  deck.slides.forEach((s, i) => {
    const role = V[s.role] ? s.role : 'statement';
    ctx.index = i;
    if (role === 'section') ctx.section++;
    // background rhythm
    let key;
    if (role === 'cover' || role === 'closing') key = { k: ['poster', 'blocks'].includes(st.cover) ? 'dark' : st.cover === 'darkHero' ? 'bg' : st.cover === 'centered' ? 'bg' : 'bg', n: i };
    else if (role === 'section') key = { k: { accent: 'accent', dark: 'dark', alt: 'alt', image: 'dark', fullImage: 'dark', darkCenter: 'bg', quiet: 'alt' }[st.section] || 'dark', n: i };
    else { key = { k: st.rhythm[content % st.rhythm.length], n: i }; content++; }
    if (role === 'quote' && !st.colors[key.k]) key.k = 'soft';
    if (s.design?.els?.length && st.colors[s.design.bg] && ['bg', 'alt', 'soft', 'dark', 'accent'].includes(s.design.bg)) key = { k: s.design.bg, n: i };
    const c = palette(st, key.k);
    // variant: the style's preference, rotated each time the role comes back
    const variants = V[role];
    const own = PREF[styleId]?.[role] || [];
    const pref = (role === 'cover' || role === 'closing') ? [st.cover] : [...own, ...Object.keys(variants).filter((k) => !own.includes(k) && k !== 'object')];
    const used = ctx.used[role] || 0; ctx.used[role] = used + 1;
    let vname = pref[(used + (own.length > 1 || !own.length ? ctx.seed : 0)) % pref.length];
    // five or more points are too narrow in columns
    if (role === 'points' && vname === 'columns' && (s.points || []).length >= 5 && variants.iconRows) vname = 'iconRows';
    if (s._obj && variants.object) vname = 'object';
    else if (vname === 'object') vname = Object.keys(variants).find((k) => k !== 'object');
    if (!variants[vname]) vname = Object.keys(variants)[0];
    // a picture the AI asked for is shown: a statement with an image takes the photo layout (not a 3D object), a cover
    // whose style has no picture takes the nearest one that has (full picture for the dark ones, split for the light)
    if (role === 'statement') { if (s.image) { vname = 'photo'; delete s._obj; } else if (vname === 'photo') vname = 'left'; }
    // no picture asked for a big number: no stand-in photo from the library beside it (a bakery for a seed round)
    if (role === 'bignumber' && vname === 'split' && !s.image) vname = 'circle';
    if ((role === 'cover' || role === 'closing') && s.image && ['hero', 'darkHero', 'poster', 'centered', 'quiet'].includes(vname))
      vname = ['centered', 'quiet'].includes(vname) ? 'split' : 'fullImage';
    if (opts.force?.[i] && variants[opts.force[i]]) vname = opts.force[i]; // the judge asked for another layout
    ctx.n = i;
    ctx.dense = ['table', 'chart'].includes(role) || (role === 'points' && (s.points || []).length >= 5);
    let els;
    if (s.design?.els?.length) vname = 'design';
    if (vname === 'design') { els = designEls(st, s, c); if (els.length < 1) { vname = Object.keys(variants)[0]; els = null; } }
    if (!els) try { els = variants[vname](st, s, c, ctx); } catch (e) { console.error('compose', role, vname, e); els = V.statement.left(st, { title: s.title || s.text || '' }, c, ctx); }
    if (role === 'closing' && s.contact) {
      // bottom left, or top right when the cover layout already uses the bottom band
      const busy = els.some((e) => e.type === 'text' && e.y + e.h > H - 190 && e.x < M + 1000);
      els.push(busy ? body(st, c, s.contact, W - M - 900, 56, 900, { align: 'right', color: c.text, maxLines: 1 }) : body(st, c, s.contact, M, H - 160, 1000, { color: c.text, maxLines: 2 }));
    }
    const slide = newSlide(background(st, key));
    slide.elements = vname === 'design' ? els : [...motifs(st, c, ctx, role), ...els];
    if (s.notes) slide.notes = s.notes;
    if (vname !== 'design') balance(slide.elements, role);
    choreograph(st, slide.elements, role);
    const tr = TRANSITIONS[st.motion.transition] ? st.motion.transition : 'fade';
    if (i > 0) slide.transition = { type: tr, dur: TRANSITIONS[tr].dur, dir: TRANSITIONS[tr].dirs };
    slide._role = role; slide._variant = vname;
    report.push(...inspect(slide, i));
    slides.push(slide);
  });
  // photos and icons, resolved together. Photos: the web first (Openverse, Wikimedia, Pexels / Unsplash / Pixabay
  // with a key), downloaded into the design; the built-in library when offline or when nothing fits.
  const jobs = [], imgs = [], credits = [], icons = [];
  const online = opts.web !== false && navigator.onLine !== false;
  for (const s of slides) for (const e of s.elements) {
    if (e.type === 'image' && e._want !== undefined) {
      const want = String(e._want || ctx.topic); delete e._want;
      e.src = findPhoto(want, photosUsed) || '';
      imgs.push({ e, want });
    }
    if (e.type === 'icon' && e._icon) icons.push({ e, slide: s });
  }
  // icons: the word, then the item's own words, in the style's set; then the one-colour set. Never a generic circle
  // when a word of the item fits. One look per slide: when part of a row fell back to the one-colour set, the whole
  // row follows it.
  const STOP = new Set(['the', 'and', 'for', 'with', 'your', 'from', 'into', 'what', 'when', 'only', 'once', 'that', 'this', 'more', 'less', 'make', 'makes', 'every']);
  const resolveIcon = async (e, pack, prefer) => {
    const [head, title = ''] = String(e._icon).split('@');
    const [word, alt] = head.split('#');
    const words = [word, ...title.split(/[\s-]+/).filter((w) => w.length > 2 && !STOP.has(w)).sort((x, y) => y.length - x.length)].filter(Boolean);
    for (const w of words) { const hit = await findIcon(pack, prefer, w, +alt || 0); if (hit) return hit; }
    return null;
  };
  jobs.push((async () => {
    await Promise.all(icons.map(async (x) => {
      const e = x.e, mono = st.icon.mono || 'solar';
      const pack = e._mono ? mono : e._illus && st.icon.illus ? st.icon.illus : st.icon.pack;
      x.hit = await resolveIcon(e, pack, e._illus || e._mono ? '' : st.icon.prefer);
      if (!x.hit && pack !== mono) { x.hit = await resolveIcon(e, mono, ''); x.fell = true; }
      // last resorts are marked as fallen too, so their row switches to one look; never a bare dot when a check mark fits
      if (!x.hit) { x.fell = true; x.hit = (await resolveIcon(e, 'ph', '')) || (await findIcon(mono, '', 'check-circle')) || (await findIcon(mono, '', 'star')) || (await findIcon(mono, '', 'dot')); }
    }));
    // a row that mixes sets switches to the one-colour set
    for (const s of slides) {
      const row = icons.filter((x) => x.slide === s && !x.e._mono);
      if (row.length > 1 && row.some((x) => x.fell) && row.some((x) => !x.fell)) {
        await Promise.all(row.filter((x) => !x.fell).map(async (x) => { const h = await resolveIcon(x.e, st.icon.mono || 'solar', ''); if (h) x.hit = h; }));
        for (const x of row) { const f = slides.indexOf(s) >= 0 && s.elements.find((el) => el.type === 'shape' && el._g === x.e._g && el._r === 'icon'); if (f && /rgba/.test(f.fill)) { f.fill = f.fill.replace(/[\d.]+\)$/, '1)'); x.e.color = '#FFFFFF'; } }
      }
    }
    for (const x of icons) { const e = x.e; if (x.hit) { e.name = x.hit.name; e.data = x.hit.data; } else e.name = 'circle'; delete e._icon; delete e._illus; delete e._mono; }
  })());
  if (online && imgs.length) jobs.push((async () => {
    // search every slot at once, pick one by one (never the same photo twice), download at once
    const found = await Promise.all(imgs.map((x) => searchPhotos(x.want, { per: 8, signal: opts.signal }).catch(() => [])));
    // CLIP looks at each slot's first candidates (when its model is ready) and says which ones show the subject
    await rateByClip(found, imgs.map((x) => x.want));
    const used = new Set();
    const aspect = (x) => (x.e.frame === 'circle' ? 1 : x.e.w / x.e.h);
    const picks = imgs.map((x, i) => { const hit = pickPhoto(found[i], aspect(x), used, x.want); if (hit) used.add(hit.src); return hit; });
    // nothing showed the subject: a simpler search (the last two words, then the last one: "stainless steel ladle" -> "steel ladle" -> "ladle")
    await Promise.all(imgs.map(async (x, i) => {
      if (picks[i]) return;
      const ws = String(x.want).trim().split(/\s+/);
      for (const q of [ws.slice(-2).join(' '), ws.slice(-1)[0]].filter((q, k, a) => q && q !== x.want && a.indexOf(q) === k)) {
        const r = await searchPhotos(q, { per: 8, signal: opts.signal }).catch(() => []);
        await rateByClip([r], [x.want]); // judged against the whole request: "africa" alone would take a photo of the Earth
        const hit = pickPhoto(r, aspect(x), used, q);
        if (hit) { used.add(hit.src); picks[i] = hit; return; }
      }
    }));
    // an image made for the slide (FLUX.1 schnell on the server, realistic), as decks made with Gamma have: for every
    // slot with no photo, and for the large ones (cover, full-page picture, picture + text) unless CLIP saw that the web
    // photo really shows the subject. 6 per deck at most, the large slots first.
    if (opts.illustrate) {
      const hero = (x) => x.e.w * x.e.h >= W * H * 0.2;
      const sure = (h) => h && h.clip != null && h.clip >= 0.28;
      const todo = imgs.map((x, i) => i).filter((i) => !picks[i] || (hero(imgs[i]) && !sure(picks[i])))
        .sort((a, b) => hero(imgs[b]) - hero(imgs[a])).slice(0, 6);
      // two at a time (each answer is a large picture: many at once fail on a slow connection), one more try each,
      // 25 s at most per try: a lost request never holds the deck (the web photo stays)
      const once = (i) => Promise.race([opts.illustrate(imgs[i].want, opts.signal), new Promise((ok) => setTimeout(() => ok(null), 25000))]).catch(() => null);
      const queue = [...todo];
      await Promise.all([0, 1].map(async () => {
        for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
          const r = (await once(i)) || (await once(i));
          if (r?.image) { Object.assign(imgs[i].e, { src: r.image, credit: r.credit }); picks[i] = null; credits.push({ credit: r.credit, page: 'https://huggingface.co/black-forest-labs/FLUX.1-schnell' }); }
        }
      }));
    }
    await Promise.all(picks.map(async (hit, i) => {
      if (!hit) return;
      try {
        const src = await downloadPhoto(hit, opts.signal);
        Object.assign(imgs[i].e, { src, credit: hit.credit });
        credits.push({ credit: hit.credit, page: hit.page });
        libPut({ id: 'web-' + hit.src, kind: 'web', t: Date.now(), src, w: hit.w, h: hit.h, credit: hit.credit, page: hit.page }).catch(() => {});
      } catch { /* keep the library photo */ }
    }));
    // the library stand-ins were picked before the web answered: pick them again among what is left, so two slides
    // never share one photo
    const lib = imgs.filter((x) => !String(x.e.src).startsWith('data:'));
    const left = new Set(); for (const x of lib) x.e.src = '';
    for (const x of lib) x.e.src = findPhoto(x.want, left) || '';
  })());
  await Promise.all(jobs);
  // scale to the document size and clean the composer's tags
  const kx = (opts.w || W) / W, ky = (opts.h || H) / H, k = Math.min(kx, ky);
  for (const s of slides) for (const e of s.elements) {
    delete e._r; delete e._g; delete e._obj; delete e._click;
    if (kx !== 1 || ky !== 1) { e.x *= kx; e.y *= ky; e.w *= kx; e.h *= ky; if (e.size) e.size *= k; }
  }
  const C = st.colors;
  const theme = { name: 'custom', bg: C.bg, text: C.text, muted: C.muted, accent: C.accent, accent2: C.accent2, soft: C.soft.startsWith('#') ? C.soft : C.alt, font: st.body.font, heading: st.head.font, dark: C.dark };
  return { slides, theme, style: styleId, kb: KB_VERSION, report, credits };
}
