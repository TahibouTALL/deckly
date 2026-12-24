# Picks ~400 human-made decks from Zenodo10K (Hugging Face, Forceless/Zenodo10K) whose licence allows
# commercial use (CC BY 4.0, CC0), 0.3-5 MB each, and downloads them to C:/Users/22178/Deckly-corpus/pptx.
# Writes credits.csv (title, DOI, licence) as CC BY asks. Run: python -X utf8 fetch_corpus.py
import json, os, random, urllib.parse, urllib.request, csv, time
import pandas as pd
ROOT = 'C:/Users/22178/Deckly-corpus'; OUT = ROOT + '/pptx'; os.makedirs(OUT, exist_ok=True)
d = pd.read_parquet(ROOT + '/index.parquet')
d = d[d.license.isin(['cc-by-4.0', 'cc-zero']) & d['size'].between(300_000, 5_000_000)]
d = d[d.created.str[:4] >= '2019'].drop_duplicates('checksum')
sib = json.load(urllib.request.urlopen('https://huggingface.co/api/datasets/Forceless/Zenodo10K'))['siblings']
paths = {}
for s in sib:
    p = s['rfilename']
    if p.startswith('pptx/'): paths.setdefault(p.split('/', 3)[3].split('-', 1)[-1], p)
d = d[d.filename.isin(paths)]
random.seed(7); pick = d.sample(min(400, len(d)), random_state=7)
print('candidates', len(d), 'picked', len(pick), 'MB', round(pick['size'].sum() / 1e6))
with open(ROOT + '/credits.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['file', 'title', 'doi', 'license'])
    ok = 0
    for i, r in enumerate(pick.itertuples()):
        dst = f'{OUT}/{i:03d}.pptx'
        if not os.path.exists(dst):
            url = 'https://huggingface.co/datasets/Forceless/Zenodo10K/resolve/main/' + urllib.parse.quote(paths[r.filename])
            try: urllib.request.urlretrieve(url, dst); ok += 1
            except Exception as e: print('fail', i, e); continue
        w.writerow([f'{i:03d}.pptx', r.title, r.doi, r.license])
        if i % 50 == 0: print(i, flush=True)
print('done', ok)
