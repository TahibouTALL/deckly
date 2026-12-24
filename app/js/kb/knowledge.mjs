import { TIC_RULES } from './humanize.mjs';
// Deckly design knowledge base: what the AI is told (writing rules, deck plans) and what the composer applies
// (styles measured on human-made presentation templates: colours, type, motifs, photo treatment, motion).
// Plain data, no DOM: used by the page (kb/compose.js) and by every AI caller (ai-core.mjs).
// Change it here, raise KB_VERSION, and note the change in docs/ai-kb/CHANGELOG.md.

export const KB_VERSION = '1.17.0';

// ---------------------------------------------------------------------------------------------
// 1. Measurements common to the human templates studied (1920 x 1080 canvas)
// ---------------------------------------------------------------------------------------------
// - Safe margins: 120 px left/right (100-140 seen), 96 px top/bottom. Content never touches them, decorations may bleed.
// - 12-column grid, 40 px gutters; text columns are 1/3, 1/2 or 2/3 of the width, never the full width for body text.
// - Three type sizes per slide at most: a display/heading size, a body size, a small label size. Heading >= 2.4 x body.
// - Body text 26-34 px, labels 18-22 px uppercase with 15-25 % letter spacing, headings 72-110 px, covers 120-200 px.
// - One accent colour per slide (plus neutrals); a second accent only for charts or one highlight.
// - A recurring motif (bar under the title, page number, logo mark, running header, corner shape) on every slide.
// - Backgrounds alternate in a rhythm (light, light, dark or accent) instead of staying identical.
// - Something visual on at least one slide in three (photo, big number, chart, diagram, icon row).
// - Elements are aligned on shared edges; numbers (01, 02…) and icons sit in identical containers.
// - Photos are cropped with intent: full-bleed half, circle, rounded rectangle, band, or bleeding off one edge.
export const GRID = { w: 1920, h: 1080, mx: 120, my: 96, gutter: 40 };

