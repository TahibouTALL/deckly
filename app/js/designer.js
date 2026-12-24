// Deckly's designer: the AI thinks before it places, looks at what it placed, and corrects it — like a person
// working in the editor. Every decision is based on the human-made slides of the corpus (geometry of ~400 real
// decks, CC BY 4.0 / CC0, assets/kb/human-layouts.json): for each slide the closest human references are retrieved
// and the AI picks one, says why, and adapts it. Its reasoning is shown while the deck is being made.
import { renderPng } from './output.js';
import { lang } from './i18n.js';

let layoutsP = null;
const loadLayouts = () => (layoutsP ||= fetch('assets/kb/human-layouts.json?v=1').then((r) => r.json()));

// what kind of human slide fits each role (the corpus is sorted into these kinds)
const KINDS = {
  cover: ['image+text', 'statement', 'image', 'text'], closing: ['statement', 'image+text', 'text'], section: ['statement', 'text', 'image+text'],
  statement: ['statement', 'text', 'image+text'], points: ['text', 'columns', 'image+text'], imagetext: ['image+text', 'image'],
  cards: ['columns', 'text'], comparison: ['columns', 'text'], stats: ['columns', 'text', 'statement'], bignumber: ['statement', 'image+text', 'text'],
  quote: ['statement', 'image+text'], agenda: ['text', 'columns'], gallery: ['gallery', 'image+text'],
};
const DESIGNED = new Set(Object.keys(KINDS));
const count = (l, r) => l.els.filter((e) => e.r === r).length;
// how many text blocks the slide's content needs
function needs(s) {
  const pts = (s.points || s.items || s.stats || []).length, cols = s.left && s.right ? 2 : 0;
  return { body: Math.max(cols, s.role === 'points' || s.role === 'cards' || s.role === 'stats' ? Math.min(pts, 4) : s.text || s.subtitle ? 1 : 0), image: !!s.image || s.role === 'imagetext' || s.role === 'gallery' };
}
// a tiny seeded random, so two decks never get the same references
const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

function refsFor(s, layouts, used, rand) {
  const kinds = KINDS[s.role] || ['text'], n = needs(s);
  const scored = [];
  for (const l of layouts) {
    if (used.has(l.id)) continue;
    const k = kinds.indexOf(l.kind);
    if (k < 0) continue;
    const img = count(l, 'image') > 0;
    let sc = 6 - k * 1.5 - Math.abs(count(l, 'body') - n.body) * 1.2 + (img === n.image ? 2 : -2) + Math.log2(1 + l.n) * 0.5 + rand() * 2.5;
    if (s.role === 'bignumber' && count(l, 'body') > 2) sc -= 3;
    scored.push([sc, l]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  // 5 references, not 5 copies of one structure: one per kind/picture position at first
  const out = [], seen = new Set();
  for (const [, l] of scored) {
    const img = l.els.find((e) => e.r === 'image'), key = l.kind + ':' + (img ? Math.round(img.b[0] * 3) : '-');
    if (seen.has(key) && scored.length > 20) continue;
    seen.add(key); out.push(l);
    if (out.length >= 5) break;
  }
  return out.map((l) => ({ id: l.id, kind: l.kind, els: l.els.map((e) => [e.r, ...e.b.map((v) => Math.round(v * 100) / 100), e.chars]) }));
}
const content = (s) => {
  const { notes, design, _obj, ...rest } = s;
  return JSON.stringify(rest).slice(0, 1200);
};

async function call(body, code, signal) {
  const r = await fetch('api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, code }), signal });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'designer ' + r.status), { code: j.code });
  return j;
}

// 1. think and place: fills deck.slides[i].design. -> { brief, refs } ; throws when the designer is not available
export async function thinkDesign(deck, { code = '', signal, note = () => {} } = {}) {
  const { layouts, learned } = await loadLayouts();
  const used = new Set(), rand = rng((Date.now() ^ deck.title.length * 7919) & 0x7fffffff);
  const slides = [];
  deck.slides.forEach((s, i) => {
    if (!DESIGNED.has(s.role)) return;
    const refs = refsFor(s, layouts, used, rand);
    refs.forEach((r) => used.add(r.id));
    if (refs.length) slides.push({ i, role: s.role, content: content(s), refs });
  });
  if (!slides.length) return null;
  note(lang === 'fr' ? `📚 ${learned.from_slides} diapositives humaines étudiées (${learned.slides} mises en page) : pour chaque diapositive, je cherche celles qui lui ressemblent.` : `📚 ${learned.from_slides} human slides studied (${learned.slides} layouts): for each slide I look for the ones like it.`);
  const j = await call({ mode: 'design', title: deck.title, language: deck.language || '', uiLanguage: lang === 'fr' ? 'French' : 'English', learned, slides }, code, signal);
  if (j.brief) note('🎨 ' + j.brief);
  const refs = {};
  for (const x of j.slides || []) {
    const s = deck.slides[x.i];
    if (!s || !DESIGNED.has(s.role) || !x.design) continue;
    s.design = x.design; refs[x.i] = x.ref;
    note(`Slide ${x.i + 1} — ${x.think}`);
  }
  return { brief: j.brief, refs };
}

// 2. look and fix: the designed slides are rendered, the AI looks at them and corrects what it sees (2 rounds at most).
// recompose(indexes) -> new composed slides for those indexes. -> list of fixed slide indexes
export async function lookAndFix(doc, deck, refs, recompose, { code = '', signal, note = () => {}, rounds = 2 } = {}) {
  const fixed = new Set();
  let todo = Object.keys(refs).map(Number).filter((i) => doc.slides[i] && deck.slides[i]?.design);
  for (let round = 0; round < rounds && todo.length; round++) {
    note(round === 0 ? (lang === 'fr' ? '👀 Je regarde chaque diapositive rendue…' : '👀 Looking at each rendered slide…') : (lang === 'fr' ? '👀 Je vérifie mes corrections…' : '👀 Checking my fixes…'));
    const shots = [];
    for (const i of todo) {
      const image = await renderPng(doc.slides[i], 0.5, false, 0.6, doc).catch(() => null);
      if (image) shots.push({ i, ref: refs[i], design: deck.slides[i].design, image });
    }
    if (!shots.length) break;
    const j = await call({ mode: 'look', uiLanguage: lang === 'fr' ? 'French' : 'English', slides: shots }, code, signal);
    const again = [];
    for (const x of j.slides || []) {
      if (!deck.slides[x.i]) continue;
      note(`Slide ${x.i + 1} — ${x.saw}${x.verdict === 'fix' ? (lang === 'fr' ? ' → je corrige.' : ' → fixing.') : ' ✓'}`);
      if (x.verdict === 'fix' && x.design) { deck.slides[x.i].design = x.design; again.push(x.i); }
    }
    if (!again.length) break;
    const fresh = await recompose(again);
    again.forEach((i, k) => { if (fresh[k]) { fresh[k].id = doc.slides[i].id; doc.slides[i] = fresh[k]; fixed.add(i); } });
    todo = again;
  }
  return [...fixed];
}
