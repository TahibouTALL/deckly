// "Create with AI": a request in plain words becomes a presentation (or new slides in the open one).
// Where the AI runs:
//  - desktop app: the person's own API key, kept encrypted by the app (desktop/main.cjs), or a Deckly server they name;
//  - online / web: the site's own AI (api/ai.mjs, the owner's key on the server), or the person's own key kept in this browser.
// The slides are built by the same code as the Claude connector (connector.js runTool), so they look the same.
import { DOC_ACCEPT } from './docimport.js';
import { state, newDoc, saveDoc, commit, emit } from './store.js';
import { PHOTO_SOURCES, photoKeys, setPhotoKeys } from './webimages.js';
import { packs, ic } from './assets.js';
import { modal, closeModal, toast, isModalOpen } from './ui.js';
import { t as tr } from './i18n.js';
import { escapeHtml } from './sanitize.js';

const D = () => window.decklyDesktop?.ai || null;
const LS = 'deckly-ai';
const LANGS = [['', 'Same as my request'], ['French', 'Français'], ['English', 'English'], ['Spanish', 'Español'], ['Portuguese', 'Português'], ['German', 'Deutsch'], ['Arabic', 'العربية']];
const COUNTS = [0, 5, 8, 10, 12, 15];
let hooks = {}, core = null, kb = null, last = { prompt: '', slides: 0, language: '', style: '' };
let attached = null; // the document given to the AI: { name, kind, text, chars, truncated, parts }
const loadKb = () => (kb ||= import('./kb/knowledge.mjs'));
const loadCore = () => (core ||= import('./ai-core.mjs'));
const esc = (s) => escapeHtml(String(s ?? ''));

export function initAi(h) {
  hooks = h;
  document.addEventListener('deckly-ai', () => openAi());
  try { last = { ...last, ...JSON.parse(sessionStorage.getItem('deckly-ai-last') || '{}') }; } catch { /* */ }
}

