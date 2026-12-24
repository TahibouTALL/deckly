// Cloudflare Pages Function: /api/ai (same code as the Vercel function; settings in the Pages project's variables)
import { handleAi, setEnv } from '../../api/_deckly-ai.mjs';

const ipOf = (req) => req.headers.get('cf-connecting-ip') || '?';
const out = ({ status, body }) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequestGet({ request, env }) { setEnv(env); return out(await handleAi('GET', null, ipOf(request))); }
export async function onRequestPost({ request, env }) {
  setEnv(env);
  let body = null;
  try { const text = await request.text(); if (text.length > 6e6) return out({ status: 413, body: { error: 'Request too large' } }); /* the designer sends the rendered slides */ body = JSON.parse(text); } catch { /* bad JSON */ }
  return out(await handleAi('POST', body, ipOf(request)));
}
