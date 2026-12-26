"""Landmark outlines, metro viaducts and station entrances: city/*.parquet + data/city.pkl -> site/landmarks.json (metres, x east, y north)"""
import sys,json,math;sys.argv=['x'];exec(open('data/city.py').read().split("if __name__=='__main__'")[0])
P=pickle.load(open('data/city.pkl','rb'))
b=pq.read_table('city/building.parquet',columns=['id','names','geometry']);bg=shapely.transform(shapely.from_wkb(b['geometry'].to_numpy(zero_copy_only=False)),loc);bt=STRtree(bg)
p=pq.read_table('city/building_part.parquet',columns=['building_id','height','min_height','num_floors','geometry']);pr=p.select(['building_id','height','min_height','num_floors']).to_pylist();pg=shapely.transform(shapely.from_wkb(p['geometry'].to_numpy(zero_copy_only=False)),loc)
ids=b['id'].to_pylist();R=lambda q,s=.25:[round(v,1) for c in shapely.geometry.polygon.orient(q).simplify(s).exterior.coords[:-1] for v in c]
def at(x,y,r=8):
    l=[i for i in bt.query(Point(x,y).buffer(r)) if bg[i].distance(Point(x,y))<r]
    if not l:return at(x,y,r*3)
    return max(l,key=lambda i:(bg[i].contains(Point(x,y)),bg[i].area))
SITES=dict(tv=(433,3835),nbu=(325,2735),nest=(-2317,102),nesto=(-2252,160),dost=(-3204,-278),cong=(-2566,194),mall=(-2278,564),aloqa=(-2773,304),asaka=(-2848,227),bomi=(-2852,141),sqb=(-2772,148),planet=(-2697,444),
 mpark=(-2993,-751),mcastle=(-3027,-886),maqua=(-2813,-906),shim=(596,-2207),jan=(-4471,-5759),avt=(-7238,-5935),air2=(-1069,-5430),air3=(-918,-5271),
 chorsu=(-3726,1735),sirk=(-3067,1510),navoiy=(-679,-215),imom=(-3213,2922),minor=(-377,2696),civ=(-3285,2675),kok=(-3630,1356),forum=(245,-179),bstad=(-5608,-3488),pax=(-1619,482),humo=(-2321,-353),timur=(-55,281),olim=(12371,1248),yts=(16337,-4556))
