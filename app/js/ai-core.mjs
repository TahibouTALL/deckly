// Deckly AI: turns a request ("a 10-slide deck about…") into Deckly slide specs, with the person's own AI provider.
// Plain ES module, no DOM: the page, the desktop app (desktop/main.cjs) and the online server (api/ai.mjs, server.js) all use it.

export const PROVIDERS = {
  anthropic: { name: 'Claude (Anthropic)', model: 'claude-sonnet-5-5', keyHint: 'sk-ant-…', web: true },
  gemini: { name: 'Gemini (Google)', model: 'gemini-3.5-flash', keyHint: 'AIza…', web: true },
  openai: { name: 'OpenAI', model: '', keyHint: 'sk-…', web: true },
  custom: { name: 'OpenAI-compatible (Mistral, Groq, OpenRouter, DeepSeek, Ollama, your own…)', model: '', keyHint: '', web: false },
  // open model run by Cloudflare (server only: cfg.ai is the Pages Function's Workers AI binding). Mistral Small 3.1, Apache-2.0
  workers: { name: 'Open model (Mistral Small, Cloudflare Workers AI)', model: '@cf/mistralai/mistral-small-3.1-24b-instruct', keyHint: '', web: false, server: true },
};
import { knowledgePrompt, STYLE_IDS, ROLE_NAMES, ARCHETYPES, KB_VERSION, STYLES } from './kb/knowledge.mjs';
const STYLES_INFO = Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, `${v.mood} ${v.fits}`.toLowerCase()]));
import { humanize } from './kb/humanize.mjs';
export { STYLE_IDS, ROLE_NAMES, KB_VERSION };
export const LIMITS = { prompt: 6000, source: 60000, slides: 80, maxTokens: 16000, timeoutMs: 170000 };

// ---------- the instructions sent with every request (the knowledge base writes them) ----------
export function systemPrompt({ photoCategories = [] } = {}) { return knowledgePrompt({ photoCategories }); }

// the language of a text, from its most common small words (enough for a document of a few lines)
const LANG_WORDS = {
  French: 'le la les des du un une et est dans pour que qui sur avec pas par au aux ce cette sont nous vous ou plus',
  English: 'the and of to in is that for it with as on are this be by from or an at which not have',
  Spanish: 'el la los las de del que y en un una es por con para no se al lo como más',
  Portuguese: 'o a os as de do da que e em um uma é por com para não se ao dos das',
  German: 'der die das und ist nicht ein eine zu den mit von sich auf für im dem des',
  Italian: 'il lo la gli le di che e un una è per con non del della sono',
};
export function guessLanguage(text) {
  const words = String(text || '').toLowerCase().slice(0, 20000).match(/[a-zà-öø-ÿ]+/g) || [];
  if (words.length < 8) return '';
  const score = Object.entries(LANG_WORDS).map(([l, w]) => { const set = new Set(w.split(' ')); return [l, words.reduce((n, x) => n + (set.has(x) ? 1 : 0), 0)]; }).sort((a, b) => b[1] - a[1]);
  return score[0][1] >= 4 && score[0][1] > score[1][1] * 1.3 ? score[0][0] : '';
}
// a different brief for every deck, so two subjects never come out as the same template: an angle to tell it and the
// styles to consider first (those whose purpose matches the request's words, in a random order among the closest)
const ANGLES = [
  'story: open with a concrete scene, a person or a moment, then the facts',
  'figures first: lead with the most striking number and let the data carry the deck',
  'visual: show the places, objects and people (more figure, gallery and imagetext slides)',
  'question: open with the question the audience has, then answer it step by step',
  'problem then answer: the problem in one or two slides, then the answer and how it works',
  'before / after: what changes, shown side by side',
  'one big idea: a strong statement early, every slide after it backs it up',
];
export function designBrief(text, rnd = Math.random) {
  const words = new Set(String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z]{4,}/g) || []);
  const score = (id) => { const s = STYLES_INFO[id] || ''; return s.split(/[^a-z]+/).filter((w) => w.length >= 4 && words.has(w)).length + rnd() * 1.5; };
  const near = STYLE_IDS.map((id) => [id, score(id)]).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0]);
  for (let i = near.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [near[i], near[j]] = [near[j], near[i]]; }
  return `Design brief for this deck: angle = ${ANGLES[Math.floor(rnd() * ANGLES.length)]} (use it unless it clearly does not fit the subject); styles to consider first: ${near.slice(0, 3).join(', ')}.`;
}

