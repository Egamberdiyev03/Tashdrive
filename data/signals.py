"""Traffic lights of Tashkent: mapped lights (Overture/OSM points) gathered into junctions, one pole for each way in -> site/signals.json
{"<ix>_<iy>": [x, z, heading/256, arm dm, kind, offset, ...]} with x, z in decimetres (z south), kind 0/1 first or second street, 2 pedestrian light"""
import pickle,math,json,collections,shapely,sys;sys.path.insert(0,'data')
import city;city.setup()
from shapely.geometry import *
from shapely.ops import unary_union
from shapely.strtree import STRtree
P=pickle.load(open('data/city.pkl','rb'));E=P['E'];MAIN=('trunk','primary','secondary','tertiary');RANK=dict(trunk=4,primary=4,secondary=3,tertiary=2,residential=1,unclassified=1)
S=[g for c,g in P['inf'] if c=='traffic_signals' and g.geom_type=='Point']
for e in E:
    if e['n']=="Shota Rustaveli ko'chasi" and e['ow']==1 and e['w']>10:e['w']=10.4
B=[e for e in E if e['c'] in RANK];T=STRtree([e['g'] for e in B])
S=[p for p in S if B[T.nearest(p)]['g'].distance(p)<6]
def cluster(pts,r):
    t=STRtree(pts);par=list(range(len(pts)))
    def f(i):
        while par[i]!=i:par[i]=par[par[i]];i=par[i]
        return i
    for i,p in enumerate(pts):
        for j in t.query(p.buffer(r)):
            if pts[j].distance(p)<=r:par[f(i)]=f(j)
    g=collections.defaultdict(list)
    for i in range(len(pts)):g[f(i)].append(pts[i])
    return list(g.values())
C=cluster(S,36);print('mapped lights',len(S),'groups',len(C))
# crossings of big streets with no light on the map
arms=collections.defaultdict(list)
for e in B:
    if e['link'] or e['c'] not in MAIN:continue
    k=list(e['g'].coords);h=lambda a,b:math.atan2(b[1]-a[1],b[0]-a[0]);arms[e['a']].append((e,h(k[0],k[1]),k[0]));arms[e['b']].append((e,h(k[-1],k[-2]),k[-1]))
dif=lambda a,b:abs(math.atan2(math.sin(a-b),math.cos(a-b)))
N=[Point(l[0][2]) for l in arms.values() if len(l)>=3 and sum(RANK[e['c']]>=3 for e,_,_ in l)>=2 and any(dif(a,b)>.7 and dif(a,b)<2.44 for _,a,_ in l for _,b,_ in l)]
ST=STRtree(S);new=0;byp=collections.defaultdict(list)
for l in arms.values():byp[(round(l[0][2][0]),round(l[0][2][1]))]+=l
for g in cluster(N,30):
    c=MultiPoint(g).centroid
    if S[ST.nearest(c)].distance(c)<75:continue
    out=[];big=set()
    for i in T.query(c.buffer(45)):
        e=B[i]
        if e['link'] or e['c'] not in MAIN or not e['g'].intersects(c.buffer(38).exterior):continue
        q=e['g'].intersection(c.buffer(38).exterior);q=q if q.geom_type=='Point' else list(q.geoms)[0] if hasattr(q,'geoms') else None
        if q is None or q.geom_type!='Point':continue
        a=math.atan2(q.y-c.y,q.x-c.x)
        if all(dif(a,b)>.75 for b,_ in out):out.append((a,RANK[e['c']]))
        else: out=[(b,max(r,RANK[e['c']]) if dif(a,b)<=.75 else r) for b,r in out]
    s=sorted((r for _,r in out),reverse=True)
    if len(out)>=4 and s[2]>=2 and s[0]>=3 or len(out)==3 and s[2]>=3: C.append(g);new+=1
