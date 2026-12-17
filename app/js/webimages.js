// Free photos from several sources on the web, for the photo panel and for the AI.
// Always on (no key): Openverse (800 M+ openly licensed images: Flickr, Wikimedia, museums, NASA...) and
// Wikimedia Commons. With the member's own free key: Pexels, Unsplash, Pixabay (Settings -> AI -> Photo sources).
// Only licences that allow commercial use are kept (CC0, public domain, CC BY, and the Pexels / Unsplash / Pixabay
// licences); every photo keeps its credit, shown in Credits. Safe search is on wherever the source has one.
const KEYS = 'deckly-photo-keys';
export const photoKeys = () => { try { return JSON.parse(localStorage.getItem(KEYS) || '{}'); } catch { return {}; } };
export const setPhotoKeys = (k) => { try { localStorage.setItem(KEYS, JSON.stringify(k || {})); } catch { /* blocked */ } };
export const PHOTO_SOURCES = [
  { id: 'openverse', name: 'Openverse', key: false },
  { id: 'wikimedia', name: 'Wikimedia Commons', key: false },
  { id: 'pexels', name: 'Pexels', key: true, signup: 'https://www.pexels.com/api/' },
  { id: 'unsplash', name: 'Unsplash', key: true, signup: 'https://unsplash.com/developers' },
  { id: 'pixabay', name: 'Pixabay', key: true, signup: 'https://pixabay.com/api/docs/' },
  // images found anywhere on the web: their rights are not checked (the credit says so)
  { id: 'brave', name: 'Brave Images', key: true, signup: 'https://api-dashboard.search.brave.com/', rights: false },
];
const getJson = async (url, headers, signal) => { const r = await fetch(url, { headers, signal }); if (!r.ok) throw new Error(r.status); return r.json(); };
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').trim().slice(0, 60);

