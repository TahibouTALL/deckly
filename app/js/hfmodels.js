// Open models from Hugging Face, run on this computer with transformers.js (Apache-2.0); each one is downloaded the
// first time it is used, then kept in the browser's cache. Licences: see app/vendor/transformers/MODELS.txt.
//   MODNet (Xenova/modnet, Apache-2.0, 7 MB): cuts a person out of a photo, hair included (U²-Net does objects)
//   Swin2SR x2 (Xenova/swin2SR-lightweight-x2-64, Apache-2.0, 7 MB): doubles the size of a small photo
let T = null;
async function lib() {
  if (T) return T;
  T = await import('../vendor/transformers/transformers.mjs');
  T.env.allowLocalModels = false; T.env.useBrowserCache = true;
  T.env.backends.onnx.wasm.wasmPaths = new URL('../vendor/transformers/', import.meta.url).href;
  T.env.backends.onnx.wasm.numThreads = 1;
  return T;
}
const pipes = {};
async function pipe(task, model) {
  const t = await lib();
  pipes[model] ||= t.pipeline(task, model, { dtype: 'q8', device: 'wasm' }).catch((e) => { delete pipes[model]; throw e; });
  return pipes[model];
}
function toDataUrl(raw) {
  let c = raw.toCanvas();
  if (!c.toDataURL) { const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); c = d; }
  return c.toDataURL('image/png');
}

// a person cut out, or null when the picture is not a portrait (the mask is then blurry or almost empty / full)
export async function cutPerson(src) {
  const t = await lib(), img = await t.RawImage.fromURL(src);
  const out = await (await pipe('background-removal', 'Xenova/modnet'))(img);
  const raw = Array.isArray(out) ? out[0] : out;
  if (raw.channels !== 4) return null;
  let on = 0, sure = 0; const n = raw.width * raw.height;
  for (let i = 3; i < raw.data.length; i += 4) { const a = raw.data[i]; if (a > 128) on++; if (a < 25 || a > 230) sure++; }
  const cover = on / n, crisp = sure / n;
  if (cover < 0.04 || cover > 0.9 || crisp < 0.85) return null;
  return toDataUrl(raw);
}

// the photo at twice its size; only for small photos (it takes about 20 s for 300 x 220 on one processor core)
export const UPSCALE_MAX = 480;
export async function upscale2x(src) {
  const t = await lib(); let img = await t.RawImage.fromURL(src);
  if (Math.max(img.width, img.height) > UPSCALE_MAX) throw new Error('too big');
  const out = await (await pipe('image-to-image', 'Xenova/swin2SR-lightweight-x2-64'))(img);
  return toDataUrl(out);
}
export async function imageSize(src) { const i = new Image(); i.src = src; await i.decode().catch(() => {}); return [i.naturalWidth, i.naturalHeight]; }

// how much two cut-outs agree (intersection over union of their opaque parts, at 96 x 96)
export async function sameShape(a, b) {
  const mask = async (src) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }); const x = c.getContext('2d');
    x.drawImage(i, 0, 0, 96, 96); const d = x.getImageData(0, 0, 96, 96).data;
    const m = new Uint8Array(96 * 96); for (let k = 0; k < m.length; k++) m[k] = d[k * 4 + 3] > 128 ? 1 : 0; return m;
  };
  const [p, q] = await Promise.all([mask(a), mask(b)]);
  let and = 0, or = 0; for (let k = 0; k < p.length; k++) { and += p[k] & q[k]; or += p[k] | q[k]; }
  return or ? and / or : 0;
}