export function userPrompt({ prompt, slides, language, style, continueFrom, source, sourceName }) {
  const lines = [`Request: ${String(prompt || '').slice(0, LIMITS.prompt) || 'Make a presentation from the document below.'}`];
  if (source) lines.push(`Source document${sourceName ? ` (${String(sourceName).slice(0, 80)})` : ''}: build the presentation from it. Keep its facts, figures, names and order of ideas; do not invent facts that are not in it (general knowledge only to explain). Choose what matters for the audience; never copy long paragraphs, rewrite them as slide text. If the request says something different from the document, the request wins.
<<<DOCUMENT
${String(source).slice(0, LIMITS.source)}
DOCUMENT>>>`);
  if (slides) lines.push(`Number of slides: exactly ${slides}.`);
  if (language) lines.push(`Language of the slides: ${language}.`);
  else if (source) { const l = guessLanguage(prompt && String(prompt).trim().length > 15 ? prompt : source); lines.push(l ? `Language of the slides: ${l} (the language of the ${prompt && String(prompt).trim().length > 15 ? 'request' : 'document'}). Every title, point and note in ${l}.` : 'Language of the slides: the language of the request, or of the document when the request is empty.'); }
  if (style && STYLE_IDS.includes(style)) lines.push(`Style: ${style} (already chosen).`);
  else if (!continueFrom) lines.push(designBrief(`${prompt || ''} ${String(source || '').slice(0, 3000)}`));
  if (continueFrom) lines.push(`Existing presentation to continue (write only the new slides, no cover, no closing unless asked): ${String(continueFrom).slice(0, 8000)}`);
  lines.push('Answer with the JSON object only.');
  return lines.join('\n');
}

// ---------- calling a provider ----------
const trimSlash = (u) => String(u || '').trim().replace(/\/+$/, '');
function endpoint(cfg) {
  if (cfg.provider === 'anthropic') return 'https://api.anthropic.com/v1';
  if (cfg.provider === 'gemini') return 'https://generativelanguage.googleapis.com/v1beta';
  if (cfg.provider === 'openai') return 'https://api.openai.com/v1';
  const base = trimSlash(cfg.baseUrl);
  if (!/^https?:\/\//i.test(base)) throw new AiError('config', 'Give the address of your API (for example https://api.mistral.ai/v1).');
  return base;
}
export class AiError extends Error { constructor(code, message) { super(message); this.code = code; } }

async function request(url, opts, signal, timeoutMs = LIMITS.timeoutMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(new AiError('timeout', 'The AI took too long to answer. Try again, or ask for fewer slides.')), timeoutMs);
  const onAbort = () => ctl.abort(new AiError('cancelled', 'Cancelled'));
  signal?.addEventListener?.('abort', onAbort);
  try {
    let res;
    try { res = await fetch(url, { ...opts, signal: ctl.signal }); }
    catch (e) { if (ctl.signal.reason instanceof AiError) throw ctl.signal.reason; throw new AiError('network', 'Could not reach the AI service. Check the internet connection (and the address of your API).'); }
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    if (!res.ok) {
      const msg = json?.error?.message || json?.error?.status || json?.message || text.slice(0, 200) || res.statusText;
      if (res.status === 401 || res.status === 403) throw new AiError('key', `The AI service refused the key (${res.status}): ${msg}`);
      if (res.status === 404) throw new AiError('model', `Model or address not found (404): ${msg}`);
      if (res.status === 429) throw new AiError('quota', `Limit reached at the AI service (429): ${msg}`);
      throw new AiError('http', `The AI service answered ${res.status}: ${msg}`);
    }
    if (json == null) throw new AiError('http', 'The AI service did not answer in JSON.');
    return json;
  } finally { clearTimeout(timer); signal?.removeEventListener?.('abort', onAbort); }
}