// ---------------------------------------------------------------------------------------------
// 2. Styles (families observed in human-made templates; colours and fonts are our own picks)
// ---------------------------------------------------------------------------------------------
// colors: bg (main light background), alt (second background for rhythm), dark, accent, accent2, text, muted,
//         onDark (text on dark / accent), soft (cards, panels), line (rules, borders)
// head: heading font + case + weight; label: small uppercase labels; body: body font
// title: how a title is built — 'kicker' (small label above), 'highlight' (one word in the accent colour),
//        'bar' (short accent bar under it), 'rule' (thin full-width rule under a tracked label)
// motifs: decorations drawn on every slide; rhythm: background of each content slide in turn
// photo: crop + treatment; card: panels; num: how 01/02/03 are drawn
// icon: container (circle, ring, square, none) + the icon pack of the style (rich open-licence sets, never one thin
//       generic set for everything): pack + preferred variant suffix; illus = a colour illustration pack for cards
// motion: entrance effects (Deckly animation names) and the one page transition of the deck
export const STYLES = {
  corporate: {
    name: 'Corporate blue', mood: 'clear, reassuring, business', fits: 'company profile, business plan, proposal, report, bank, consulting',
    colors: { bg: '#F7F8FB', alt: '#FFFFFF', dark: '#0B1F4D', accent: '#1D4ED8', accent2: '#60A5FA', text: '#0F172A', muted: '#475569', onDark: '#FFFFFF', soft: '#E8EEFB', line: '#CBD5E1' },
    head: { font: 'Poppins', bold: true, upper: true, spacing: 0, lh: 1.05 }, body: { font: 'Poppins', size: 40, lh: 1.55 }, label: { font: 'Poppins', size: 24, spacing: 12, bold: true },
    title: 'kicker', motifs: ['footerBar', 'sidePanel'], rhythm: ['bg', 'alt', 'bg'], cover: 'split', section: 'accent',
    photo: { radius: 6, frame: 'rect', gray: false }, card: { radius: 4, fill: 'soft', stroke: 0 }, icon: { box: 'circle', fill: 'accent', pack: 'fluent-color', prefer: '', illus: 'streamline-plump-color' , mono: 'solar'}, num: 'disc',
    motion: { title: 'rise', body: 'rise', image: 'fade', stat: 'pop', deco: 'wipe', transition: 'slide' },
  },
  glass: {
    name: 'Soft tech', mood: 'modern startup, light glass cards, huge headings', fits: 'startup, pitch deck, product, software, AI, innovation',
    colors: { bg: '#E9EEF3', alt: '#F4F6F8', dark: '#2A2D33', accent: '#3B82F6', accent2: '#93C5FD', text: '#1F2328', muted: '#5B6470', onDark: '#FFFFFF', soft: 'rgba(255,255,255,.55)', line: '#9AA4B2' },
    head: { font: 'Inter Tight', bold: true, upper: false, spacing: -3, lh: 0.95 }, body: { font: 'Inter', size: 39, lh: 1.5 }, label: { font: 'Inter', size: 22, spacing: 4, bold: true },
    title: 'plain', motifs: ['glow', 'logoTop'], rhythm: ['bg', 'bg', 'dark'], cover: 'hero', section: 'dark',
    photo: { radius: 8, frame: 'rect', gray: false }, card: { radius: 8, fill: 'soft', stroke: 2 }, icon: { box: 'none', fill: 'text', pack: 'hugeicons', prefer: '', illus: 'fluent-color' , obj: 'gradient'}, num: 'pill',
    motion: { title: 'baseline', body: 'fade', image: 'photoZoom', stat: 'rise', deco: 'fade', transition: 'morph' },
  },
  poster: {
    name: 'Bold poster', mood: 'loud, confident, condensed capitals', fits: 'pitch, campaign, marketing, event, sport, launch',
    colors: { bg: '#FFE4E6', alt: '#7F0F1E', dark: '#7F0F1E', accent: '#7F0F1E', accent2: '#FB7185', text: '#7F0F1E', muted: '#9F1239', onDark: '#FFE4E6', soft: '#FECDD3', line: '#9F1239' },
    head: { font: 'Anton', bold: false, upper: true, spacing: -1, lh: 0.88 }, body: { font: 'Inter', size: 36, lh: 1.5 }, label: { font: 'Inter', size: 22, spacing: 10, bold: true },
    title: 'plain', motifs: ['cornerMark', 'footer'], rhythm: ['alt', 'bg', 'alt'], cover: 'poster', section: 'dark',
    photo: { radius: 0, frame: 'rect', gray: false }, card: { radius: 0, fill: 'none', stroke: 2 }, icon: { box: 'square', fill: 'accent', pack: 'ph', prefer: '-fill', illus: null }, num: 'outline',
    motion: { title: 'stomp', body: 'fade', image: 'wipe', stat: 'pop', deco: 'fade', transition: 'push' },
  },
  fresh: {
    name: 'Fresh green', mood: 'friendly, natural, organised', fits: 'proposal, NGO, environment, agriculture, health, education',
    colors: { bg: '#FFFFFF', alt: '#F1F7F3', dark: '#14532D', accent: '#1F7A4D', accent2: '#86C5A0', text: '#16302B', muted: '#4B635A', onDark: '#FFFFFF', soft: '#E3F1E8', line: '#B9D8C5' },
    head: { font: 'Poppins', bold: false, upper: false, spacing: 2, lh: 1.08 }, body: { font: 'Poppins', size: 38, lh: 1.55 }, label: { font: 'Poppins', size: 22, spacing: 8, bold: true },
    title: 'bar', motifs: ['dots', 'cornerArc'], rhythm: ['bg', 'alt', 'bg'], cover: 'split', section: 'image',
    photo: { radius: 4, frame: 'rect', gray: false }, card: { radius: 6, fill: 'accent', stroke: 0 }, icon: { box: 'circle', fill: 'accent', pack: 'streamline-plump-color', prefer: '', illus: 'streamline-plump-color' , mono: 'solar'}, num: 'disc',
    motion: { title: 'rise', body: 'rise', image: 'photoFlow', stat: 'breathe', deco: 'fade', transition: 'fade' },
  },
  report: {
    name: 'Clean report', mood: 'structured, academic, trustworthy', fits: 'research, thesis, school report, analysis, methodology, results',
    colors: { bg: '#FFFFFF', alt: '#F3F7FD', dark: '#0E2A55', accent: '#1F4E8C', accent2: '#7FB2F0', text: '#13233B', muted: '#4A5A70', onDark: '#FFFFFF', soft: '#EAF2FC', line: '#B6C8E2' },
    head: { font: 'Montserrat', bold: true, upper: true, spacing: 2, lh: 1.05 }, body: { font: 'Source Sans 3', size: 41, lh: 1.55 }, label: { font: 'Montserrat', size: 22, spacing: 10, bold: true },
    title: 'centerBar', motifs: ['blobs', 'footer'], rhythm: ['bg', 'alt', 'bg'], cover: 'split', section: 'dark',
    photo: { radius: 8, frame: 'rect', gray: false }, card: { radius: 6, fill: 'bg', stroke: 2 }, icon: { box: 'ring', fill: 'accent', pack: 'icon-park', prefer: '', illus: 'streamline-plump-color' , mono: 'solar', obj: 'clay'}, num: 'disc',
    motion: { title: 'fade', body: 'rise', image: 'fade', stat: 'rise', deco: 'fade', transition: 'fade' },
  },
  editorial: {
    name: 'Editorial mono', mood: 'magazine, black and white, personal', fits: 'portfolio, about me, creative agency, culture, art, fashion, photography',
    colors: { bg: '#F4F4F2', alt: '#FFFFFF', dark: '#111111', accent: '#111111', accent2: '#8A8A8A', text: '#111111', muted: '#555555', onDark: '#FFFFFF', soft: '#E6E6E3', line: '#BDBDBD' },
    head: { font: 'Montserrat', bold: true, upper: false, lower: true, spacing: -2, lh: 0.95 }, body: { font: 'Inter', size: 37, lh: 1.55 }, label: { font: 'Inter', size: 22, spacing: 4, bold: true },
    title: 'plain', motifs: ['runningHeader'], rhythm: ['bg', 'bg', 'dark'], cover: 'fullImage', section: 'fullImage',
    photo: { radius: 0, frame: 'rect', gray: true }, card: { radius: 0, fill: 'none', stroke: 0 }, icon: { box: 'none', fill: 'text', pack: 'ph', prefer: '', illus: null , obj: 'clay'}, num: 'plain',
    motion: { title: 'baseline', body: 'fade', image: 'wipe', stat: 'fade', deco: 'fade', transition: 'fade' },
  },
  organic: {
    name: 'Organic soft', mood: 'warm, calm, human, hand-cut shapes', fits: 'wellbeing, workshop, psychology, food, lifestyle, community, kids',
    colors: { bg: '#FFF7EC', alt: '#FBD8D4', dark: '#4E6B52', accent: '#4E6B52', accent2: '#E8A98A', text: '#3F4F3B', muted: '#6C7A63', onDark: '#FFF7EC', soft: '#F6E4CC', line: '#D9C3A5' },
    head: { font: 'Young Serif', bold: false, upper: false, spacing: 0, lh: 1.08 }, body: { font: 'Work Sans', size: 39, lh: 1.55 }, label: { font: 'Work Sans', size: 22, spacing: 6, bold: true },
    title: 'plain', motifs: ['organic'], rhythm: ['bg', 'alt', 'bg', 'soft'], cover: 'centered', section: 'alt',
    photo: { radius: 0, frame: 'circle', gray: false }, card: { radius: 10, fill: 'soft', stroke: 0 }, icon: { box: 'none', fill: 'accent', pack: 'streamline-freehand-color', prefer: '', illus: 'streamline-freehand-color', mono: 'ph' }, num: 'plain',
    motion: { title: 'rise', body: 'fade', image: 'breathe', stat: 'breathe', deco: 'drift', transition: 'fade' },
  },
  geo: {
    name: 'Flat geometric', mood: 'energetic, flat colour blocks, simple shapes', fits: 'marketing plan, strategy, school, training, workshop, youth',
    colors: { bg: '#FFFFFF', alt: '#FFD400', dark: '#0B3D91', accent: '#0B3D91', accent2: '#FFD400', text: '#0B1F3A', muted: '#3D4F6B', onDark: '#FFFFFF', soft: '#FFF6C2', line: '#0B3D91' },
    head: { font: 'Montserrat', bold: true, upper: false, spacing: -1, lh: 1.02 }, body: { font: 'Montserrat', size: 37, lh: 1.55 }, label: { font: 'Montserrat', size: 22, spacing: 6, bold: true },
    title: 'plain', motifs: ['shapesXO'], rhythm: ['bg', 'dark', 'alt'], cover: 'blocks', section: 'dark',
    photo: { radius: 0, frame: 'rect', gray: false }, card: { radius: 0, fill: 'bg', stroke: 0 }, icon: { box: 'square', fill: 'accent2', pack: 'fluent-color', prefer: '', illus: 'streamline-plump-color' , mono: 'solar'}, num: 'square',
    motion: { title: 'pan', body: 'rise', image: 'fade', stat: 'pop', deco: 'pop', transition: 'push' },
  },
  finance: {
    name: 'Sharp finance', mood: 'precise, figures first, diagonal accents', fits: 'finance, quarterly results, annual report, investors, KPI, budget',
    colors: { bg: '#FFFFFF', alt: '#111418', dark: '#111418', accent: '#2563EB', accent2: '#93C5FD', text: '#111418', muted: '#4B5563', onDark: '#FFFFFF', soft: '#EEF3FF', line: '#D1D5DB' },
    head: { font: 'Archivo', bold: true, upper: false, spacing: -1, lh: 1.02 }, body: { font: 'Archivo', size: 38, lh: 1.5 }, label: { font: 'Archivo', size: 22, spacing: 8, bold: true },
    title: 'plain', motifs: ['diagonal', 'pageNum'], rhythm: ['bg', 'bg', 'dark'], cover: 'diagonal', section: 'dark',
    photo: { radius: 0, frame: 'rect', gray: false }, card: { radius: 0, fill: 'none', stroke: 0 }, icon: { box: 'none', fill: 'accent', pack: 'carbon', prefer: '', illus: null , obj: 'premium'}, num: 'plain',
    motion: { title: 'rise', body: 'fade', image: 'wipe', stat: 'rise', deco: 'wipe', transition: 'wipe' },
  },
  glow: {
    name: 'Dark glow', mood: 'premium, dark, thin capitals, soft light', fits: 'premium brand, architecture, design, keynote, tech event, luxury',
    colors: { bg: '#07080C', alt: '#0D1018', dark: '#07080C', accent: '#5B8CFF', accent2: '#F2A65A', text: '#F3F4F6', muted: '#A7AEBB', onDark: '#F3F4F6', soft: 'rgba(255,255,255,.06)', line: 'rgba(255,255,255,.28)' },
    head: { font: 'Montserrat', bold: false, upper: true, spacing: 4, lh: 1.05 }, body: { font: 'Inter', size: 37, lh: 1.6 }, label: { font: 'Inter', size: 22, spacing: 18, bold: false },
    title: 'thinBar', motifs: ['glowDark', 'footer'], rhythm: ['bg', 'alt', 'bg'], cover: 'darkHero', section: 'darkCenter',
    photo: { radius: 0, frame: 'rect', gray: true }, card: { radius: 4, fill: 'soft', stroke: 0 }, icon: { box: 'none', fill: 'text', pack: 'hugeicons', prefer: '', illus: null , obj: 'gradient'}, num: 'plain',
    motion: { title: 'clarify', body: 'fade', image: 'photoZoom', stat: 'fade', deco: 'fade', transition: 'fade' },
  },
  serif: {
    name: 'Quiet serif', mood: 'calm, literary, cream paper, generous space', fits: 'pitch to investors, law, heritage, university, books, foundation, luxury service',
    colors: { bg: '#EFECE4', alt: '#F6F4EE', dark: '#23211D', accent: '#23211D', accent2: '#8C7B62', text: '#23211D', muted: '#5E584E', onDark: '#EFECE4', soft: '#E4DFD3', line: '#8C8576' },
    head: { font: 'Playfair Display', bold: false, upper: false, spacing: 0, lh: 1.12 }, body: { font: 'DM Sans', size: 37, lh: 1.6 }, label: { font: 'DM Sans', size: 22, spacing: 22, bold: true },
    title: 'rule', motifs: ['logoMark'], rhythm: ['bg', 'bg', 'alt'], cover: 'quiet', section: 'quiet',
    photo: { radius: 0, frame: 'rect', gray: false }, card: { radius: 0, fill: 'none', stroke: 0 }, icon: { box: 'none', fill: 'text', pack: 'ph', prefer: '', illus: null , obj: 'premium'}, num: 'italic',
    motion: { title: 'fade', body: 'fade', image: 'fade', stat: 'fade', deco: 'fade', transition: 'fade' },
  },
  ember: {
    name: 'Ember accent', mood: 'dynamic, black and orange, keyword in colour', fits: 'sport, business meeting, growth, sales, operations, events',
    colors: { bg: '#FFFFFF', alt: '#141414', dark: '#141414', accent: '#F26A21', accent2: '#FFB38A', text: '#141414', muted: '#555555', onDark: '#FFFFFF', soft: '#FFF0E6', line: '#E5E5E5' },
    head: { font: 'Outfit', bold: false, upper: false, spacing: -1, lh: 1.05 }, body: { font: 'Outfit', size: 38, lh: 1.5 }, label: { font: 'Outfit', size: 22, spacing: 6, bold: true },
    title: 'highlight', motifs: ['underTitle', 'pageNum'], rhythm: ['bg', 'alt', 'bg'], cover: 'split', section: 'accent',
    photo: { radius: 0, frame: 'rect', gray: false }, card: { radius: 2, fill: 'none', stroke: 2 }, icon: { box: 'square', fill: 'accent', pack: 'fluent-color', prefer: '', illus: 'streamline-plump-color' , mono: 'solar'}, num: 'plain',
    motion: { title: 'rise', body: 'rise', image: 'photoFlow', stat: 'pop', deco: 'wipe', transition: 'slide' },
  },
};
export const STYLE_IDS = Object.keys(STYLES);

