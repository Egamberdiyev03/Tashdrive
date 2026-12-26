"""Whole Tashkent: Overture/OSM parquet (city/*.parquet) -> site/city/<x>_<y>.json (2 km files, each with sixteen deflated 500 m tiles) + site/city.json.
usage: city.py prep | tiles [n/of] | one ix iy | index
Local metres, x east, y north, origin Amir Temur monument. Inside a tile coordinates are integers of 5 cm from its south-west corner."""
import sys,os,math,json,random,collections,pickle,zlib,base64,time
import numpy as np,pyarrow.parquet as pq,shapely,mapbox_earcut as earcut
from shapely.geometry import *
from shapely.ops import unary_union,substring
from shapely import affinity
from shapely.strtree import STRtree
LO,LA,KX,KY=69.27965,41.31115,83650.,111060.
T,M,G=500,60,.05
OUT='data/city_out/'
loc=lambda a:(a-[LO,LA])*[KX,KY]
def load(f,cols):
    t=pq.read_table(f'city/{f}.parquet',columns=cols+['geometry']); g=shapely.transform(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)),loc)
    return t.select(cols).to_pylist(),g
name=lambda r:(r.get('names') or {}).get('primary') or ''
polys=lambda g,a=.3:[p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>a] if not g.is_empty else []
lines=lambda g:[l for l in getattr(g,'geoms',[g]) if l.geom_type=='LineString' and l.length>.05] if not g.is_empty else []
def U(l):
    if not len(l):return Polygon()
    try:return unary_union(l)
    except Exception:return unary_union([g.buffer(.001) for g in shapely.make_valid(np.array([g for g in l],dtype=object))])
rnd=lambda x,y,k=0:random.Random(int(x*20)*73856093^int(y*20)*19349663^k)
W={('trunk',1):11.6,('trunk',0):15,('primary',1):11.6,('primary',0):15,('secondary',1):8.6,('secondary',0):11,('tertiary',1):7.6,('tertiary',0):8.5,('residential',1):6.4,('residential',0):7.2,('unclassified',1):6,('unclassified',0):7,('living_street',0):5.4,('living_street',1):5,('service',0):4.8,('service',1):4.4}
CODE=dict(trunk='p',primary='p',secondary='e',tertiary='t',residential='r',unclassified='u',living_street='l',service='s')
BIG=('trunk','primary','secondary','tertiary','residential','unclassified');MAIN=('trunk','primary','secondary','tertiary')

def prep():
    D,dg=load('division_area',['subtype','names'])
    pick=lambda st,n:next(g for d,g in zip(D,dg) if d['subtype']==st and name(d)==n)
    city=pick('region','Toshkent').buffer(0)
    districts=[(name(d).replace(' Tumani','').replace(' tumani',''),g) for d,g in zip(D,dg) if d['subtype']=='county' and city.buffer(50).contains(g.representative_point())]
    S,sg=load('segment',['names','subtype','class','subclass','road_flags','level_rules','access_restrictions','connectors'])
    roads=[];foot=[];rail=[]
    for r,g in zip(S,sg):
        c=r['class']; fl=str(r['road_flags'])+str(r['level_rules'])
        if r['subtype']=='rail':
            if c in('standard_gauge','unknown') and 'value' not in fl: rail.append(g)
            continue
        if r['subtype']!='road':continue
        if c in('footway','pedestrian','path','cycleway','steps'):
            if 'tunnel' in fl or 'value' in fl or r['subclass']=='crosswalk':continue
            foot.append(g.buffer(3 if c=='pedestrian' else 1.3,cap_style='flat',quad_segs=2)); continue
        if c not in CODE:continue
        ow=int(any(a['access_type']=='denied' and (a['when'] or {}).get('heading')=='backward' and not (a['when'] or {}).get('mode') for a in (r['access_restrictions'] or [])))
        link='is_link' in fl; w=W[(c,ow)]; w=min(w,6.5) if link else w
        roads.append(dict(g=g,c=c,ow=ow,w=w,n=name(r).replace('Srkver','Skver'),con=[(x['connector_id'],x['at']) for x in r['connectors']],link=link))
    use=collections.Counter(c for r in roads for c,_ in r['con']); E=[];nid={}
    for r in roads:
        cs=sorted([(c,a) for c,a in r['con'] if use[c]>1 or a in(0,1)],key=lambda x:x[1])
        for (a,ta),(b,tb) in zip(cs,cs[1:]):
            if tb-ta<1e-6:continue
            g=substring(r['g'],ta,tb,normalized=True)
            if g.length<.3:continue
            E.append(dict(g=g,c=r['c'],ow=r['ow'],w=r['w'],n=r['n'],link=r['link'],a=nid.setdefault(a,len(nid)),b=nid.setdefault(b,len(nid))))
    # traffic never enters a road it cannot leave
    B=box(*city.bounds).buffer(-150); q=[];out=collections.defaultdict(list)
    def hd(c,i,j): d=math.dist(c[i],c[j]) or 1; return (c[j][0]-c[i][0])/d,(c[j][1]-c[i][1])/d
    for i,e in enumerate(E):
        e['live']=0
        if CODE[e['c']] not in 'petu':continue
        c=list(e['g'].coords)
        for rev in((0,) if e['ow'] else(0,1)):
            k=c[::-1] if rev else c; o=(i,rev,e['b'] if rev else e['a'],e['a'] if rev else e['b'],hd(k,0,1),hd(k,-2,-1),e['g'].length,e['ow'],not B.contains(Point(k[-1]))); q.append(o); out[o[2]].append(o)
    n0=len(q); dead=set(); work=list(q)
    ok=lambda e:e[8] or any((f[:2] not in dead) and (f[3]!=e[2] or f[6]>60 and f[7]) and e[5][0]*f[4][0]+e[5][1]*f[4][1]>=-.35 for f in out[e[3]])
    while 1:
        d=[e for e in work if not ok(e)]
        if not d:break
        dead|={e[:2] for e in d}; work=[e for e in work if e[:2] not in dead]
    for e in work: E[e[0]]['live']|=1<<e[1]
    print('edges',len(E),'traffic',n0,len(work))
    arms=collections.defaultdict(list)
    for i,e in enumerate(E): arms[e['a']].append((i,0));arms[e['b']].append((i,1))
    junc=[]
    for n,l in arms.items():
        A=[(E[i],s) for i,s in l if E[i]['c'] in BIG]
        if len(A)>=3: junc.append(Point(A[0][0]['g'].coords[0 if A[0][1]==0 else -1]).buffer(max(e['w'] for e,_ in A)*.85+1,quad_segs=4))
    b,bg=load('building',['names','class','height','num_floors','is_underground','roof_shape']); bg=shapely.buffer(bg,0)
    keep=[i for i in range(len(b)) if not b[i]['is_underground'] and not bg[i].is_empty and 'куранты' not in name(b[i]) and bg[i].area>9]
    b=[b[i] for i in keep];bg=bg[keep]
    bp,pg=load('building_part',['names','class' if 0 else 'height','min_height','num_floors','is_underground','roof_shape']); pg=shapely.buffer(pg,0)
    L,lg=load('land_use',['class','names']);N,ng=load('land',['class']);A,ag=load('water',['class','names','subtype','level']);I,ig=load('infrastructure',['class','names'])
    area=lambda R,Q,cs:[g.buffer(0) for r,g in zip(R,Q) if r['class'] in cs and 'Polygon' in g.geom_type]
    grass=area(L,lg,('grass','garden','pitch','meadow','farmland','orchard','vineyard','cemetery','allotments','plant_nursery','recreation_ground','village_green','greenhouse_horticulture','golf_course'))
    foot+=area(L,lg,('pedestrian',))+area(I,ig,('platform','apron'))
    foot+=[g.buffer(22 if r['class']=='runway' else 9) for r,g in zip(I,ig) if r['class'] in('runway','taxiway') and 'Line' in g.geom_type]+area(I,ig,('runway','taxiway','helipad'))
    parks=[(name(r),g.buffer(0)) for r,g in zip(L,lg) if r['class']=='park' and 'Polygon' in g.geom_type]
    water=[]
    for r,g in zip(A,ag):
        c=r['class']
        if 'Polygon' in g.geom_type:
            if c not in('swimming_pool','fountain') or g.area>150: water.append(g.buffer(0))
        elif 'Line' in g.geom_type and not (r['level'] or 0)<0: water.append(g.buffer({'canal':4.5,'river':7,'stream':1.6,'drain':1.1,'ditch':.9}.get(c,1.1),quad_segs=2))
    P=dict(city=city,districts=districts,E=E,junc=junc,foot=foot,rail=rail,b=b,bg=bg,bp=bp,pg=pg,grass=grass,parks=parks,woods=area(N,ng,('wood','forest','scrub','shrub')),
      trees=[(g.x,g.y) for r,g in zip(N,ng) if r['class']=='tree' and g.geom_type=='Point'],rows=[g for r,g in zip(N,ng) if r['class']=='tree_row' and 'Line' in g.geom_type],
      water=water,ind=area(L,lg,('industrial','commercial','retail','railway','garages','military')),
      inf=[(r['class'],g) for r,g in zip(I,ig) if r['class'] in('crossing','traffic_signals','bus_stop','fountain','parking','bench','waste_basket','hedge','fence','wall')])
    pickle.dump(P,open('data/city.pkl','wb')); print({k:len(v) for k,v in P.items() if hasattr(v,'__len__')})

