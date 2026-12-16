// Vercel function: /api/brave (see api/_deckly-brave.mjs)
import { handleBrave } from './_deckly-brave.mjs';

export async function GET(req) { return handleBrave(req); }