// ---------------------------------------------------------------------------------------------
// 3. Slide roles: what the AI may ask for (the composer owns every position, size, colour and motion)
// ---------------------------------------------------------------------------------------------
export const ROLES = {
  cover: 'opening slide: title (3-7 words), optional subtitle (one line), optional kicker (event / organisation / date)',
  agenda: 'the plan: points = 3 to 6 short section names (title only)',
  section: 'opens a part: title (2-5 words), optional kicker like "Part 2"',
  statement: 'one strong sentence as title (8-20 words); optional image (photo words) when a real scene backs the sentence; use it for a key message, a definition or a turning point',
  points: 'title + 3 to 5 points, each {title: 2-4 words, text: max 12 words, icon}',
  cards: 'title + 3 or 4 points shown as cards with an icon each (services, pillars, values, objectives)',
  process: 'title + 3 to 5 steps in order, each {title: 2-4 words, text: max 12 words, icon}',
  timeline: 'title + 3 to 6 dated steps, each {label: year or date, title: 2-4 words, text: max 12 words}',
  comparison: 'title + left and right, each {title: 1-3 words, points: 2-4 points of max 10 words}',
  stats: 'title + 2 to 4 figures, each {value: short like "72 %" or "3,2 M", label: max 6 words}',
  bignumber: 'one figure: value (very short) + label (max 10 words) + optional text (max 20 words)',
  quote: 'a real, well-known quote: quote + author (never invent one)',
  imagetext: 'title + text (max 30 words) or 2-4 points + image (photo words)',
  figure: 'the picture speaks: title (3-8 words) + one image (photo words: a place, a product, a scene, a person at work) + optional text = caption (max 15 words)',
  gallery: 'title + 2 to 4 points, each {title: caption of 2-6 words, image: photo words}: things shown side by side (products, places, before / after, the people involved)',
  chart: 'title + chart {kind: column|bar|line|area|pie|donut, labels, series:[{name, values}]} + optional text (max 20 words)',
  table: 'title + rows (first row = headers, max 6 rows x 4 columns, cells max 5 words)',
  quiz: 'a question to the audience (game, test, vote): title = the question (max 18 words), options = 2 to 4 short answers (max 8 words each), answer = index of the right option (0-based); the right answer is revealed on click',
  closing: 'last slide: title (thanks / next step / call to action, 2-6 words), optional subtitle, optional contact line',
};
export const ROLE_NAMES = Object.keys(ROLES);

