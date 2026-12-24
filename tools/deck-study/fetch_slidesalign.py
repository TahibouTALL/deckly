# read only the slide XML of remote PPTX files (HTTP ranges), same fields as ext.py
import json,urllib.request as u,urllib.parse as q,concurrent.futures as cf,sys,random,struct,zlib,re,time,collections,os
import xml.etree.ElementTree as ET
R="https://huggingface.co/";T,out,lim=sys.argv[1],sys.argv[2],float(sys.argv[3]);t0=time.time()
want={'Gamma':110,'Kimi-Standard':45,'Kimi-Smart':45,'Skyworks':45,'Zhipu':45,'Quake':45}
done=json.load(open(out,encoding='utf8')) if os.path.exists(out) else {}
random.seed(23);by={}
for t in json.load(open(T)): by.setdefault(t.split('/')[0],[]).append(t)
jobs=[]
for p,n in want.items():
    l=sorted(by[p]);random.shuffle(l);jobs+=[(f"{p}_{i:03d}",t) for i,t in enumerate(l[:n]) if f"{p}_{i:03d}" not in done]
random.shuffle(jobs);B=[0]
def rng(url,a,b):
    d=u.urlopen(u.Request(url,headers={'Range':f'bytes={a}-{b}'}),timeout=25).read();B[0]+=len(d);return d
N={'a':'{http://schemas.openxmlformats.org/drawingml/2006/main}','p':'{http://schemas.openxmlformats.org/presentationml/2006/main}'}
def parse(x,k):
    r=ET.fromstring(x);L=[]
    for sp in r.iter(N['p']+'sp'):
        ph=sp.find('.//'+N['p']+'ph');ti=ph is not None and ph.get('type') in('title','ctrTitle');off=sp.find('.//'+N['a']+'off')
        X,Y=(int(off.get('x')),int(off.get('y'))) if off is not None else (0,0)
        for g in sp.iter(N['a']+'p'):
            rs=g.findall(N['a']+'r');s=''.join((z.findtext(N['a']+'t') or '') for z in rs).strip()
            if not s: continue
            z=[int(e.get('sz'))/100*12700*k for e in (y.find(N['a']+'rPr') for y in rs) if e is not None and e.get('sz')]
            L.append({'t':s,'px':round(max(z)) if z else None,'y':round(Y*k),'x':round(X*k),'title':ti})
    return {'p':L,'pic':sum(1 for _ in r.iter(N['p']+'pic')),'notes':''}
def one(j):
    n,t=j
    if time.time()-t0>lim: return n,t,None,'time'
    try:
        f=[x for x in json.load(u.urlopen(R+"api/datasets/Yqy6/Slides-Align/tree/main/"+q.quote(t),timeout=25)) if x['path'].lower().endswith('.pptx')]
        if not f: return n,t,None,'nofile'
        S=f[0]['size'];r=u.urlopen(u.Request(R+"datasets/Yqy6/Slides-Align/resolve/main/"+q.quote(f[0]['path']),headers={'Range':f'bytes={max(0,S-65536)}-{S-1}'}),timeout=25)
        url=r.geturl();tail=r.read();B[0]+=len(tail);e=tail.rfind(b'PK\5\6');sz,of=struct.unpack('<II',tail[e+12:e+20])
        cd=tail[of-(S-len(tail)):] if of>=S-len(tail) else rng(url,of,of+sz-1)
        E={};i=0
        while cd[i:i+4]==b'PK\1\2':
            m,=struct.unpack('<H',cd[i+10:i+12]);cs,=struct.unpack('<I',cd[i+20:i+24]);a,b,c=struct.unpack('<HHH',cd[i+28:i+34]);o,=struct.unpack('<I',cd[i+42:i+46])
            E[cd[i+46:i+46+a].decode('utf8','replace')]=(o,cs,m);i+=46+a+b+c
        K=sorted((v[0],v[0]+v[1]+400,k) for k,v in E.items() if re.fullmatch(r'ppt/(slides/slide\d+|presentation|notesSlides/notesSlide\d+)\.xml',k))
        G=[]
        for a,b,k in K:
            if G and a-G[-1][1]<40000: G[-1][1]=max(b,G[-1][1]);G[-1][2].append(k)
            else: G.append([a,b,[k]])
        X={}
        for a,b,ks in G:
            d=rng(url,a,min(b,S-1))
            for k in ks:
                o,cs,m=E[k];h=o-a;x,y=struct.unpack('<HH',d[h+26:h+30]);raw=d[h+30+x+y:h+30+x+y+cs];X[k]=zlib.decompress(raw,-15) if m==8 else raw
        k=1920/int(re.search(rb'sldSz[^>]*?cx="(\d+)"',X['ppt/presentation.xml']).group(1))
        num=lambda s:int(re.search(r'(\d+)\.xml',s).group(1))
        D=[parse(X[s],k) for s in sorted((s for s in X if '/slides/' in s),key=num)]
        nn=[s for s in X if 'notesSlide' in s]
        for s in nn:
            if num(s)<=len(D): D[num(s)-1]['notes']=' '.join(p['t'] for p in parse(X[s],k)['p'])
        return n,t,D,'ok'
    except Exception as e: return n,t,None,'err '+repr(e)[:70]
with cf.ThreadPoolExecutor(12) as ex: res=list(ex.map(one,jobs))
for n,t,D,s in res:
    if D: done[n]=D
json.dump(done,open(out,'w',encoding='utf8'),ensure_ascii=False)
print(collections.Counter(r[3] for r in res),collections.Counter(k.rsplit('_',1)[0] for k in done),round(B[0]/1e6,1),'MB',round(time.time()-t0),'s')
