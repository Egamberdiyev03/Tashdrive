"""Race routes on the mapped road graph -> site/races.json [{n, a, b, l, p:[x, z, half width of our side ... in decimetres]}]; the line follows the middle of our side of the road"""
import math,json,heapq,collections,shapely,sys;sys.path.insert(0,'data')
import city;city.setup()
from shapely.geometry import *
P=city.P;E=P['E'];COST=dict(trunk=1,primary=1,secondary=1.12,tertiary=1.9)
for e in E:
    if e['n']=="Shota Rustaveli ko'chasi" and e['ow']==1 and e['w']>10:e['w']=10.4
R=[('Amir Temur xiyoboni','Yunusobod bozori',(150,-95),(760,5900)),('Maksim Gorkiy metrosi','Ekobozor',(4090,1662),(5979,4684)),('Mega Planet','Olmazor metrosi',(954,6232),(-6985,-6060))]
A=collections.defaultdict(list);D=[]
for i,e in enumerate(E):
    if e['c'] not in COST:continue
    for rev in((0,) if e['ow'] else(0,1)):
        k=list(e['g'].coords);k=k[::-1] if rev else k;D.append(dict(a=e['b'] if rev else e['a'],b=e['a'] if rev else e['b'],k=k,l=e['g'].length,c=e['g'].length*COST[e['c']]*(1.15 if e['link'] else 1),w=e['w'],ow=e['ow'],n=e['n'],cl=e['c'],link=e['link'],g=e['g']))
for i,d in enumerate(D):A[d['a']].append(i)
hd=lambda p,q:math.atan2(q[1]-p[1],q[0]-p[0]);dif=lambda a,b:abs(math.atan2(math.sin(a-b),math.cos(a-b)))
out=[]
for n0,n1,s,t in R:
    s,t=Point(s),Point(t);best=None
    S={i:d['g'].distance(s) for i,d in enumerate(D) if d['g'].distance(s)<170 and not d['link'] and d['l']>12};Z={i:d['g'].distance(t) for i,d in enumerate(D) if d['g'].distance(t)<190 and not d['link'] and d['cl']!='tertiary'}
    Q=[(d*3,i,-1) for i,d in S.items()];heapq.heapify(Q);prev={};fin=None
    bd=min(Z.values())
    while Q:
        c,i,p=heapq.heappop(Q)
        if i in prev:continue
        prev[i]=p
        if i in Z and Z[i]<bd+25:fin=i;break
        d=D[i]
        for j in A[d['b']]:
            if j in prev:continue
            tn=dif(hd(d['k'][-2],d['k'][-1]),hd(D[j]['k'][0],D[j]['k'][1]))
            if tn>2.5:continue
            heapq.heappush(Q,(c+D[j]['c']+(60*tn if tn>.6 else 0),j,i))
    path=[];i=fin
    while i!=-1:path.append(D[i]);i=prev[i]
    path.reverse();pts=[]
    for d in path:
        o=0 if d['ow'] else d['w']/4;g=LineString(d['k']);hw=d['w']/2 if d['ow'] else d['w']/4
        g=g.simplify(.2);g=g if o==0 else g.offset_curve(-o)
        for x,y in g.coords:
            if not pts or math.dist(pts[-1][:2],(x,y))>1.5:pts.append((x,y,hw))
    # even spacing, then rounded corners
    L=LineString([p[:2] for p in pts]);cum=[0]
    for p,q in zip(pts,pts[1:]):cum.append(cum[-1]+math.dist(p[:2],q[:2]))
    N=int(L.length//5);v=[];j=0
    for k in range(N+1):
        z=k*5
        while j+1<len(cum)-1 and cum[j+1]<z:j+=1
        q=L.interpolate(z);v.append([q.x,q.y,pts[j][2]])
    for _ in range(3):v=[v[0]]+[[(a[0]+2*b[0]+c[0])/4,(a[1]+2*b[1]+c[1])/4,min(a[2],b[2],c[2])*.5+b[2]*.5] for a,b,c in zip(v,v[1:],v[2:])]+[v[-1]]
    s0=max(0,L.project(s)-0);a=int(max(6,min(s0//5,40)));z=int(L.project(t)//5);v=v[a-6:z+12] # run-up for the grid, run-out behind the finish
    names=[]
    for d in path:
        if d['n'] and (not names or names[-1]!=d['n']) and d['l']>40:names.append(d['n'])
    ln=5*(len(v)-1);out.append(dict(a=n0,b=n1,l=ln-30-55,p=[round(q) for x,y,w in v for q in(x*10,-y*10,w*10)]));print(n0,n1,ln,[round(q) for q in v[0][:2]],[round(q) for q in v[-1][:2]],names,min(q[2] for q in v))
    mx=sorted(((round(math.degrees(dif(hd(v[i-2],v[i]),hd(v[i],v[i+2])))),i) for i in range(2,len(v)-2)),reverse=True)[:3];print(mx)
json.dump(out,open('site/races.json','w'),separators=(',',':'),ensure_ascii=False)