// ---------------------------------------------------------------------------------------------
// 4. Deck plans: a short request is enough, the plan fills the gaps
// ---------------------------------------------------------------------------------------------
export const ARCHETYPES = {
  pitch: { name: 'Pitch / fundraising', plan: ['cover', 'statement', 'points', 'imagetext', 'stats', 'process', 'comparison', 'timeline', 'bignumber', 'closing'] },
  school: { name: 'School or university talk (exposé)', plan: ['cover', 'agenda', 'section', 'imagetext', 'points', 'timeline', 'section', 'cards', 'stats', 'quote', 'statement', 'closing'] },
  report: { name: 'Report / results', plan: ['cover', 'agenda', 'statement', 'stats', 'chart', 'points', 'table', 'comparison', 'process', 'closing'] },
  proposal: { name: 'Project proposal', plan: ['cover', 'agenda', 'statement', 'points', 'cards', 'process', 'timeline', 'stats', 'imagetext', 'closing'] },
  training: { name: 'Training / course / workshop', plan: ['cover', 'agenda', 'section', 'points', 'imagetext', 'process', 'quiz', 'cards', 'section', 'comparison', 'statement', 'quiz', 'closing'] },
  company: { name: 'Company or organisation profile', plan: ['cover', 'statement', 'imagetext', 'cards', 'stats', 'timeline', 'points', 'quote', 'closing'] },
  marketing: { name: 'Marketing / strategy plan', plan: ['cover', 'agenda', 'bignumber', 'points', 'cards', 'comparison', 'process', 'chart', 'timeline', 'closing'] },
  thesis: { name: 'Thesis / research defence', plan: ['cover', 'agenda', 'section', 'statement', 'points', 'process', 'chart', 'table', 'comparison', 'statement', 'closing'] },
  event: { name: 'Event / launch', plan: ['cover', 'statement', 'imagetext', 'timeline', 'cards', 'bignumber', 'closing'] },
};

