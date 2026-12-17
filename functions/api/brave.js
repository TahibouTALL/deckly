// Cloudflare Pages Function: /api/brave (see api/_deckly-brave.mjs)
import { handleBrave } from '../../api/_deckly-brave.mjs';

export async function onRequestGet({ request }) { return handleBrave(request); }
