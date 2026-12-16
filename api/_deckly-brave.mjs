// Brave image search, relayed: Brave answers no browser call (no CORS) and the images it finds sit on any site,
// most of which refuse a browser download too. Same code for Cloudflare (functions/api/brave.js), Vercel
// (api/brave.mjs) and the local server (server.js).
//   GET /api/brave?q=words&n=12   header x-brave-key: the member's own key (never stored here)
//   GET /api/brave?img=https://...  the image itself (jpeg / png / webp, 15 MB at most)
// Brave's results are images found on the web: their rights are NOT checked. Deckly marks them so in the credit.

const MAX = 15e6;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function handleBrave(request) {
  const u = new URL(request.url);
  const key = request.headers.get('x-brave-key') || '';
  if (!/^[\w-]{16,100}$/.test(key)) return json(401, { error: 'Brave key missing' });

  const img = u.searchParams.get('img');
  if (img) {
    let t; try { t = new URL(img); } catch { return json(400, { error: 'Bad URL' }); }
    if (t.protocol !== 'https:' || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(t.hostname)) return json(400, { error: 'Bad URL' });
    const r = await fetch(t.href, { headers: { 'user-agent': 'DecklyImageFetch/1.0 (+https://deckly-9dx.pages.dev; presentation editor)', accept: 'image/*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) }).catch(() => null);
    const type = r?.headers.get('content-type') || '';
    if (!r || !r.ok || !/^image\/(jpeg|png|webp)/.test(type)) return json(502, { error: 'Not an image' });
    if (+r.headers.get('content-length') > MAX) return json(413, { error: 'Too large' });
    const buf = await r.arrayBuffer();
    if (buf.byteLength > MAX) return json(413, { error: 'Too large' });
    return new Response(buf, { status: 200, headers: { 'content-type': type, 'cache-control': 'private, max-age=3600' } });
  }

  const q = String(u.searchParams.get('q') || '').trim().slice(0, 200);
  const n = Math.min(50, Math.max(1, +u.searchParams.get('n') || 12));
  if (!q) return json(400, { error: 'No query' });
  const r = await fetch(`https://api.search.brave.com/res/v1/images/search?q=${encodeURIComponent(q)}&count=${n}&safesearch=strict`,
    { headers: { accept: 'application/json', 'x-subscription-token': key }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r) return json(502, { error: 'Brave unreachable' });
  if (!r.ok) return json(r.status === 401 || r.status === 403 ? 401 : 502, { error: 'Brave error ' + r.status });
  const d = await r.json().catch(() => ({}));
  const out = (d.results || []).map((x) => {
    const p = x.properties || {}, th = x.thumbnail || {};
    if (!p.url || !th.src) return null;
    return { title: x.title || '', page: x.url || '', host: x.meta_url?.hostname || x.source || '', src: p.url, thumb: th.src,
      w: p.width || 0, h: p.height || 0, tw: th.width || 0, th: th.height || 0 };
  }).filter(Boolean);
  return json(200, { results: out });
}
