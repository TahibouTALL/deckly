"""Measure the human and AI PPTX samples (see fetch_sample.py) and compare them.

    python tools/deck-study/measure.py DATA_DIR OUT_DIR

Writes OUT_DIR/summary.json (every measure: p25 / median / p75 per group) and OUT_DIR/STUDY.md.
Geometry is scaled to a 1920 px wide slide, like Deckly's grid. Font sizes are the explicit ones in the file
(inherited sizes are left out and counted). Words that set AI decks apart use a log-odds ratio with a prior.
"""
import collections, json, math, os, re, statistics, sys, zipfile
from pptx import Presentation
from pptx.util import Emu
from pptx.enum.shapes import MSO_SHAPE_TYPE

data, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
WORD = re.compile(r"[A-Za-z][A-Za-z'-]+")
EMOJI = re.compile('[\U0001F300-\U0001FAFF☀-➿]')
STOP = set('the a an and or of to in on for with is are be by as at from that this it its we our you your they their was were will can not but if than then so into about more most also which who what how when where why all any each other such these those there here has have had do does did been being i he she his her them us my me one two three'.split())

def pct(v, q):
    v = sorted(x for x in v if x is not None)
    if not v: return None
    k = (len(v) - 1) * q; f = math.floor(k); c = min(f + 1, len(v) - 1)
    return round(v[f] + (v[c] - v[f]) * (k - f), 2)

def shapes_of(container):
    for sh in container.shapes:
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from shapes_of(sh)
        else:
            yield sh

def measure_deck(path):
    prs = Presentation(path)
    W, H = prs.slide_width or Emu(12192000), prs.slide_height or Emu(6858000)
    k = 1920 / W
    deck = {'slides': 0, 'fonts': set(), 'colors': set(), 'notes_words': [], 'notes_slides': 0}
    slides, text = [], []
    for s in prs.slides:
        deck['slides'] += 1
        m = collections.defaultdict(float); sizes = []; titles = []; paras = []; boxes = []; tboxes = []
        for sh in shapes_of(s):
            try:
                x, y, w, h = (sh.left or 0) * k, (sh.top or 0) * k, (sh.width or 0) * k, (sh.height or 0) * k
            except Exception:
                continue
            if w <= 0 or h <= 0: continue
            area = (min(x + w, 1920) - max(x, 0)) * (min(y + h, H * k) - max(y, 0))
            if sh.shape_type == MSO_SHAPE_TYPE.PICTURE:
                small = w < 260 and h < 260 and 0.5 < w / h < 2
                if area > 0.85 * 1920 * H * k: m['backgrounds'] += 1; continue  # a full-slide picture is a background
                m['icons' if small else 'pictures'] += 1
                if not small: m['picture_area'] += max(area, 0)
                boxes.append((x, y, w, h)); continue
            if getattr(sh, 'has_chart', False) and sh.has_chart: m['charts'] += 1; boxes.append((x, y, w, h)); continue
            if getattr(sh, 'has_table', False) and sh.has_table: m['tables'] += 1; boxes.append((x, y, w, h)); continue
            try:
                if sh.fill.type == 1 and sh.fill.fore_color and sh.fill.fore_color.type == 1: deck['colors'].add(str(sh.fill.fore_color.rgb))
            except Exception:
                pass
            if not sh.has_text_frame or not sh.text_frame.text.strip():
                if sh.shape_type == MSO_SHAPE_TYPE.AUTO_SHAPE: m['shapes'] += 1
                continue
            is_title = sh.is_placeholder and sh.placeholder_format.type is not None and 'TITLE' in str(sh.placeholder_format.type)
            boxes.append((x, y, w, h)); tboxes.append((x, y, w, h)); m['textboxes'] += 1
            for p in sh.text_frame.paragraphs:
                t = ''.join(r.text for r in p.runs).strip()
                if not t: continue
                (titles if is_title else paras).append(t)
                for r in p.runs:
                    if r.font.size: sizes.append((r.font.size.pt * (1920 / (W / 12700)), is_title))
                    else: m['inherited_runs'] += 1
                    if r.font.name: deck['fonts'].add(r.font.name)
                    try:
                        if r.font.color and r.font.color.type == 1: deck['colors'].add(str(r.font.color.rgb))
                    except Exception:
                        pass
        words = sum(len(WORD.findall(t)) for t in titles + paras)
        tw = [len(WORD.findall(t)) for t in titles]
        body_sizes = [z for z, t in sizes if not t]; title_sizes = [z for z, t in sizes if t]
        left = min((b[0] for b in tboxes), default=None)  # margins: where the text starts
        top = min((b[1] for b in tboxes), default=None)
        cover = sum(max(0, min(b[0] + b[2], 1920) - max(b[0], 0)) * max(0, min(b[1] + b[3], H * k) - max(b[1], 0)) for b in boxes) / (1920 * H * k)
        slides.append({
            'words': words, 'title_words': tw[0] if tw else None, 'paragraphs': len(paras),
            'max_par_words': max((len(WORD.findall(t)) for t in paras), default=0),
            'body_px': statistics.median(body_sizes) if body_sizes else None, 'title_px': max(title_sizes) if title_sizes else None,
            'sizes_used': len(set(round(z) for z, _ in sizes)), 'pictures': m['pictures'], 'icons': m['icons'], 'charts': m['charts'], 'tables': m['tables'],
            'backgrounds': m['backgrounds'], 'shapes': m['shapes'], 'textboxes': m['textboxes'], 'picture_share': m['picture_area'] / (1920 * H * k),
            'left_px': left, 'top_px': top, 'coverage': min(cover, 3),
            'title_colon': any(':' in t for t in titles), 'title_question': any(t.rstrip().endswith('?') for t in titles),
        })
        text += titles + paras
        if s.has_notes_slide:
            n = s.notes_slide.notes_text_frame.text if s.notes_slide.notes_text_frame else ''
            nw = len(WORD.findall(n))
            if nw > 2: deck['notes_slides'] += 1; deck['notes_words'].append(nw)
    return deck, slides, text

