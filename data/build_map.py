import time as _t,builtins as _b;_t0=_t.time();print=lambda *a:_b.print(f'{_t.time()-_t0:5.0f}s',*a,flush=True)
"""Overture/OSM parquet -> site/map.json (local metres, cm integers; x east, y north, origin Amir Temur monument)."""
import pyarrow.parquet as pq,shapely,math,json,random,collections
import numpy as np, mapbox_earcut as earcut
from shapely.geometry import *
from shapely.ops import unary_union,substring
from shapely import affinity
from shapely.strtree import STRtree
random.seed(7)
LO,LA,KX,KY=69.27965,41.31115,83650.,111060.
load=lambda f:pq.read_table(f'data/{f}.parquet').to_pylist()
def geo(r): return shapely.transform(shapely.from_wkb(r['geometry']),lambda a:(a-[LO,LA])*[KX,KY])
name=lambda r:(r['names'] or {}).get('primary') or ''
BOX=box(-1150,-1090,1125,1115)
polys=lambda g:[p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>.3] if not g.is_empty else []
U=lambda l:unary_union(l) if l else Polygon()
# ---- roads
W={('primary',1):11.6,('primary',0):15,('secondary',1):8.6,('secondary',0):11,('tertiary',1):7.6,('tertiary',0):8.5,('residential',1):6.4,('residential',0):7.2,('unclassified',0):7,('living_street',0):5.6,('living_street',1):5,('service',0):4.8,('service',1):4.4}
roads=[];foot=[];steps=[]
for r in load('segment'):
    if r['subtype']!='road':continue
    g=geo(r)
    if r['class'] in('footway','pedestrian','path','cycleway','steps'):
        fl=str(r['road_flags'])+str(r['level_rules'])
        if 'tunnel' in fl or 'value' in fl: continue
        if r['subclass']!='crosswalk': foot.append(g.buffer(3 if r['class']=='pedestrian' else 1.3,cap_style='flat'))
        continue
    ow=int(any(a['access_type']=='denied' and (a['when'] or {}).get('heading')=='backward' and not (a['when'] or {}).get('mode') for a in (r['access_restrictions'] or [])))
    flags=str(r['road_flags'])
    c=r['class']; link='is_link' in flags
    w=W.get((c,ow),6)
    if link: w=min(w,6.5)
    L=g.length
    roads.append(dict(g=g,c=c,ow=ow,w=w,n=name(r).replace('Srkver','Skver'),con=[(x['connector_id'],x['at']) for x in r['connectors']],link=link))
# split at connectors used by 2+ drivable roads
use=collections.Counter(c for r in roads for c,_ in r['con'])
E=[];nid={}
for r in roads:
    cs=[(c,a) for c,a in r['con'] if use[c]>1 or a in(0,1)]
    cs.sort(key=lambda x:x[1])
    for (a,ta),(b,tb) in zip(cs,cs[1:]):
        if tb-ta<1e-6:continue
        g=substring(r['g'],ta,tb,normalized=True)
        if g.length<.3:continue
        E.append({**r,'g':g,'a':nid.setdefault(a,len(nid)),'b':nid.setdefault(b,len(nid))})
BIG=('primary','secondary','tertiary','residential','unclassified')
arms=collections.defaultdict(list)
for i,e in enumerate(E):
    arms[e['a']].append((i,0));arms[e['b']].append((i,1))
def flatbuf(gs): return U(gs)
big=U([e['g'].buffer(e['w']/2,quad_segs=5) for e in E if e['c'] in BIG])
small=U([e['g'].buffer(e['w']/2,quad_segs=4) for e in E if e['c'] not in BIG])
b_all=load('building');bp=load('building_part')
bgeo=[geo(b) for b in b_all]
bu=U([g.buffer(0) for g,b in zip(bgeo,b_all) if b['class']!='roof'])
small=small.difference(bu.buffer(.4))
road=U([big,small])
road=road.buffer(3,quad_segs=5).buffer(-3,quad_segs=5)            # rounded kerb corners
road=U([road.buffer(-1).buffer(1),big]).simplify(.06)
road=road.difference(bu.buffer(.3)).intersection(BOX)
road=U([p for p in polys(road) if p.area>150])
print('road',road.area)
# ---- areas
grass=[];park=[]
for r in load('land_use'):
    g=geo(r)
    if g.geom_type not in('Polygon','MultiPolygon'):continue
    g=g.buffer(0)
    if r['class'] in('grass','garden'):grass.append(g)
    elif r['class']=='park':park.append(g)
    elif r['class']=='pedestrian':foot.append(g)