print('added junctions',new)
O=collections.defaultdict(list);stat=collections.Counter()
for g in C:
    c=MultiPoint(g).centroid;r=max(24,max(p.distance(c) for p in g)+13)
    if r>75:stat['wide']+=1;r=75
    D=c.buffer(r);ring=D.exterior;loc=[B[i] for i in T.query(D) if B[i]['g'].intersects(D)];A=[]
    for e in loc:
        if RANK[e['c']]<2 and not any(e['g'].distance(p)<3 for p in g):continue
        k=e['g'].intersection(ring);pts=[k] if k.geom_type=='Point' else [q for q in getattr(k,'geoms',[]) if q.geom_type=='Point']
        for q in pts:
            s=e['g'].project(q);a=e['g'].interpolate(max(0,s-1.5));b=e['g'].interpolate(min(e['g'].length,s+1.5))
            for rev in((0,) if e['ow'] else(0,1)):
                h=math.atan2(b.y-a.y,b.x-a.x)+math.pi*rev
                if math.cos(h)*(c.x-q.x)+math.sin(h)*(c.y-q.y)>.45*r:A.append(dict(p=q,h=h,w=e['w'],ow=e['ow'],k=RANK[e['c']],link=e['link']))
    if not A:stat['none']+=1;continue
    A.sort(key=lambda a:-a['k']-(0 if a['link'] else .5));ax=A[0]['h'];turn=lambda a:abs(math.sin(a-ax))>.7071
    two=any(turn(a['h']) for a in A)
    # does another street really cross here? a street of the other direction inside the circle
    def across(h):
        o=[]
        for e in loc:
            if e['link'] and e['g'].length<40 or RANK[e['c']]<(1 if any(e['g'].distance(p)<3 for p in g) else 2):continue
            k=e['g'].intersection(D)
            for l in getattr(k,'geoms',[k]):
                if l.geom_type!='LineString':continue
                xs=list(l.coords)
                for u,v in zip(xs,xs[1:]):
                    if math.dist(u,v)>.5 and abs(math.sin(math.atan2(v[1]-u[1],v[0]-u[0])-h))>.6:o.append(LineString([u,v]).buffer(e['w']/2,cap_style='flat'))
        return unary_union(o) if o else Polygon()
    road=city.asphalt(D.buffer(45,quad_segs=1).envelope)[0].buffer(.35,quad_segs=2);off=int(c.x*7+c.y*13)%44;put=[]
    for a in A:
        h=a['h'];ux,uy=math.cos(h),math.sin(h);ray=LineString([a['p'],(a['p'].x+ux*2*r,a['p'].y+uy*2*r)]);X=across(h);x=ray.intersection(X) if not X.is_empty else X
        near=[ (p.x-a['p'].x)*ux+(p.y-a['p'].y)*uy for p in g if abs((p.y-a['p'].y)*ux-(p.x-a['p'].x)*uy)<a['w']/2+3]
        d=a['p'].distance(x)-4.5 if not x.is_empty else min(near)-1 if near else None
        if d is None:stat['skip']+=1;continue
        d=max(-6,min(d,2*r));q=(a['p'].x+ux*d,a['p'].y+uy*d);best=None
        for o in(a['w']/2+.9,a['w']/2+1.7,a['w']/2+2.8,-(a['w']/2+.9) if a['ow'] else 99,a['w']/2+4.2,a['w']/2+5.6,a['w']/2+7,-(a['w']/2+2) if a['ow'] else 99,a['w']/2+8.5,a['w']/2+10,a['w']/2+11.5):
            if o==99:continue
            z=(q[0]+uy*o,q[1]-ux*o)
            if not road.contains(Point(z)):best=(z,o);break
        if not best:stat['noplace']+=1;continue
        z,o=best
        if any(math.dist(z,p[0])<4 and dif(h,p[1])<.6 for p in put):continue
        arm=(abs(o)+(0 if a['ow'] else -a['w']/4))*(1 if o>0 else -1);put.append((z,h));kind=(1 if turn(h) else 0) if two else 2;stat[kind]+=1
        O[f'{math.floor(z[0]/500)}_{math.floor(z[1]/500)}']+=[round(z[0]*10),round(-z[1]*10),round(h/math.tau*256)%256,round(arm*10),kind,off]
json.dump(O,open('site/signals.json','w'),separators=(',',':'));print(stat,'poles',sum(map(len,O.values()))//6,'tiles',len(O),len(json.dumps(O,separators=(',',':')))//1000,'KB')
