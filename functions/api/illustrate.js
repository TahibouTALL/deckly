// Cloudflare Pages Function: /api/illustrate — an illustration drawn by FLUX.1 [schnell] (Black Forest Labs,
// Apache-2.0) on Workers AI, when no photo of the web shows a slide's subject. Same access code as /api/ai.
const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const hits = new Map();
const json = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  if (!env.AI?.run) return json(503, { error: 'Illustrations are not set up on this server.' });
  let b = {}; try { b = await request.json(); } catch { /* bad JSON */ }
  const code = String(env.DECKLY_ACCESS_CODE || '').trim();
  if (code && String(b.code || '') !== code) return json(401, { error: 'Wrong or missing access code.' });
  const subject = String(b.prompt || '').replace(/[^\p{L}\p{N} ,.'-]/gu, ' ').trim().slice(0, 160);
  if (subject.length < 3) return json(400, { error: 'No subject.' });
  // per visitor: 30 an hour (an illustration only fills a slot no photo could)
  const ip = request.headers.get('cf-connecting-ip') || '?', now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 60) return json(429, { error: 'Too many illustrations this hour.' });
  list.push(now); hits.set(ip, list);
  // a realistic photograph by default (the slide's picture); "drawing" on request
  const prompt = b.kind === 'drawing'
    ? `${subject}. Editorial illustration for a presentation slide, clean flat colours, soft light, simple composition, no text, no letters, no logos, fully clothed people, family friendly`
    : `${subject}. Realistic documentary photograph, natural light, 35 mm lens, authentic everyday scene, rich but natural colours, sharp subject, no text, no letters, no logos, no watermark, fully clothed people, family friendly`;
  try {
    const r = await env.AI.run(MODEL, { prompt, steps: 4 });
    if (!r?.image) return json(502, { error: 'No image.' });
    return json(200, { image: 'data:image/jpeg;base64,' + r.image, credit: b.kind === 'drawing' ? 'AI illustration · FLUX.1 schnell' : 'AI image · FLUX.1 schnell' });
  } catch (e) { return json(502, { error: 'Illustration failed: ' + (e?.message || e) }); }
}