S={}
for k,(x,y) in SITES.items():
    i=at(x,y);q=bg[i];q=max(polys(q),key=lambda a:a.area) if q.geom_type!='Polygon' else q;S[k]=dict(r=R(q),p=[[a['height'] or (a['num_floors'] or 1)*3.4,a['min_height'] or 0,R(max(polys(h),key=lambda a:a.area))] for a,h in zip(pr,pg) if a['building_id']==ids[i]] if k in('nbu','nest','cong','air2','air3','dost','aloqa','asaka','bomi') else [])
    print(k,round(q.area),len(S[k]['r'])//2,len(S[k]['p']))
# Magic City shopfronts round the lake
S['mshops']=[R(bg[i]) for i in bt.query(Point(-2900,-800).buffer(130)) if bg[i].geom_type=='Polygon' and 150<bg[i].area<2000 and Point(-2900,-800).distance(bg[i])<115 and b['names'][int(i)].as_py() is None or ids[i]==ids[at(-2887,-736)]]
# metro
st,sg=load('segment',['subtype','class','level_rules','road_flags']);
sub=[(r,g) for r,g in zip(st,sg) if r['subtype']=='rail' and r['class']=='subway']
up=[]
for r,g in sub:
    for l in r['level_rules'] or []:
        if (l['value'] or 0)>=1:
            a,z=l['between'] or (0,1);up.append(substring(g,a,z,normalized=True))
print('elevated track km',sum(map(lambda q:q.length,up))/1000)
band=U([q.buffer(4.5,cap_style='flat') for q in up]).buffer(.5).buffer(-.5)
rd=[(e['g'],e['w']) for e in P['E']];rt=STRtree([g for g,_ in rd]);onroad=lambda q,m=0:any(rd[i][0].distance(q)<rd[i][1]/2+m for i in rt.query(q.buffer(14)))
# centre line: walk one track, step to the middle of the pair
ln=[l for l in lines(shapely.line_merge(U(up)))];ln.sort(key=lambda l:-l.length);used=[];C=[]
for l in ln:
    c=[]
    for k in range(int(l.length/12)+1):
        q=l.interpolate(min(k*12,l.length));
        if any(u.distance(q)<9 for u in used):
            if len(c)>3:C.append(c)
            c=[];continue
        w=[nearest for o in ln if o is not l for nearest in[o.interpolate(o.project(q))] if 2<nearest.distance(q)<9];m=min(w,key=lambda a:a.distance(q)) if w else q;c.append(((q.x+m.x)/2,(q.y+m.y)/2))
    if len(c)>3:C.append(c)
    used.append(l)
C=[LineString(c).simplify(.4) for c in C if LineString(c).length>80];_e=lambda x,y:min(((Point(c.coords[k]).distance(Point(x,y)),i,k) for i,c in enumerate(C) for k in(0,-1)))
_a=_e(-4681,-11632);_b=_e(-4973,-11781);assert _a[0]<9 and _b[0]<9 and _a[1]!=_b[1] # the map breaks the line at Qipchok, and stops short of Texnopark
_o=lambda e:list(C[e[1]].coords)[::1 if e[2]==-1 else -1];_j=LineString(_o(_a)+_o(_b)[::-1]);_c=_e(3982,-1734);assert _c[0]<9;_t=LineString(_o(_c)+[(3642,-1835),(3575,-1855)])
C=[c for i,c in enumerate(C) if i not in(_a[1],_b[1],_c[1])]+[_j,_t];print('centre lines',[round(c.length) for c in C])
piers=[]
for c in C:
    s=6
    while s<c.length:
        for d in(0,4,-4,8,-8,12,-12):
            if 0<s+d<c.length:
                q=c.interpolate(s+d);z=c.interpolate(min(c.length,s+d+1));o=c.interpolate(max(0,s+d-1))
                if not onroad(q,1.2):piers.append([round(q.x,1),round(q.y,1),round(math.atan2(z.y-o.y,z.x-o.x),2)]);break
        s+=30
print('piers',len(piers))
NM={'Abdulla Qodiriy':0};inf,ig=load('infrastructure',['names','class']);el=[];ug=[];seen=set();blk=lambda q:any(bg[i].distance(q)<4 for i in bt.query(q.buffer(5)))
for r,g in zip(inf,ig):
    n=name(r).replace('ʻ','‘').replace("'",'‘')
    if r['class']!='subway_station' or n in seen or not n:continue
    seen.add(n);q=g.centroid;h=[c for c in C if c.distance(q)<(45 if n in('Qipchok','Texnopark') else 20)]
    if h:
        c=min(h,key=lambda a:a.distance(q));s=c.project(q);m=c.interpolate(s);z=c.interpolate(s+30);o=c.interpolate(s-30);t=math.atan2(z.y-o.y,z.x-o.x);ux,uy=math.cos(t),math.sin(t);st=[]
        for along in(42,-42):
            for side in(1,-1):
                for off in range(13,44,2):
                    x=m.x+ux*along-uy*off*side;y=m.y+uy*along+ux*off*side;f=LineString([(x-ux*7,y-uy*7),(x+ux*7,y+uy*7)])
                    if not onroad(f,2.2):st.append([along,off*side]);break
        el.append([n,round(m.x,1),round(m.y,1),round(t,3),st]);continue
    E=[]
    big=[(e['g'],e['w']) for e in P['E'] if e['c'] in MAIN and e['g'].distance(q)<130]
    if big:
        g0,w0=min(big,key=lambda e:e[0].distance(q));s=g0.project(q);a=g0.interpolate(max(0,s-6));z=g0.interpolate(min(g0.length,s+6));t=math.atan2(z.y-a.y,z.x-a.x);ux,uy=math.cos(t),math.sin(t);m=g0.interpolate(s)
        for along in(55,-55):
            for side in(1,-1):
                hit=None
                for da in(0,10,-10,20,-20,30,-34,45,60):
                    for off in range(int(w0/2)+4,60):
                        k=along+da;x=m.x+ux*k-uy*off*side;y=m.y+uy*k+ux*off*side;f=LineString([(x-ux*5.5,y-uy*5.5),(x+ux*5.5,y+uy*5.5)])
                        if not onroad(f,2.6) and not blk(f):hit=[round(x,1),round(y,1),round(t+(0 if along<0 else math.pi),2)];break
                    if hit:break
                if hit and all(math.dist(hit[:2],e[:2])>18 for e in E):E.append(hit)
    if not E: # no main street beside it: the nearest free spots around
        for t in(0,1.57,3.14,-1.57):
            for d in range(20,140,3):
                x,y=q.x+math.cos(t+.5)*d,q.y+math.sin(t+.5)*d;f=LineString([(x-math.cos(t)*5.5,y-math.sin(t)*5.5),(x+math.cos(t)*5.5,y+math.sin(t)*5.5)])
                if not onroad(f,2.6) and not blk(f):E.append([round(x,1),round(y,1),t]);break
    ug.append([n,round(q.x),round(q.y),E])
print('elevated',len(el),[e[0] for e in el]);print('underground',len(ug),[(u[0],len(u[3])) for u in ug])
S['drop']=[R(bg[i],1) for n,x,y,a,_ in el for i in bt.query(Point(x,y).buffer(25)) if bg[i].geom_type=='Polygon' and bg[i].distance(Point(x,y))<12 and bg[i].area>600]
J=dict(s=S,line=[[round(v,1) for p_ in c.coords for v in p_] for c in C],piers=piers,el=el,ug=ug)
t=json.dumps(J,separators=(',',':'),ensure_ascii=False);open('site/landmarks.json','w').write(t);print(len(t)/1e3,'KB')
