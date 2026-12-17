// Icon coverage: does Deckly have the icons and 3D objects a presentation on each subject needs?
//
//   node tools/icon-coverage.mjs                 -> reads docs/ai-kb/icon-topics/*.json, writes docs/ai-kb/icon-coverage/
//   node tools/icon-coverage.mjs --check map.json -> checks a proposed synonym file (every target name must exist)
//   node tools/icon-coverage.mjs --merge map.json -> adds a checked synonym file to app/assets/kb/iconwords.json
//
// A topic file: [{ "domain": "...", "topic": "...", "concepts": ["word", ...], "objects": ["word", ...] }]
// concepts = things a slide on the topic would show as an icon; objects = things worth a large 3D object.
// The matching is the composer's own (app/js/kb/iconwords.mjs), with the same search (app/js/search.js).
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const noop = () => null;
globalThis.localStorage ??= { getItem: noop, setItem: noop };
globalThis.navigator ??= { language: 'en' };
globalThis.document ??= { documentElement: { lang: 'en', setAttribute: noop }, addEventListener: noop, querySelector: noop, querySelectorAll: () => [], createElement: () => ({ style: {}, setAttribute: noop, append: noop }), body: { append: noop } };
globalThis.window ??= globalThis;

const { queryTerms, matches, score } = await import('../app/js/search.js');
const { setWords, pickIcon, pickObject, WORDS } = await import('../app/js/kb/iconwords.mjs');
const { STYLES } = await import('../app/js/kb/knowledge.mjs');

const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const WORDS_FILE = 'app/assets/kb/iconwords.json';
const names = read('app/assets/packs/names.json');
const st3d = Object.keys(read('app/assets/stickers3d/index.json'));
setWords(read(WORDS_FILE));

const namesOf = (pack) => (pack === 'stickers3d' ? st3d : (names[pack] || '').split(' ').filter(Boolean));
const cache = new Map();
function search(pack, q, limit = 60) {
  const terms = queryTerms(q); if (!terms.length) return [];
  const out = [];
  for (const n of namesOf(pack)) if (matches(n, terms, '')) out.push([n, score(n, terms, '')]);
  out.sort((a, b) => b[1] - a[1]);
  return out.slice(0, limit).map((x) => x[0]);
}
const memo = (k, f) => (cache.has(k) ? cache.get(k) : (cache.set(k, f()), cache.get(k)));

// the packs the styles draw with: colour sets (main), one-colour sets (fallback)
const COLOUR = [...new Set(Object.values(STYLES).flatMap((s) => [s.icon.pack, s.icon.illus]).filter((p) => p && /color|icon-park/.test(p)))];
const MONO = [...new Set(Object.values(STYLES).flatMap((s) => [s.icon.pack, s.icon.mono]).filter((p) => p && !COLOUR.includes(p)))];

function checkConcept(word) {
  return memo('c|' + word, () => {
    const strict = (p) => pickIcon(search, p, word, { loose: false });
    const colour = COLOUR.map((p) => [p, strict(p)]).filter((x) => x[1]);
    const mono = MONO.map((p) => [p, strict(p)]).filter((x) => x[1]);
    const loose = colour.length + mono.length ? null : pickIcon(search, 'solar', word);
    return { word, colour: colour.length, mono: mono.length, ok: mono.length > 0, best: (colour[0] || mono[0] || [])[1] || null, loose };
  });
}
function checkObject(word) {
  return memo('o|' + word, () => { const hit = pickObject(st3d, word, new Set()); return { word, ok: !!hit, hit }; });
}
// for a miss: names that a reviewer could map it to
const candidates = (word, packs) => [...new Set(packs.flatMap((p) => String(word).toLowerCase().split(/[\s-]+/).filter((x) => x.length > 2).flatMap((w) => search(p, w, 4))))].slice(0, 8);

const args = process.argv.slice(2);
if (args[0] === '--check' || args[0] === '--merge') {
  const map = JSON.parse(fs.readFileSync(args[1], 'utf8'));
  const bad = [], good = { icons: {}, objects: {} };
  for (const [w, q] of Object.entries(map.icons || {})) {
    const qs = String(q).split(' ').filter(Boolean);
    const okQ = qs.filter((x) => [...COLOUR, ...MONO].some((p) => namesOf(p).some((n) => n === x || n.startsWith(x + '-') || n.endsWith('-' + x) || n.includes('-' + x + '-'))));
    if (okQ.length) good.icons[w.toLowerCase()] = okQ.join(' '); else bad.push(['icon', w, q]);
  }
  for (const [w, n] of Object.entries(map.objects || {})) { if (st3d.includes(n)) good.objects[w.toLowerCase()] = n; else bad.push(['object', w, n]); }
  console.log(`valid: ${Object.keys(good.icons).length} icon synonyms, ${Object.keys(good.objects).length} objects; rejected: ${bad.length}`);
  for (const b of bad.slice(0, 40)) console.log('  rejected', b.join(' | '));
  if (args[0] === '--merge') {
    const cur = read(WORDS_FILE);
    let added = 0;
    const force = args.includes('--force');
    for (const [w, q] of Object.entries(good.icons)) if (force || !cur.icons[w]) { cur.icons[w] = q; added++; }
    for (const [w, n] of Object.entries(good.objects)) if (!cur.objects[w]) { cur.objects[w] = n; added++; }
    cur.version = (cur.version || 1) + 1;
    fs.writeFileSync(path.join(ROOT, WORDS_FILE), JSON.stringify(cur, null, 1));
    console.log(`merged ${added} new words into ${WORDS_FILE} (version ${cur.version})`);
  }
  process.exit(bad.length && args[0] === '--check' ? 1 : 0);
}

