// Reading a document for "Create with AI": PDF, Word (.docx), PowerPoint (.pptx), text, Markdown, CSV.
// Everything is read here, in the browser or the app: the file itself is never uploaded, only its text goes to the AI.
// readDocument(file) -> { name, kind, text, chars, truncated, parts }  (parts = pages or slides)

export const DOC_ACCEPT = '.pdf,.docx,.pptx,.txt,.md,.markdown,.csv,.rtf';
export const DOC_LIMIT = 60000; // characters sent to the AI (about 15,000 words)

const clean = (s) => String(s || '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
const kids = (node, name) => [...node.getElementsByTagNameNS('*', name)];

// scanned pages (pictures of text): read by Tesseract (Apache-2.0) in this browser, French + English, 20 pages at most
let ocrWorker = null;
async function ocr(canvas) {
  if (!ocrWorker) {
    const T = (await import('../vendor/tesseract/tesseract.esm.min.js')).default;
    const base = new URL('../vendor/tesseract/', import.meta.url).href;
    ocrWorker = await T.createWorker(['fra', 'eng'], 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang', gzip: true, cacheMethod: 'none' });
  }
  return (await ocrWorker.recognize(canvas)).data.text || '';
}
async function pageOcr(page) {
  const vp = page.getViewport({ scale: 2 });
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(vp.width), height: Math.round(vp.height) });
  await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
  return ocr(cv);
}

async function pdfText(buf, onProgress) {
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  const pages = []; let scanned = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    let line = '', out = '', lastY = null;
    for (const it of tc.items) {
      const y = it.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) { out += line.trim() + '\n'; line = ''; }
      line += it.str + (it.hasEOL ? '\n' : ''); lastY = y;
    }
    out += line;
    if (clean(out).length < 40 && scanned < 20) { scanned++; onProgress?.(i, pdf.numPages); try { out = await pageOcr(page); } catch (e) { console.warn('OCR', e); } }
    pages.push(clean(out));
    if (pages.join('').length > DOC_LIMIT * 1.5) break;
  }
  if (ocrWorker) { await ocrWorker.terminate(); ocrWorker = null; }
  return { parts: pages.length, ocr: scanned, text: pages.map((p, i) => `--- Page ${i + 1} ---\n${p}`).join('\n\n') };
}

async function docxText(buf) {
  const zip = await JSZip.loadAsync(buf);
  const f = zip.file('word/document.xml');
  if (!f) throw new Error('This Word file has no text.');
  const doc = xml(await f.async('string'));
  const out = [];
  for (const p of kids(doc, 'p')) {
    if (p.parentNode && p.parentNode.localName === 'tc' && p !== kids(p.parentNode, 'p')[0]) continue;
    const style = kids(p, 'pStyle')[0]?.getAttribute('w:val') || '';
    const cell = p.parentNode?.localName === 'tc';
    const t = kids(p, 't').map((x) => x.textContent).join('');
    if (cell) { const row = p.parentNode.parentNode; if (row && !row._done) { row._done = true; out.push('| ' + kids(row, 'tc').map((c) => kids(c, 't').map((x) => x.textContent).join('')).join(' | ') + ' |'); } continue; }
    if (!t.trim()) continue;
    const lvl = /heading\s*(\d)|titre\s*(\d)/i.exec(style);
    out.push(lvl ? '#'.repeat(+(lvl[1] || lvl[2]) || 1) + ' ' + t : /^title$|^titre$/i.test(style) ? '# ' + t : kids(p, 'numPr').length || /list/i.test(style) ? '- ' + t : t);
  }
  return { parts: 1, text: clean(out.join('\n')) };
}

async function pptxText(buf) {
  const zip = await JSZip.loadAsync(buf);
  const num = (n) => +(/(\d+)\.xml$/.exec(n)?.[1] || 0);
  const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
  const out = [];
  for (const n of slides) {
    const doc = xml(await zip.file(n).async('string'));
    const paras = kids(doc, 'p').map((p) => kids(p, 't').map((x) => x.textContent).join('')).filter((t) => t.trim());
    const notesF = zip.file(`ppt/notesSlides/notesSlide${num(n)}.xml`);
    let notes = '';
    if (notesF) notes = kids(xml(await notesF.async('string')), 't').map((x) => x.textContent).join(' ').replace(/^\s*\d+\s*$/, '').trim();
    out.push(`--- Slide ${num(n)} ---\n${paras.join('\n')}${notes ? `\nNotes: ${notes}` : ''}`);
  }
  return { parts: slides.length, text: clean(out.join('\n\n')) };
}

const rtfText = (s) => s.replace(/\\par[d]?/g, '\n').replace(/\{\\\*[^}]*\}/g, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');

export async function readDocument(file, { onProgress } = {}) {
  const name = file.name || 'document';
  const ext = (/\.([a-z0-9]+)$/i.exec(name)?.[1] || '').toLowerCase();
  const buf = await file.arrayBuffer();
  let r;
  if (ext === 'pdf') r = await pdfText(buf, onProgress);
  else if (ext === 'docx') r = await docxText(buf);
  else if (ext === 'pptx') r = await pptxText(buf);
  else if (['txt', 'md', 'markdown', 'csv', 'rtf'].includes(ext)) { const t = new TextDecoder().decode(buf); r = { parts: 1, text: clean(ext === 'rtf' ? rtfText(t) : t) }; }
  else throw new Error('This file type cannot be read. Use PDF, Word (.docx), PowerPoint (.pptx) or text.');
  if (!r.text || r.text.replace(/--- (Page|Slide) \d+ ---/g, '').trim().length < 20) throw new Error(ext === 'pdf' ? 'No text found in this PDF (it may be scanned pictures).' : 'No text found in this document.');
  const truncated = r.text.length > DOC_LIMIT;
  const text = truncated ? r.text.slice(0, DOC_LIMIT) : r.text;
  return { name, kind: ext, text, chars: r.text.length, truncated, parts: r.parts, ocr: r.ocr || 0 };
}
