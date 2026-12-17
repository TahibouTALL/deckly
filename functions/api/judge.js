// Cloudflare Pages Function: /api/judge — an open vision model (Mistral Small 3.1, Apache-2.0, Workers AI) looks at
// each rendered slide and scores it like a reviewer: design and content from 1 to 5, plus the problems it sees.
// The idea comes from PPTEval (PPTAgent, MIT); the rubric below is Deckly's own. Same access code as /api/ai.
const MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct';
const PROBLEMS = ['overlap', 'cut text', 'unreadable', 'crowded', 'empty', 'off-topic image', 'clashing colours'];
const RUBRIC = `You review one slide of a presentation, as a senior designer would. Look at the picture and answer with JSON only:
{"design": 1-5, "content": 1-5, "problems": [...]}
design: 5 = clean, balanced, readable, professional; 3 = acceptable; 1 = broken (text over text, text cut off or running out of its box, unreadable contrast).
content: 5 = one clear message, right amount of text; 3 = acceptable; 1 = empty or a wall of text.
problems: only those you clearly see, from this list: ${PROBLEMS.join(', ')}. An empty list is fine.`;
const hits = new Map();
const json = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

function parse(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]);
    const n = (v) => Math.max(1, Math.min(5, Math.round(+v) || 3));
    return { design: n(o.design), content: n(o.content), problems: (Array.isArray(o.problems) ? o.problems : []).map((p) => String(p).toLowerCase()).filter((p) => PROBLEMS.includes(p)) };
  } catch { return null; }
}

export async function onRequestPost({ request, env }) {
  if (!env.AI?.run) return json(503, { error: 'The judge is not set up on this server.' });
  let b = {}; try { b = await request.json(); } catch { /* bad JSON */ }
  const code = String(env.DECKLY_ACCESS_CODE || '').trim();
  if (code && String(b.code || '') !== code) return json(401, { error: 'Wrong or missing access code.' });
  const images = (Array.isArray(b.images) ? b.images : []).slice(0, 30).map(String);
  if (!images.length || images.some((u) => !/^data:image\/(jpeg|png);base64,/.test(u) || u.length > 400000)) return json(400, { error: 'Bad images.' });
  const ip = request.headers.get('cf-connecting-ip') || '?', now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 40) return json(429, { error: 'Too many reviews this hour.' });
  list.push(now); hits.set(ip, list);
  const scores = await Promise.all(images.map(async (url) => {
    try {
      const r = await env.AI.run(MODEL, { messages: [{ role: 'user', content: [{ type: 'text', text: RUBRIC }, { type: 'image_url', image_url: { url } }] }], max_tokens: 200, temperature: 0 });
      return parse(typeof r?.response === 'string' ? r.response : JSON.stringify(r?.response || r?.choices?.[0]?.message?.content || ''));
    } catch { return null; }
  }));
  return json(200, { scores, model: MODEL });
}