// ---------- settings (web: this browser; desktop: the app) ----------
function webCfg() { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } }
function setWebCfg(c) { try { localStorage.setItem(LS, JSON.stringify(c)); } catch { /* private mode */ } }
let serverInfo;
async function siteAi() {
  if (serverInfo !== undefined) return serverInfo;
  try { const r = await fetch('api/ai', { cache: 'no-store' }); serverInfo = r.ok ? await r.json() : null; } catch { serverInfo = null; }
  if (serverInfo && !serverInfo.enabled) serverInfo = null;
  return serverInfo;
}
// what is set up now: {ready, mode, label, needsCode?}
async function status() {
  if (D()) {
    const i = await D().ai.info();
    if (i.mode === 'server') return { ready: !!i.serverUrl, mode: 'server', label: i.serverUrl.replace(/^https?:\/\//, '') };
    return { ready: i.hasKey || (i.provider === 'custom' && !!i.baseUrl), mode: 'own', label: `${(await loadCore()).PROVIDERS[i.provider]?.name || i.provider}${i.model ? ' · ' + i.model : ''}` };
  }
  const c = webCfg(), site = await siteAi();
  if (c.mode === 'own') return { ready: !!c.key, mode: 'own', label: `${(await loadCore()).PROVIDERS[c.provider || 'anthropic']?.name}${c.model ? ' · ' + c.model : ''}` };
  if (site) return { ready: !site.needsCode || !!c.code, mode: 'server', label: tr('Deckly AI'), needsCode: site.needsCode };
  return { ready: false, mode: 'own', label: '' };
}

export async function openAi(view) {
  import('./clip.js').then((m) => m.clipWarm()).catch(() => {}); // the photo checker loads while the member writes
  const st = await status();
  if (view === 'settings' || !st.ready) return settingsView(st);
  generateView(st);
}

// ---------- the request ----------
async function generateView(st) {
  const { STYLES } = await loadKb();
  const inEditor = !!state.doc && !document.querySelector('#editor').classList.contains('hidden');
  modal(`<h3>${ic('sparkles')} ${tr('Create with AI')}</h3>
    <p class="hint" style="margin-top:-4px">${tr('Describe your presentation: subject, audience, what it should achieve. The AI writes the slides; you polish them here.')}</p>
    <textarea id="aiPrompt" class="ai-input" rows="5" maxlength="6000" placeholder="${esc(tr('Example: a 10-minute talk for high-school students on renewable energy in Senegal, with figures and a call to action'))}">${esc(last.prompt)}</textarea>
    ${!D() && webCfg().mode !== 'own' && window.MediaRecorder ? `<div style="margin:6px 0 -2px"><button class="btn ghost sm" id="aiMic">${ic('mic')} ${tr('Dictate')}</button> <small class="hint" id="aiMicHint"></small></div>` : ''}
    <div class="ai-doc" id="aiDoc"></div>
    <input type="file" id="aiDocFile" accept="${DOC_ACCEPT}" hidden>
    <div class="ai-row"><span>${tr('Slides')}</span><div class="chips" id="aiCount">${COUNTS.map((n) => `<button class="chip ${n === (last.slides | 0) ? 'on' : ''}" data-n="${n}">${n ? n : tr('Auto')}</button>`).join('')}</div></div>
    <div class="ai-row"><span>${tr('Language')}</span><select id="aiLang" class="ai-select">${LANGS.map(([v, n]) => `<option value="${v}" ${v === last.language ? 'selected' : ''}>${tr(n)}</option>`).join('')}</select></div>
    <div class="ai-row ai-top"><span>${tr('Style')}</span><div class="chips" id="aiTheme"><button class="chip ${!last.style ? 'on' : ''}" data-t="" title="${esc(tr('The AI picks the style that suits the subject'))}">${ic('sparkles')} ${tr('Auto')}</button>${Object.entries(STYLES).map(([id, x]) => `<button class="chip ${last.style === id ? 'on' : ''}" data-t="${id}" title="${esc(tr(x.mood))}"><i class="ai-dot" style="background:${x.colors.bg};box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)"></i><i class="ai-dot" style="background:${x.colors.accent}"></i>${esc(tr(x.name))}</button>`).join('')}</div></div>
    ${inEditor ? `<div class="ai-row"><span>${tr('Where')}</span><div class="chips" id="aiWhere"><button class="chip on" data-w="new">${tr('New presentation')}</button><button class="chip" data-w="add">${tr('Add to “{t}”', { t: esc(state.doc.title).slice(0, 40) })}</button></div></div>` : ''}
    <div class="ai-foot">
      <button class="btn ghost sm" id="aiSettings" title="${tr('AI settings')}">${ic('settings')} ${esc(st.label || tr('AI settings'))}</button>
      <div style="display:flex;gap:8px"><button class="btn ghost" data-close>${tr('Cancel')}</button><button class="btn primary" id="aiGo">${ic('sparkles')} ${tr('Create')}</button></div>
    </div>`, { width: 640 });
  const card = document.querySelector('#modalCard');
  const pick = (id, attr) => card.querySelector(id)?.addEventListener('click', (e) => { const b = e.target.closest(`[${attr}]`); if (!b) return; card.querySelectorAll(`${id} .chip`).forEach((x) => x.classList.toggle('on', x === b)); });
  pick('#aiCount', 'data-n'); pick('#aiTheme', 'data-t'); pick('#aiWhere', 'data-w');
  card.querySelector('#aiSettings').onclick = () => settingsView(st);
  // dictation: the request said aloud, written by Whisper on the site's server (nothing is kept)
  const mic = card.querySelector('#aiMic');
  if (mic) {
    let rec = null, chunks = [];
    const hint = card.querySelector('#aiMicHint');
    mic.onclick = async () => {
      if (rec) { rec.stop(); return; }
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { hint.textContent = tr('The microphone is not allowed in this browser.'); return; }
      chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop()); rec = null;
        mic.innerHTML = ic('loader') + ' ' + tr('Writing what you said…'); mic.disabled = true; hint.textContent = '';
        try {
          const blob = new Blob(chunks, { type: chunks[0]?.type || 'audio/webm' });
          const lang = { French: 'fr', English: 'en', Spanish: 'es', Portuguese: 'pt', German: 'de', Italian: 'it', Arabic: 'ar' }[card.querySelector('#aiLang')?.value] || '';
          const r = await fetch('api/transcribe' + (lang ? '?lang=' + lang : ''), { method: 'POST', headers: { 'content-type': blob.type.split(';')[0], 'x-deckly-code': webCfg().code || '' }, body: blob });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.text) throw new Error(j.error || tr('Nothing was heard.'));
          const box = card.querySelector('#aiPrompt'); box.value = (box.value.trim() ? box.value.trim() + ' ' : '') + j.text; box.focus();
        } catch (e) { hint.textContent = String(e.message || e); }
        mic.disabled = false; mic.innerHTML = ic('mic') + ' ' + tr('Dictate');
      };
      rec.start(); mic.innerHTML = ic('mic-off') + ' ' + tr('Stop'); hint.textContent = tr('Speak: subject, audience, length… then click Stop.');
      setTimeout(() => rec?.state === 'recording' && rec.stop(), 180000);
    };
    document.addEventListener('modal-closed', () => rec?.state === 'recording' && rec.stop(), { once: true });
  }
  // the document: read here, only its text goes to the AI
  const docBox = card.querySelector('#aiDoc'), docIn = card.querySelector('#aiDocFile');
  const showDoc = (busy, err) => {
    // never create while the document is still being read: it would be left out without a word
    const goBtn = card.querySelector('#aiGo'); if (goBtn) { goBtn.disabled = !!busy; goBtn.title = busy ? tr('Reading the document…') : ''; }
    docBox.innerHTML = attached
      ? `<div class="ai-doc-chip">${ic('file-text')}<div><b>${esc(attached.name)}</b><small>${tr(attached.kind === 'pdf' ? '{n} pages' : attached.kind === 'pptx' ? '{n} slides' : '{n} parts', { n: attached.parts })} · ${tr('{n} words', { n: Math.round(attached.chars / 6).toLocaleString(document.documentElement.lang || undefined) })}${attached.truncated ? ' · ' + tr('only the beginning is used') : ''}</small></div><button class="btn ghost sm" id="aiDocDel" title="${esc(tr('Remove the document'))}">${ic('x')}</button></div>`
      : `<button class="btn ghost sm" id="aiDocAdd" ${busy ? 'disabled' : ''}>${ic(busy ? 'loader' : 'paperclip')} ${busy ? tr('Reading the document…') : tr('Add a document (PDF, Word, PowerPoint, text)')}</button>${err ? `<small class="ai-doc-err">${esc(err)}</small>` : ''}`;
    docBox.querySelector('#aiDocAdd')?.addEventListener('click', () => docIn.click());
    docBox.querySelector('#aiDocDel')?.addEventListener('click', () => { attached = null; showDoc(); });
  };
  const takeDoc = async (file) => {
    if (!file) return;
    showDoc(true);
    try { const { readDocument } = await import('./docimport.js'); attached = await readDocument(file, { onProgress: (i, n) => { const b = docBox.querySelector('#aiDocAdd'); if (b) b.lastChild.textContent = ' ' + tr('Reading a scanned page ({i} of {n})…', { i, n }); } }); showDoc(); if (!card.querySelector('#aiPrompt').value.trim()) card.querySelector('#aiPrompt').placeholder = tr('Optional: who is it for, how long, what to stress. Leave empty to turn the whole document into slides.'); }
    catch (e) { attached = null; showDoc(false, tr(String(e?.message || e))); }
  };
  docIn.onchange = () => { takeDoc(docIn.files[0]); docIn.value = ''; };
  card.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); card.classList.add('ai-drop'); } });
  card.addEventListener('dragleave', (e) => { if (e.target === card) card.classList.remove('ai-drop'); });
  card.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (!f) return; e.preventDefault(); card.classList.remove('ai-drop'); takeDoc(f); });
  showDoc();
  const go = () => {
    if (card.querySelector('#aiGo').disabled) return;
    const prompt = card.querySelector('#aiPrompt').value.trim();
    if (prompt.length < 3 && !attached) { card.querySelector('#aiPrompt').focus(); toast('Describe the presentation you want'); return; }
    last = { prompt, slides: +card.querySelector('#aiCount .on').dataset.n || 0, language: card.querySelector('#aiLang').value, style: card.querySelector('#aiTheme .on').dataset.t };
    try { sessionStorage.setItem('deckly-ai-last', JSON.stringify(last)); } catch { /* */ }
    run({ ...last, add: card.querySelector('#aiWhere .on')?.dataset.w === 'add', source: attached?.text || '', sourceName: attached?.name || '' });
  };
  card.querySelector('#aiGo').onclick = go;
  card.querySelector('#aiPrompt').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go(); });
  const ta = card.querySelector('#aiPrompt'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
}

