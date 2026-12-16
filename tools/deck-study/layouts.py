"""The layouts human decks use: every slide as boxes (title, text, picture, icon, chart/table, coloured shape) on a
1920 x 1080 page, grouped into families by where those boxes sit, drawn as wireframes.

    python tools/deck-study/layouts.py DATA_DIR OUT_DIR [--k 36]

Writes OUT_DIR/layouts.json (each family: share of slides, decks using it, a typical slide's boxes, measures) and
OUT_DIR/layouts.png (one wireframe per family, the most frequent first, with 3 real slides of the family under it).
"""
import argparse, json, os, random, sys
import numpy as np
from pptx import Presentation
from pptx.util import Emu
from pptx.enum.shapes import MSO_SHAPE_TYPE
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser(); ap.add_argument('data'); ap.add_argument('out'); ap.add_argument('--k', type=int, default=36)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
GX, GY = 16, 9  # occupancy grid
KINDS = ['title', 'text', 'picture', 'icon', 'data', 'shape']

def shapes_of(c):
    for sh in c.shapes:
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP: yield from shapes_of(sh)
        else: yield sh

def slide_boxes(s, k, kh):
    out, bg = [], False
    for sh in shapes_of(s):
        try: x, y, w, h = (sh.left or 0) * k, (sh.top or 0) * kh, (sh.width or 0) * k, (sh.height or 0) * kh
        except Exception: continue
        if w <= 4 or h <= 4: continue
        x0, y0, x1, y1 = max(0, x), max(0, y), min(1920, x + w), min(1080, y + h)
        if x1 <= x0 or y1 <= y0: continue
        b = [round(x0), round(y0), round(x1 - x0), round(y1 - y0)]
        if sh.shape_type == MSO_SHAPE_TYPE.PICTURE:
            if (x1 - x0) * (y1 - y0) > 0.85 * 1920 * 1080: bg = True; continue
            out.append(('icon' if w < 260 and h < 260 else 'picture', b)); continue
        if (getattr(sh, 'has_chart', False) and sh.has_chart) or (getattr(sh, 'has_table', False) and sh.has_table): out.append(('data', b)); continue
        if sh.has_text_frame and sh.text_frame.text.strip():
            t = sh.text_frame.text.strip()
            title = sh.is_placeholder and 'TITLE' in str(sh.placeholder_format.type)
            out.append(('title' if title else 'text', b + [len(t.split())])); continue
        try: filled = sh.fill.type == 1
        except Exception: filled = False
        if filled and (x1 - x0) * (y1 - y0) > 0.02 * 1920 * 1080 and (x1 - x0) * (y1 - y0) < 0.9 * 1920 * 1080: out.append(('shape', b))
    return out, bg

def vec(boxes, bg):
    v = np.zeros((len(KINDS), GY, GX), dtype=np.float32)
    for kind, b in boxes:
        i = KINDS.index(kind); x, y, w, h = b[:4]
        v[i, int(y / 1080 * GY):max(int(y / 1080 * GY) + 1, int(np.ceil((y + h) / 1080 * GY))), int(x / 1920 * GX):max(int(x / 1920 * GX) + 1, int(np.ceil((x + w) / 1920 * GX)))] = 1
    wts = np.array([1.2, 1.0, 1.4, 0.6, 1.4, 0.5])[:, None, None]
    return np.concatenate([(v * wts).ravel(), [2.0 * bg]])

slides = []
folder = os.path.join(a.data, 'human')
for f in sorted(os.listdir(folder)):
    if not f.endswith('.pptx'): continue
    try: prs = Presentation(os.path.join(folder, f))
    except Exception: continue
    W, H = prs.slide_width or Emu(12192000), prs.slide_height or Emu(6858000)
    for i, s in enumerate(prs.slides):
        try: boxes, bg = slide_boxes(s, 1920 / W, 1080 / H)
        except Exception: continue
        if not boxes: continue
        slides.append({'deck': f, 'n': i, 'boxes': boxes, 'bg': bg, 'ratio': round(W / H, 2)})