// ---------- coverage report ----------
const dir = path.join(ROOT, 'docs/ai-kb/icon-topics');
const topics = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('bad file', f, e.message); return []; } });
const byDomain = {}, missIcons = new Map(), missObjects = new Map();
let ci = 0, ciOk = 0, ciColour = 0, co = 0, coOk = 0;
for (const t of topics) {
  const d = (byDomain[t.domain] ||= { topics: 0, concepts: 0, ok: 0, colour: 0, objects: 0, objOk: 0 });
  d.topics++;
  for (const w of t.concepts || []) {
    const r = checkConcept(w); ci++; d.concepts++;
    if (r.ok) { ciOk++; d.ok++; } else missIcons.set(r.word, [...(missIcons.get(r.word) || []), t.topic]);
    if (r.colour) { ciColour++; d.colour++; }
  }
  for (const w of t.objects || []) {
    const r = checkObject(w); co++; d.objects++;
    if (r.ok) { coOk++; d.objOk++; } else missObjects.set(r.word, [...(missObjects.get(r.word) || []), t.topic]);
  }
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const out = path.join(ROOT, 'docs/ai-kb/icon-coverage');
fs.mkdirSync(out, { recursive: true });
const misses = {
  icons: [...missIcons].sort((a, b) => b[1].length - a[1].length).map(([w, ts]) => ({ word: w, topics: ts.length, examples: ts.slice(0, 3), candidates: candidates(w, ['solar', 'fluent-color', 'streamline-plump-color', 'ph']) })),
  objects: [...missObjects].sort((a, b) => b[1].length - a[1].length).map(([w, ts]) => ({ word: w, topics: ts.length, examples: ts.slice(0, 3), candidates: candidates(w, ['stickers3d']) })),
};
fs.writeFileSync(path.join(out, 'misses.json'), JSON.stringify(misses, null, 1));
const rows = Object.entries(byDomain).sort((a, b) => pct(a[1].ok, a[1].concepts) - pct(b[1].ok, b[1].concepts))
  .map(([k, d]) => `| ${k} | ${d.topics} | ${pct(d.ok, d.concepts)} % | ${pct(d.colour, d.concepts)} % | ${pct(d.objOk, d.objects)} % |`);
const md = `# Icon coverage

${topics.length} topics, ${ci} concepts, ${co} 3D objects asked. Synonym file version ${read(WORDS_FILE).version}.

- Icons found (any style): **${pct(ciOk, ci)} %** (${ciOk}/${ci})
- Icons found in a colour set: **${pct(ciColour, ci)} %**
- 3D objects found: **${pct(coOk, co)} %** (${coOk}/${co})

| Domain | Topics | Icons | Colour icons | 3D objects |
|---|---|---|---|---|
${rows.join('\n')}

## Most needed icons still missing
${misses.icons.slice(0, 40).map((m) => `- ${m.word} (${m.topics} topics)`).join('\n')}

## Most needed 3D objects still missing
${misses.objects.slice(0, 40).map((m) => `- ${m.word} (${m.topics} topics)`).join('\n')}
`;
fs.writeFileSync(path.join(out, 'REPORT.md'), md);
console.log(`topics ${topics.length} | icons ${pct(ciOk, ci)} % (colour ${pct(ciColour, ci)} %) | 3D ${pct(coOk, co)} % | misses: ${misses.icons.length} icon words, ${misses.objects.length} object words`);

// --show: what each concept of the topic files is drawn with (for a reviewer to judge the meaning)
if (args[0] === '--show') {
  const lines = [];
  for (const t of topics) for (const w of t.concepts || []) { const r = checkConcept(w); lines.push(`${t.domain}\t${w}\t${r.best || '-'}`); }
  for (const t of topics) for (const w of t.objects || []) { const r = checkObject(w); lines.push(`${t.domain}\t[3D] ${w}\t${r.hit || '-'}`); }
  fs.writeFileSync(path.join(out, 'matches.tsv'), [...new Set(lines)].join('\n'));
  console.log(`wrote ${path.join(out, 'matches.tsv')}`);
}
