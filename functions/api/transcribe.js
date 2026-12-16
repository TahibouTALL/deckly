// Cloudflare Pages Function: /api/transcribe — a request said aloud becomes text, by Whisper large-v3-turbo (OpenAI, MIT)
// on Workers AI. The page sends the recording (webm / ogg / mp4 / wav, 8 MB at most); nothing is kept.
const MODEL = '@cf/openai/whisper-large-v3-turbo';
const hits = new Map();
const json = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  if (!env.AI?.run) return json(503, { error: 'Dictation is not set up on this server.' });
  const code = String(env.DECKLY_ACCESS_CODE || '').trim();
  if (code && (request.headers.get('x-deckly-code') || '') !== code) return json(401, { error: 'Wrong or missing access code.' });
  const type = request.headers.get('content-type') || '';
  if (!/^audio\//.test(type)) return json(415, { error: 'Send an audio recording.' });
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.length < 1000 || buf.length > 8e6) return json(413, { error: 'The recording is empty or too long.' });
  const ip = request.headers.get('cf-connecting-ip') || '?', now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 30) return json(429, { error: 'Too many recordings this hour.' });
  list.push(now); hits.set(ip, list);
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const lang = String(new URL(request.url).searchParams.get('lang') || '').slice(0, 5);
  try {
    const r = await env.AI.run(MODEL, { audio: btoa(bin), vad_filter: true, ...(lang ? { language: lang } : {}) });
    return json(200, { text: String(r?.text || '').trim(), language: r?.transcription_info?.language || null });
  } catch (e) { return json(502, { error: 'Dictation failed: ' + (e?.message || e) }); }
}