class Near:  # items by window
    def __init__(s,items,geoms): s.i=items;s.g=list(geoms);s.t=STRtree(s.g)
    def __call__(s,w): return [s.i[k] for k in sorted(s.t.query(w))]
def setup():
    global P,C
    P=pickle.load(open('data/city.pkl','rb')); C={}
    halves();busway();clearways()
    C['E']=Near(P['E'],[e['g'].buffer(0) if 0 else e['g'] for e in P['E']])
    for k in('junc','foot','rail','grass','woods','water','ind','rows'): C[k]=Near(P[k],P[k])
    C['parks']=Near([g for _,g in P['parks']],[g for _,g in P['parks']]); C['trees']=Near(P['trees'],shapely.points(np.array(P['trees'])))
    C['b']=Near(list(zip(P['b'],P['bg'])),P['bg']); C['bp']=Near(list(zip(P['bp'],P['pg'])),P['pg']); C['inf']=Near(P['inf'],[g for _,g in P['inf']])

def halves():
    """Streets mapped as two one-way halves closer together than the halves are wide: each half gives up its inner strip, so that opposite lanes never share asphalt. The outer kerbs stay where they were"""
    O=[e for e in P['E'] if e['ow'] and e['c'] in BIG and e['w']>5 and e['n']!="Shota Rustaveli ko'chasi"];TO=STRtree([e['g'] for e in O]);old=[(e['g'],e['w']) for e in O];sh={}
    for e,(g,w) in zip(O,old):
        n=max(2,round(g.length/4));D=[]
        for k in range(n+1):
            t=g.length*k/n;p=g.interpolate(t);h=head(g,t);best=None
            for j in TO.query(p.buffer(12)):
                fg,fw=old[j]
                if O[j] is e:continue
                u=fg.project(p);q=fg.interpolate(u);d=(q.x-p.x)*-math.sin(h)+(q.y-p.y)*math.cos(h)
                if d<1.5 or d>(w+fw)/2 or abs((q.x-p.x)*math.cos(h)+(q.y-p.y)*math.sin(h))>1.5 or math.cos(head(fg,u)-h)>-.9:continue
                v=d*w/(w+fw)
                if best is None or v<best:best=v
            if best is not None:D.append(best)
        if len(D)<.5*(n+1) or g.length<4:continue
        hi=max(1.4,sorted(D)[len(D)*3//10])
        if hi>w/2-.1:continue
        sh[id(e)]=(w/2-hi)/2;e['w']=w/2+hi
    disp=collections.defaultdict(list)
    for e in O:
        if id(e) not in sh:continue
        for n,t in((e['a'],0),(e['b'],e['g'].length)):h=head(e['g'],t);o=sh[id(e)];disp[n].append((math.sin(h)*o,-math.cos(h)*o))
    disp={n:(sum(x for x,_ in l)/len(l),sum(y for _,y in l)/len(l)) for n,l in disp.items()};z=(0,0)
    for e in P['E']: # the ends move with their crossing, so that the pieces of a street still meet
        o=sh.get(id(e),0);A=disp.get(e['a'],z);B=disp.get(e['b'],z)
        if not o and A==z and B==z:continue
        g=e['g'].segmentize(6);L=g.length;R=min(12,L/2);c=[];s=0;last=None
        for x,y in g.coords:
            if last:s+=math.dist(last,(x,y))
            last=(x,y);k=min(1,s/R,max(0,L-s)/R);h=head(g,min(s,L));D=A if s<L/2 else B;c.append((x+(1-k)*D[0]+k*o*math.sin(h),y+(1-k)*D[1]-k*o*math.cos(h)))
        e['g']=LineString(c).simplify(.08)
    P['halves']=(len(sh),round(sum(e['g'].length for e in O if id(e) in sh)))
def clearways():
    """The street wins over a house drawn on it: a building that stands mostly on the lanes, or as a small one between the two halves of a street, is left out; one that sticks out is cut back to the kerb"""
    E=[e for e in P['E'] if e['c'] in BIG];S=[e['g'].buffer(e['w']/2+.7,quad_segs=3) for e in E];TS=STRtree(S)
    O=[e for e in E if e['ow'] and not e['link'] and e['c'] in MAIN];TO=STRtree([e['g'] for e in O]);P['cleared']=[];new={}
    def between(c):
        L=[]
        for i in TO.query(c.buffer(24)):
            e=O[i];s=e['g'].project(c);q=e['g'].interpolate(s);d=q.distance(c)
            if d>24 or s<.01 or s>e['g'].length-.01:continue
            h=head(e['g'],s)
            if (c.y-q.y)*math.cos(h)-(c.x-q.x)*math.sin(h)>0:L.append((h,d))
        return any(math.cos(a-b)<-.85 and p+q<36 for a,p in L for b,q in L)
    def trim(g,hit):
        cov=U([S[i] for i in hit]);r=g.difference(cov)
        if r.area>.97*g.area and g.intersection(cov).buffer(-.25).is_empty:return g
        p=[q for q in polys(r.buffer(-.8,join_style='mitre').buffer(.8,join_style='mitre').intersection(r),14)];a=sum(q.area for q in p)
        return None if a<.45*g.area or not p else U(p) if len(p)>1 else p[0]
    for key,gk in(('b','bg'),('bp','pg')):
        G=np.array(P[gk],dtype=object);hits=collections.defaultdict(list)
        for i,j in zip(*TS.query(G,predicate='intersects')):hits[i].append(j)
        cand=set(hits)
        if key=='b':cand|=set(np.unique(TO.query(G,predicate='dwithin',distance=14)[0]).tolist())
        out=set();geo=list(P[gk])
        for i in cand:
            b=P[key][i];g=geo[i]
            if b.get('class')=='roof' or (b.get('min_height') or 0)>4:continue
            r=trim(g,hits[i]) if i in hits else g
            if r is not None and key=='b' and g.area<900 and between(g.representative_point()):r=None
            if r is g:continue
            P['cleared'].append(g.bounds)
            if r is None:out.add(i)
            else:geo[i]=r
        P[key]=[b for i,b in enumerate(P[key]) if i not in out];P[gk]=[g for i,g in enumerate(geo) if i not in out];new[key]=(len(out),len(P['cleared']))
    # small residential streets: only a house whose walls the lane runs right through, so that archways and corners stay
    A=[e['g'] for e in P['E'] if e['c']=='living_street'];S=[g.buffer(3,quad_segs=3) for g in A];TS=STRtree(A);P['cleared_l']=[]
    for key,gk in(('b','bg'),('bp','pg')):
        G=np.array(P[gk],dtype=object);hits=collections.defaultdict(list);out=set();geo=list(P[gk])
        for i,j in zip(*TS.query(G,predicate='intersects')):hits[i].append(j)
        for i,h in hits.items():
            b=P[key][i];g=geo[i]
            if b.get('class')=='roof' or (b.get('min_height') or 0)>4 or sum(A[j].intersection(g).length for j in h)<3 and sum(A[j].intersection(g.buffer(-.5)).length for j in h)<1:continue
            r=trim(g,h);P['cleared_l'].append(g.bounds)
            if r is None:out.add(i)
            else:geo[i]=r
        P[key]=[b for i,b in enumerate(P[key]) if i not in out];P[gk]=[g for i,g in enumerate(geo) if i not in out];new[key+' l']=(len(out),len(P['cleared_l']))
    P['cleared_n']=new
def busway():
    """Shota Rustaveli: a two-lane busway down the middle, behind kerbs, with three car lanes on either side; platforms at the mapped stops"""
    R=[e for e in P['E'] if e['n']=="Shota Rustaveli ko'chasi" and e['ow']==1 and e['w']>10]
    for e in R:e['w']=10.4
    hd=lambda g:math.degrees(math.atan2(g.coords[-1][1]-g.coords[0][1],g.coords[-1][0]-g.coords[0][0]))
    a=max(shapely.line_merge(unary_union([e['g'] for e in R if hd(e['g'])<-65 or hd(e['g'])>150])).geoms,key=lambda l:l.length);b=unary_union([e['g'] for e in R if -20<hd(e['g'])<115])
    pts=[]
    for s in np.arange(30,a.length-45,6):
        p=a.interpolate(s);q=b.interpolate(b.project(p));h=head(a,s);m=((p.x+q.x)/2,(p.y+q.y)/2)
        if not pts or (m[0]-pts[-1][0])*math.cos(h)+(m[1]-pts[-1][1])*math.sin(h)>1.5:pts.append(m) # never backwards
    v=np.array(pts)
    for _ in range(12): v[1:-1]=(v[:-2]+2*v[1:-1]+v[2:])/4
    line=LineString(v).simplify(.06);car=U([e['g'].buffer(5.2,quad_segs=4) for e in R]);way=line.buffer(3.6,cap_style='flat')
    cross=U([e['g'].buffer(e['w']/2+1.2,cap_style='flat') for e in P['E'] if e['c'] in BIG and e['n']!="Shota Rustaveli ko'chasi" and e['g'].distance(line)<14 and e['g'].length>6])
    isl=LineString(v).buffer(19,cap_style='flat').intersection(car.buffer(13).buffer(-13)).difference(U([car,way.buffer(.01),cross])).buffer(-.35).buffer(.35)
    isl=U([p for p in polys(isl,6)]);stops=[]
    for c,g in P['inf']:
        if c!='bus_stop' or g.geom_type!='Point' or g.distance(line)>32:continue
        s=line.project(g);h=head(line,s);q=line.interpolate(s);sg=1 if (g.y-q.y)*math.cos(h)-(g.x-q.x)*math.sin(h)<0 else -1 # +1: right of the line, buses going its way
        for d in(0,14,-14,28,-28,42,-42,60,-60):
            z=s+d
            if not 60<z<line.length-60 or any(o[1]==sg and abs(o[0]-z)<150 for o in stops):continue
            m=substring(line,z-17,z+17).offset_curve(-sg*4.65)
            if isl.buffer(.4).contains(m.buffer(.8,cap_style='flat')):stops.append((z,sg));break
    P['bus']=dict(line=line,way=way,isl=isl,stops=stops)
    return P['bus']
def head(g,s):
    a=g.interpolate(max(0,s-1));b=g.interpolate(min(g.length,s+1)); return math.atan2(b.y-a.y,b.x-a.x)
def side(l,d):
    try: r=l.simplify(.1).offset_curve(d)
    except Exception: return []
    return lines(r)

class Pack:
    def __init__(s,ix,iy): s.x,s.y=ix*T,iy*T; s.a=[]
    def put(s,v,stride=1):
        v=np.asarray(v,dtype=np.int64).reshape(-1,stride); d=np.diff(v,axis=0,prepend=np.zeros((1,stride),np.int64)).ravel(); z=np.where(d<0,-2*d-1,2*d)
        out=bytearray()
        for n in z.tolist():
            while n>127: out.append(n&127|128); n>>=7
            out.append(n)
        s.a.append((len(z),bytes(out)))
    def q(s,x,y): return round((x-s.x)/G),round((y-s.y)/G)
    def polylines(s,L,extra=0): # list of (coords, *extra ints)
        H=[];V=[]
        for c,*e in L:
            k=[s.q(*p[:2]) for p in c]; k=[p for i,p in enumerate(k) if i==0 or p!=k[i-1]]
            if len(k)<2: k=k*2
            H+=[len(k),*e]; V+=k
        s.put(H,1+extra); s.put(V,2)
    def bytes(s,strings):
        def vi(n):
            o=bytearray()
            while n>127:o.append(n&127|128);n>>=7
            o.append(n);return bytes(o)
        t=json.dumps(strings,ensure_ascii=False,separators=(',',':')).encode(); b=b''.join(vi(n)+vi(len(d))+d for n,d in s.a)+vi(len(t))+t
        c=zlib.compressobj(9,zlib.DEFLATED,-15); return c.compress(b)+c.flush()

def slab(g):
    try: x=list(g.minimum_rotated_rectangle.exterior.coords)
    except Exception: return [10,10],0
    a,b=math.dist(x[0],x[1]),math.dist(x[1],x[2]); u,v=(x[0],x[1]) if a>=b else(x[1],x[2])
    return sorted([a,b]),math.atan2(v[1]-u[1],v[0]-u[0])
OVR={'Humo Arena':30,'Chorsu Gold':27,'Qonunchilik palatasi':26,'Majlisining Senati':24,'teleradiokompaniyasi':32}
def height(b,g,R,ind):
    if b['height']:return b['height']
    if b['num_floors']:return b['num_floors']*3.3+.8
    a=g.area;r=R.random();s,_=slab(g)
    if b.get('class') in('warehouse','industrial','hangar','greenhouse'):return 5+r*3
    if not ind and 9<s[0]<17.5 and s[1]>27 and a>.72*s[0]*s[1]: # Soviet panel blocks: one height per micro-district
        c=g.centroid;k=rnd(c.x//420*3,c.y//420*3,5).random();k=k if r<.75 else r*1.3%1; return 14 if k<.5 else 17.3 if k<.68 else 30.5
    return 3+r*.6 if a<60 else 3.4+r*2.2 if a<200 else 4+r*4 if a<330 else 5.5+r*4 if a<800 else 6.5+r*5
def style(g,h,b,R):
    c=b.get('class') or '';a=g.area;s,_=slab(g)
    if c in('garage','garages','roof','carport','shelter'):return 4
    if a<330 and h<9.5:return 0
    if h>=45:return 3 if name(b) or R.random()<.5 or h>75 else 2
    if c in('apartments','residential','dormitory') or h>=11 and 9<s[0]<17.5 and s[1]>27 and not name(b):return 1
    if h>=26 or name(b) and R.random()<.15:return 3
    return 2

def asphalt(B):
    w=B.bounds; cl=lambda l:[q for q in(shapely.clip_by_rect(g,*w) for g in l) if not q.is_empty]
    E=C['E'](B)
    big=U([e['g'].buffer(e['w']/2,quad_segs=4) for e in E if e['c'] in BIG]); small=U([e['g'].buffer(e['w']/2,quad_segs=3) for e in E if e['c'] not in BIG])
    bs=C['b'](B); bu=U([g for b,g in bs if b['class']!='roof']); 
    road=U([big,small.difference(bu.buffer(.4,quad_segs=1))]).buffer(3,quad_segs=3).buffer(-3,quad_segs=3)
    road=U([road.buffer(-1,quad_segs=2).buffer(1,quad_segs=2),big]).simplify(.1).difference(bu.buffer(.3,quad_segs=1)).intersection(B)
    bw=P['bus'] if P['bus']['line'].distance(B)<25 else None;isl=Polygon()
    if bw: isl=bw['isl'].intersection(B);road=U([road,bw['way'].intersection(B)]).buffer(.5,quad_segs=2).buffer(-.5,quad_segs=2).difference(isl)
    road=shapely.set_precision(U([p for p in polys(road) if p.area>70]),G)
    return road,bs,bu,bw,isl,big,small

def tile(ix,iy):
    K=Pack(ix,iy);B0=box(ix*T,iy*T,ix*T+T,iy*T+T);B=B0.buffer(M,join_style='mitre');R=random.Random(ix*7919+iy*104729);clip=shapely.clip_by_rect
    w=B.bounds; cl=lambda l:[q for q in(clip(g,*w) for g in l) if not q.is_empty]
    E=C['E'](B);road,bs,bu,bw,isl,big,small=asphalt(B)
    med=[q.buffer(-.6) for q in polys(B.difference(road)) if not(bw and q.representative_point().distance(isl)<.5) and q.area>25 and q.length>40 and q.buffer(-7.5).is_empty]
    foot=U(cl(C['foot'](B))).buffer(.01,quad_segs=1)
    water=U(cl(C['water'](B))).difference(U([road.buffer(2,quad_segs=2),bu]))
    free=B.difference(U([road,water])); grassU=U(cl(C['grass'](B)+C['woods'](B))+med); parkU=U(cl(C['parks'](B)))
    walk_=U([e['g'].buffer(e['w']/2+(4.2 if e['c'] in MAIN else 1.9),quad_segs=2) for e in E if e['c'] in BIG and not e['link']]).difference(grassU)
    if bw: walk_=U([walk_,isl]);grassU=grassU.difference(isl)
    pave=U([foot.difference(U(med)),walk_]).intersection(free).simplify(.12); g2=U([grassU,parkU]).simplify(.2).intersection(free).difference(pave); yard=free.difference(U([pave,g2]))
    pool={};V=[];LY=[]
    def vid(x,y):
        k=K.q(x,y); i=pool.get(k)
        if i is None: i=pool[k]=len(V); V.append(k)
        return i
    edge=[]
    for li,g in enumerate((road,pave,g2,yard,water)):
        I=[]
        for p in polys(shapely.set_precision(g.intersection(B0),G),.05):
            p=shapely.geometry.polygon.orient(p,1); rings=[np.array(r.coords)[:-1] for r in[p.exterior,*p.interiors]]; v=np.concatenate(rings); idx=[vid(*q) for q in v]
            t=earcut.triangulate_float64(v,np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1,3)
            for a,b,c in t.tolist():
                (xa,ya),(xb,yb),(xc,yc)=V[idx[a]],V[idx[b]],V[idx[c]]; cr=(xb-xa)*(yc-ya)-(yb-ya)*(xc-xa)
                if cr: I+=[idx[a],idx[b],idx[c]] if cr>0 else [idx[a],idx[c],idx[b]]
            if li==0: # kerb runs, without the cuts along the tile border
                k=0
                for r in rings:
                    n=len(r);ids=idx[k:k+n];k+=n;cur=[]
                    on=lambda i,j:any(V[i][d]==V[j][d]==e for d in(0,1) for e in(0,round(T/G)))
                    st=next((q for q in range(n) if on(ids[q-1],ids[q])),0)
                    for q in range(n):
                        i,j=ids[(st+q)%n],ids[(st+q+1)%n]
                        if on(i,j):
                            if len(cur)>1:edge.append(cur)
                            cur=[]
                        else:
                            if not cur:cur=[i]
                            cur.append(j)
                    if len(cur)>1:edge.append(cur)
        LY.append(I)
    K.put(V,2)
    for I in LY:K.put(I)
    K.put([len(e) for e in edge]);K.put([i for e in edge for i in e])
    # ---- paint: lines to be dashed on the client, zebras and stop bars
    I0=C['inf'](B);cen=lambda g:g if g.geom_type=='Point' else g.representative_point(); inn=lambda x,y:ix*T<=x<ix*T+T and iy*T<=y<iy*T+T
    bigE=[e for e in E if e['c'] in BIG]; bt=STRtree([e['g'] for e in bigE]) if bigE else None
    zeb=[];zb=[];bars=[]
    if bt:
        for p in[g for c,g in I0 if c=='crossing' and g.geom_type=='Point']:
            e=bigE[bt.nearest(p)]
            if e['g'].distance(p)>2 or e['w']<6 or any(p.distance(q)<5 for q in zb):continue
            zb.append(p);s=e['g'].project(p);h=head(e['g'],s);q=e['g'].interpolate(s);zeb.append((q.x,q.y,h,int(e['w']),e))
            W2=e['w']
            bars.append((q.x-math.cos(h)*4.2+(0 if e['ow'] else math.sin(h)*W2/4),q.y-math.sin(h)*4.2-(0 if e['ow'] else math.cos(h)*W2/4),h,(W2 if e['ow'] else W2/2)-.8))
            if not e['ow']: bars.append((q.x+math.cos(h)*4.2-math.sin(h)*W2/4,q.y+math.sin(h)*4.2+math.cos(h)*W2/4,h,W2/2-.8))
    ang=lambda a:round(a/math.tau*256)%256
    K.put([v for x,y,h,n,e in zeb if inn(x,y) for v in(*K.q(x,y),ang(h),n)],4); K.put([v for x,y,h,l in bars if inn(x,y) for v in(*K.q(x,y),ang(h),round(l*10))],4)
    J=C['junc'](B);JU=U(J);cut=U([JU,*[Point(z[0],z[1]).buffer(4.5) for z in zeb]]);LN=[]
    own=lambda e:inn(*e['g'].coords[0][:2])
    for e in bigE:
        if e['link'] or e['g'].length<8 or e['w']<6.5:continue
        n=max(1,round((e['w']-.8)/{'trunk':3.6,'primary':3.6,'secondary':3.8}.get(e['c'],3.4)));n+=0 if e['ow'] else n%2;lw=(e['w']-.8)/n
        for k in range(1,n):
            o=(k-n/2)*lw;mid=not e['ow'] and abs(o)<.01;st=2 if mid and e['c'] in('primary','trunk') else 1 if mid else 0
            for l0 in (side(e['g'],o) if abs(o)>.01 else [e['g'].simplify(.05)]):
                for l in lines(l0.difference(cut).intersection(B0)):
                    if l.length>2: LN.append((l.simplify(.08).coords,st))
    if bw:
        for l in lines(bw['line'].intersection(B0)): LN.append((l.coords,1))
        for o in(3.5,-3.5):
            for l in lines(bw['line'].offset_curve(o).difference(U([cut,isl.buffer(.4)])).intersection(B0)):
                if l.length>3: LN.append((l.simplify(.08).coords,2))
    K.polylines(LN,1)
    # ---- buildings
    bl=[];parts=C['bp'](B);far=[];indU=U(cl(C['ind'](B)));shapely.prepare(indU)
    def add(g,h,base,b,st=None,rf=0,amin=9):
        for p in polys(g.simplify(.15)):
            if p.area<amin:continue
            p=shapely.geometry.polygon.orient(p,1);s=style(p,h,b,R) if st is None else st
            bl.append(([list(r.coords)[:-1] for r in[p.exterior,*p.interiors]],round(h*10),round(base*10),s,(1 if base==0 and p.area>250 and h<60 and not indU.contains(p.representative_point()) and p.distance(big)<26 else 0)|rf<<1))
            if h>=13 and p.area>(60 if h<100 else .5): (q,a),c=slab(p),p.minimum_rotated_rectangle.centroid; far.append((round(c.x),round(c.y),round(q[1]*2),round(q[0]*2),ang(a),round(h),s,round(base)))
    low=[]
    for b,g in bs:
        c=g.representative_point()
        if g.area<330 and not (b['num_floors'] or 0)>2: low.append(g)
        if not inn(c.x,c.y):continue
        r=rnd(c.x,c.y);n=name(b);h=height(b,g,r,indU.contains(c))
        for k,v in OVR.items():
            if k in n:h=v
        if b['class']=='stadium' and 'Arena' not in n and g.area>12000: # open bowl round a pitch
            add(g.difference(g.buffer(-34)),h if b['height'] else 18,0,b,2);continue
        ps=[(p,q) for p,q in parts if q.intersects(g) and q.intersection(g).area>.5*q.area]; cov=U([q for _,q in ps]).intersection(g).area/g.area if ps else 0
        if cov>.6:
            tv='телебашня' in n
            for p,q in ps:
                if p['is_underground']:continue
                rs=p['roof_shape'] or '';ph=height(p,q,r,1)
                if tv: add(q,ph,p['min_height'] or 0,p,7,0,.5)
                elif rs in('dome','onion') : add(q,ph,p['min_height'] or 0,p,2,2)
                else: add(q,ph,p['min_height'] or 0,{**p,'names':b['names'],'class':b['class']},2 if 'muzey' in n or 'anjuman' in n else 6 if 'mehmonxonasi' in n and ph==60 else None,0,4)
            if 'anjuman' in n: add(g,40.2,0,b,5)
        elif 'anjuman' in n:
            add(g,31,0,b,5)
            for p,q in ps: add(q,47,31,{},2,2)
        elif b['class'] in('roof','carport','shelter'): add(g,min(h,6),min(h,6)-.5,b,4)
        elif b['roof_shape'] in('dome','onion'): add(g,h,0,b,2,2)
        else: add(g,h,0,b,rf=1 if (b['roof_shape'] in('hipped','gabled') or g.area<330 and not b['num_floors']) and g.geom_type=='Polygon' and len(g.exterior.coords)<=7 and r.random()<.75 else 0)
    K.put([v for r,h,b,s,f in bl for v in(len(r),h,b,s,f)],5);K.put([len(q) for r,*_ in bl for q in r]);K.put([v for r,*_ in bl for q in r for p in q for v in(round((p[0]-K.x)*10),round((p[1]-K.y)*10))],2)
    # ---- trees
    solid=U([road.buffer(.5,quad_segs=1),bu.buffer(1.8,quad_segs=1),water]);shapely.prepare(solid);TR=list(C['trees'](B));fp=foot.buffer(1,quad_segs=1);wo=U(cl(C['woods'](B)));bb=big.boundary
    for l in C['rows'](B):
        for l in lines(l):
            s=0;r=rnd(*l.coords[0][:2])
            while s<l.length: q=l.interpolate(s);TR.append((q.x,q.y));s+=6.5+r.random()*2
    def fill(g,step,prob):
        g=g.intersection(B0)
        if g.is_empty:return
        x0,y0,x1,y1=g.bounds;xx,yy=np.meshgrid(np.arange(x0,x1,step),np.arange(y0,y1,step));n=xx.size
        if not n:return
        rr=np.random.default_rng(abs(ix*7919+iy*104729)+round(step));xx=xx.ravel()+rr.random(n)*step*.8;yy=yy.ravel()+rr.random(n)*step*.8;k=(rr.random(n)<prob)&shapely.contains_xy(g,xx,yy)&(np.hypot(xx,yy)>58);TR.extend(zip(xx[k].tolist(),yy[k].tolist()))
    fill(wo,8,.75);fill(parkU.difference(U([fp,wo])),14,.4);fill(yard.difference(U([fp,U([p for p in cl(C['ind'](B))])])),16,.36)
    for e in E:
        if e['c'] in BIG and not e['link']:
            r=rnd(*e['g'].coords[0][:2],3)
            for sg in((-1,) if e['ow'] else(-1,1)):
                for l in side(e['g'],sg*(e['w']/2+2.0)):
                    s=4
                    while s<l.length: q=l.interpolate(s);TR.append((q.x,q.y));s+=8.5+r.random()*3
    grid={};T2=[]
    if TR:
        a=np.array(TR);k=(a[:,0]>=ix*T)&(a[:,0]<ix*T+T)&(a[:,1]>=iy*T)&(a[:,1]<iy*T+T)&~shapely.contains_xy(solid,a[:,0],a[:,1])&(np.hypot(a[:,0],a[:,1])>20)
        for x,y in a[k].tolist():
            c=(int(x//4.5),int(y//4.5))
            if any(math.dist((x,y),q)<4.6 for dx in(-1,0,1) for dy in(-1,0,1) for q in grid.get((c[0]+dx,c[1]+dy),[])):continue
            grid.setdefault(c,[]).append((x,y));T2.append((x,y))
    T3=sorted((int(x-K.x)//32,(1 if int(x-K.x)//32%2 else -1)*int((y-K.y)*4),int((x-K.x)*4),int((y-K.y)*4)) for x,y in T2); K.put([v for t in T3 for v in t[2:]],2)
    # ---- lamps, signals, stops, signs
    road3=road.buffer(.3);shapely.prepare(road3);shapely.prepare(bu);shapely.prepare(road);lamps=[]
    for e in E:
        if (e['c'] in MAIN) and not e['link'] and e['g'].length>15:
            for sg in((-1,) if e['ow'] or e['c']=='tertiary' else(-1,1)):
                for l in side(e['g'],sg*(e['w']/2+.75)):
                    s=8
                    while s<l.length:
                        q=l.interpolate(s)
                        if inn(q.x,q.y) and not road3.contains(q) and not bu.contains(q) and all(math.dist((q.x,q.y),a[:2])>17 for a in lamps):
                            o=e['g'].interpolate(e['g'].project(q));lamps.append((q.x,q.y,math.atan2(o.y-q.y,o.x-q.x)))
                        s+=32
    sig=[];stops=[];signs=[];bench=[];bins=[];fount=[]
    def near_road(p):
        if bb.is_empty:return 0
        q=bb.interpolate(bb.project(p));return math.atan2(q.y-p.y,q.x-p.x)
    for c,g in I0:
        p=cen(g)
        if not inn(p.x,p.y):continue
        if c=='traffic_signals' and bt and g.geom_type=='Point':
            e=bigE[bt.nearest(p)]
            if e['g'].distance(p)>3:continue
            h=head(e['g'],e['g'].project(p));d=e['w']/2+.8;q=Point(p.x+math.sin(h)*d,p.y-math.cos(h)*d)
            if not road.contains(q) and all(math.dist((q.x,q.y),a[:2])>6 for a in sig): sig.append((q.x,q.y,h))
        elif c=='bus_stop' and not bb.is_empty and not road.contains(p) and not bu.contains(p):
            q=bb.interpolate(bb.project(p))
            if q.distance(p)<12 and all(math.dist((p.x,p.y),a[:2])>14 for a in stops):
                h=math.atan2(q.y-p.y,q.x-p.x);z=(q.x-math.cos(h)*2.6,q.y-math.sin(h)*2.6)
                if road.distance(Point(z))>1.2:stops.append((*z,h)) # a shelter between two carriageways needs room
        elif c=='fountain': fount.append((p.x,p.y,0))
        elif c=='bench' and not road.contains(p) and not bu.contains(p): bench.append((p.x,p.y,near_road(p)))
        elif c=='waste_basket' and not road.contains(p) and not bu.contains(p): bins.append((p.x,p.y,0))
    for x,y,h,n,e in zeb:
        d=e['w']/2+.55;s=(x+math.sin(h)*d-math.cos(h)*2.6,y-math.cos(h)*d-math.sin(h)*2.6)
        if inn(*s) and not road.contains(Point(s)) and not bu.contains(Point(s)): signs.append((*s,h))
    # ---- parked cars
    parked=[];pgd={};tg={}
    for t in T2: tg.setdefault((int(t[0]//6),int(t[1]//6)),[]).append(t)
    cells=lambda d,x,y,s:[o for dx in(-1,0,1) for dy in(-1,0,1) for o in d.get((int(x//s)+dx,int(y//s)+dy),[])]
    bu2=bu.buffer(1.6,quad_segs=1);shapely.prepare(bu2)
    def park1(x,y,h):
        if not inn(x,y) or shapely.contains_xy(bu2,x,y) or any(math.dist((x,y),o)<2.45 for o in cells(pgd,x,y,6)) or any(math.dist((x,y),o)<2 for o in cells(tg,x,y,6)):return
        pgd.setdefault((int(x//6),int(y//6)),[]).append((x,y));parked.append((x,y,h))
    lanes=U([e['g'].buffer(e['w']/2+1.2,cap_style='flat') for e in E if e['c'] in BIG]) # mapped car parks that reach over a street
    for c,g in I0:
        if c!='parking' or 'Polygon' not in g.geom_type:continue
        g=g.buffer(-.6).difference(lanes)
        if g.is_empty:continue
        r=rnd(*g.representative_point().coords[0]);_,h=slab(g);cc=g.centroid;rg=affinity.rotate(g,-h,origin=cc,use_radians=True);shapely.prepare(rg);x0,y0,x1,y1=rg.bounds;row=0;y=y0+2.4
        while y<y1:
            x=x0+1.4
            while x<x1:
                if r.random()<.6 and rg.contains(box(x-1,y-2.1,x+1,y+2.1)): dx,dy=x-cc.x,y-cc.y;park1(cc.x+dx*math.cos(h)-dy*math.sin(h),cc.y+dx*math.sin(h)+dy*math.cos(h),h+math.pi/2+(math.pi if r.random()<.5 else 0))
                x+=2.65
            row+=1;y+=5.0 if row%2 else 11.2
    nojam=U([JU.buffer(6),U([e['g'].buffer(e['w']/2) for e in E if e['c'] in MAIN+('unclassified',)])]);shapely.prepare(nojam);foot2=foot.buffer(.3);shapely.prepare(foot2)
    tall=U([g for b,g in bs if g.area>300]).buffer(45,quad_segs=2);shapely.prepare(tall)
    for e in E:
        if e['c'] not in('residential','living_street','service') or e['g'].length<22:continue
        p=.45 if e['c']=='residential' else .2;r=rnd(*e['g'].coords[0][:2],7)
        for sg in((-1,) if e['ow'] or e['c']=='service' or e['w']<6.6 else(-1,1)):
            for l in side(e['g'],sg*(e['w']/2-(1.0 if e['w']>6 else .35))):
                s=7
                while s<l.length-7:
                    q=l.interpolate(s)
                    if r.random()<p*(1 if tall.contains(q) else .35) and not nojam.contains(q) and not(e['w']<6 and foot2.contains(q)): v=l.interpolate(s+1);park1(q.x,q.y,math.atan2(v.y-q.y,v.x-q.x)+(0 if sg<0 else math.pi))
                    s+=5.9
    # ---- benches along park paths
    pk=U([parkU,U(cl([g for g in C['woods'](B)]))]).buffer(2,quad_segs=1)
    if not pk.is_empty:
        shapely.prepare(pk);bg={}
        for x,y,_ in bench:bg.setdefault((int(x//16),int(y//16)),[]).append((x,y))
        for l in lines(foot.difference(U([road.buffer(3),bu.buffer(2)])).boundary.simplify(.1).intersection(pk).intersection(B0)):
            s=R.random()*30
            while s<l.length:
                q=l.interpolate(s)
                if not solid.contains(q) and not any(math.dist((q.x,q.y),o)<16 for o in cells(bg,q.x,q.y,16)):
                    h=head(l,s);bg.setdefault((int(q.x//16),int(q.y//16)),[]).append((q.x,q.y));bench.append((q.x,q.y,h+math.pi/2))
                    if R.random()<.5:bins.append((q.x+1.6*math.cos(h),q.y+1.6*math.sin(h),0))
                s+=34
    inl=[(e['g'],max(2.2,e['w']/2-1.6)) for e in E if e['c'] in BIG];parked=[p for p in parked if all(g.distance(Point(p[:2]))>d for g,d in inl)] # two lines of one street close together: nobody parks on the other's lane
    for L in(lamps,sig,stops,signs,bench,bins,fount,parked): K.put([v for x,y,h in L if inn(x,y) for v in(*K.q(x,y),ang(h))],3)
    # ---- hedges, fences, walls; mahalla streets run between clay walls with gates
    ln={'hedge':[],'fence':[],'wall':[]};s2=U([road.buffer(.4,quad_segs=1),bu])
    for c,g in I0:
        if c in ln:
            for l in lines((g.boundary if 'Polygon' in g.geom_type else g).intersection(B0).difference(s2)):
                if l.length>1:ln[c].append(l.simplify(.1).coords)
    for p in med:
        if p.is_empty or not p.buffer(-3.5).is_empty:continue
        for q in polys(p.buffer(-.9).intersection(B0),40): ln['hedge'].append(q.exterior.simplify(.3).coords)
    if low:
        lowU=U([g.buffer(11,quad_segs=1) for g in low]).difference(U([g.buffer(26,quad_segs=1) for b,g in bs if g.area>520])); ob=U([road.buffer(1.0,quad_segs=1),bu.buffer(.2,quad_segs=1)]);wl=[]
        for e in E:
            if e['c'] in('residential','living_street') and not e['link']:
                for sg in(-1,1): wl+=side(e['g'],sg*(e['w']/2+(1.5 if e['c']=='living_street' else 2.2)))
        if wl:
            for l in lines(shapely.line_merge(U(wl).intersection(lowU).difference(ob).intersection(B0))):
                if l.length>2:ln['wall'].append(l.simplify(.12).coords)
    for k in('hedge','fence','wall'):K.polylines([(c,) for c in ln[k]])
    K.polylines([(l.simplify(.1).coords,) for g in C['rail'](B0) for l in lines(g.intersection(B0).difference(road))])
    # ---- road graph
    NM=[];ni={};RD=[]
    for e in E:
        if not own(e):continue
        if e['n'] and e['n'] not in ni:ni[e['n']]=len(NM)+1;NM.append(e['n'])
        RD.append((e['g'].simplify(.15).coords,e['a'],e['b'],'petrulks'.index(CODE[e['c']]),e['ow']|e['live']<<1,round(e['w']*10),ni.get(e['n'],0)))
    K.polylines(RD,6)
    ov=dict(far=far,n=dict(tri=sum(map(len,LY))//3,v=len(V),bld=len(bl),trees=len(T2),parked=len(parked),wall=len(ln['wall']),roads=len(RD)))
    return K.bytes(NM),ov
def run(t):
    ix,iy=t
    try:
        t0=time.time();b,o=tile(ix,iy);pickle.dump((b,o),open(f'{OUT}{ix}_{iy}.pkl','wb'));return ix,iy,len(b),time.time()-t0,o['n']
    except Exception as e:
        import traceback;return ix,iy,-1,0,traceback.format_exc()[-600:]
def tiles():
    c=P['city'].buffer(60);x0,y0,x1,y1=c.bounds;W0=[(69.115-LO)*KX+80,(41.155-LA)*KY+80,(69.53-LO)*KX-80,(41.425-LA)*KY-80];shapely.prepare(c)
    return [(i,j) for i in range(math.floor(x0/T),math.ceil(x1/T)) for j in range(math.floor(y0/T),math.ceil(y1/T)) if c.intersects(box(i*T,j*T,i*T+T,j*T+T)) and i*T>=W0[0] and j*T>=W0[1] and i*T+T<=W0[2] and j*T+T<=W0[3]]
PLACES=[('Amir Temur xiyoboni',150,-95),('Mustaqillik maydoni',-900,150),('Tashkent City',-2560,-60),('Humo Arena',-2320,-520),('Magic City',-2900,-1010),('Chorsu bozori',-3600,1560),('Hazrati Imom majmuasi',-3150,2760),('Teleminora',520,3600),('NBU',430,2640),('Nest One',-2230,-60),('Do‘stlik saroyi',-3080,-380),('Shimoliy vokzal',540,-2090),('Avtovokzal',-7150,-6010),('Bunyodkor stadioni',-5450,-3250),('Janubiy vokzal',-4470,-5650),('Toshkent aeroporti',-1100,-5300),('Compass Mall',4100,-7850),('Yangi Toshkent stadioni',16330,-4300),('Olimpiya shaharchasi',12200,1100)]
def index():
    os.makedirs('site/city',exist_ok=True)
    for f in os.listdir('site/city'):os.remove('site/city/'+f)
    F=collections.defaultdict(dict);far={};st=collections.Counter();tot=0
    for f in os.listdir(OUT):
        ix,iy=map(int,f[:-4].split('_'));b,o=pickle.load(open(OUT+f,'rb'));F[ix//4,iy//4][f'{ix}_{iy}']=base64.b64encode(b).decode();st.update(o['n'])
        far[f'{ix}_{iy}']=[v for q in o['far'] for v in(q[0]-ix*T,q[1]-iy*T,*q[2:])]
    for(a,b),d in F.items(): t=json.dumps(d,separators=(',',':'));tot+=len(t);open(f'site/city/{a}_{b}.json','w').write(t)
    c=P['city'].simplify(25);W0=box(-13700,-17200,20900,12500);c=c.intersection(W0)
    rd=[]
    for k,cl in enumerate((('trunk','primary'),('secondary',),('tertiary',))):
        m=shapely.line_merge(U([e['g'] for e in P['E'] if e['c'] in cl and not e['link']]))
        for l in lines(m.simplify(1.2)):
            if l.length>25 and l.intersects(c.buffer(1500)): rd.append([k,*[round(v*2) for p in l.coords for v in p]])
    pol=lambda G,a,s:[[round(v) for p in q.exterior.simplify(s).coords for v in p] for g in G for q in polys(g,a) if q.intersects(c)]
    J=dict(t=T,far=far,roads=rd,edge=pol([c],1e4,25),water=pol([U(P['water'])],12000,12),park=pol([g for _,g in P['parks']]+P['grass'],60000,15),
      places=PLACES,dist=[(n,*map(round,(g.intersection(W0).representative_point().coords[0]))) for n,g in P['districts']])
    t=json.dumps(J,separators=(',',':'),ensure_ascii=False);open('site/city.json','w').write(t)
    print('files',len(F),'MB',tot/1e6,'city.json',len(t)/1e6,{k:len(json.dumps(v)) for k,v in J.items() if k!='t'},st)
if __name__=='__main__':
    t0=time.time();m=sys.argv[1]
    if m=='prep':prep()
    if m=='one':
        setup();print('setup',time.time()-t0)
        for a in sys.argv[2:]: r=run(tuple(map(int,a.split(',')))); print(*r)
    if m=='bus': # rebuild the tiles along the busway inside the shipped files, and its line and stops -> site/bus.json
        setup();L=P['bus']['line'];todo=sorted({(math.floor((x+dx)/T),math.floor((y+dy)/T)) for x,y in L.segmentize(20).coords for dx in(-25,25) for dy in(-25,25)});J=json.load(open('site/city.json'));F={}
        import multiprocessing as mp
        with mp.Pool(4) as p:
            for r in p.imap_unordered(run,todo,1):
                print(*r[:4],flush=True)
                if r[2]<0:print(r);sys.exit(1)
        for ix,iy in todo:
            b,o=pickle.load(open(f'{OUT}{ix}_{iy}.pkl','rb'));f=f'site/city/{ix//4}_{iy//4}.json';d=F.setdefault(f,json.load(open(f)));assert f'{ix}_{iy}' in d;d[f'{ix}_{iy}']=base64.b64encode(b).decode();far=[v for q in o['far'] for v in(q[0]-ix*T,q[1]-iy*T,*q[2:])];print(ix,iy,'far same' if far==J['far'][f'{ix}_{iy}'] else 'FAR DIFFERS')
        for f,d in F.items():open(f,'w').write(json.dumps(d,separators=(',',':')))
        json.dump(dict(l=[round(v*10) for x,y in L.coords for v in(x,-y)],s=[[round(z,1),k] for z,k in P['bus']['stops']]),open('site/bus.json','w'),separators=(',',':'))
        print('files',list(F),'stops',P['bus']['stops'],'len',L.length)
    if m=='changed': # city.py changed n/of [l]: rebuild the tiles round every building that was taken off a street (l: only the small residential ones)
        setup();print(P['cleared_n']);n,of=map(int,sys.argv[2].split('/'));L=sorted({(i,j) for a,b,c,d in P['cleared_l' if 'l' in sys.argv[3:] else 'cleared'] for i in range(math.floor((a-M)/T),math.floor((c+M)/T)+1) for j in range(math.floor((b-M)/T),math.floor((d+M)/T)+1)}&set(tiles()));print('tiles',len(L));L=L[n::of]
        import multiprocessing as mp
        with mp.Pool(4) as p:
            for k,r in enumerate(p.imap_unordered(run,L,4)):
                if r[2]<0:print(*r,flush=True)
                if k%100==99:print(k+1,round(time.time()-t0),'s',flush=True)
        print('done',len(L))
    if m=='index':setup();index()
    if m=='tiles':
        import multiprocessing as mp
        setup();L=tiles();todo=[t for t in L if not os.path.exists(f'{OUT}{t[0]}_{t[1]}.pkl')];print('tiles',len(L),'todo',len(todo),flush=True);random.Random(1).shuffle(todo);n=0;by=0;bad=0
        with mp.Pool(4) as p:
            for r in p.imap_unordered(run,todo,4):
                n+=1
                if r[2]<0:bad+=1;print(*r,flush=True)
                else:by+=r[2]
                if n%100==0:print(n,round(time.time()-t0),'s',by/1e6,'MB bad',bad,flush=True)
        print('done',n,by/1e6,bad)
    print(round(time.time()-t0,1),'s')
