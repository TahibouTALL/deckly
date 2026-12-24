// The online side of "Create with AI": the server keeps the owner's API key (environment variables) and answers
// the page. Used by api/ai.mjs (Vercel) and server.js (local). Files starting with "_" are not routes on Vercel.
//   DECKLY_AI_PROVIDER  anthropic | gemini | openai | custom
//   DECKLY_AI_KEY       the API key (never sent to the page)
//   DECKLY_AI_MODEL     optional: the model (default: the provider's own default)
//   DECKLY_AI_BASE_URL  only for custom: the address of an OpenAI-compatible API
//   DECKLY_ACCESS_CODE  optional but recommended online: people type this code once before using the AI
//   DECKLY_AI_PER_HOUR  optional: requests per hour and per visitor (default 20)
import { timingSafeEqual, createHash } from 'node:crypto';
import { generateDeck, designDeck, lookDeck, PROVIDERS, LIMITS, AiError } from '../app/js/ai-core.mjs';

// settings come from process.env (Node, Vercel) or from the platform's env object (Cloudflare: setEnv(context.env))
let ENV = typeof process !== 'undefined' ? process.env : {};
export const setEnv = (e) => { if (e) ENV = e; };
const env = (k) => String(ENV[k] || '').trim();
function config() {
  const provider = env('DECKLY_AI_PROVIDER') || 'anthropic';
  return { provider, key: env('DECKLY_AI_KEY').replace(/\s+/g, ''), model: env('DECKLY_AI_MODEL') || PROVIDERS[provider]?.model || '', baseUrl: env('DECKLY_AI_BASE_URL') };
}
const keyed = (c) => !!PROVIDERS[c.provider] && (!!c.key || (c.provider === 'custom' && !!c.baseUrl));
// the open model on Cloudflare (Workers AI binding "AI", see wrangler.toml): used when no key is set, and as the
// fallback when the main AI fails (refused key, quota, outage)
const openModel = () => (ENV.AI?.run ? { provider: 'workers', ai: ENV.AI, model: env('DECKLY_OPEN_MODEL') || PROVIDERS.workers.model } : null);
const enabled = (c) => keyed(c) || !!openModel();
const sameCode = (a, b) => { const h = (s) => createHash('sha256').update(String(s)).digest(); return timingSafeEqual(h(a), h(b)); };

// per-visitor limit (kept in memory: per server instance, enough to stop a runaway page or a careless script)
const hits = new Map();
function allowed(ip, times = 1) {
  const per = Math.max(1, +env('DECKLY_AI_PER_HOUR') || 20) * times, now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= per) { hits.set(ip, list); return false; }
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 3600e3)) hits.delete(k);
  return true;
}
const STATUS = { key: 502, model: 502, quota: 429, timeout: 504, network: 502, format: 502, refused: 422, http: 502, config: 500, cancelled: 499 };

