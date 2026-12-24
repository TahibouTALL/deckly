// Word -> icon and word -> 3D object matching, shared by the composer (browser) and tools/icon-coverage.mjs (Node).
// The data (synonyms) lives in assets/kb/iconwords.json so the coverage reviews can grow it without touching code.

export const WORDS = { icons: {}, objects: {} };
export function setWords(d) { WORDS.icons = d?.icons || {}; WORDS.objects = d?.objects || {}; }

const whole = (n, q) => n === q || n.startsWith(q + '-') || n.endsWith('-' + q) || n.includes('-' + q + '-');
const forms = (w) => { const out = [w]; if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y'); else if (w.endsWith('es')) out.push(w.slice(0, -2)); if (w.endsWith('s') && !w.endsWith('ss')) out.push(w.slice(0, -1)); return out; };

// the queries tried for a word: its synonyms first (the meaning), the word, its singular, then its parts
export function iconQueries(word) {
  const w = String(word || '').toLowerCase().trim();
  if (!w) return [];
  const syn = (x) => (WORDS.icons[x] || '').split(' ').filter(Boolean);
  const parts = w.split(/[\s-]+/).filter((x) => x.length > 2 && x !== w);
  const q = [...forms(w).flatMap(syn), ...forms(w), ...parts.flatMap((p) => [...syn(p), ...forms(p)])];
  return [...new Set(q)];
}

// search(pack, query, limit) -> names sorted by relevance. Whole-word hits first (plane -> airplane, never planet);
// a loose hit only when no query matched a whole word. alt = the n-th drawing, for a word used again.
export function pickIcon(search, pack, word, { prefer = '', alt = 0, loose = true } = {}) {
  const queries = iconQueries(word);
  for (const lz of loose ? [false, true] : [false]) {
    for (const q of queries) {
      let names = search(pack, q, 60);
      if (!lz) names = names.filter((n) => whole(n, q));
      if (!names.length) continue;
      const pref = prefer ? names.filter((n) => n.endsWith(prefer)) : names.filter((n) => !/-(flat|line|linear|outline)$/.test(n));
      const list = pref.length ? pref : names;
      const hit = list[alt % list.length];
      if (hit) return hit;
    }
  }
  return null;
}

// the Fluent 3D object for a word: its synonym, the word, then each part (head noun first)
export function pickObject(names, word, used = new Set(), { strict = false } = {}) {
  if (!names?.length || !word) return null;
  const w = String(word).toLowerCase().trim().replace(/\s+/g, '-');
  const O = WORDS.objects;
  const free = (n) => !used.has(n) && !/(^|-)(man|woman|person)-/.test(n);
  // 1. the whole word (or its synonym): the same name, or a name that starts with it (phone -> phone-ringing)
  for (const t of [O[w] || O[w.replace(/-/g, ' ')], ...forms(w)].filter((x) => x && x.length > 2)) {
    const hit = names.find((n) => n === t && free(n)) || names.find((n) => n.startsWith(t + '-') && free(n)) || (strict ? null : names.find((n) => n.endsWith('-' + t) && free(n)));
    if (hit) { used.add(hit); return hit; }
  }
  if (strict) return null;
  // 2. one word of it, only as an exact name: "magnifying glass" never becomes a drinking glass, "cooking pot" never a honey pot
  for (const x of w.split('-').reverse()) {
    for (const t of [O[x], ...forms(x)].filter((y) => y && y.length > 2)) {
      const hit = names.find((n) => n === t && free(n));
      if (hit) { used.add(hit); return hit; }
    }
  }
  return null;
}