// headers: `browser` = the call is made by a web page (Anthropic asks for an explicit opt-in then)
function headers(cfg, browser) {
  // an API key never contains spaces: the ones a paste adds (line breaks, spaces) are removed
  cfg = { ...cfg, key: String(cfg.key || '').replace(/\s+/g, '') };
  const h = { 'content-type': 'application/json' };
  if (cfg.provider === 'anthropic') { h['x-api-key'] = cfg.key; h['anthropic-version'] = '2023-06-01'; if (browser) h['anthropic-dangerous-direct-browser-access'] = 'true'; }
  else if (cfg.provider === 'gemini') h['x-goog-api-key'] = cfg.key;
  else if (cfg.key) h.authorization = `Bearer ${cfg.key}`;
  return h;
}

// one chat turn -> the model's text
export async function complete(cfg, { system, user, maxTokens = LIMITS.maxTokens, json = true, signal, browser = false }) {
  if (cfg.provider === 'workers') return completeWorkers(cfg, { system, user, maxTokens });
  if (cfg.provider !== 'custom' && !cfg.key) throw new AiError('key', 'No API key yet: add yours in the AI settings.');
  const base = endpoint(cfg), model = cfg.model || PROVIDERS[cfg.provider]?.model;
  if (!model) throw new AiError('model', 'Choose a model in the AI settings (the Test button lists the ones your key can use).');
  if (cfg.provider === 'anthropic') {
    const r = await request(`${base}/messages`, { method: 'POST', headers: headers(cfg, browser), body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }) }, signal);
    if (r.stop_reason === 'refusal') throw new AiError('refused', 'The AI declined this request.');
    return { text: (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''), truncated: r.stop_reason === 'max_tokens', model };
  }
  if (cfg.provider === 'gemini') {
    const body = { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) } };
    const r = await request(`${base}/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: headers(cfg, browser), body: JSON.stringify(body) }, signal);
    const cand = r.candidates?.[0];
    if (!cand) throw new AiError('refused', `The AI gave no answer${r.promptFeedback?.blockReason ? ` (${r.promptFeedback.blockReason})` : ''}.`);
    return { text: (cand.content?.parts || []).map((p) => p.text || '').join(''), truncated: cand.finishReason === 'MAX_TOKENS', model };
  }
  // OpenAI and every OpenAI-compatible API
  const body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
  if (cfg.provider === 'openai') { body.max_completion_tokens = maxTokens; if (json) body.response_format = { type: 'json_object' }; }
  else body.max_tokens = maxTokens;
  const r = await request(`${base}/chat/completions`, { method: 'POST', headers: headers(cfg, browser), body: JSON.stringify(body) }, signal);
  const ch = r.choices?.[0];
  if (!ch) throw new AiError('http', 'The AI gave no answer.');
  return { text: typeof ch.message?.content === 'string' ? ch.message.content : (ch.message?.content || []).map((p) => p.text || '').join(''), truncated: ch.finish_reason === 'length', model };
}

async function completeWorkers(cfg, { system, user, maxTokens }) {
  if (!cfg.ai?.run) throw new AiError('config', 'Workers AI is not connected to this server.');
  const model = cfg.model || PROVIDERS.workers.model;
  let r;
  try { r = await cfg.ai.run(model, { messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: Math.min(maxTokens, 8000) }); }
  catch (e) { throw new AiError(/limit|quota|neuron|429/i.test(e?.message) ? 'quota' : 'http', 'Open model: ' + (e?.message || e)); }
  const text = typeof r?.response === 'string' ? r.response : r?.response ? JSON.stringify(r.response) : r?.choices?.[0]?.message?.content || r?.output_text || '';
  if (!text) throw new AiError('http', 'The open model gave no answer.');
  // cut off = the model says so, or it used its whole budget, or the JSON never closes (code fences around it are fine)
  const lim = Math.min(maxTokens, 8000), bare = text.trim().replace(/\s*```\s*$/, '');
  const truncated = r?.choices?.[0]?.finish_reason === 'length' || (r?.usage?.completion_tokens || 0) >= lim - 5 || !bare.endsWith('}');
  return { text, truncated, model };
}

