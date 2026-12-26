# People for the streets and for walking on foot, from MakeHuman's CC0 data (npm package ara3d-data, assets/): body, clothes, hair, shoes, skeleton.
# python3 -I data/people.py <assets folder>  ->  site/people.json, site/people/<id>.webp
import gzip,json,struct,sys,os,base64,numpy as np,warnings
from PIL import Image,ImageFilter
warnings.filterwarnings('ignore')
A=sys.argv[1].rstrip('/')+'/';OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'site')
def pack(f):
    b=gzip.open(A+f).read();n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);o=8+n
    T=dict(Uint32Array='<u4',Float32Array='<f4',Uint8Array='u1',Uint16Array='<u2',Int16Array='<i2')
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
BM,B=pack('base.pack');TM,TD=pack('targets.pack');CAT=json.load(open(A+'catalog.json'));BASE=B['positions'].reshape(-1,3).astype(float)
def target(P,name,k):
    o,n,s=TM['targets'][name];i=slice(o,o+n);f=lambda a,b:np.cumsum((TD[a][i].astype(int)|(TD[b][i].astype(int)<<8)).astype(np.uint16).astype(np.int16).astype(int))*s
    ids=np.cumsum(TD['idx'][i].astype(np.int64));P[ids]+=np.stack([f('xlo','xhi'),f('ylo','yhi'),f('zlo','zhi')],1)*k
BONES={b['name']:b for b in BM['bones']};KEEP=['root','spine05','spine04','spine03','spine02','spine01','neck01','head','clavicle.L','upperarm01.L','lowerarm01.L','wrist.L','clavicle.R','upperarm01.R','lowerarm01.R','wrist.R','upperleg01.L','lowerleg01.L','foot.L','upperleg01.R','lowerleg01.R','foot.R']
def near(n):
    while n not in KEEP:n=BONES[n]['parent'] or 'root'
    return KEEP.index(n)
MAP=np.array([near(b['name']) for b in BM['bones']])
W=np.zeros((len(BASE),len(KEEP)))
for v in range(len(BASE)):
    a,b=B['wOff'][v],B['wOff'][v+1]
    np.add.at(W[v],MAP[B['wBone'][a:b]],B['wVal'][a:b])
def proxy(f,P):
    m,d=pack(f);r=d['refs'].reshape(-1,3);w=d['weights'].reshape(-1,3)[...,None];sc=[1,1,1]
    for k,z in enumerate(m.get('scale') or []):
        if z:sc[k]=abs(P[z[0]][k]-P[z[1]][k])/z[2]
    p=(P[r]*w).sum(1)+d['offsets'].reshape(-1,3)*np.array(sc);q=(W[r]*w).sum(1);return m,d,p,q,r
def part(d,p,q,skip,box,double=False):
    out=[];o=0
    for n in d['faceSizes'].tolist():
        v=d['faceVerts'][o:o+n];t=d['faceUVs'][o:o+n];o+=n
        if skip is not None and all(skip[x] for x in v):continue
        for k in range(1,n-1):out.append(((v[0],t[0]),(v[k],t[k]),(v[k+1],t[k+1])))
    uv=d['uvs'].reshape(-1,2);x0,y0,s=box;return out,p,q,np.stack([x0+np.clip(uv[:,0]%1.0001,.002,.998)*s,y0+(1-np.clip(uv[:,1]%1.0001,.002,.998))*s],1)
def cat(k,i):return next(o for o in CAT[k] if o['id']==i)
P0=[ # id, sex, outfit, hair, shoes, skin, height share, texture variant, eyebrow
 ('m1','male','male_casualsuit05','short04','shoes03','young_asian_male',.55,'diffuse'),('m2','male','male_casualsuit03','short02','shoes01','young_caucasian_male',.525,'diffuse'),('m3','male','male_elegantsuit01','short01','shoes02','young_caucasian_male2',.565,'diffuse'),
 ('w1','female','female_casualsuit01','long01','shoes01','young_asian_female',.555,'solid'),('w2','female','female_elegantsuit01','bob01','shoes05','young_caucasian_female',.55,'diffuse'),('w3','female','toigo_dress_with_tiered_skirt','ponytail01','shoes05','young_caucasian_female2',.57,'diffuse')]
os.makedirs(OUT+'/people',exist_ok=True);R=[]
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def image(f,s,mode='RGB'):
    m=Image.open(A+'textures/'+f);m=m.convert('RGBA' if mode=='RGBA' else 'RGB');return m.resize((s,s),Image.LANCZOS)