// ---------------------------------------------------------------------------------------------
// 5. Writing rules (what makes a deck read as written by a person)
// ---------------------------------------------------------------------------------------------
export const WRITING_RULES = [
  'Titles are short and specific to the subject (3 to 5 words is best, max 7; statements excepted). At most one title in ten uses a colon ("X: Y"). Prefer a claim ("Solar costs fell by 80 %") or a precise label ("Three pilot schools") to a generic word ("Introduction", "Overview", "Conclusion").',
  'Give one word of a title as "highlight" when a key word deserves the accent colour (exact substring of the title).',
  'Each slide says one thing and holds about 10 to 50 words in all (human decks: 28 words per slide on average). Points are parallel in form (all start with a verb, or all are noun groups).',
  'Plain, concrete words. No filler, no hype, no rhetorical questions in series, no exclamation marks except on the closing slide, no emoji.',
  'Never use these overused AI phrases (in any language): "in today\'s fast-paced world", "unlock", "delve", "leverage", "game-changer", "revolutionize", "seamless", "cutting-edge", "harness the power", "navigate the landscape", "dans un monde en constante évolution", "révolutionner", "incontournable", "au cœur de", "véritable levier", "n\'est plus à démontrer", "plongeons", "boostez", "isn\'t just X, it\'s Y", "rigorous", "massive", "non-negotiable", "deep dive", "every single", "significatif", "il est impératif de", "distinction stricte", "enhance", "fostering", "is crucial for", "plays a vital role", "the evolving landscape of".',
  'Numbers: only figures you are sure of, rounded, with their unit; mark estimates with "≈" or "about". If you do not know real figures, choose a role without numbers instead of inventing them.',
  'Quotes: only real, well-known quotes with the right author; otherwise do not use the quote role.',
  'Speaker notes ("notes"): 1 or 2 natural sentences the speaker would actually say, with the detail that is not on the slide. Start with that detail: no greeting, no route ("We will begin by", "Now we move into", "This chart illustrates", "Finally, we will conclude"). Keep the whole answer compact: no field you do not need.',
  'Icons: one simple English noun naming a common pictogram (e.g. "leaf", "users", "shield", "chart", "rocket", "book", "clock", "target", "heart", "globe").',
  'Photo words ("image"): 2 to 6 English words naming a real scene (e.g. "solar panels on a roof", "classroom of teenagers", "city at night"), never an abstract idea. When the subject is in a place, name it ("wooden pirogues on a beach in Senegal", "office workers eating lunch in Lagos"): the picture must look like there.',
];

