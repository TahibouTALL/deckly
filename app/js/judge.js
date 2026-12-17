// Deckly's reviewer: every slide of a new AI deck is rendered at 960 × 540 (smaller, the model misses text over text) and scored by an open vision model on the server
// (/api/judge, Mistral Small 3.1). A slide that scores low on design, or shows a clear fault (text over text, text cut
// off, unreadable), gets another layout of its role; the new one is scored too and kept only if it does better.
import { renderPng } from './output.js';
import { composeDeck, variantsOf } from './kb/compose.js';

const FAULTS = ['overlap', 'cut text', 'unreadable', 'crowded', 'clashing colours'];
const weak = (s) => s && (s.design <= 3 || s.problems.some((p) => FAULTS.includes(p)));
const rank = (s) => (s ? s.design * 2 + s.content - s.problems.filter((p) => FAULTS.includes(p)).length * 2 : 0);

async function score(slides, doc, code, signal) {
  const images = [];
  for (const s of slides) images.push(await renderPng(s, 0.5, false, 0.6, doc).catch(() => null));
  const keep = images.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  if (!keep.length) return slides.map(() => null);
  const r = await fetch('api/judge', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ images: keep.map((i) => images[i]), code }), signal });
  if (!r.ok) throw new Error('judge ' + r.status);
  const got = (await r.json()).scores || [];
  const out = slides.map(() => null); keep.forEach((i, k) => { out[i] = got[k] || null; });
  return out;
}

// the photos of the slide as first composed, carried over to its new layout (same order, same count)
function carryPhotos(from, to) {
  const a = from.elements.filter((e) => e.type === 'image'), b = to.elements.filter((e) => e.type === 'image');
  if (a.length !== b.length) return false;
  b.forEach((e, k) => { e.src = a[k].src; e.credit = a[k].credit; if (a[k].filters) e.filters = a[k].filters; });
  return true;
}

// doc: the new document (slides composed); deck: the AI's answer; opts: the composeDeck options used
// -> { scores, fixed: [slide indexes], before, after } ; never throws (no judge = nothing changes)
export async function polishDeck(doc, deck, opts, { code = '', signal, onStep } = {}) {
  let scores;
  try { onStep?.('review'); scores = await score(doc.slides, doc, code, signal); } catch (e) { console.info('[Deckly judge] skipped:', e.message); return null; }
  const force = {};
  doc.slides.forEach((s, i) => {
    if (!weak(scores[i])) return;
    const all = variantsOf(s._role), at = all.indexOf(s._variant);
    if (all.length > 1) force[i] = all[(at + 1) % all.length];
  });
  const fixed = [];
  if (Object.keys(force).length) {
    onStep?.('fix');
    try {
      const alt = await composeDeck(structuredClone(deck), { ...opts, web: false, illustrate: null, force });
      const idx = Object.keys(force).map(Number).filter((i) => alt.slides[i] && carryPhotos(doc.slides[i], alt.slides[i]));
      const again = await score(idx.map((i) => alt.slides[i]), doc, code, signal);
      idx.forEach((i, k) => {
        if (rank(again[k]) > rank(scores[i])) { alt.slides[i].id = doc.slides[i].id; doc.slides[i] = alt.slides[i]; scores[i] = again[k]; fixed.push(i); }
      });
    } catch (e) { console.info('[Deckly judge] fix skipped:', e.message); }
  }
  const avg = (k) => { const v = scores.filter(Boolean).map((s) => s[k]); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null; };
  return { design: avg('design'), content: avg('content'), fixed, scores };
}

// alt text for every photo of a new deck, in the deck's language (/api/describe, Mistral Small 3.1 vision on the
// server): read by screen readers, kept in the PowerPoint export. Never throws; 20 photos at most.
async function smallJpeg(src) {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.src = src; await i.decode();
  const k = Math.min(1, 512 / Math.max(i.naturalWidth, i.naturalHeight));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(i.naturalWidth * k), height: Math.round(i.naturalHeight * k) });
  c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}
export async function describeImages(doc, { language = 'English', code = '', signal } = {}) {
  const els = doc.slides.flatMap((s) => s.elements.filter((e) => e.type === 'image' && e.src && !e.alt && !/\.svg($|\?)|^data:image\/svg/i.test(e.src))).slice(0, 20);
  if (!els.length) return 0;
  const pics = await Promise.all(els.map((e) => smallJpeg(e.src).catch(() => null)));
  const idx = pics.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return 0;
  try {
    const r = await fetch('api/describe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ images: idx.map((i) => pics[i]), language, code }), signal });
    if (!r.ok) return 0;
    const alts = (await r.json()).alts || [];
    let n = 0; idx.forEach((i, k) => { if (alts[k]) { els[i].alt = alts[k]; n++; } });
    return n;
  } catch { return 0; }
}