// what the open presentation says, so new slides continue it
function outline(doc) {
  const plain = (h) => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent.replace(/\s+/g, ' ').trim(); };
  return doc.slides.map((s, i) => `${i + 1}. ${s.elements.filter((e) => e.type === 'text').map((e) => plain(e.html)).filter(Boolean).slice(0, 2).join(' — ').slice(0, 160)}`).join('\n');
}

let job = 0;
async function run(req) {
  const id = ++job, started = Date.now(), ctl = new AbortController();
  const target = req.add ? state.doc : null;
  modal(`<h3>${ic('sparkles')} ${tr('Create with AI')}</h3>
    <div class="ai-wait"><div class="spinner"></div><b>${tr('The AI is writing your slides…')}</b><small id="aiElapsed">${tr('Usually 20 to 60 seconds.')}</small></div>
    <ol id="aiJournal" class="ai-journal" hidden style="max-height:260px;overflow:auto;margin:10px 0;padding-left:18px;font-size:13px;line-height:1.45;text-align:left"></ol>
    <div style="text-align:right"><button class="btn ghost" id="aiStop">${tr('Cancel')}</button></div>`, { width: 460 });
  const tick = setInterval(() => { const el = document.querySelector('#aiElapsed'); if (el) el.textContent = tr('{s} s — usually 20 to 60 seconds.', { s: Math.round((Date.now() - started) / 1000) }); }, 1000);
  let cancelled = false;
  const stop = () => { cancelled = true; ctl.abort(); D()?.ai.cancel(id); };
  document.querySelector('#aiStop').onclick = () => { stop(); closeModal(); };
  const onClose = () => { if (id === job && !done) stop(); };
  let done = false;
  document.addEventListener('modal-closed', onClose, { once: true });
  const body = {
    prompt: req.prompt, slides: req.slides, language: req.language, style: req.style, source: req.source || '', sourceName: req.sourceName || '',
    continueFrom: target ? outline(target) : '', photoCategories: [...new Set(packs.photos.map((p) => p.cat))],
  };
  let res;
  try { res = await generate(body, ctl.signal, id); }
  catch (e) { res = { ok: false, error: String(e?.message || e), code: e?.code }; }
  done = true; clearInterval(tick); document.removeEventListener('modal-closed', onClose);
  if (cancelled || id !== job) return;
  if (!res.ok) return failView(res);
  try {
    const deck = res.deck;
    const { composeDeck } = await import('./kb/compose.js');
    // the site's own server can draw an illustration where no photo fits (not with a personal key, not offline)
    const illustrate = !D() && webCfg().mode !== 'own' ? async (prompt, signal) => {
      const r = await fetch('api/illustrate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, code: webCfg().code || '' }), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000) });
      return r.ok ? r.json() : null;
    } : null;
    if (target) {
      const out = await composeDeck({ ...deck, slides: deck.slides.filter((x, i) => !(i === 0 && x.role === 'cover')) }, { style: target.ai?.style || req.style || deck.style, w: target.w, h: target.h, brand: target.title, illustrate });
      const at = state.doc?.id === target.id ? state.slide + 1 : target.slides.length;
      target.slides.splice(at, 0, ...out.slides);
      if (state.doc?.id === target.id) { state.slide = at; commit(); emit('all'); } else await saveDoc(target);
      closeModal(); toast(tr('{n} slides added', { n: out.slides.length }));
    } else {
      const d = newDoc(1920, 1080, deck.title);
      const say = (t) => { const b = document.querySelector('.ai-wait b'); if (b) b.textContent = t; };
      // the designer (site's server with Claude): thinks about each slide from the human references, places it,
      // then looks at the result and corrects it; its reasoning is shown in the window
      const journal = [];
      const note = (t) => { journal.push(t); const ol = document.querySelector('#aiJournal'); if (ol) { ol.hidden = false; ol.insertAdjacentHTML('beforeend', `<li>${esc(t)}</li>`); ol.scrollTop = ol.scrollHeight; } };
      let designer = null, refs = null;
      if (illustrate) {
        say(tr('The AI is thinking about each slide…'));
        try { designer = await import('./designer.js'); refs = (await designer.thinkDesign(deck, { code: webCfg().code || '', note }))?.refs || null; }
        catch (e) { console.info('[Deckly designer] skipped:', e.message); }
      }
      if (refs) say(tr('Placing the slides…'));
      const out = await composeDeck(deck, { style: req.style || deck.style, w: d.w, h: d.h, brand: deck.title, illustrate, tint: !req.style });
      d.slides = out.slides; d.theme = out.theme;
      d.ai = { kb: out.kb, style: out.style, plan: deck.plan || null, prompt: req.prompt.slice(0, 500), source: req.sourceName || undefined, issues: out.report.length, engine: deck.engine || (deck.fallback ? 'open-fallback' : undefined), ticsFixed: deck.fixed || 0, tics: deck.tics || [] };
      if (out.report.length) console.info('[Deckly AI] layout check', out.report);
      // the site's own server: its reviewer (an open vision model) scores every slide and re-lays the weak ones (60 s at most)
      if (refs && Object.keys(refs).length) {
        say(tr('The AI is looking at each slide…'));
        const opts = { style: out.style, w: d.w, h: d.h, brand: deck.title, illustrate, tint: !req.style };
        const recompose = async (idx) => (await composeDeck({ ...deck, slides: idx.map((i) => deck.slides[i]) }, opts)).slides;
        const fixed = await Promise.race([
          designer.lookAndFix(d, deck, refs, recompose, { code: webCfg().code || '', note }).catch((e) => { console.info('[Deckly designer] look skipped:', e.message); return []; }),
          new Promise((r) => setTimeout(() => r([]), 150000)),
        ]);
        d.ai.designer = { refs, fixed, journal };
      }
      if (illustrate) {
        const { polishDeck } = await import('./judge.js');
        const j = await Promise.race([
          polishDeck(d, deck, { style: out.style, w: d.w, h: d.h, brand: deck.title, tint: !req.style }, { code: webCfg().code || '', onStep: (s) => say(s === 'review' ? tr('Reviewing each slide…') : tr('Improving the weakest slides…')) }),
          new Promise((r) => setTimeout(() => r(null), 60000)),
        ]).catch(() => null);
        if (j) { d.ai.judge = { design: j.design, content: j.content, fixed: j.fixed.length }; console.info('[Deckly judge]', j); }
        // descriptions of the photos (alt text), in the deck's language: 20 s at most
        const { describeImages } = await import('./judge.js');
        say(tr('Describing the photos…'));
        const { guessLanguage } = await loadCore();
        const language = req.language || guessLanguage(d.slides.flatMap((s) => s.elements.filter((e) => e.type === 'text').map((e) => String(e.html || '').replace(/<[^>]+>/g, ' '))).join(' ')) || 'English';
        await Promise.race([describeImages(d, { language, code: webCfg().code || '' }), new Promise((r) => setTimeout(r, 20000))]).catch(() => {});
      }
      await saveDoc(d);
      hooks.openDoc?.(d);
      closeModal(); toast(tr('Presentation created: {n} slides — check the facts before presenting', { n: d.slides.length }));
    }
  } catch (e) { failView({ error: String(e?.message || e) }); }
}

async function generate(body, signal, id) {
  if (D()) return D().ai.generate(id, body);
  const c = webCfg();
  if (c.mode === 'own') {
    const { generateDeck } = await loadCore();
    try { return { ok: true, deck: await generateDeck({ provider: c.provider || 'anthropic', key: c.key, model: c.model }, body, { signal, browser: true }) }; }
    catch (e) { return { ok: false, error: e.message, code: e.code }; }
  }
  const r = await fetch('api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, code: c.code || '' }), signal });
  const j = await r.json().catch(() => ({}));
  return r.ok && j.deck ? { ok: true, deck: j.deck } : { ok: false, error: j.error || tr('Server error {n}', { n: r.status }), code: j.code };
}

function failView(res) {
  const hintFor = { key: 'Check the API key in the AI settings.', access: 'Check the access code in the AI settings.', model: 'Choose another model in the AI settings (Test lists the ones your key can use).', quota: 'Wait a little, or check the credit of your AI account.', format: 'Try again: the AI sometimes answers badly. Asking for fewer slides helps.', timeout: 'Try again, or ask for fewer slides.', network: 'Check the internet connection.', config: 'Open the AI settings.' };
  modal(`<h3>${ic('triangle-alert')} ${tr('The AI could not create the slides')}</h3>
    <p class="ai-err">${esc(tr(res.error || 'Unknown error'))}</p>
    ${hintFor[res.code] ? `<p class="hint">${tr(hintFor[res.code])}</p>` : ''}
    <div class="ai-foot"><button class="btn ghost sm" id="aiFixSettings">${ic('settings')} ${tr('AI settings')}</button>
    <div style="display:flex;gap:8px"><button class="btn ghost" data-close>${tr('Close')}</button><button class="btn primary" id="aiRetry">${ic('refresh-cw')} ${tr('Try again')}</button></div></div>`, { width: 520 });
  document.querySelector('#aiRetry').onclick = () => openAi();
  document.querySelector('#aiFixSettings').onclick = () => openAi('settings');
}

// ---------- settings window ----------
async function settingsView() {
  const { PROVIDERS, pickModel, listModels } = await loadCore();
  const desk = !!D();
  const saved = desk ? await D().ai.info() : webCfg();
  const site = desk ? null : await siteAi();
  let mode = saved.mode || (site ? 'server' : 'own');
  if (!desk && mode === 'server' && !site) mode = 'own';
  const provs = Object.entries(PROVIDERS).filter(([, p]) => desk || p.web);
  const draw = () => {
    const prov = card().querySelector('#aiProv')?.value || saved.provider || 'anthropic';
    card().querySelector('#aiOwn').classList.toggle('hidden', mode !== 'own');
    card().querySelector('#aiServer').classList.toggle('hidden', mode !== 'server');
    card().querySelector('#aiBaseRow')?.classList.toggle('hidden', prov !== 'custom');
    card().querySelectorAll('#aiMode .chip').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
    const k = card().querySelector('#aiKey'); if (k) k.placeholder = saved.hasKey && prov === saved.provider ? tr('Saved key ending in {k} — leave empty to keep it', { k: saved.keyTail }) : PROVIDERS[prov]?.keyHint || tr('Your API key');
  };
  const card = () => document.querySelector('#modalCard');
  const keyNote = desk ? tr('Your key stays on this computer, encrypted by Windows. Deckly sends it only to the provider you chose.') : tr('Your key stays in this browser, on this computer only. It is sent straight to the provider you chose, never to Deckly. Do not use this on a shared computer.');
  modal(`<h3>${ic('settings')} ${tr('AI settings')}</h3>
    <div class="ai-row"><span>${tr('AI')}</span><div class="chips" id="aiMode">
      ${desk ? `<button class="chip" data-m="own">${tr('My own API key')}</button><button class="chip" data-m="server">${tr('A Deckly server')}</button>`
        : `${site ? `<button class="chip" data-m="server">${tr('Deckly AI')}</button>` : ''}<button class="chip" data-m="own">${tr('My own API key')}</button>`}</div></div>
    <div id="aiServer" class="hidden">
      ${desk ? `<label class="ai-field"><span>${tr('Server address')}</span><input id="aiServerUrl" class="ai-text" placeholder="https://deckly.example.com" value="${esc(saved.serverUrl)}"></label>` : `<p class="hint">${tr('This site’s own AI ({p}). Nothing to set up.', { p: esc(site?.provider || '') })}</p>`}
      ${desk || site?.needsCode ? `<label class="ai-field"><span>${tr('Access code')}</span><input id="aiCode" type="password" class="ai-text" autocomplete="off" placeholder="${saved.hasCode || saved.code ? tr('Saved — leave empty to keep it') : tr('Given by the site owner')}"></label>` : ''}
    </div>
    <div id="aiOwn" class="hidden">
      <label class="ai-field"><span>${tr('Provider')}</span><select id="aiProv" class="ai-select">${provs.map(([k, p]) => `<option value="${k}" ${k === (saved.provider || 'anthropic') ? 'selected' : ''}>${esc(tr(p.name))}</option>`).join('')}</select></label>
      <label class="ai-field hidden" id="aiBaseRow"><span>${tr('API address')}</span><input id="aiBase" class="ai-text" placeholder="https://api.mistral.ai/v1" value="${esc(saved.baseUrl)}"></label>
      <label class="ai-field"><span>${tr('API key')}</span><input id="aiKey" type="password" class="ai-text" autocomplete="off" spellcheck="false"></label>
      <label class="ai-field"><span>${tr('Model')}</span><input id="aiModel" class="ai-text" list="aiModels" placeholder="${esc(PROVIDERS[saved.provider || 'anthropic']?.model || tr('Click Test to list the models'))}" value="${esc(saved.model)}"><datalist id="aiModels"></datalist></label>
      <p class="hint">${ic('shield-check')} ${keyNote}</p>
    </div>
    <details class="ai-photos"><summary>${ic('image')} ${tr('Photo sources')}</summary>
      <p class="hint">${tr('The AI always searches Openverse and Wikimedia Commons (free licences, no key). Add a free key to also search these photo libraries:')}</p>
      ${PHOTO_SOURCES.filter((x) => x.key).map((x) => `<label class="ai-field"><span>${x.name}</span><input data-pk="${x.id}" type="password" class="ai-text" autocomplete="off" spellcheck="false" placeholder="${photoKeys()[x.id] ? tr('Saved — leave empty to keep it') : tr('Free key')}"></label><p class="hint"><a href="${x.signup}" target="_blank" rel="noopener">${tr('Get a free key')} ↗</a>${x.rights === false ? ` · ${tr('Images from the whole web: their rights are not checked (credit marked so).')}` : ''}</p>`).join('')}
    </details>
    <p class="ai-msg" id="aiMsg"></p>
    <div class="ai-foot"><button class="btn ghost sm" id="aiTest">${ic('plug-zap')} ${tr('Test')}</button>
      <div style="display:flex;gap:8px"><button class="btn ghost" data-close>${tr('Cancel')}</button><button class="btn primary" id="aiSave">${ic('check')} ${tr('Save')}</button></div></div>`, { width: 600 });
  draw();
  const msg = (t, ok) => { const m = card().querySelector('#aiMsg'); m.textContent = t; m.className = 'ai-msg ' + (ok ? 'ok' : t ? 'bad' : ''); };
  card().querySelector('#aiMode').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; draw(); msg(''); } };
  card().querySelector('#aiProv').onchange = () => { const p = card().querySelector('#aiProv').value; card().querySelector('#aiModel').value = p === saved.provider ? saved.model || '' : ''; card().querySelector('#aiModel').placeholder = PROVIDERS[p]?.model || tr('Click Test to list the models'); card().querySelector('#aiModels').innerHTML = ''; draw(); msg(''); };
  const form = () => {
    const v = (id) => card().querySelector(id)?.value.trim() ?? '';
    return { mode, provider: v('#aiProv') || 'anthropic', model: v('#aiModel'), baseUrl: v('#aiBase'), serverUrl: v('#aiServerUrl'), key: v('#aiKey'), code: v('#aiCode') };
  };
  card().querySelector('#aiTest').onclick = async () => {
    const f = form(); msg(tr('Testing…'), true);
    let r;
    try {
      if (desk) r = await D().ai.test({ ...f, key: f.key || undefined });
      else if (mode === 'server') r = { ok: !!site, error: site ? null : 'The AI is not set up on this site.' };
      else { const key = f.key || (f.provider === saved.provider ? saved.key : ''); const models = await listModels({ ...f, key }, { browser: true }); r = { ok: true, models, picked: pickModel(f.provider, models, f.model) }; }
    } catch (e) { r = { ok: false, error: e.message }; }
    if (!r.ok) return msg(tr(r.error || 'Failed'), false);
    if (r.models) {
      card().querySelector('#aiModels').innerHTML = r.models.map((m) => `<option value="${esc(m)}">`).join('');
      if (r.picked && (!f.model || !r.models.includes(f.model))) card().querySelector('#aiModel').value = r.picked;
      msg(r.models.length ? tr('It works: {n} models available. Model chosen: {m}', { n: r.models.length, m: card().querySelector('#aiModel').value || '—' }) : tr('It works.'), true);
    } else msg(tr('It works.'), true);
  };
  card().querySelector('#aiSave').onclick = async () => {
    const f = form();
    const pk = photoKeys(); card().querySelectorAll('[data-pk]').forEach((i) => { if (i.value.trim()) pk[i.dataset.pk] = i.value.trim(); }); setPhotoKeys(pk);
    if (desk) {
      const patch = { mode: f.mode, provider: f.provider, model: f.model, baseUrl: f.baseUrl, serverUrl: f.serverUrl };
      if (f.key) patch.key = f.key; if (f.code) patch.code = f.code;
      if (f.provider !== saved.provider && !f.key && f.mode === 'own' && f.provider !== 'custom') patch.key = '';
      const r = await D().ai.save(patch);
      if (!r.ok) return msg(tr('Check the address (it must start with https://).'), false);
      const st = await status();
      if (!st.ready) return msg(tr(f.mode === 'own' ? 'Add your API key first.' : 'Add the server address first.'), false);
    } else {
      const c = { ...webCfg(), mode: f.mode, provider: f.provider, model: f.model };
      if (f.key) c.key = f.key; else if (f.provider !== saved.provider) delete c.key;
      if (f.code) c.code = f.code;
      if (f.mode === 'own' && !c.key) return msg(tr('Add your API key first.'), false);
      if (f.mode === 'server' && site?.needsCode && !c.code) return msg(tr('Type the access code first.'), false);
      setWebCfg(c);
    }
    toast('AI settings saved');
    generateView(await status());
  };
}

export const aiReadyHint = () => isModalOpen();
