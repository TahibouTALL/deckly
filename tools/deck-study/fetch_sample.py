"""Download a study sample of real presentations (PPTX) - human and AI - for tools/deck-study/measure.py.

    python tools/deck-study/fetch_sample.py DATA_DIR [--human 300] [--ai 30]

Human: PPTAgent / Zenodo10K (huggingface.co/datasets/Forceless/Zenodo10K), open licences (CC BY, CC BY-SA, CC0),
uploaded before 2022-11-30 (before mainstream generative AI: "human probable", not verified one by one), 0.3-12 MB,
one file per Zenodo record, fixed random sample.
AI: scraperai/awesome-presentations (CC0), 30 decks made end to end by Prezka AI from one prompt each.
The files stay in DATA_DIR (outside the repo); only the measures are kept (docs/ai-kb/study/).
"""
import argparse, csv, json, os, random, subprocess, sys, urllib.parse

ap = argparse.ArgumentParser()
ap.add_argument('data'); ap.add_argument('--human', type=int, default=300); ap.add_argument('--ai', type=int, default=30)
# a second batch: --exclude the first sample.csv (its decks are never taken again), --start the first number (h300...)
ap.add_argument('--exclude', default=''); ap.add_argument('--start', type=int, default=0)
a = ap.parse_args()
os.makedirs(os.path.join(a.data, 'human'), exist_ok=True); os.makedirs(os.path.join(a.data, 'ai'), exist_ok=True)

def curl(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 1000: return True
    r = subprocess.run(['curl', '-sL', '--fail', '--max-time', '300', '-o', dst, url])
    if r.returncode != 0 and os.path.exists(dst): os.remove(dst)
    return r.returncode == 0

rows = []
# ---- human sample ----
import pandas as pd
pq = os.path.join(a.data, 'z10k.parquet')
curl('https://huggingface.co/datasets/Forceless/Zenodo10K/resolve/main/data/pptx-00000-of-00001.parquet', pq)
d = pd.read_parquet(pq)
d = d[d['license'].isin(['cc-by-4.0', 'cc-by-sa-4.0', 'cc-zero', 'cc-by']) & (d['created'].str[:10] < '2022-11-30')
      & (d['size'].between(300_000, 12_000_000)) & d['filename'].str.lower().str.endswith('.pptx')]
d = d.assign(rec=d['url'].str.extract(r'/records/(\d+)/')[0]).drop_duplicates('rec').drop_duplicates('title')
if a.exclude:
    seen = {r['source'].rsplit('/', 1)[-1] for r in csv.DictReader(open(a.exclude, encoding='utf-8'))}
    d = d[~('zenodo.' + d['rec']).isin(seen) & ~d['doi'].astype(str).str.rsplit('/', n=1).str[-1].isin(seen)]
pick = d.sample(n=min(a.human, len(d)), random_state=20261216 + a.start)
# Zenodo takes about a minute to start each file: 8 at a time (well under its rate limit)
from concurrent.futures import ThreadPoolExecutor
def get(ir):
    i, r = ir
    ok = curl(urllib.parse.quote(r.url, safe=':/?=&'), os.path.join(a.data, 'human', f'h{i:03d}.pptx'))
    print('human', i + 1 - a.start, len(pick), 'ok' if ok else 'FAILED', flush=True)
    return {'id': f'h{i:03d}', 'group': 'human', 'ok': ok, 'title': r.title, 'licence': r.license, 'created': r.created[:10], 'source': f'https://doi.org/{r.doi}'}
with ThreadPoolExecutor(8) as ex: rows += list(ex.map(get, enumerate(pick.itertuples(), a.start)))

# ---- AI sample ----
tree = json.loads(subprocess.run(['curl', '-s', 'https://api.github.com/repos/scraperai/awesome-presentations/git/trees/HEAD?recursive=1'], capture_output=True, text=True).stdout)
ai = [t['path'] for t in tree.get('tree', []) if t['path'].endswith('.pptx')][: a.ai]
for i, p in enumerate(ai):
    dst = os.path.join(a.data, 'ai', f'a{i:03d}.pptx')
    ok = curl('https://raw.githubusercontent.com/scraperai/awesome-presentations/HEAD/' + urllib.parse.quote(p), dst)
    rows.append({'id': f'a{i:03d}', 'group': 'ai', 'ok': ok, 'title': os.path.basename(p)[:-5], 'licence': 'CC0', 'created': '', 'source': 'https://github.com/scraperai/awesome-presentations/blob/HEAD/' + p})
    print('ai', i + 1, len(ai), 'ok' if ok else 'FAILED', flush=True)

with open(os.path.join(a.data, f'sample{a.start or ""}.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
print('done', sum(r['ok'] for r in rows), 'of', len(rows))