// the part of the instructions the AI receives (kept short: the composer does the design)
export function knowledgePrompt({ photoCategories = [] } = {}) {
  const styles = STYLE_IDS.map((id) => `- ${id}: ${STYLES[id].mood} — for ${STYLES[id].fits}`).join('\n');
  const roles = ROLE_NAMES.map((r) => `- ${r}: ${ROLES[r]}`).join('\n');
  const plans = Object.entries(ARCHETYPES).map(([k, a]) => `- ${k} (${a.name}): ${a.plan.join(' > ')}`).join('\n');
  return `You write the CONTENT of a presentation for Deckly. A design engine places everything (positions, sizes, colours, fonts, icons, photos, animations), so you never describe layout or design.

Answer with ONE JSON object, nothing else:
{"title": "...", "style": "<style id>", "plan": "<plan id>", "color": "#RRGGBB", "slides": [ {"role": "<role>", ...fields of that role..., "notes": "..."} ]}

Fields a slide may use: role, kicker, title, highlight, subtitle, text, points [{title, text, icon}], left {title, points}, right {title, points}, stats [{value, label}], value, label, quote, author, image, chart {kind, labels, series [{name, values}]}, rows, options, answer, visual, notes.
"visual" (any slide, optional but wanted on 1 slide in 3): ONE concrete object in English that pictures the idea, drawn as a large 3D object (e.g. hourglass, water bottle, light bulb, factory, airplane, delivery truck, cloud with lightning, construction worker, gear, robot, trophy, mobile phone, ship, world map, alarm clock, money bag, chair). Use it instead of a photo when the idea is an object or a metaphor.

Roles:
${roles}

Number of slides, when the request gives none: about one slide per minute of talk (a 40-minute talk = 35 to 45 slides, a 10-minute pitch = 10 to 12); several presenters or parts = one section slide per part and every part covered; never stop before the closing slide.

Plans: lists of ingredients for each kind of deck, NOT an order to copy. Keep the ideas this subject needs, follow the logic of its own content, drop what does not fit (an agenda only for 10 slides or more with distinct parts). Decks made by people on different subjects never share the same sequence of roles: neither should yours. First slide cover, last slide closing.
${plans}

Styles (pick the one that suits the subject and audience; when several fit, the request's design brief says which to consider first):
${styles}

"color": ONE colour that belongs to this subject, as a person designing it would pick it (sea blue for fishing, terracotta for the Sahel, deep wine red for a vineyard, saffron for a spice business, the brand's own colour when the request names it). Never a default corporate blue unless the subject is one. The design engine tints the style with it.

Writing rules:
${[...WRITING_RULES, ...TIC_RULES].map((r) => '- ' + r).join('\n')}
- Use a visual role (imagetext, figure, gallery, stats, bignumber, chart, cards, process, timeline) for at least one slide in three, and never the same role three times in a row.
- As in decks made by people, about one slide in six is mostly a picture with few words (figure or gallery) when the subject has things to show (places, products, people, objects, before / after).
- About half of the slides carry a picture ("image"), as in decks made by people (49 %): the cover, imagetext, figure, gallery, sections, and statements whose sentence has a scene behind it. Never a picture on stats, chart, table or quiz slides.
- Photo library categories: ${photoCategories.length ? photoCategories.join(', ') : 'Nature, City, Business, Technology, People, Science, Space, Food, Travel, Abstract'}.
- Write all visible text in the language requested (or the language of the request).`;
}