// the models a key can use (for the settings list); tolerant: an API without a list returns []
export async function listModels(cfg, { signal, browser = false } = {}) {
  const base = endpoint(cfg);
  if (cfg.provider === 'gemini') {
    const r = await request(`${base}/models?pageSize=200`, { headers: headers(cfg, browser) }, signal, 20000);
    return (r.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, '')).filter((n) => /gemini/i.test(n));
  }
  const r = await request(`${base}/models${cfg.provider === 'anthropic' ? '?limit=100' : ''}`, { headers: headers(cfg, browser) }, signal, 20000);
  let ids = (r.data || r.models || []).map((m) => m.id || m.name).filter(Boolean);
  if (cfg.provider === 'openai') ids = ids.filter((n) => /^(gpt|o\d|chatgpt)/i.test(n) && !/(audio|realtime|transcribe|tts|image|search|embedding|moderation)/i.test(n));
  return ids;
}
// a sensible default among the listed models
export function pickModel(provider, ids, current) {
  if (current && ids.includes(current)) return current;
  const pref = { anthropic: [/sonnet/, /opus/, /haiku/], gemini: [/^gemini-[\d.]+-flash$/, /flash(?!.*lite)/, /pro/], openai: [/mini/, /^gpt/], custom: [/./] }[provider] || [/./];
  for (const re of pref) { const hit = ids.find((n) => re.test(n)); if (hit) return hit; }
  return ids[0] || current || '';
}

// ---------- reading the answer ----------
export function extractJson(text) {
  let s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new AiError('format', 'The AI did not return slides. Try again or rephrase the request.');
  s = s.slice(a, b + 1);
  try { return JSON.parse(s); }
  catch { try { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); } catch { throw new AiError('format', 'The AI returned unreadable slides. Try again (or ask for fewer slides).'); } }
}

const str = (v, n = 300) => (v == null ? '' : String(typeof v === 'object' ? JSON.stringify(v) : v)).replace(/\s+/g, ' ').trim().slice(0, n);
const list = (v, n, len = 160) => (Array.isArray(v) ? v : v ? String(v).split('\n') : []).map((x) => str(x, len)).filter(Boolean).slice(0, n);
// a point is {title, text, icon}; a bare string becomes its text
const point = (x) => (x && typeof x === 'object' ? { title: str(x.title || x.label || x.caption, 60), text: str(x.text || x.description, 200), icon: str(x.icon, 30), label: str(x.label || x.date || x.year, 24), ...(x.image ? { image: str(x.image, 60) } : {}) } : { title: '', text: str(x, 200), icon: '', label: '' });
const points = (v, n) => (Array.isArray(v) ? v : []).map(point).filter((p) => p.title || p.text).slice(0, n);
const side = (c) => (c && typeof c === 'object' ? { title: str(c.title, 60), points: points(c.points || (Array.isArray(c.bullets) ? c.bullets : []), 5) } : null);
// older answers (layout names) still work
const LEGACY = { title: 'cover', 'title-bullets': 'points', text: 'statement', 'two-column': 'comparison', 'image-text': 'imagetext', 'image-full': 'imagetext' };

