// Anti-"AI tics" pass, applied to every deck the AI writes, before the composer lays it out.
// Three levels: the WORDS (overused AI vocabulary, em dashes, emoji, "Title: Subtitle", Title Case, exclamation
// marks), the PLAN (agenda in a short deck, "Introduction" / "Conclusion" / "Thank you" / "Questions?" slides,
// the same number of points on every slide) and the PICTURES (cliché icons and stock-photo ideas).
// Deterministic and cheap: no second AI call. What it cannot fix is reported in `tics` (doc.ai.tics).

// overused words and phrases -> plain wording ('' = remove). Matched case-insensitively on word boundaries.
// a verb and all its forms -> the plain verb in the same form
const forms = (v) => { const stem = v.replace(/e$/, ''); return { s: v.endsWith('s') || v.endsWith('sh') ? v + 'es' : v + 's', ed: v.endsWith('e') ? v + 'd' : v + 'ed', ing: stem + 'ing' }; };
function verb(from, to) {
  const f = forms(from), t = forms(to);
  return [new RegExp(`(?<!-)\\b(${from}|${f.s}|${f.ed}|${f.ing})\\b`, 'gi'), (m) => { const w = m.toLowerCase(); return w === f.ing ? t.ing : w === f.ed ? t.ed : w === f.s ? t.s : to; }];
}
const VERBS = [['unlock', 'open'], ['leverage', 'use'], ['utilize', 'use'], ['foster', 'build'], ['empower', 'help'], ['elevate', 'improve'], ['streamline', 'simplify'], ['revolutionize', 'change'], ['supercharge', 'boost']].map(([a, b]) => verb(a, b));
const EN = [
  [/\bin today'?s (fast-paced|rapidly evolving|ever-changing|digital) (world|landscape|age)\b,?\s*/gi, ''],
  [/\bin the (ever-evolving|ever-changing|dynamic) (world|landscape|realm) of\b/gi, 'in'],
  [/\bit(?:'s| is) (?:important|worth|crucial) (?:to note|noting|to remember) that\s*/gi, ''],
  [/\b(?:furthermore|moreover|additionally|in conclusion|in summary|ultimately|notably),\s*/gi, ''],
  [/\blet'?s (?:dive|delve) (?:in|into)\b[:.!]?\s*/gi, ''],
  [/\bdelve(?:s|d)? into\b/gi, 'look at'], [/\bdelv(?:e|ing)\b/gi, 'look'],
  [/\bgame[- ]changer\b/gi, 'big change'], [/\bgame[- ]changing\b/gi, 'major'], [/\bcutting[- ]edge\b/gi, 'latest'], [/\bstate[- ]of[- ]the[- ]art\b/gi, 'modern'],
  [/\bembark(?:s|ed|ing)? on\b/gi, 'start'], [/\bharness(?:es|ed|ing)? the power of\b/gi, 'use'],
  // KB 1.16, measured on 169 decks exported from Gamma, Skywork and Kimi (Slides-Align, MIT) against 201 human English decks
  // "is crucial for" (69/169 decks vs 4/201 with vital, essential) -> "matters for"; "it is crucial for teams to..." is left to the word list
  [/(?<!\b(?:it|there) )\b(?:is|are) (?:crucial|vital|pivotal) for\b/gi, (m) => (/^is/i.test(m) ? 'matters for' : 'matter for')],
  [/\bplay(?:s|ed)? an? (?:key|crucial|vital|pivotal|critical|essential|important|significant|central|major) role in\b/gi, (m) => (/^plays/i.test(m) ? 'matters for' : /^played/i.test(m) ? 'mattered for' : 'matter for')],
  // enhance (128/169 vs 19/201). Not "enhanced": it is part of fixed terms (enhanced geothermal systems, contrast-enhanced)
  [/(?<!-)\benhanc(e|es|ing)\b/gi, (m) => 'improv' + m.slice(6).toLowerCase()],
  [/\bseamlessly\b/gi, 'smoothly'], [/\bseamless\b/gi, 'smooth'], [/\brobust\b/gi, 'solid'], [/\bpivotal\b/gi, 'key'], [/\bcrucial\b/gi, 'important'], [/\bparamount\b/gi, 'essential'],
  [/\btransformative\b/gi, 'big'], [/\bsynerg(?:y|ies)\b/gi, 'teamwork'], [/\bholistic\b/gi, 'complete'],
  [/\bparadigm shift\b/gi, 'change'], [/\btapestry\b/gi, 'mix'], [/\brealm\b/gi, 'field'], [/\blandscape\b/gi, 'field'], [/\bjourney\b/gi, 'path'],
  [/\bnavigat(?:e|ing) the (?:complexities|challenges) of\b/gi, 'handle'], [/\bat the (?:heart|forefront) of\b/gi, 'central to'], [/\bmyriad of\b/gi, 'many'],
  [/\bnot (?:just|only) ([^,.;]{2,40}),? but (?:also )?/gi, '$1 and '],
  // KB 1.13, measured on 250 LLM-written decks (Sinabis 1k, CC BY 4.0) against 270 human decks (AI decks / human decks using it)
  // "This isn't just a tool, it's a platform" (222/250 vs 7/299) -> "This is a tool and a platform"
  [/\b(?:is|are)(?: not|n['’]t) (?:just|merely|simply) [^,.;:—–]{2,40}\s*[,;—–]\s*(?:it|they|this|that)(?:['’]s|['’]re| is| are) /gi, (m) => { const x = /^(\S+)(?: not|n['’]t) \S+ (.+?)\s*[,;—–]\s*\S+?(?:['’]s|['’]re| is| are) $/i.exec(m); return x ? `${x[1]} ${x[2]} and ` : m; }],
  [/\b(?:a )?strict adherence to\b/gi, 'following'], [/\boperational excellence\b/gi, 'efficient operations'],
  [/\brigorous(ly)?\b/gi, 'thorough$1'], [/\bnon-negotiable\b/gi, 'required'], [/\bevery single\b/gi, 'every'], [/\bhigh-stakes\b/gi, 'important'],
  [/\b(a|the) massive\b/gi, '$1 large'], [/\ba deep[- ]dive into\b/gi, 'a close look at'], [/\bdeep[- ]dive\b/gi, 'close look'],
  [/\b(will|we|let['’]?s|now) dive (?:deep(?:er)? )?into\b/gi, '$1 look at'], [/\bcomprehensive\b/gi, 'complete'],
  [/\b(?:chart|graph|table|slide|diagram|map) (?:illustrates|visualizes|visualises|showcases|demonstrates)\b/gi, (m) => m.replace(/\s\S+$/, ' shows')],
];
const FR = [
  [/\bdans un monde (?:en constante évolution|qui change|de plus en plus connecté),?\s*/gi, ''],
  [/\bà l['’]ère (?:du numérique|digitale)\b,?\s*/gi, 'aujourd’hui '],
  [/\bil est (?:important|essentiel|crucial|primordial) de (?:noter|souligner|rappeler) que\s*/gi, ''],
  [/\b(?:en conclusion|en somme|en définitive|par ailleurs|de plus|en outre|force est de constater que),\s*/gi, ''],
  [/\bplongeons(?:-nous)? (?:dans|au cœur de)\b/gi, 'voyons'], [/\bexplorons\b/gi, 'voyons'], [/\bdécouvrons\b/gi, 'voyons'],
  [/\bvéritable(?:s)? /gi, ''], [/\bincontournable(s?)\b/gi, 'essentiel$1'], [/\bbooster\b/gi, 'augmenter'], [/\bleviers?\b/gi, 'moyen'],
  [/\brévolutionn(?:er|e|ent)\b/gi, 'changer'], [/\bpierre angulaire\b/gi, 'base'], [/\boptimis(?:er|e|ent)\b/gi, 'améliorer'], [/\bsynergies?\b/gi, 'collaboration'],
  [/\bholistique\b/gi, 'globale'], [/\bau cœur de\b/gi, 'dans'], [/\bdans le paysage\b/gi, 'dans le secteur'], [/\bun voyage\b/gi, 'un parcours'],
  [/\bjoue un rôle (?:clé|crucial|essentiel|majeur) dans\b/gi, 'compte pour'], [/\bpas seulement ([^,.;]{2,40}),? mais (?:aussi|également) /gi, '$1 et '],
  [/\bil est (?:crucial|impératif) de\b/gi, 'il faut'], [/\bcrucial(e|es|aux)?\b/gi, 'important$1'],
];
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;
const GENERIC_TITLE = /^(introduction|intro|overview|conclusion|conclusions|summary|key takeaways?|takeaways|final thoughts|thank you|thanks|merci|questions|q ?& ?a|any questions|vue d['’]ensemble|aperçu|sommaire|résumé|en résumé|points? clés?|à retenir|merci de votre attention|des questions)\s*[!?.:]*$/i;
// "Future outlook", "Challenges and future directions": 23 of 169 AI decks, 0 of 201 human ones. Replaced by the slide's own
// text when it has one, reported otherwise (the first point's title would only repeat the point)
const OUTLOOK_TITLE = /^(?:\d+[.)]?\s+)?(?:(?:challenges|trends) (?:and|&) )?(?:future (?:outlook|directions?|trends|prospects)|looking ahead|key insights|perspectives d['’]avenir)\s*[.:]?$/i;
const CLOSING_FLUFF = /^(thank you|thanks|merci|questions|q ?& ?a|any questions|des questions|merci de votre attention)\b/i;

const tidy = (s) => String(s).replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, (m, p) => (/[;:!?]/.test(p) ? m : p)).replace(/^[\s,;:.-]+/, '').trim();
const upFirst = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function words(s, ctx) {
  if (!s) return s;
  let t = String(s).replace(EMOJI, '');
  for (const [re, to] of [...FR, ...VERBS, ...EN]) t = t.replace(re, (...m) => { ctx.fixed++; return typeof to === 'function' ? to(m[0]) : to.includes('$1') ? to.replace('$1', m[1] || '') : to; });
  // French: decimal comma before a unit, "5.5 M€" -> "5,5 M€" (measured: 466 of 468 AI French decks write the point, 2026-12-20)
  if (ctx.fr) t = t.replace(/(^|[^\p{L}\d.,])(\d{1,3})\.(\d{1,2})(?=\s?(?:%|€|\$|£|[Mk]€|Md€|Mds?\b|M\b|millions?\b|milliards?\b|points?\b|pts\b|fois\b|ans\b|°))/gu, (m, a, b, c) => { ctx.fixed++; return `${a}${b},${c}`; });
  // (?<!\p{L}), not \b: \b ignores accented letters and cut "Bibliothèque universitaire" into "Bibliothèqu’universitaire"
  if (ctx.fr) t = t.replace(/(?<!\p{L})([Dd]e|[Qq]ue) ([aeiouéèêâîôû])/gu, '$1’$2').replace(/(?<!\p{L})([Dd])e’/gu, '$1’').replace(/(?<!\p{L})([Qq])ue’/gu, '$1u’'); // French elision after a replacement
  t = t.replace(/\s+[—–]\s+/g, ', ').replace(/[—–]/g, '-');                  // the em dash is the signature AI tic
  t = t.replace(/!+/g, ctx.closing ? '!' : '.').replace(/\.{2,}|…/g, '.');   // no shouting, no trailing ellipsis
  t = t.replace(/\.\./g, '.').replace(/\.\s*\./g, '.');
  return upFirst(tidy(t));
}
// "Solar Energy: A Brighter Future" -> kicker "Solar energy" + title "A brighter future"
function splitColon(o) {
  const m = /^([^:]{2,40}):\s+(.{6,})$/.exec(o.title || '');
  if (!m || o.role === 'quote') return;
  if (!o.kicker) o.kicker = m[1];
  o.title = upFirst(m[2]);
}
// Title Case -> sentence case. Kept: the first word, acronyms, and words written with a capital inside a sentence
// elsewhere in the deck (names: Dakar, Claude, Senegal). Small words (de, la, et, of, the) do not count: French AI
// titles capitalise every other word ("Santé de la Relation Client et Incertitudes", measured: OfficeSmith, 2026-12-20)
const SMALL = /^(de|du|des|la|le|les|un|une|et|en|à|au|aux|pour|par|sur|dans|avec|ou|sans|vs\.?|of|the|and|or|for|to|in|on|at|by|an|with|from|into)$/;
const CAP = /^(?:[dlDLjJnNsSqQ]u?['’])?\p{Lu}\p{Ll}/u;
function sentenceCase(t, names) {
  const w = String(t).split(' ');
  const counted = w.filter((x) => /\p{L}{2}/u.test(x) && !SMALL.test(x)); // single letters (Options A, B) do not count
  const caps = counted.filter((x) => CAP.test(x)).length;
  if (w.length < 3 || counted.length < 2 || caps / counted.length <= 0.75) return t; // over 0.75: AI titles capitalise them all, a human title with names does not switch
  return w.map((x, i) => {
    if (i === 0) return x;
    if (x === 'A') return w[i + 1] && w[i + 1].length > 1 && !/^(and|or|vs\.?|et|ou|[A-Z][,.]?)$/i.test(w[i + 1]) ? 'a' : x; // "Option A" stays
    const m = /^((?:[dlDLjJnNsSqQ]u?['’])?)(\p{Lu}\p{Ll}+)([,.)]?)$/u.exec(x);
    if (!m || names.has(m[2])) return x;
    return m[1].toLowerCase() + m[2].toLowerCase() + m[3];
  }).join(' ');
}

const CLICHE_ICONS = { lightbulb: 'idea', bulb: 'idea', rocket: 'growth', target: 'goal', puzzle: 'link', handshake: 'partner', trophy: 'award', brain: 'idea', star: 'quality' };
const CLICHE_PHOTO = /\b(handshake|business ?people|team meeting|lightbulb|light bulb|puzzle|chess|target|arrow|success|teamwork|abstract|technology background|stock|smiling)\b/i;

// the deck's language when the caller does not give it: French function words against English ones
function isFrench(deck, language) {
  if (language) return /^fr/i.test(language);
  const t = [deck.title, ...(deck.slides || []).flatMap((s) => [s.title, s.text, ...(s.points || []).map((p) => p.text)])].join(' ');
  const fr = (t.match(/\b(?:le|la|les|des|du|une|et|est|pour|dans|avec|sur|aux|qui|que)\b/gi) || []).length;
  const en = (t.match(/\b(?:the|and|of|to|is|for|with|on|that|are)\b/gi) || []).length;
  return fr >= 5 && fr > 2 * en;
}

export function humanize(deck, { language } = {}) {
  const ctx = { fixed: 0, closing: false, fr: isFrench(deck, language) };
  const tics = [];
  const all = deck.slides;
  // words written in lower case somewhere: those can be lowered in a Title Case title (the others are names)
  const names = new Set();
  for (const s of all) for (const v of [s.text, s.subtitle, s.notes, s.quote, ...(s.points || []).map((p) => p.text)]) {
    const ws = String(v || '').split(/\s+/);
    ws.forEach((x, i) => { const c = x.replace(/[^\p{L}]/gu, ''); if (i > 0 && !/[.!?:]$/.test(ws[i - 1]) && /^\p{Lu}\p{Ll}/u.test(c)) names.add(c); });
  }

  // ---- PLAN ----
  let slides = all.slice();
  // "Thank you" / "Questions?" after a real closing slide -> dropped; a closing that is only that -> keeps the call to action
  slides = slides.filter((s, i) => !(i > 0 && i === slides.length - 1 && CLOSING_FLUFF.test(s.title || '') && slides.slice(0, i).some((x) => x.role === 'closing')));
  const last = slides[slides.length - 1];
  if (last && CLOSING_FLUFF.test(last.title || '')) {
    if (last.subtitle) { last.title = last.subtitle; delete last.subtitle; } else tics.push({ slide: slides.length - 1, kind: 'generic-closing' });
  }
  // an agenda in a short deck, or more than one agenda, is padding
  if (slides.length < 8) slides = slides.filter((s) => s.role !== 'agenda');
  // section slides need a long deck
  if (slides.length < 10) slides = slides.map((s) => (s.role === 'section' ? { ...s, role: 'statement', title: s.title, text: s.subtitle || s.text } : s));
  // generic titles ("Introduction", "Conclusion", "Overview") -> the kicker, the first point or the text says it better
  slides.forEach((s, i) => {
    const outlook = OUTLOOK_TITLE.test((s.title || '').trim());
    if (!outlook && !GENERIC_TITLE.test((s.title || '').trim())) return;
    const first = s.text?.split(/(?<=[.!?])\s+/)[0];
    const better = first || (outlook ? null : s.points?.[0]?.title);
    if (better && better.length < 110) {
      s.kicker = s.kicker || s.title.replace(/[!?.:]+$/, ''); s.title = better.replace(/[.]$/, '');
      if (first) { s.text = s.text.slice(first.length).trim(); if (!s.text) delete s.text; }
    } else tics.push({ slide: i, kind: 'generic-title', title: s.title });
  });
  // every list with exactly three items is a tell: report it (the AI is told to vary; we never invent a point)
  const lists = slides.filter((s) => s.points && ['points', 'cards', 'process'].includes(s.role));
  if (lists.length >= 3 && lists.every((s) => s.points.length === 3)) tics.push({ kind: 'always-three' });

  // slogan titles: one is style, several in a deck is an AI pattern (reported; the words are the author's)
  const SLOGAN = [/^(from|de|des|du) .{2,30} (to|à|aux|au) /i, /, (not|pas|et non) /i, /\b(is not|isn't|n'est pas|ne se \S+ pas)\b.*,/i, /^(one|two|three|four|five|un|une|deux|trois|quatre|cinq) \S+, (one|un|une) /i, /^(\p{L}+, ){2,}(and |et )?\p{L}+$/iu];
  const slogans = slides.map((s, i) => [i, s.title || '']).filter(([, t]) => SLOGAN.some((r) => r.test(t)));
  if (slogans.length > 1) tics.push({ kind: 'slogan-titles', slides: slogans.map(([i]) => i) });

  // "..., fostering trust", "..., ensuring growth": 27x the human rate in AI decks. Reported (cutting it would lose content)
  const TAIL = /, (?:thereby |thus )?(?:enhanc|foster|ensur|promot|driv|enabl|creat|reduc|highlight|emphasiz|shap|impact|allow|contribut|mak|lead|improv|offer|provid|influenc)ing\b/i;
  const tails = slides.flatMap((s, i) => ([s.text, ...(s.points || []).map((p) => p.text)].some((t) => TAIL.test(t || '')) ? [i] : []));
  if (tails.length > 2) tics.push({ kind: 'ing-tails', slides: tails });

  // ---- WORDS ----
  slides.forEach((s, i) => {
    ctx.closing = i === slides.length - 1;
    splitColon(s);
    for (const k of ['kicker', 'title', 'subtitle', 'text', 'label', 'quote']) if (s[k]) s[k] = words(s[k], ctx);
    if (s.options) s.options = s.options.map((x) => words(x, ctx).replace(/[.]$/, ''));
    if (s.title) {
      s.title = sentenceCase(s.title.replace(/[.]$/, ''), names);
      // "Traditions & customs" -> "and" (32 of 169 AI decks); a capital after the & is a name (Johnson & Johnson)
      s.title = s.title.replace(/(\p{L}{2,}) & (?=\p{Ll}{2})/gu, (m, a) => { ctx.fixed++; return `${a} ${ctx.fr ? 'et' : 'and'} `; });
    }
    if (s.highlight && !(s.title || '').toLowerCase().includes(String(s.highlight).toLowerCase())) delete s.highlight;
    for (const p of [...(s.points || []), ...(s.left?.points || []), ...(s.right?.points || [])]) {
      // "Efficiency: makes things faster" written as one line -> title + text
      if (!p.title && /^[^:]{2,30}:\s+\S/.test(p.text || '')) { const j = p.text.indexOf(':'); p.title = p.text.slice(0, j); p.text = upFirst(p.text.slice(j + 1).trim()); }
      if (p.title) p.title = words(p.title, ctx).replace(/[.]$/, '');
      if (p.text) p.text = words(p.text, ctx);
    }
    for (const sd of [s.left, s.right]) if (sd?.title) sd.title = words(sd.title, ctx);
    if (s.notes) s.notes = words(s.notes, ctx); // the notes carry most AI tics (measured: "isn't just" 17x, signposting in 247/250 decks)
  });

  // ---- PICTURES ----
  const usedIcons = new Map();
  for (const s of slides) for (const p of s.points || []) {
    const w = String(p.icon || '').toLowerCase();
    if (!w) continue;
    const n = (usedIcons.get(w) || 0) + 1; usedIcons.set(w, n);
    // a cliché pictogram once at most; never the same icon twice in a deck
    // the same word again: keep the meaning, ask the composer for the next drawing of it (never a random word)
    if (n > 1) p.alt = n - 1;
  }
  const title = sentenceCase(words(String(deck.title || '').replace(/:\s+/, ' : ').split(' : ').pop(), ctx), names);
  const topic = (t) => String(t || '').toLowerCase().split(/[^\p{L}0-9]+/u).filter((x) => x.length > 3 && !/^(with|from|that|this|pour|dans|avec|plus|your|their|about)$/.test(x));
  slides.forEach((s) => { if (s.image && CLICHE_PHOTO.test(s.image)) s.image = [...new Set([...topic(String(deck.title || '').split(':')[0]), ...topic(s.title)])].slice(0, 3).join(' ') || s.image; });

  return { ...deck, title, slides, tics, fixed: ctx.fixed };
}

// the instructions the AI gets about tics (the pass above catches what slips through)
export const TIC_RULES = [
  'Write like a person who knows the subject, not like an assistant. No preamble, no conclusion slide that repeats the deck, no "Thank you" or "Questions?" slide: the closing slide is a call to action or the one thing to remember.',
  'Banned: em dashes (—), emoji, exclamation marks (except one on the closing slide), "Title: Subtitle" titles, Title Case, rhetorical questions, "not just X but Y", "Let\'s dive in", "Furthermore/Moreover/In conclusion", and the words delve, unlock, leverage, utilize, seamless, robust, pivotal, crucial, foster, empower, elevate, streamline, revolutionize, transformative, synergy, holistic, landscape, realm, journey, tapestry, game-changer, cutting-edge. In French: véritable, incontournable, booster, levier, révolutionner, pierre angulaire, optimiser, synergie, holistique, au cœur de, dans un monde en constante évolution, à l\'ère du numérique, il est important de noter que, plongeons, découvrons, en somme, en conclusion.',
  'Titles are plain statements of the content, not slogans. Never more than one title in the deck built on a formula: "X, not Y", "X is not A, it is B", "Not X but Y", "From X to Y", "Four X, one Y", "X, Y, Z, W" (a list of verbs or nouns as a title), "The X behind Y", a short imperative like "Get it right early". Most titles say what the slide shows, with the words and figures of the subject.',
  'Also banned (measured: in most AI decks, almost never in human ones): "this isn\'t just X, it\'s Y", massive, rigorous, non-negotiable, every single, high-stakes, deep dive, hurdles, friction, proactive, comprehensive, strict adherence to, operational excellence, "is designed to".',
  'In French (measured on 468 AI French decks against 50 human ones): titles in sentence case, a capital only on the first word and on names ("Analyse de l\'écart de marge", never "Analyse de l\'Écart de Marge": 90 % of AI titles, 10 % of human ones); decimal comma ("5,5 M€", never "5.5 M€"); avoid significatif, impératif, stricte, levier, "sous réserve de" (in AI decks, almost never in human ones). Not every line starts with a label and a colon ("Faits : ...", "Interprétation : ...").',
  'Measured on decks exported from Gamma, Skywork and Kimi against human ones: do not open lines with an -ing verb ("Exploring the impact of...", "Promoting equitable access to..."; 5 times the human rate): write who does what, or a noun group. No sentence ends on an -ing clause that adds a vague benefit (", fostering trust", ", ensuring sustainable growth"; 27 times): stop at the fact, or give the figure. Avoid enhance, foster, utilize, vital, diverse, innovative, prioritize, mitigate, navigating, unprecedented, "is crucial for", "plays a vital role", "can lead to". Titles never start with "The evolution / rise / future / role / power / impact of" and never say "Future outlook", "Future directions" or "Challenges and ...": name the challenge or the change itself. No "&" in titles.',
  'Speaker notes say the content, never the route: no "Good morning everyone", "We will begin by", "Now we move into", "This section outlines", "This chart illustrates", "Finally, we will conclude with", "the \'why\'". Start with the fact or the point.',
  'Vary the rhythm: lists of 2, 3, 4 or 5 items as the content needs (never three on every slide), sentences of different lengths, some slides with one strong sentence and nothing else.',
  'Be specific: names, places, dates, amounts, examples from the subject. A sentence that would fit any other presentation must be rewritten or removed.',
  'No agenda slide under 8 slides. No section slides under 10 slides. No generic titles (Introduction, Overview, Conclusion, Key takeaways).',
  'Icons: never the same icon twice in a deck; avoid the clichés (lightbulb, rocket, target, puzzle, handshake, trophy) unless the subject is literally that object. Photos: a real, concrete scene of the subject; never handshakes, people smiling at laptops, puzzles, chess, light bulbs or abstract backgrounds.',
];