groups = {}
for g in ['human', 'ai']:
    folder = os.path.join(data, g)
    files = sorted(f for f in os.listdir(folder) if f.endswith('.pptx')) if os.path.isdir(folder) else []
    decks, slides, text, bad = [], [], [], 0
    for f in files:
        try:
            d, s, t = measure_deck(os.path.join(folder, f))
        except (zipfile.BadZipFile, KeyError, ValueError, Exception) as e:
            bad += 1; continue
        if d['slides'] < 3: continue
        decks.append(d); slides += s; text += t
    groups[g] = {'decks': decks, 'slides': slides, 'text': text, 'bad': bad}
    print(g, len(decks), 'decks', len(slides), 'slides', bad, 'unreadable', flush=True)

def stats(g):
    D, S, T = groups[g]['decks'], groups[g]['slides'], groups[g]['text']
    q = lambda key, src=S: {'p25': pct([x[key] for x in src], .25), 'p50': pct([x[key] for x in src], .5), 'p75': pct([x[key] for x in src], .75)}
    share = lambda f: round(sum(1 for x in S if f(x)) / max(1, len(S)), 3)
    all_text = ' '.join(T); words = WORD.findall(all_text); nw = max(1, len(words))
    return {
        'decks': len(D), 'slides': len(S),
        'slides_per_deck': {'p25': pct([d['slides'] for d in D], .25), 'p50': pct([d['slides'] for d in D], .5), 'p75': pct([d['slides'] for d in D], .75)},
        'fonts_per_deck': {'p50': pct([len(d['fonts']) for d in D], .5)}, 'colours_per_deck': {'p50': pct([len(d['colors']) for d in D], .5)},
        'notes_share': round(sum(d['notes_slides'] for d in D) / max(1, len(S)), 3), 'notes_words': {'p50': pct(sum((d['notes_words'] for d in D), []), .5)},
        **{k: q(k) for k in ['words', 'title_words', 'paragraphs', 'max_par_words', 'body_px', 'title_px', 'sizes_used', 'pictures', 'icons', 'shapes', 'textboxes', 'picture_share', 'left_px', 'top_px', 'coverage']},
        'share_with_picture': share(lambda x: x['pictures'] > 0), 'share_photo_background': share(lambda x: x['backgrounds'] > 0), 'share_with_icons': share(lambda x: x['icons'] > 0),
        'share_with_chart': share(lambda x: x['charts'] > 0), 'share_with_table': share(lambda x: x['tables'] > 0),
        'share_text_only': share(lambda x: x['pictures'] + x['icons'] + x['charts'] + x['tables'] == 0),
        'share_title_colon': share(lambda x: x['title_colon']), 'share_title_question': share(lambda x: x['title_question']),
        'per_1000_words': {'em_dash': round(all_text.count('—') * 1000 / nw, 2), 'exclamation': round(all_text.count('!') * 1000 / nw, 2),
                           'emoji': round(len(EMOJI.findall(all_text)) * 1000 / nw, 2), 'colon': round(all_text.count(':') * 1000 / nw, 2)},
    }