for pid,sex,of,hf,sf,sk,hh,var in P0:
    P=BASE.copy()
    for t,k in [(f'macrodetails/asian-{sex}-young',.45),(f'macrodetails/caucasian-{sex}-young',.55),(f'macrodetails/universal-{sex}-young-averagemuscle-averageweight',1),(f'macrodetails/height/{sex}-young-averagemuscle-averageweight-maxheight',max(0,hh*2-1)),(f'macrodetails/proportions/{sex}-young-averagemuscle-averageweight-idealproportions',.6)]:
        if t in TM['targets']:target(P,t,k)
        else:print('no',t)
    P*=.1;o=cat('outfits',of);h=cat('hair',hf);s=cat('shoes',sf);sc=cat('skins',sk);parts=[];gone=np.zeros(len(P),bool)
    im=Image.new('RGBA',(1024,1024),(128,110,100,255));ot=o['material'];cl=image(ot.get(var) or ot['diffuse'],512)
    if var=='solid':cl=Image.eval(cl,lambda v:int(v*.86)).filter(ImageFilter.GaussianBlur(9));j=np.array(image(ot['diffuse'],512).crop((0,218,366,512)));g=(j.max(2).astype(int)-j.min(2)<16)&(j.min(2)>165);j[g]=(88,118,156);cl.paste(Image.fromarray(j),(0,218)) # plain top, real jeans
    im.paste(cl,(0,0));im.paste(image(sc['material']['diffuse'],512),(512,0));hm=image(h['material']['diffuse'],512,'RGBA')
    im.paste(hm,(0,512));im.paste(image(s['material']['diffuse'],256),(512,512))
    for obj,box in((o,(0,0,.5)),(s,(.5,.5,.25)),(h,(0,.5,.5))):
        m,d,p,q,r=proxy(obj['file'],P);gone[d['deleteVerts']]=True;parts.append(part(d,p,q,None,box))
    im.paste(image('eyes_%s.png'%('blackbrown' if pid in('m1','m3','w1') else 'darkbrown' if pid=='m2' else 'brown'),256),(512,768));eb=cat('eyebrows',dict(m1='eyebrow006',m2='eyebrow009',m3='eyebrow010',w1='eyebrow001',w2='eyebrow002',w3='eyebrow003')[pid]);im.paste(image(eb['material']['diffuse'],256,'RGBA'),(768,512))
    gone[W[:,KEEP.index('neck01')]+W[:,KEEP.index('head')]>.35]=False;q4=B['faceVerts'].reshape(-1,4).astype(int);t4=B['faceUVs'].reshape(-1,4);ok=(q4.max(1)<13380)&~gone[q4].all(1);hd=B['regions'][q4].max(1)==0 # the body itself: the head in full, the rest only where no cloth covers it
    head=[]
    for f in(hd,~hd):
        k=ok&f;head.append(part(dict(faceSizes=np.full(k.sum(),4),faceVerts=q4[k].ravel(),faceUVs=t4[k].ravel(),uvs=B['uvs']),P,W,None,(.5,0,.5)))
    m,d,p,q,r=proxy('proxies/eyes_low-poly.pack',P);ey=part(d,p,q,None,(.5,.75,.25));m,d,p,q,r=proxy(eb['file'],P);p=p+[0,0,.0012];br=part(d,p,q,None,(.75,.5,.25));br=([t for t in br[0] if max(np.linalg.norm(p[t[a][0]]-p[t[a-1][0]]) for a in(0,1,2))<.02],)+br[1:];parts=[head[0],ey,br,head[1]]+parts
    hr=parts[-1][1];lk=np.where(B['regions'][:13380]==0)[0];c=P[B['regions']==0].mean(0) # the scalp shrinks a little under the hair, so that it never shows through
    ds=np.array([np.min(((hr-P[v])**2).sum(1)) for v in lk])**.5;up=P[lk]-c;ln=np.linalg.norm(up,axis=1);st=lambda v:np.clip(v,0,1)**2*(3-2*np.clip(v,0,1));k=np.maximum(st((up[:,1]-.075)/.035),st((-.01-up[:,2])/.04)*st((up[:,1]+.06)/.04)*st((.085-np.abs(up[:,0]))/.012))*st((.035-ds)/.02);P[lk]-=up/ln[:,None]*(k*.011)[:,None]
    key={};V=[];I=[];pn=[]
    for k,(tri,p,q,uv) in enumerate(parts):
        n=np.zeros_like(p)
        for t in tri:
            a,b,c=[x[0] for x in t];f=np.cross(p[b]-p[a],p[c]-p[a])
            for x in(a,b,c):n[x]+=f
        n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
        if k==3:hn=len(I)
        for t in tri:
            for x in t:
                z=(k,int(x[0]),int(x[1]))
                if z not in key:key[z]=len(V);V.append((p[x[0]],n[x[0]],uv[x[1]],q[x[0]]))
                I.append(key[z])
    pos=np.array([v[0] for v in V]);nor=np.array([v[1] for v in V]);uv=np.array([v[2] for v in V]);w=np.array([v[3] for v in V]);y0=pos[:,1].min();pos[:,1]-=y0
    j=np.argsort(-w,1)[:,:4];ww=np.take_along_axis(w,j,1);ww/=ww.sum(1,keepdims=True)+1e-9;ww=np.round(ww*255)
    jt={n:P[ix].mean(0)-[0,y0,0] for n,ix in BM['joints'].items()}
    heads=[[round(float(x),4) for x in jt[BONES[n]['head']]] for n in KEEP]
    im.save(f'{OUT}/people/{pid}.webp',quality=84,method=5);print(pid,'height',round(pos[:,1].max(),2),'v',len(V),'t',len(I)//3)
    R.append(dict(id=pid,hn=hn,h=round(float(pos[:,1].max()),3),p=b64(np.round(pos*10000).astype('<i2')),n=b64(np.round(nor*127).astype('i1')),u=b64(np.round(uv*65535).astype('<u2')),j=b64(j.astype('u1')),w=b64(ww.astype('u1')),i=b64(np.array(I,'<u2')),heads=heads))
par=[]
for n in KEEP:
    q=BONES[n]['parent']
    while q and q not in KEEP:q=BONES[q]['parent']
    par.append(KEEP.index(q) if q else -1)
json.dump(dict(bones=KEEP,parent=par,people=R),open(OUT+'/people.json','w'),separators=(',',':'));print(os.path.getsize(OUT+'/people.json')//1024,'KB')
