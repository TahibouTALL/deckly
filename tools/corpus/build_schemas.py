# Turns layouts.jsonl (raw geometry of human slides) into clean layout schemas for Deckly:
# 16:9 only, title identified, logos and decorative bits dropped, walls of text and clutter rejected,
# near-duplicates merged. Output: app/assets/kb/human-layouts.json (small, shipped with the app).
import json, math, collections
ROOT = 'C:/Users/22178/Deckly-corpus'
OUT = 'C:/Users/22178/Deckly/app/assets/kb/human-layouts.json'
area = lambda b: b[2] * b[3]
def inter(a, b):
    w = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]); h = min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1])
    return max(0, w) * max(0, h)

def clean(s):
    if abs(s['ratio'] - 16 / 9) > 0.05: return None, 'ratio'
    els = []
    for e in s['els']:
        b = [max(0, e['b'][0]), max(0, e['b'][1]), min(e['b'][2], 1 - max(0, e['b'][0])), min(e['b'][3], 1 - max(0, e['b'][1]))]
        if b[2] <= 0.01 or b[3] <= 0.01: continue
        if e['k'] == 'image' and area(b) < 0.02: continue          # logos, icons in corners
        if e['k'] in ('shape', 'line') and area(b) < 0.003: continue
        if e['k'] == 'shape' and area(b) > 0.9: continue           # full-slide background
        els.append({**e, 'b': [round(v, 3) for v in b]})
    texts = [e for e in els if e['k'] in ('text', 'title', 'subtitle')]
    if not texts: return None, 'no text'
    if len(els) > 9: return None, 'cluttered'
    if sum(e['chars'] for e in texts) > 700: return None, 'wall of text'
    if any(e['chars'] > 120 and (e['pt'] or 18) < 14 for e in texts): return None, 'tiny text'
    # the title: a title placeholder, else the top-most short text with the biggest size
    t = [e for e in els if e['k'] == 'title']
    if not t:
        cand = [e for e in texts if e['chars'] <= 90 and e['b'][1] < 0.45]
        cand.sort(key=lambda e: (-(e['pt'] or 0), e['b'][1]))
        t = cand[:1]
        if not t: return None, 'no title'
    title = t[0]
    roles = []
    for e in els:
        r = 'title' if e is title else ('subtitle' if e['k'] == 'subtitle' else ('body' if e['k'] in ('text', 'title') else e['k']))
        roles.append({'r': r, 'b': e['b'], 'chars': e['chars'], 'paras': e['paras']})
    # heavy overlap between two text boxes = broken slide
    tx = [x for x in roles if x['r'] in ('title', 'subtitle', 'body')]
    for i in range(len(tx)):
        for j in range(i + 1, len(tx)):
            if inter(tx[i]['b'], tx[j]['b']) > 0.3 * min(area(tx[i]['b']), area(tx[j]['b'])): return None, 'overlap'
    return roles, None

def sig(roles):  # coarse signature to merge near-duplicates (same roles on a 6x6 grid)
    return tuple(sorted((x['r'], round(x['b'][0] * 6), round(x['b'][1] * 6), round(x['b'][2] * 6), round(x['b'][3] * 6)) for x in roles))

def kind(roles):
    n = collections.Counter(x['r'] for x in roles)
    if n['chart']: return 'chart'
    if n['table']: return 'table'
    if n['image'] >= 3: return 'gallery'
    if n['image']: return 'image+text' if n['body'] else 'image'
    if n['body'] >= 3: return 'columns'
    if n['body'] == 0 and n['subtitle'] == 0: return 'statement'
    return 'text'

why = collections.Counter(); seen = {}; out = []
for l in open(f'{ROOT}/layouts.jsonl', encoding='utf-8'):
    s = json.loads(l); roles, bad = clean(s)
    if bad: why[bad] += 1; continue
    k = sig(roles)
    if k in seen: seen[k]['n'] += 1; continue
    item = {'id': f"{s['deck'][:-5]}-{s['slide']}", 'kind': kind(roles), 'els': roles, 'n': 1}
    seen[k] = item; out.append(item)
# what the human decks teach: medians over the kept slides (the AI reads these before deciding)
import statistics as S
def med(v): return round(S.median(v), 3) if v else None
TT = [e for x in out for e in x['els'] if e['r'] == 'title']; II = [e for x in out for e in x['els'] if e['r'] == 'image']
BB = [e for x in out for e in x['els'] if e['r'] == 'body']
learned = {
  'slides': len(out), 'from_slides': sum(x['n'] for x in out),
  'title_left_margin': med([e['b'][0] for e in TT if e['b'][0] < 0.3]), 'title_top': med([e['b'][1] for e in TT if e['b'][1] < 0.3]),
  'title_height': med([e['b'][3] for e in TT]), 'title_centered_share': round(sum(abs(e['b'][0] + e['b'][2] / 2 - 0.5) < 0.03 and e['b'][0] > 0.12 for e in TT) / max(1, len(TT)), 2),
  'slides_with_image_share': round(sum(any(e['r'] == 'image' for e in x['els']) for x in out) / max(1, len(out)), 2),
  'image_area_median': med([e['b'][2] * e['b'][3] for e in II]), 'image_full_bleed_share': round(sum(e['b'][2] * e['b'][3] > 0.8 for e in II) / max(1, len(II)), 2),
  'body_width_median': med([e['b'][2] for e in BB]), 'body_chars_median': med([e['chars'] for e in BB]),
  'elements_per_slide_median': med([len(x['els']) for x in out]),
  'kinds': dict(collections.Counter(x['kind'] for x in out)),
}
print('learned', learned)
json.dump({'source': 'Zenodo10K (CC BY 4.0 / CC0), geometry only; credits in Deckly-corpus/credits.csv', 'learned': learned, 'layouts': out}, open(OUT, 'w', encoding='utf-8'), separators=(',', ':'))
print('kept', len(out), 'rejected', dict(why), 'by kind', dict(collections.Counter(x['kind'] for x in out)))