woods=[]
trees=[]
rows=[]
for r in load('land'):
    g=geo(r)
    if r['class']=='tree' and g.geom_type=='Point':trees.append((g.x,g.y))
    elif r['class']=='tree_row':rows.append(g)
    elif r['class'] in('wood','forest','scrub') and 'Polygon' in g.geom_type:woods.append(g.buffer(0))
water=[]
for r in load('water'):
    g=geo(r)
    if 'Polygon' in g.geom_type:water.append(g.buffer(0))
    elif r['class'] in('canal','river'):water.append(g.buffer(5 if r['class']=='canal' else 7))
water=U(water).difference(U([road.buffer(2),bu]))
med=[]
for p in polys(road):
    for h in p.interiors:
        q=Polygon(h)
        if q.buffer(-7.5).is_empty and q.area>25 and q.length>40: med.append(q.buffer(-.6))
foot=U(foot).buffer(.01)
free=BOX.difference(U([road,water]))
curb=road.buffer(.28,join_style='mitre').difference(road).intersection(free)
free=free.difference(curb)
grassU=U(grass+woods+med)
parkU=U(park)
side=big.buffer(4.2).difference(U([grassU]))
pave=U([foot.difference(U(med)),side]).intersection(free)
g2=U([grassU,parkU]).intersection(free).difference(pave)
yard=free.difference(U([pave,g2]))
# yards: greenery close to houses, hard ground elsewhere
# ---- tiles + triangulate
T=460
def tri(layer,g,simp=.05):
    out=[]
    g=g.simplify(simp)
    for ix in range(-3,3):
        for iy in range(-3,3):
            t=g.intersection(box(ix*T,iy*T,ix*T+T,iy*T+T))
            V=[];I=[]
            for p in polys(t):
                rings=[np.array(r.coords)[:-1] for r in [p.exterior,*p.interiors]]
                v=np.concatenate(rings);ends=np.cumsum([len(r) for r in rings]).astype(np.uint32)
                idx=earcut.triangulate_float64(v,ends)
                base=len(V);V+=v.tolist();I+=(idx+base).tolist()
            if I: out.append([[round(c*100) for p in V for c in p],I])
    print(layer,len(out),sum(len(o[0])//2 for o in out),sum(len(o[1])//3 for o in out))
    return out
layers={k:tri(k,g) for k,g in dict(road=road,curb=curb,pave=pave,grass=g2,yard=yard,water=water).items()}
edge=[]
for p in polys(road):
    for r in [p.exterior,*p.interiors]:
        r=r.simplify(.05); c=list(r.coords)
        if not r.is_ccw:c=c[::-1]
        if r is not p.exterior and Polygon(c).equals(Polygon(p.exterior)) is False and any(Polygon(i).equals(Polygon(c)) for i in []):pass
        edge.append((r,c))
edge=[]
for p in polys(road.simplify(.05)):
    p=shapely.geometry.polygon.orient(p,1)
    for r in [p.exterior,*p.interiors]: edge.append([round(v*100) for q in r.coords for v in q])
# ---- markings
marks=[]   # x,y,angle(mrad),len,width in cm
def dash(line,on,off,w):
    for l in getattr(line,'geoms',[line]):
        if l.geom_type!='LineString' or l.length<2:continue
        s=0
        if off==0:
            c=list(l.simplify(.04).coords)
            for a,b in zip(c,c[1:]):
                L=math.dist(a,b)
                marks.append((a[0]+(b[0]-a[0])/2,a[1]+(b[1]-a[1])/2,math.atan2(b[1]-a[1],b[0]-a[0]),L+.05,w))
        else:
            while s+on<l.length:
                a=l.interpolate(s);b=l.interpolate(s+on)
                marks.append(((a.x+b.x)/2,(a.y+b.y)/2,math.atan2(b.y-a.y,b.x-a.x),on,w)); s+=on+off
junc=[]
for n,l in arms.items():
    A=[(E[i],s) for i,s in l if E[i]['c'] in BIG]
    if len(A)>=3:
        p=Point(A[0][0]['g'].coords[0 if A[0][1]==0 else -1]); junc.append(p.buffer(max(e['w'] for e,_ in A)*.85+1))
JU=U(junc)
cross=[geo(r) for r in load('infrastructure') if r['class']=='crossing']
cross=[p for p in cross if p.geom_type=='Point']
bigE=[e for e in E if e['c'] in BIG]
tree=STRtree([e['g'] for e in bigE])
zeb=[]
def head(g,s):
    a=g.interpolate(max(0,s-1));b=g.interpolate(min(g.length,s+1)); return math.atan2(b.y-a.y,b.x-a.x)
seen=[]
for p in cross:
    if not BOX.contains(p):continue
    i=tree.nearest(p); e=bigE[i]
    if e['g'].distance(p)>2 or e['w']<6 or any(p.distance(q)<5 for q in seen):continue
    seen.append(p)
    s=e['g'].project(p);h=head(e['g'],s);q=e['g'].interpolate(s)
    n=int(e['w']/1.0)
    for k in range(n):
        o=(k-(n-1)/2)*1.0
        marks.append((q.x-math.sin(h)*o,q.y+math.cos(h)*o,h,3.6,.5))
    zeb.append(q.buffer(4.5))
    marks.append((q.x-math.cos(h)*4.2+(0 if e['ow'] else math.sin(h)*e['w']/4),q.y-math.sin(h)*4.2-(0 if e['ow'] else math.cos(h)*e['w']/4),h,.4,(e['w'] if e['ow'] else e['w']/2)-.8))
    if not e['ow']: marks.append((q.x+math.cos(h)*4.2-math.sin(h)*e['w']/4,q.y+math.sin(h)*4.2+math.cos(h)*e['w']/4,h,.4,e['w']/2-.8))
cut=U([JU,*zeb])
for e in bigE:
    if e['link'] or e['g'].length<8:continue
    lane={'primary':3.6,'secondary':3.8}.get(e['c'],3.4)
    n=max(1,round((e['w']-.8)/lane)); n+= (0 if e['ow'] else n%2)
    lw=(e['w']-.8)/n
    for k in range(1,n):
        o=(k-n/2)*lw
        l=e['g'].simplify(.05).offset_curve(o) if abs(o)>.01 else e['g']
        l=l.difference(cut)
        if l.is_empty:continue
        if not e['ow'] and abs(o)<.01:
            if e['c']=='primary':
                for d in(-.16,.16): dash(e['g'].simplify(.05).offset_curve(d).difference(cut),1,0,.13)
            else: dash(l,3,5,.13)
        else: dash(l,3,6,.13)
marks=[m for m in marks if BOX.contains(Point(m[0],m[1]))]
print('marks',len(marks),'zebras',len(zeb))
# ---- buildings
out=[]
parts=[(geo(p),p) for p in bp]
ptree=STRtree([g for g,_ in parts])
def style(g,h,b):
    b={'class':None,**b}
    c=b['class'] or ''; a=g.area
    mr=g.minimum_rotated_rectangle; 
    try:
        x=list(mr.exterior.coords);s=sorted([math.dist(x[0],x[1]),math.dist(x[1],x[2])])
    except Exception:s=[10,10]
    if c in('garage','garages','roof'):return 4
    if a<330 and h<8:return 0             # low plaster house
    if c in('apartments','residential') or (h>=11 and 9<s[0]<17 and s[1]>30 and not name(b)):return 1   # panel block
    if h>=26 or (name(b) and random.random()<.2):return 3 # glass
    return 2                                               # stone/plaster civic
def height(b,g):
    if b['height']:return b['height']
    if b['num_floors']:return b['num_floors']*3.3+.8
    a=g.area;r=random.random()
    return 3+r*.6 if a<60 else 3.6+r*3 if a<260 else 6.5+r*5 if a<800 else 10+r*5
def add(g,h,base,b,st=None,rf=''):
    for p in polys(g.buffer(0).simplify(.12)):
        if p.area<6 or not BOX.buffer(20).contains(p.centroid) :continue
        p=shapely.geometry.polygon.orient(p,1)
        out.append(dict(p=[[round(v*100) for q in list(r.coords)[:-1] for v in q] for r in [p.exterior,*p.interiors]],h=round(h*10),b=round(base*10),s=style(p,h,b) if st is None else st,**({'g':1} if base==0 and p.distance(big)<26 and p.area>250 else {}),**({'r':rf} if rf else {}),**({'n':name(b)} if name(b) else {})))
covered=[]
for b,g in zip(b_all,bgeo):
    g=g.buffer(0)
    if b['is_underground'] or g.is_empty:continue
    n=name(b)
    if 'куранты' in n:continue     # own model
    ps=[parts[i] for i in ptree.query(g) if parts[i][0].buffer(0).intersection(g).area>.5*parts[i][0].area]
    cov=U([q.buffer(0) for q,_ in ps]).intersection(g).area/max(g.area,1) if ps else 0
    roof=b['class']=='roof'
    if cov>.6:
        for q,p in ps:
            if p['is_underground']:continue
            rs=p['roof_shape'] or ''; ph=height(p,q); base=p['min_height'] or 0
            if rs=='dome': add(q,ph,base,p,2,'dome')
            else: add(q,ph,base,{**p,'names':b['names'],'class':p.get('class') or b['class']},2 if 'muzey' in n or 'anjuman' in n else 6 if 'mehmonxonasi' in n and ph==60 else None)
        if 'anjuman' in n: add(g,40.2,0,b,5)
    elif 'anjuman' in n:
        add(g,31,0,b,5)
        for q,p in ps: add(q,47,31,{**p,'names':None,'class':None},2,'dome')
    elif roof: add(g,min(height(b,g),6),min(height(b,g),6)-.5,b,4)
    else: add(g,height(b,g),0,b,rf='hip' if (b['roof_shape'] in('hipped','gabled') or g.area<330 and not b['num_floors']) and len(g.exterior.coords if g.geom_type=='Polygon' else [])<=7 and random.random()<.75 else '')
print('buildings',len(out),collections.Counter(o['s'] for o in out),collections.Counter(o.get('r') for o in out))
# ---- props
parkgrass=U([parkU,grassU]).buffer(2);shapely.prepare(parkgrass)
solid=U([road.buffer(.5),bu.buffer(1.8),water])
shapely.prepare(solid)
P=[p for p in trees]
for l in rows:
    s=0
    while s<l.length: q=l.interpolate(s);P.append((q.x,q.y));s+=6.5+random.random()*2
def fill(g,step,prob):
    x0,y0,x1,y1=g.bounds if not g.is_empty else(0,0,0,0)
    shapely.prepare(g)
    x=x0
    while x<x1:
        y=y0
        while y<y1:
            q=(x+random.random()*step*.8,y+random.random()*step*.8)
            if random.random()<prob and math.hypot(*q)>58 and g.contains(Point(q)):P.append(q)
            y+=step
        x+=step
fill(U(woods).intersection(BOX),8,.75)
fill(parkU.difference(U([foot.buffer(1),U(woods)])).intersection(BOX),14,.35)
fill(yard.difference(U([foot.buffer(1)])),16,.38)
# street trees along big roads where nothing is mapped
for e in E:
    if e['c'] in('primary','secondary','tertiary','residential') and not e['link']:
        for sg in((-1,) if e['ow'] else(-1,1)):
            l=e['g'].simplify(.1).offset_curve(sg*(e['w']/2+2.0)); s=4
            if l.is_empty:continue
            while s<l.length:
                q=l.interpolate(s); P.append((q.x,q.y)); s+=8.5+random.random()*3
grid={};T2=[]
for x,y in P:
    p=Point(x,y)
    if not BOX.contains(p) or solid.contains(p):continue
    k=(int(x//4.5),int(y//4.5))
    if any(math.dist((x,y),q)<4.6 for dx in(-1,0,1) for dy in(-1,0,1) for q in grid.get((k[0]+dx,k[1]+dy),[])):continue
    if math.hypot(x,y)<20 : continue
    grid.setdefault(k,[]).append((x,y));T2.append((x,y))
print('trees',len(T2))
lamps=[];road3=road.buffer(.3);shapely.prepare(road3);shapely.prepare(bu);shapely.prepare(BOX);shapely.prepare(road);bb=big.boundary
for e in E:
    if e['c'] in('primary','secondary') and not e['link'] and e['g'].length>15:
        for sg in((-1,) if e['ow'] else(-1,1)):
            l=e['g'].simplify(.1).offset_curve(sg*(e['w']/2+.75)); s=8
            while not l.is_empty and s<l.length:
                q=l.interpolate(s)
                if BOX.contains(q) and not road3.contains(q) and not bu.contains(q) and all(math.dist((q.x,q.y),a[:2])>17 for a in lamps):
                    gq=e['g'].interpolate(e['g'].project(q)); lamps.append((q.x,q.y,math.atan2(gq.y-q.y,gq.x-q.x)))
                s+=32
sig=[]
for r in load('infrastructure'):
    if r['class']!='traffic_signals':continue
    p=geo(r)
    if p.geom_type!='Point' or not BOX.contains(p):continue
    e=bigE[tree.nearest(p)]
    if e['g'].distance(p)>3:continue
    h=head(e['g'],e['g'].project(p)); d=e['w']/2+.8
    q=Point(p.x+math.sin(h)*d,p.y-math.cos(h)*d)
    if road.contains(q) or any(math.dist((q.x,q.y),a[:2])<6 for a in sig):continue
    sig.append((q.x,q.y,h))
stops=[]
for r in load('infrastructure'):
    if r['class']=='bus_stop':
        p=geo(r)
        if p.geom_type=='Point' and BOX.contains(p) and not road.contains(p) and not bu.contains(p):
            q=bb.interpolate(bb.project(p)); 
            if q.distance(p)<12 and all(math.dist((p.x,p.y),a[:2])>14 for a in stops):
                h=math.atan2(q.y-p.y,q.x-p.x); stops.append((q.x-math.cos(h)*2.6,q.y-math.sin(h)*2.6,h))
fount=[(geo(r).centroid.x,geo(r).centroid.y) for r in load('infrastructure') if r['class']=='fountain']
print('lamps',len(lamps),'signals',len(sig),'stops',len(stops),'fountains',len(fount))
# parked cars: mapped car parks, then kerbs of side streets
parked=[];pg={}
def park1(x,y,h):
    q=Point(x,y); k=(int(x//6),int(y//6))
    if not BOX.buffer(-20).contains(q) or bu2.contains(q): return
    if any(math.dist((x,y),o)<2.45 for dx in(-1,0,1) for dy in(-1,0,1) for o in pg.get((k[0]+dx,k[1]+dy),[])): return
    if any(math.dist((x,y),(t[0],t[1]))<2 for t in tnear(x,y)): return
    pg.setdefault(k,[]).append((x,y)); parked.append((x,y,h))
tg={}
for t in T2: tg.setdefault((int(t[0]//6),int(t[1]//6)),[]).append(t)
tnear=lambda x,y:[t for dx in(-1,0,1) for dy in(-1,0,1) for t in tg.get((int(x//6)+dx,int(y//6)+dy),[])]
bu2=bu.buffer(1.6);shapely.prepare(bu2)
nojam=JU.buffer(6);shapely.prepare(nojam);big2=U([e['g'].buffer(e['w']/2) for e in E if e['c'] in('primary','secondary','tertiary','unclassified')]);shapely.prepare(big2);foot2=foot.buffer(.3);shapely.prepare(foot2)
for r in load('infrastructure'):
    if r['class']!='parking':continue
    g=geo(r)
    if 'Polygon' not in g.geom_type:continue
    g=g.buffer(-.6)
    if g.is_empty:continue
    mr=list(g.minimum_rotated_rectangle.exterior.coords); a=max(((mr[i],mr[i+1]) for i in range(2)),key=lambda s:math.dist(*s)); h=math.atan2(a[1][1]-a[0][1],a[1][0]-a[0][0]); cen=g.centroid; rg=affinity.rotate(g,-h,origin=cen,use_radians=True); x0,y0,x1,y1=rg.bounds
    row=0;y=y0+2.4
    while y<y1:
        x=x0+1.4
        while x<x1:
            if random.random()<.62 and rg.contains(box(x-1,y-2.1,x+1,y+2.1)):
                q=affinity.rotate(Point(x,y),h,origin=cen,use_radians=True); park1(q.x,q.y,h+math.pi/2+(math.pi if random.random()<.5 else 0))
            x+=2.65
        row+=1; y+=5.0 if row%2 else 11.2
nl=len(parked)
for e in E:
    if e['c'] not in('residential','living_street','service') or e['g'].length<22:continue
    p=.5 if e['c']=='residential' else .22
    for sg in((-1,) if e['ow'] or e['c']=='service' or e['w']<6.6 else(-1,1)):
        l=e['g'].simplify(.1).offset_curve(sg*(e['w']/2-(1.0 if e['w']>6 else .35)));s=7
        if l.is_empty or l.geom_type!='LineString':continue
        while s<l.length-7:
            q=l.interpolate(s);w=l.interpolate(s+1)
            if random.random()<p and not nojam.contains(q) and not big2.contains(q) and not (e['w']<6 and foot2.contains(q)): park1(q.x,q.y,math.atan2(w.y-q.y,w.x-q.x)+(0 if sg<0 else math.pi))
            s+=5.9
print('parked',nl,len(parked))
def near_road(p,d=14):
    q=bb.interpolate(bb.project(p)); return math.atan2(q.y-p.y,q.x-p.x)
bench=[];bins=[]
for r in load('infrastructure'):
    p=geo(r).centroid
    if not BOX.contains(p) or road.contains(p) or bu.contains(p):continue
    if r['class']=='bench':bench.append((p.x,p.y,near_road(p)))
    elif r['class']=='waste_basket':bins.append((p.x,p.y,0))
fe=shapely.simplify(foot.difference(U([road.buffer(3),bu.buffer(2)])).boundary,.1)   # extra benches along park paths
def walk(l,s,step): # evenly spaced points with heading, one pass over the vertices
    c=list(l.coords);acc=0
    for (ax,ay),(bx,by) in zip(c,c[1:]):
        d=math.hypot(bx-ax,by-ay)
        while d>0 and s<acc+d: t=(s-acc)/d; yield ax+(bx-ax)*t,ay+(by-ay)*t,math.atan2(by-ay,bx-ax); s+=step
        acc+=d
bg={}
for x,y,_ in bench: bg.setdefault((int(x//16),int(y//16)),[]).append((x,y))
shapely.prepare(parkgrass)
for l in getattr(fe,'geoms',[fe]):
    for x,y,h in walk(l,random.random()*40,34):
        k=(int(x//16),int(y//16))
        if any(math.dist((x,y),o)<16 for dx in(-1,0,1) for dy in(-1,0,1) for o in bg.get((k[0]+dx,k[1]+dy),[])):continue
        q=Point(x,y)
        if not parkgrass.contains(q) or solid.contains(q) or not BOX.contains(q):continue
        bg.setdefault(k,[]).append((x,y)); bench.append((x,y,h+math.pi/2))
        if random.random()<.5: bins.append((x+1.6*math.cos(h),y+1.6*math.sin(h),0))
lines={'hedge':[],'fence':[],'wall':[]};solid2=U([road.buffer(.4),bu])
for r in load('infrastructure'):
    if r['class'] in lines:
        g=geo(r); g=g.boundary if 'Polygon' in g.geom_type else g
        g=g.intersection(BOX).difference(solid2)
        for l in getattr(g,'geoms',[g]):
            if l.geom_type=='LineString' and l.length>1: lines[r['class']].append([round(v*100) for q in l.simplify(.1).coords for v in q])
for p in med: # clipped hedge along wide central reservations
    c=p.buffer(-.9)
    for q in polys(c):
        if q.area>40 and p.buffer(-3.5).is_empty and len(lines['hedge'])<260: lines['hedge'].append([round(v*100) for a in q.exterior.simplify(.3).coords for v in a])
print('bench',len(bench),'bins',len(bins),{k:len(v) for k,v in lines.items()})
signs=[]
for q in seen:
    e=bigE[tree.nearest(q)];h=head(e['g'],e['g'].project(q));d=e['w']/2+.55;s=(q.x+math.sin(h)*d-math.cos(h)*2.6,q.y-math.cos(h)*d-math.sin(h)*2.6)
    if not road.contains(Point(s)) and not bu.contains(Point(s)): signs.append((*s,h))
deg=lambda l:[[round(a*100),round(b*100),round(c*1000)] for a,b,c in l]
J=dict(box=[round(v) for v in BOX.bounds],layers=layers,edge=edge,
 marks=[[round(m[0]*100),round(m[1]*100),round(m[2]*1000),round(m[3]*100),round(m[4]*100)] for m in marks],
 bld=out,trees=[round(v*10) for p in T2 for v in p],lamps=deg(lamps),signals=deg(sig),stops=deg(stops),parked=deg(parked),bench=deg(bench),bins=deg(bins),lines=lines,signs=deg(signs),fount=[[round(a*100),round(b*100)] for a,b in fount],
 roads=[dict(a=e['a'],b=e['b'],c=e['c'][0] if e['c']!='secondary' else 'e',o=e['ow'],w=round(e['w']*10),**({'n':e['n']} if e['n'] else {}),p=[round(v*100) for q in e['g'].simplify(.15).coords for v in q]) for e in E if e['g'].intersects(BOX)])
s=json.dumps(J,separators=(',',':'),ensure_ascii=False);open('site/map.json','w').write(s);print(len(s)/1e6,'MB')
for k,v in J.items():print(k,len(json.dumps(v,separators=(',',':')))//1000,'KB')