// keeps only what Deckly knows, with safe sizes; returns {title, style, plan, slides}
export function normalizeDeck(raw, { maxSlides = LIMITS.slides } = {}) {
  const d = Array.isArray(raw) ? { slides: raw } : raw && typeof raw === 'object' ? raw : {};
  const slides = (Array.isArray(d.slides) ? d.slides : []).filter((s) => s && typeof s === 'object').slice(0, maxSlides).map((s, i, all) => {
    let role = String(s.role || s.layout || '').toLowerCase().replace(/[_\s-]+/g, '');
    role = ROLE_NAMES.find((r) => r === role) || LEGACY[String(s.layout || '').toLowerCase()] || role;
    const o = { role };
    for (const k of ['kicker', 'title', 'subtitle', 'author', 'label']) if (s[k]) o[k] = str(s[k], k === 'title' ? 200 : 120);
    if (s.highlight) o.highlight = str(s.highlight, 40);
    if (s.text) o.text = str(s.text, 600);
    if (s.quote) o.quote = str(s.quote, 400);
    if (s.value != null && s.value !== '') o.value = str(s.value, 14);
    if (s.notes) o.notes = str(s.notes, 2000);
    if (s.image) o.image = str(s.image, 60);
    if (s.visual) o.visual = str(s.visual, 40);
    const opts = list(s.options || s.choices || s.answers, 4, 90);
    if (opts.length >= 2) { o.options = opts; const k = Number(s.answer ?? s.correct); o.answer = Number.isInteger(k) && k >= 0 && k < opts.length ? k : -1; }
    if (s.contact) o.contact = str(s.contact, 160);
    let pts = points(s.points || s.steps || s.items, 6);
    if (!pts.length && s.bullets) pts = list(s.bullets, 6).map((t) => ({ title: '', text: t, icon: '', label: '' }));
    if (pts.length) o.points = pts;
    if (s.left) o.left = side(s.left); if (s.right) o.right = side(s.right);
    if (Array.isArray(s.stats)) o.stats = s.stats.slice(0, 4).map((x) => ({ value: str(x?.value, 14), label: str(x?.label, 80) })).filter((x) => x.value);
    const rows = Array.isArray(s.rows) ? s.rows : Array.isArray(s.table?.rows) ? s.table.rows : null;
    if (rows) o.rows = rows.slice(0, 7).map((r) => (Array.isArray(r) ? r : [r]).slice(0, 5).map((c) => str(c, 60)));
    const c = s.chart && typeof s.chart === 'object' ? s.chart : null;
    if (c) {
      const kind = ['column', 'bar', 'line', 'area', 'pie', 'donut'].includes(c.kind) ? c.kind : 'column';
      const labels = list(c.labels, 12, 30);
      const series = (Array.isArray(c.series) ? c.series : []).slice(0, 4).map((x) => ({ name: str(x?.name, 30), values: (Array.isArray(x?.values) ? x.values : []).slice(0, labels.length || 12).map((v) => (Number.isFinite(+String(v).replace(',', '.')) ? +String(v).replace(',', '.') : 0)) })).filter((x) => x.values.length);
      if (labels.length && series.length) o.chart = { kind, labels, series };
    }
    // a role whose content is missing falls back to one that can show what is there
    const has = { points: !!o.points, stats: !!o.stats?.length, chart: !!o.chart, rows: !!o.rows, quote: !!o.quote, sides: !!(o.left || o.right), value: !!o.value };
    const need = { quiz: !!o.options, agenda: has.points, points: has.points, cards: has.points, process: has.points, timeline: has.points, comparison: has.sides, stats: has.stats, bignumber: has.value || has.stats, quote: has.quote, chart: has.chart, table: has.rows, figure: !!o.image, gallery: (o.points || []).filter((p) => p.image).length >= 2 };
    if (!ROLE_NAMES.includes(o.role)) o.role = i === 0 ? 'cover' : i === all.length - 1 ? 'closing' : has.points ? 'points' : o.image ? 'imagetext' : 'statement';
    if (need[o.role] === false) o.role = has.points ? 'points' : has.stats ? 'stats' : o.image ? 'imagetext' : o.text || o.title ? 'statement' : o.role;
    if (o.role === 'bignumber' && !o.value && o.stats?.length) { o.value = o.stats[0].value; o.label = o.label || o.stats[0].label; }
    if (o.role === 'quote' && !o.title) o.title = '';
    if (o.highlight && !(o.title || '').toLowerCase().includes(o.highlight.toLowerCase())) delete o.highlight;
    return o;
  }).filter((s) => s.title || s.quote || s.points || s.text || s.stats || s.rows || s.chart || s.value);
  if (!slides.length) throw new AiError('format', 'The AI returned no usable slide. Try again or rephrase the request.');
  // remove the AI tics (words, plan, pictures) before anything is laid out
  // one closing slide, the last one: an earlier "closing" (a model that ends twice) becomes a statement
  const lastClose = slides.map((x) => x.role).lastIndexOf('closing');
  slides.forEach((x, i) => { if (x.role === 'closing' && i !== lastClose) x.role = 'statement'; });
  if (lastClose >= 0 && lastClose < slides.length - 1) slides.push(...slides.splice(lastClose, 1));
  const color = /^#[0-9a-f]{6}$/i.test(String(d.color || '').trim()) ? String(d.color).trim() : null;
  return humanize({ title: str(d.title, 120) || slides[0].title || 'Presentation', style: STYLE_IDS.includes(d.style) ? d.style : null, color, plan: ARCHETYPES[d.plan] ? d.plan : null, slides, kb: KB_VERSION });
}

