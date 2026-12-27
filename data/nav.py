"""Street graph of the whole city for the navigator: city.P -> site/nav.json (base64 of deflated varints)
head: names as JSON, then per edge: a and b (steps from the last one), class, one-way, width dm, name, points (0.5 m steps); x east, y north"""
import base64,sys,json,zlib,collections,math;sys.path.insert(0,'data')
import city;from shapely.geometry import LineString
city.setup();P=city.P;C=dict(trunk=0,primary=0,secondary=1,tertiary=2,residential=3,unclassified=3,living_street=4)
E=[dict(g=e['g'],a=e['a'],b=e['b'],c=C[e['c']],o=e['ow'],w=round(e['w']*10),n=e['n'],l=int(e['link'])) for e in P['E'] if e['c'] in C]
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
