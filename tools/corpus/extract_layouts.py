# Reads the human decks in C:/Users/22178/Deckly-corpus/pptx and keeps only the GEOMETRY of each slide:
# which kind of element sits where (normalised 0-1 boxes), text sizes and lengths. No text, no images.
# Output: C:/Users/22178/Deckly-corpus/layouts.jsonl (one slide per line).
import glob, json, os, sys
from pptx import Presentation
from pptx.util import Emu
from pptx.enum.shapes import MSO_SHAPE_TYPE, PP_PLACEHOLDER
ROOT = 'C:/Users/22178/Deckly-corpus'
TITLE = {PP_PLACEHOLDER.TITLE, PP_PLACEHOLDER.CENTER_TITLE, PP_PLACEHOLDER.VERTICAL_TITLE}
SKIP = {PP_PLACEHOLDER.SLIDE_NUMBER, PP_PLACEHOLDER.FOOTER, PP_PLACEHOLDER.DATE, PP_PLACEHOLDER.HEADER}

def text_stats(sh):
    if not getattr(sh, 'has_text_frame', False) or not sh.has_text_frame: return 0, 0, None
    tf = sh.text_frame; txt = tf.text.strip(); paras = [p for p in tf.paragraphs if p.text.strip()]
    sizes = [r.font.size.pt for p in tf.paragraphs for r in p.runs if r.font.size]
    return len(txt), len(paras), (max(sizes) if sizes else None)

def kind_of(sh):
    if sh.is_placeholder:
        t = sh.placeholder_format.type
        if t in SKIP: return None
        if t in TITLE: return 'title'
        if t == PP_PLACEHOLDER.SUBTITLE: return 'subtitle'
        if t == PP_PLACEHOLDER.PICTURE: return 'image'
    st = sh.shape_type
    if st == MSO_SHAPE_TYPE.PICTURE: return 'image'
    if st == MSO_SHAPE_TYPE.GROUP: return 'group'
    if getattr(sh, 'has_chart', False) and sh.has_chart: return 'chart'
    if getattr(sh, 'has_table', False) and sh.has_table: return 'table'
    if st == MSO_SHAPE_TYPE.LINE: return 'line'
    n, _, _ = text_stats(sh)
    if n: return 'text'
    return 'shape'

out = open(f'{ROOT}/layouts.jsonl', 'w', encoding='utf-8'); n_ok = n_bad = 0
for f in sorted(glob.glob(f'{ROOT}/pptx/*.pptx')):
    try: prs = Presentation(f)
    except Exception: n_bad += 1; continue
    W, H = prs.slide_width or Emu(9144000), prs.slide_height or Emu(6858000)
    for si, s in enumerate(prs.slides):
        els = []
        for sh in s.shapes:
            if sh.left is None or sh.width is None: continue
            try: k = kind_of(sh)
            except Exception: continue
            if not k: continue
            x, y, w, h = sh.left / W, sh.top / H, sh.width / W, sh.height / H
            if w <= 0 or h <= 0 or x > 1 or y > 1 or x + w < 0 or y + h < 0: continue
            n, paras, size = text_stats(sh)
            if k in ('text', 'title', 'subtitle') and not n: continue
            els.append({'k': k, 'b': [round(x, 3), round(y, 3), round(w, 3), round(h, 3)], 'chars': n, 'paras': paras, 'pt': size})
        if els:
            out.write(json.dumps({'deck': os.path.basename(f), 'slide': si, 'ratio': round(W / H, 3), 'els': els}) + '\n'); n_ok += 1
print('slides', n_ok, 'unreadable decks', n_bad)