// the whole job: request -> checked deck
// the complete slide objects of an answer that was cut off: {"title":..,"slides":[{..},{..},{.. <- cut
export function salvageDeck(text) {
  const t = String(text || '');
  const head = t.indexOf('"slides"'); if (head < 0) return null;
  const start = t.indexOf('[', head); if (start < 0) return null;
  const slides = [];
  let depth = 0, inStr = false, esc = false, from = -1;
  for (let i = start + 1; i < t.length; i++) {
    const ch = t[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') { if (depth === 0) from = i; depth++; }
    else if (ch === '}') { depth--; if (depth === 0 && from >= 0) { try { slides.push(JSON.parse(t.slice(from, i + 1))); } catch { /* skip */ } from = -1; } }
    else if (ch === ']' && depth === 0) break;
  }
  const field = (k) => { const m = new RegExp(`"${k}"\\s*:\\s*"([^"]*)"`).exec(t.slice(0, start)); return m ? m[1] : undefined; };
  return slides.length ? { title: field('title'), style: field('style'), plan: field('plan'), slides } : null;
}

// the whole job: request -> checked deck. A long deck that does not fit in one answer is finished in up to five more
// calls ("continue from these slides"), so the member never sees "the answer was cut off".
export async function generateDeck(cfg, req, { signal, browser = false } = {}) {
  const want = Math.max(0, Math.min(LIMITS.slides, req.slides | 0));
  const system = systemPrompt({ photoCategories: req.photoCategories });
  const budget = (n) => Math.min(LIMITS.maxTokens, 2500 + (n || 12) * 800);
  let raw = null, model = '', truncated = false;
  for (let round = 0; round < 6; round++) {
    const done = raw?.slides || [];
    const left = want ? want - done.length : 0;
    const user = round === 0 ? userPrompt({ ...req, slides: want })
      : userPrompt({ ...req, slides: left > 0 ? left : 0, continueFrom: JSON.stringify(done.map((x) => ({ role: x.role, title: x.title || x.quote || '' }))) })
        + `\nThe presentation was cut off after ${done.length} slides. Write ONLY the remaining slides${left > 0 ? ` (${left})` : ''}, in the same JSON format, and end with the closing slide.`;
    const out = await complete(cfg, { system, user, signal, browser, maxTokens: budget(round === 0 ? want : left || 6) });
    model = out.model; truncated = out.truncated;
    let part = null;
    try { part = extractJson(out.text); } catch (e) { if (!out.truncated) { if (raw) break; throw e; } }
    if (out.truncated || !part) part = salvageDeck(out.text) || part;
    if (!part?.slides?.length) { if (raw) break; throw new AiError('format', 'The AI did not return slides. Try again or rephrase the request.'); }
    raw = raw ? { ...raw, slides: [...raw.slides, ...part.slides.filter((x) => x.role !== 'cover')] } : part;
    const last = raw.slides[raw.slides.length - 1];
    const finished = !out.truncated && (!want || raw.slides.length >= want);
    if (finished || (want && raw.slides.length >= want) || (!want && !out.truncated && last?.role === 'closing')) break;
  }
  if (!raw?.slides?.length) throw new AiError('format', 'The AI did not return slides. Try again or rephrase the request.');
  const deck = normalizeDeck(raw);
  return { ...deck, model, truncated };
}