print(len(slides), 'slides', flush=True)

X = np.stack([vec(s['boxes'], s['bg']) for s in slides])
rng = np.random.default_rng(7)
C = X[rng.choice(len(X), a.k, replace=False)]
for it in range(40):  # k-means
    d = ((X[:, None, :] - C[None]) ** 2).sum(-1); lab = d.argmin(1)
    C2 = np.stack([X[lab == j].mean(0) if (lab == j).any() else C[j] for j in range(a.k)])
    if np.allclose(C, C2): break
    C = C2
d = ((X[:, None, :] - C[None]) ** 2).sum(-1); lab = d.argmin(1)

fams = []
for j in np.argsort(-np.bincount(lab, minlength=a.k)):
    idx = np.where(lab == j)[0]
    if not len(idx): continue
    med = idx[d[idx, j].argmin()]
    ex = [int(med)] + [int(x) for x in rng.choice(idx, min(3, len(idx)), replace=False) if x != med][:3]
    S = [slides[i] for i in idx]
    cnt = lambda kind: float(np.median([sum(1 for k_, _ in s['boxes'] if k_ == kind) for s in S]))
    words = [sum(b[1][4] for b in s['boxes'] if b[0] in ('title', 'text')) for s in S]
    fams.append({'family': len(fams) + 1, 'share': round(len(idx) / len(slides), 4), 'slides': len(idx), 'decks': len({s['deck'] for s in S}),
                 'median': {k_: cnt(k_) for k_ in KINDS}, 'words': float(np.median(words)), 'photo_bg': round(float(np.mean([s['bg'] for s in S])), 2),
                 'examples': [{'deck': slides[i]['deck'], 'slide': slides[i]['n'] + 1, 'boxes': slides[i]['boxes'], 'bg': slides[i]['bg']} for i in ex]})
json.dump({'slides': len(slides), 'families': fams}, open(os.path.join(a.out, 'layouts.json'), 'w'), indent=1)

COL = {'title': (220, 60, 60), 'text': (60, 90, 200), 'picture': (40, 160, 90), 'icon': (230, 160, 30), 'data': (150, 60, 190), 'shape': (170, 170, 170)}
TW, TH, PAD = 240, 135, 10
def draw(img, ox, oy, sl, scale=TW / 1920):
    g = ImageDraw.Draw(img)
    g.rectangle([ox, oy, ox + TW, oy + TH], fill=(225, 240, 230) if sl['bg'] else (255, 255, 255), outline=(0, 0, 0))
    for kind in ['shape', 'picture', 'data', 'icon', 'text', 'title']:
        for k_, b in sl['boxes']:
            if k_ != kind: continue
            x, y, w, h = [v * scale for v in b[:4]]
            g.rectangle([ox + x, oy + y, ox + x + w, oy + y + h], fill=COL[kind] + (90,), outline=COL[kind])
cols = 4; rows = len(fams)
img = Image.new('RGB', (PAD + cols * (TW + PAD), rows * (TH + 34 + PAD) + PAD), (245, 245, 245))
g = ImageDraw.Draw(img, 'RGBA')
try: font = ImageFont.truetype('arial.ttf', 15)
except Exception: font = ImageFont.load_default()
for r, fm in enumerate(fams):
    oy = PAD + r * (TH + 34 + PAD)
    g.text((PAD, oy), f"#{fm['family']}  {fm['share'] * 100:.1f}% of slides · {fm['decks']} decks · {fm['words']:.0f} words", fill=(0, 0, 0), font=font)
    for c, ex in enumerate(fm['examples'][:cols]):
        dimg = Image.new('RGBA', img.size, (0, 0, 0, 0)); draw(dimg, PAD + c * (TW + PAD), oy + 24, ex); img.paste(dimg, (0, 0), dimg)
img.save(os.path.join(a.out, 'layouts.png'))
print('families', len(fams), 'written', a.out)
