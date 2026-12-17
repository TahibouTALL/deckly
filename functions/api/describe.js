// Cloudflare Pages Function: /api/describe — a short description of a picture (alt text: read aloud by screen readers,
// kept in the PowerPoint export), written by Mistral Small 3.1 (Apache-2.0, vision) on Workers AI.
const MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct';
const hits = new Map();
const json = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  if (!env.AI?.run) return json(503, { error: 'Descriptions are not set up on this server.' });
  let b = {}; try { b = await request.json(); } catch { /* bad JSON */ }
  const code = String(env.DECKLY_ACCESS_CODE || '').trim();
  if (code && String(b.code || '') !== code) return json(401, { error: 'Wrong or missing access code.' });
  const images = (Array.isArray(b.images) ? b.images : []).slice(0, 20).map(String);
  if (!images.length || images.some((u) => !/^data:image\/(jpeg|png|webp);base64,/.test(u) || u.length > 300000)) return json(400, { error: 'Bad images.' });
  const lang = String(b.language || 'English').replace(/[^\p{L} -]/gu, '').slice(0, 30) || 'English';
  const ip = request.headers.get('cf-connecting-ip') || '?', now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 40) return json(429, { error: 'Too many descriptions this hour.' });
  list.push(now); hits.set(ip, list);
  const ask = `Describe this picture for someone who cannot see it, in ${lang}, in ONE sentence of at most 20 words: what it shows, plainly. No "image of", no "this picture shows". Answer with the sentence only.`;
  const alts = await Promise.all(images.map(async (url) => {
    try {
      const r = await env.AI.run(MODEL, { messages: [{ role: 'user', content: [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url } }] }], max_tokens: 80, temperature: 0.2 });
      const t = String(typeof r?.response === 'string' ? r.response : r?.choices?.[0]?.message?.content || '').trim().replace(/^["«\s]+|["»\s]+$/g, '');
      return t.slice(0, 200) || null;
    } catch { return null; }
  }));
  return json(200, { alts });
}
