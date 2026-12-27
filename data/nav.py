"""Street graph of the whole city for the navigator: city.P -> site/nav.json (base64 of deflated varints)
head: names as JSON, then per edge: a and b (steps from the last one), class, one-way, width dm, name, points (0.5 m steps); x east, y north"""
import base64,sys,json,zlib,collections,math;sys.path.insert(0,'data')
import city;from shapely.geometry import LineString
city.setup();P=city.P;C=dict(trunk=0,primary=0,secondary=1,tertiary=2,residential=3,unclassified=3,living_street=4,service=5)
E=[dict(g=e['g'],a=e['a'],b=e['b'],c=C[e['c']],o=e['ow'],w=round(e['w']*10),n=e['n'],l=int(e['link'])) for e in P['E'] if e['c'] in C and e['c']!='service']
# drives and yards (class 5) only where a place would otherwise be far from the last street: the shortest way in from the net
import heapq;from shapely.geometry import Point;from shapely.strtree import STRtree
BT=STRtree(P['bg']);SHUT=[(-1671,477),(-2185,1883),(-232,-650),(-238,-646),(-2036,-125),(7709,5329),(-2766,407),(-8077,3848),(-5224,2674),(-5234,-1077),(1841,-16),(-1601,-768),(3952,-3125),(4731,-5992),(4563,-5990),(-2795,-4461),(-8076,3540),(-1212,1775)] # a post or a wall stands in these drives (x east, z south)
V=[e for e in P['E'] if e['c']=='service' and all(e['g'].distance(Point(x,-z))>3 for x,z in SHUT) and not any(P['bg'][i].intersection(e['g']).length>.5 for i in BT.query(e['g'],'intersects'))];net={e[k] for e in E for k in('a','b')};TE=STRtree([e['g'] for e in E]);TV=STRtree([e['g'] for e in V]);J=json.load(open('site/places.json'));D=[]
for p in J['p']:q=p[5] if len(p)>5 else None;D.append((p[0],q[0]+math.cos(q[2])*9,q[1]+math.sin(q[2])*9) if q else (p[0],p[2],p[3]))
D+=[tuple(p[:3]) for p in json.load(open('site/city.json'))['places']]+[(s[0],s[1],s[2]) for m in J['m'] for s in m['s']]
nb=collections.defaultdict(list)
for i,e in enumerate(V):nb[e['a']].append((e['b'],i));nb[e['b']].append((e['a'],i))
use=set();far=[]
for n,x,y in D:
    p=Point(x,y);d=p.distance(E[TE.nearest(p)]['g']);best=None
    if d<25:continue
    for i in TV.query(p.buffer(d*.75)): # from each end of each drive nearby to the net, on foot distance counted three times over
        e=V[i];w=p.distance(e['g'])
        if w<d*.75 and (best is None or w<best[0]-15):
            q=[(0,k,k) for k in(e['a'],e['b'])];seen={};got=None;heapq.heapify(q)
            while q:
                c,k,f=heapq.heappop(q)
                if k in seen:continue
                seen[k]=f
                if k in net:got=k;break
                if c>2500:break
                for m,j in nb[k]:
                    if m not in seen:heapq.heappush(q,(c+V[j]['g'].length,m,(k,j)))
            if got is None:continue
            path={i};k=got
            while isinstance(seen[k],tuple):path.add(seen[k][1]);k=seen[k][0]
            best=(w,path)
    if best:use|=best[1]
    far.append((n,round(d),round(best[0]) if best else None))
print('drives',len(use),'places far from a street',len(far),'still over 60 m',[f for f in far if (f[2] if f[2] is not None else f[1])>60])
E+=[dict(g=V[i]['g'],a=V[i]['a'],b=V[i]['b'],c=5,o=0,w=round(V[i]['w']*10),n=V[i]['n'],l=0) for i in use]
# keep what hangs together: the largest part, following one-way streets there and back
out=collections.defaultdict(list);inn=collections.defaultdict(list)
for e in E:
    out[e['a']].append(e['b']);inn[e['b']].append(e['a'])
    if not e['o']:out[e['b']].append(e['a']);inn[e['a']].append(e['b'])
def reach(s,G):
    S={s};q=[s]
    while q:
        for k in G[q.pop()]:
            if k not in S:S.add(k);q.append(k)
    return S
best=set()
for s in [e['a'] for e in E if e['c']==0][::400]:
    if s in best:continue
    R=reach(s,out)&reach(s,inn)
    if len(R)>len(best):best=R
n0=len(E);E=[e for e in E if e['a'] in best and e['b'] in best];print('edges',n0,'kept',len(E),'nodes',len(best))
# pieces joined end to end where nothing branches off
at=collections.defaultdict(list)
for i,e in enumerate(E):at[e['a']].append(i);at[e['b']].append(i)
dead=set();key=lambda e:(e['c'],e['o'],e['w'],e['n'],e['l'])
for n in list(at):
    l=at[n]
    if len(l)!=2 or l[0]==l[1]:continue
    i,j=l;p,q=E[i],E[j]
    if key(p)!=key(q) or {p['a'],p['b']}=={q['a'],q['b']}:continue
    if p['b']!=n:
        if p['o']:i,j,p,q=j,i,q,p
        else:p['g']=p['g'].reverse();p['a'],p['b']=p['b'],p['a']
    if p['b']!=n:
        if p['o']:continue
        p['g']=p['g'].reverse();p['a'],p['b']=p['b'],p['a']
    if q['a']!=n:
        if q['o']:continue
        q['g']=q['g'].reverse();q['a'],q['b']=q['b'],q['a']
    p['g']=LineString(list(p['g'].coords)+list(q['g'].coords)[1:]);p['b']=q['b'];dead.add(j);at[n]=[];at[q['b']]=[i if k==j else k for k in at[q['b']]]
E=[e for i,e in enumerate(E) if i not in dead];E.sort(key=lambda e:(round(e['g'].coords[0][1]/400),e['g'].coords[0][0]))
ids={};nm={'':0};names=[''];B=bytearray()
def u(v):
    while v>127:B.append(v&127|128);v>>=7
    B.append(v)
z=lambda v:u(v<<1 if v>=0 else (-v<<1)-1)
last=0;lx=ly=0;pts=0
for e in E:
    if e['n'] not in nm:nm[e['n']]=len(names);names.append(e['n'])
    for k in('a','b'):i=ids.setdefault(e[k],len(ids));z(i-last);last=i
    c=[(round(x*2),round(y*2)) for x,y in e['g'].simplify(.7).coords];c=[p for i,p in enumerate(c) if i in(0,len(c)-1) or p!=c[i-1]]
    u(e['c']|e['o']<<3|e['l']<<4);u(e['w']);u(nm[e['n']]);u(len(c))
    for x,y in c:z(x-lx);z(y-ly);lx,ly=x,y
    pts+=len(c)
H=json.dumps(names,ensure_ascii=False,separators=(',',':')).encode();b=len(H).to_bytes(4,'little')+len(E).to_bytes(4,'little')+len(ids).to_bytes(4,'little')+H+bytes(B)
o=zlib.compressobj(9,zlib.DEFLATED,-15);d=o.compress(b)+o.flush();open('site/nav.json','w').write(json.dumps(dict(d=base64.b64encode(d).decode())));print('joined',len(E),'nodes',len(ids),'points',pts,'KB',len(d)//1024)
