// Does the photo show what was asked? CLIP (OpenAI, MIT licence: Xenova/clip-vit-base-patch32, quantised) run in the
// browser by transformers.js (Apache-2.0) on ONNX Runtime Web (MIT). The model (about 125 MB) comes from Hugging Face
// once, in the background, then stays in the browser's cache. Until it is ready, Deckly judges photos by their words.
const MODEL = 'Xenova/clip-vit-base-patch32';
let loading = null, state = 'idle', cache = new Map();

async function load() {
  const T = await import('../vendor/transformers/transformers.mjs');
  T.env.allowLocalModels = false;
  T.env.useBrowserCache = true;
  T.env.backends.onnx.wasm.wasmPaths = new URL('vendor/transformers/', location.href).href;
  T.env.backends.onnx.wasm.numThreads = 1; // no special page isolation needed
  const [tok, proc, text, vision] = await Promise.all([
    T.AutoTokenizer.from_pretrained(MODEL),
    T.AutoProcessor.from_pretrained(MODEL),
    T.CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm' }),
    T.CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm' }),
  ]);
  return { T, tok, proc, text, vision };
}

// start the download (the AI window calls it when it opens); never on a metered connection
export function clipWarm() {
  if (loading || state === 'failed') return loading;
  if (navigator.connection?.saveData || navigator.onLine === false) return null;
  state = 'loading';
  loading = load().then((m) => { state = 'ready'; return m; }).catch((e) => { state = 'failed'; loading = null; console.warn('CLIP unavailable:', e?.message || e); return null; });
  return loading;
}
export const clipState = () => state;

const norm = (d) => { let s = 0; for (const v of d) s += v * v; s = Math.sqrt(s) || 1; return Array.from(d, (v) => v / s); };
async function textVec(m, q, kind = 'a photo of') {
  const key = 't:' + kind + q; if (cache.has(key)) return cache.get(key);
  const inp = m.tok([`${kind} ${q}`], { padding: true, truncation: true });
  const v = norm((await m.text(inp)).text_embeds.data); cache.set(key, v); return v;
}
async function imageVec(m, url) {
  const key = 'i:' + url; if (cache.has(key)) return cache.get(key);
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status);
  const img = await m.T.RawImage.fromBlob(await r.blob());
  const v = norm((await m.vision(await m.proc(img))).image_embeds.data); cache.set(key, v); return v;
}

// similarity of each photo (its small preview) to the words: 8-bit model: 0.28-0.32 = shows it, 0.17-0.23 = something else (cut at 0.255, measured on real searches); ~0.3 s a photo.
// Returns null when CLIP is not ready: the caller keeps its own judgement.
export async function clipScores(q, results) {
  if (state !== 'ready' || !results.length) return null;
  const m = await loading; if (!m) return null;
  const t = await textVec(m, q), d = await textVec(m, q, 'an old drawing, engraving or painting of');
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const out = [];
  for (const r of results) { // one at a time: the page stays responsive
    // a drawing, an engraving or a painting of the subject is not a photo of it: pushed under the cut
    try { const v = await imageVec(m, r.thumb || r.src); const p = dot(v, t), dr = dot(v, d); out.push(dr > p ? p - 0.1 : p); } catch { out.push(null); }
  }
  return out;
}