summary = {g: stats(g) for g in groups}
# words that set AI text apart (log-odds with an informative prior, Monroe et al. 2008)
cnt = {g: collections.Counter(w.lower() for w in WORD.findall(' '.join(groups[g]['text'])) if w.lower() not in STOP and len(w) > 2) for g in groups}
prior = cnt['human'] + cnt['ai']; a0 = sum(prior.values()) or 1
na, nh = sum(cnt['ai'].values()) or 1, sum(cnt['human'].values()) or 1
z = []
for w, c in prior.items():
    if cnt['ai'][w] < 6: continue
    aw = prior[w] * 0.01 + 0.01
    la = math.log((cnt['ai'][w] + aw) / (na + a0 * 0.01 - cnt['ai'][w] - aw)); lh = math.log((cnt['human'][w] + aw) / (nh + a0 * 0.01 - cnt['human'][w] - aw))
    var = 1 / (cnt['ai'][w] + aw) + 1 / (cnt['human'][w] + aw)
    z.append((round((la - lh) / math.sqrt(var), 2), w, cnt['ai'][w], cnt['human'][w]))
z.sort(reverse=True)
summary['ai_words'] = [{'word': w, 'z': s, 'ai': a, 'human': h} for s, w, a, h in z[:80]]
summary['human_words'] = [{'word': w, 'z': s, 'ai': a, 'human': h} for s, w, a, h in z[-40:]]
json.dump(summary, open(os.path.join(out, 'summary.json'), 'w', encoding='utf-8'), indent=1)

H_, A_ = summary['human'], summary['ai']
def row(label, key, sub='p50'):
    hv, av = H_[key], A_[key]
    f = lambda v: '-' if v is None else (f"{v[sub]}" if isinstance(v, dict) else str(v))
    rng = lambda v: '' if not isinstance(v, dict) or 'p25' not in v else f" ({v['p25']}-{v['p75']})"
    return f"| {label} | {f(hv)}{rng(hv)} | {f(av)}{rng(av)} |"
md = [f"# Human vs AI decks: measures\n\nHuman: {H_['decks']} decks / {H_['slides']} slides (Zenodo10K, open licences, uploaded before 2022-11-30: human probable, mostly academic and research talks). AI: {A_['decks']} decks / {A_['slides']} slides (scraperai/awesome-presentations, all made by Prezka AI). Median (p25-p75). Sizes in px on a 1920 px wide slide.\n",
      '| Measure | Human | AI |', '|---|---|---|',
      row('Slides per deck', 'slides_per_deck'), row('Words per slide', 'words'), row('Title words', 'title_words'), row('Paragraphs per slide', 'paragraphs'),
      row('Longest paragraph (words)', 'max_par_words'), row('Body text size (px)', 'body_px'), row('Title size (px)', 'title_px'), row('Font sizes on a slide', 'sizes_used'),
      row('Pictures per slide', 'pictures'), row('Small icons per slide', 'icons'), row('Shapes per slide', 'shapes'), row('Text boxes per slide', 'textboxes'),
      row('Picture share of the slide', 'picture_share'), row('Left margin (px)', 'left_px'), row('Top margin (px)', 'top_px'), row('Covered area (sum of boxes / slide)', 'coverage'),
      row('Fonts per deck', 'fonts_per_deck'), row('Colours per deck', 'colours_per_deck'),
      row('Slides with a picture', 'share_with_picture'), row('Slides with a full-slide picture', 'share_photo_background'), row('Slides with icons', 'share_with_icons'), row('Slides with a chart', 'share_with_chart'),
      row('Slides with a table', 'share_with_table'), row('Text-only slides', 'share_text_only'), row('Titles with a colon', 'share_title_colon'),
      row('Titles as questions', 'share_title_question'), row('Slides with speaker notes', 'notes_share'),
      f"| Em dashes / 1000 words | {H_['per_1000_words']['em_dash']} | {A_['per_1000_words']['em_dash']} |",
      f"| Exclamation marks / 1000 words | {H_['per_1000_words']['exclamation']} | {A_['per_1000_words']['exclamation']} |",
      f"| Emoji / 1000 words | {H_['per_1000_words']['emoji']} | {A_['per_1000_words']['emoji']} |",
      '\n## Words far more frequent in the AI decks (z, AI count, human count)\n', ', '.join(f"{x['word']} ({x['z']}, {x['ai']}/{x['human']})" for x in summary['ai_words'][:60]),
      '\n## Words far more frequent in the human decks\n', ', '.join(f"{x['word']} ({x['z']})" for x in summary['human_words'][-30:])]
open(os.path.join(out, 'STUDY.md'), 'w', encoding='utf-8').write('\n'.join(md) + '\n')
print('wrote', out)