const SRC = {
  // through Deckly's own relay (/api/brave): Brave answers no browser call, and the images' sites rarely do
  async brave(q, n, signal, key) {
    const r = await fetch(`/api/brave?q=${encodeURIComponent(q)}&n=${n}`, { headers: { 'x-brave-key': key }, signal });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    return (d.results || []).map((p) => {
      const k = p.tw ? p.th / p.tw : 0.66, w = p.w || 1600, h = p.h || Math.round(w * k);
      return { source: 'brave', hay: p.title, thumb: p.thumb, src: `/api/brave?img=${encodeURIComponent(p.src)}`, headers: { 'x-brave-key': key }, w, h, page: p.page, credit: `${strip(p.host) || 'Web'} · rights not checked` };
    });
  },
  async openverse(q, n, signal) {
    const d = await getJson(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license=by,cc0,pdm&category=photograph&mature=false&page_size=${n}`, {}, signal);
    return (d.results || []).filter((r) => r.width && r.height).map((r) => ({ source: 'openverse', hay: [r.title, ...(r.tags || []).map((t) => t.name)].join(' '), thumb: r.thumbnail, src: `https://api.openverse.org/v1/images/${r.id}/thumb/?full_size=true`, w: r.width, h: r.height, page: r.foreign_landing_url, credit: `${strip(r.creator) || r.source} · ${r.license === 'cc0' ? 'CC0' : r.license === 'pdm' ? 'Public domain' : `CC BY ${r.license_version || ''}`.trim()}` }));
  },
  async wikimedia(q, n, signal) {
    const d = await getJson('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6'
      + `&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&gsrlimit=${n}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1600`, {}, signal);
    return Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => {
      const ii = p.imageinfo?.[0]; if (!ii || !/jpeg/.test(ii.mime)) return null; // png on Commons = drawings, maps, logos
      const md = ii.extmetadata || {}, lic = strip(md.LicenseShortName?.value);
      if (!/cc0|public domain|^cc by(?!-sa)/i.test(lic)) return null;
      return { source: 'wikimedia', hay: p.title, thumb: ii.thumburl, src: ii.thumburl, w: ii.thumbwidth, h: ii.thumbheight, page: ii.descriptionurl, credit: `${strip(md.Artist?.value) || 'Wikimedia Commons'} · ${lic}` };
    }).filter(Boolean);
  },
  async pexels(q, n, signal, key) {
    const d = await getJson(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=${n}`, { Authorization: key }, signal);
    return (d.photos || []).map((p) => ({ source: 'pexels', hay: p.alt, thumb: p.src.medium, src: p.src.large2x, w: p.width, h: p.height, page: p.url, credit: `${strip(p.photographer)} · Pexels` }));
  },
  async unsplash(q, n, signal, key) {
    const d = await getJson(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=${n}&content_filter=high`, { Authorization: 'Client-ID ' + key }, signal);
    return (d.results || []).map((p) => ({ source: 'unsplash', hay: [p.alt_description, p.description].join(' '), thumb: p.urls.small, src: p.urls.regular, w: p.width, h: p.height, page: p.links.html, credit: `${strip(p.user?.name)} · Unsplash`, ping: p.links.download_location, key }));
  },
  async pixabay(q, n, signal, key) {
    const d = await getJson(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&image_type=photo&safesearch=true&per_page=${Math.max(3, n)}`, {}, signal);
    return (d.hits || []).map((p) => ({ source: 'pixabay', hay: p.tags, thumb: p.webformatURL, src: p.largeImageURL, w: p.imageWidth, h: p.imageHeight, page: p.pageURL, credit: `${strip(p.user)} · Pixabay` }));
  },
};

// every source at once; the results are interleaved so one source never fills the whole page
export async function searchPhotos(q, { per = 12, signal } = {}) {
  const keys = photoKeys();
  const ids = PHOTO_SOURCES.filter((s) => !s.key || keys[s.id]).map((s) => s.id);
  const lists = await Promise.all(ids.map((id) => SRC[id](q, per, signal, keys[id]).catch(() => [])));
  const out = [];
  for (let i = 0; i < per; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

// what is not a photo of a scene: scans, drawings, maps, charts, menus, screenshots
const NOT_PHOTO = /\b(scan|scanned|dpla|page|pages|magazine|newspaper|book|catalog(ue)?|brochure|poster|flyer|diagram|chart|graph|map|plan|blueprint|drawing|sketch|illustration|clip ?art|cartoon|logo|icon|screenshot|infographic|menu|coat of arms|seal|stamp|text|document|letter|certificate|svg|biodivlibrary|biodiversity heritage|engraving|lithograph|painting|history|historical|archives?|vintage|antique|circa|postcard|sepia|1[89]\d\d|19[0-6]\d)\b|\$\d/i;
const words = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter((x) => x.length > 2);
// the share of the request's words the photo's title / tags contain (whole words, plural or not)
export function photoRelevance(r, q) {
  const terms = words(q); if (!terms.length) return 0;
  const hay = new Set(words(r.hay || '').flatMap((x) => [x, x.replace(/(es|s)$/, '')]));
  return terms.filter((t) => hay.has(t) || hay.has(t.replace(/(es|s)$/, ''))).length / terms.length;
}
// the best photo for a slot of a given shape (w/h), never one already used in the deck; null when none shows the subject
export function pickPhoto(res, aspect, used, q = '') {
  const big = aspect > 1.4 ? 1000 : 600; // a full-width slot needs a large photo
  // with CLIP (r.clip: what the photo shows), the picture decides; without it, the words of its title and tags
  const seen = (r) => (r.clip == null ? null : Math.max(0, Math.min(1, (r.clip - 0.22) / 0.08)));
  const fresh = (res || []).filter((r) => !used.has(r.src) && Math.min(r.w, r.h) >= Math.min(big, 600) && Math.max(r.w, r.h) >= big && !NOT_PHOTO.test((r.hay || '') + ' ' + (r.credit || '')))
    .filter((r) => (r.clip != null ? r.clip >= 0.255 : photoRelevance(r, q) >= (words(q).length > 1 ? 0.5 : 1) || ['pexels', 'unsplash', 'pixabay', 'brave'].includes(r.source) && photoRelevance(r, q) > 0));
  if (!fresh.length) return null;
  // what the photo shows first (words of the request found in its title / tags), then the closest shape
  // (a 16:9 slot wants a wide photo, a circle a square one); curated sources win ties
  const rel = (r) => (r.clip != null ? 0.7 * seen(r) + 0.3 * photoRelevance(r, q) : photoRelevance(r, q));
  const rank = { pexels: 0, unsplash: 0, pixabay: 0.05, brave: 0.05, openverse: 0.1, wikimedia: 0.2 };
  const score = (r) => -1.6 * rel(r) + Math.min(1, Math.abs(Math.log((r.w / r.h) / aspect))) + rank[r.source] + fresh.indexOf(r) * 0.01;
  return fresh.slice().sort((a, b) => score(a) - score(b))[0];
}

// download a photo and keep it inside the design (works offline afterwards); wide photos are reduced to 1920 px
export async function downloadPhoto(it, signal) {
  if (it.ping) fetch(it.ping, { headers: { Authorization: 'Client-ID ' + it.key } }).catch(() => {}); // Unsplash asks for this
  const res = await fetch(it.src, { signal, headers: it.headers || {} }); if (!res.ok) throw new Error(res.status);
  const blob = await res.blob();
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.86);
}