// -> { status, body }
export async function handleAi(method, body, ip = '?') {
  const cfg = config();
  const code = env('DECKLY_ACCESS_CODE');
  if (method === 'GET') return { status: 200, body: { enabled: enabled(cfg), provider: keyed(cfg) ? PROVIDERS[cfg.provider].name : openModel() ? PROVIDERS.workers.name : null, needsCode: !!code, maxSlides: LIMITS.slides } };
  if (method !== 'POST') return { status: 405, body: { error: 'Method not allowed' } };
  if (!enabled(cfg)) return { status: 503, body: { error: 'The AI is not set up on this server.', code: 'disabled' } };
  if (!body || typeof body !== 'object') return { status: 400, body: { error: 'Bad request', code: 'bad' } };
  if (code && !sameCode(body.code || '', code)) return { status: 401, body: { error: 'Wrong or missing access code.', code: 'access' } };
  // the designer's two steps (think + place, then look + fix): Claude only (vision), 3 calls per deck at most
  if (body.mode === 'design' || body.mode === 'look') {
    if (!keyed(cfg) || !['anthropic', 'gemini'].includes(cfg.provider)) return { status: 409, body: { error: 'The designer needs Claude or Gemini on the server.', code: 'disabled' } };
    const slides = Array.isArray(body.slides) ? body.slides.slice(0, 40) : [];
    if (!slides.length) return { status: 400, body: { error: 'Bad request', code: 'bad' } };
    if (body.mode === 'look' && slides.some((x) => !/^data:image\/(jpeg|png);base64,/.test(String(x.image || '')) || String(x.image).length > 450000)) return { status: 400, body: { error: 'Bad images.', code: 'bad' } };
    if (!allowed('d:' + ip, 3)) return { status: 429, body: { error: 'Too many requests this hour. Try again later.', code: 'quota' } };
    try {
      const req = { title: String(body.title || '').slice(0, 200), language: String(body.language || '').slice(0, 40), uiLanguage: String(body.uiLanguage || '').slice(0, 40), learned: body.learned && typeof body.learned === 'object' ? body.learned : {}, slides };
      return { status: 200, body: body.mode === 'design' ? await designDeck(cfg, req) : await lookDeck(cfg, req) };
    } catch (e) {
      const c = e instanceof AiError ? e.code : 'http';
      console.error('[deckly designer]', c, e.message);
      return { status: STATUS[c] || 502, body: { error: e.message, code: c } };
    }
  }
  const prompt = String(body.prompt || '').trim();
  const source = String(body.source || '').slice(0, LIMITS.source);
  if (prompt.length < 3 && source.trim().length < 20) return { status: 400, body: { error: 'Describe the presentation you want.', code: 'bad' } };
  if (prompt.length > LIMITS.prompt) return { status: 413, body: { error: 'The request is too long.', code: 'bad' } };
  if (!allowed(ip)) return { status: 429, body: { error: 'Too many requests this hour. Try again later.', code: 'quota' } };
  const req = {
      prompt, source, sourceName: String(body.sourceName || '').slice(0, 120), slides: body.slides | 0, language: String(body.language || '').slice(0, 40), style: String(body.style || ''),
      continueFrom: body.continueFrom ? String(body.continueFrom).slice(0, 8000) : '',
      photoCategories: Array.isArray(body.photoCategories) ? body.photoCategories.slice(0, 60).map((x) => String(x).slice(0, 30)) : [],
  };
  try {
    // the open model on request (body.engine = 'open'), or when no key is set
    if (!keyed(cfg) || (body.engine === 'open' && openModel())) return { status: 200, body: { deck: { ...(await generateDeck(openModel(), req)), engine: 'open' } } };
    try { return { status: 200, body: { deck: await generateDeck(cfg, req) } }; }
    catch (e) {
      const c = e instanceof AiError ? e.code : 'http';
      if (!openModel() || !['key', 'quota', 'network', 'http', 'timeout', 'model'].includes(c)) throw e;
      console.error('[deckly ai] main AI failed, open model takes over:', c, e.message);
      return { status: 200, body: { deck: { ...(await generateDeck(openModel(), req)), fallback: true } } };
    }
  } catch (e) {
    const c = e instanceof AiError ? e.code : 'http';
    console.error('[deckly ai]', c, e.message);
    // the page sees the reason, never the key; a refused server key is the owner's problem, said plainly
    // for the owner: the provider's own reason + the shape of the saved key (start and length only, never the key)
    const k = env('DECKLY_AI_KEY').replace(/\s+/g, '');
    const shape = `${k.slice(0, 7)}… (${k.length} characters)`;
    const msg = c === 'key' ? `The server’s AI key was refused. The site owner must check it. ${e.message.replace(/^.*?:\s*/, 'Reason: ')} Saved key: ${shape}.` : e.message;
    return { status: STATUS[c] || 502, body: { error: msg, code: c } };
  }
}
