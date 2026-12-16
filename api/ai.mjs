// Vercel function: /api/ai (see api/_deckly-ai.mjs for the settings)
import { handleAi } from './_deckly-ai.mjs';

export const config = { maxDuration: 300 };
const ipOf = (req) => (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || '?').split(',')[0].trim();
const out = ({ status, body }) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function GET(req) { return out(await handleAi('GET', null, ipOf(req))); }
export async function POST(req) {
  let body = null;
  try { const text = await req.text(); if (text.length > 64e3) return out({ status: 413, body: { error: 'Request too large' } }); body = JSON.parse(text); } catch { /* bad JSON */ }
  return out(await handleAi('POST', body, ipOf(req)));
}
