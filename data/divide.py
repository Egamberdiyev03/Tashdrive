"""Lines between opposite directions where a street is mapped as two one-way carriageways lying side by side -> site/divide.json
{"<ix>_<iy>": [[kind, gap, x, z, x, z, ...], ...]} in decimetres, z south; kind 2 double solid line, 3 striped strip as wide as the gap"""
import sys,math,json,collections;sys.path.insert(0,'data')
import city,shapely
from shapely.geometry import *
from shapely.ops import unary_union,linemerge
from shapely.strtree import STRtree
city.setup();P=city.P;E=[e for e in P['E'] if e['c'] in city.BIG and not e['link'] and e['w']>5];O=[e for e in E if e['ow'] and e['n']!="Shota Rustaveli ko'chasi"]
T=STRtree([e['g'] for e in O]);A=STRtree([e['g'] for e in P['E'] if e['c'] in city.BIG]);AE=[e for e in P['E'] if e['c'] in city.BIG]
JT=STRtree(P['junc']);X=[g for c,g in P['inf'] if c=='crossing' and g.geom_type=='Point'];XT=STRtree(X)
runs=[]
for i,e in enumerate(O):
    L=e['g'].length;n=max(1,round(L/4));cur=[]
    for k in range(n+1):
        s=L*k/n;p=e['g'].interpolate(s);h=city.head(e['g'],s);nx,ny=-math.sin(h),math.cos(h);best=None # n: to the left, where the other direction runs
        for j in T.query(p.buffer(21)):
            f=O[j]
            if j==i:continue
            q=f['g'].interpolate(f['g'].project(p));d=(q.x-p.x)*nx+(q.y-p.y)*ny
            if d<2 or abs((q.x-p.x)*math.cos(h)+(q.y-p.y)*math.sin(h))>2.5:continue
            hf=city.head(f['g'],f['g'].project(p))
            if math.cos(hf-h)>-.9:continue
            g=d-(e['w']+f['w'])/2
            if g<6.05 and (best is None or d<best[0]):best=(d,g,f['w'])
        if best and math.sin(h)+1e-9*math.cos(h)>=0:
            d,g,wf=best;a=e['w']/2+g/2;cur.append((p.x+nx*a,p.y+ny*a,nx,ny,max(0,g)))
        else:
            if len(cur)>1:runs.append(cur)
            cur=[]
    if len(cur)>1:runs.append(cur)
out=collections.defaultdict(list);tot=collections.Counter()
def cut(l): # open at junctions, zebras and wherever a street crosses
    c=[P['junc'][k] for k in JT.query(l)]+[X[k].buffer(4.5) for k in XT.query(l.buffer(2.5)) if X[k].distance(l)<2.5]
    for k in A.query(l):
        e=AE[k]
        if e['g'].crosses(l):c.append(e['g'].intersection(l.buffer(6)).buffer(e['w']/2+1.5))
    return l.difference(unary_union(c)) if c else l
def put(l,*kind):
    b=l.bounds
    for ix in range(math.floor(b[0]/500),math.floor(b[2]/500)+1):
        for iy in range(math.floor(b[1]/500),math.floor(b[3]/500)+1):
            for q in city.lines(l.intersection(box(ix*500,iy*500,ix*500+500,iy*500+500))):
                if q.length<1.5:continue
                out[f'{ix}_{iy}'].append([*kind,*[v for x,y in q.simplify(.12).coords for v in(round(x*10),round(-y*10))]]);tot[kind[0]]+=q.length
for r in runs:
    k=0
    while k<len(r)-1: # stretches with one manner of marking
        wide=r[k][4]>1.5;m=k+1
        while m<len(r) and (r[m][4]>1.5)==wide and (not wide or abs(r[m][4]-r[k][4])<.8):m+=1
        s=r[k:min(m+1,len(r))];k=m
        g=sorted(q[4] for q in s)[len(s)//2]
        for l in city.lines(cut(LineString([q[:2] for q in s]))):put(l,*((3,round(g*10)) if wide else (2,0)))
json.dump(out,open('site/divide.json','w'),separators=(',',':'));print(len(runs),{k:round(v/1000,1) for k,v in tot.items()},'km',len(json.dumps(out,separators=(',',':')))//1000,'KB')
