"""Moves the stairs of raised metro stations off houses and roads: site/landmarks.json in place. Run after landmarks.py and city.py."""
import sys,json,math;sys.path.insert(0,'data')
import city;from shapely.geometry import Polygon,box;from shapely.ops import unary_union
city.setup();J=json.load(open('site/landmarks.json'));gone=unary_union([Polygon(list(zip(r[::2],r[1::2]))).buffer(.5) for r in J['s']['drop']]);moved=[];left=[]
for st in J['el']:
    n,x,y,t,sides=st;ux,uy=math.cos(t),math.sin(t);B=box(x-110,y-110,x+110,y+110);a=city.asphalt(B);road=a[0].buffer(.6);house=a[2].difference(gone).buffer(.5)
    def bad(u,o): cx,cy=x+ux*u-uy*o,y+uy*u+ux*o;q=Polygon([(cx+ux*i-uy*k,cy+uy*i+ux*k) for i,k in((-6.5,-2.5),(6.5,-2.5),(6.5,2.5),(-6.5,2.5))]);return road.intersection(q).area*9+house.intersection(q).area
    for s in sides:
        u,o=s
        if bad(u,o)<.01:continue
        sg=1 if u>0 else -1;so=1 if o>0 else -1;c=[(abs(v*sg-u)+abs(w*so-o)*1.5,v*sg,w*so) for v in range(12,47,2) for w in range(13,46,2) if bad(v*sg,w*so)<.01]
        if c:s[0],s[1]=min(c)[1:];moved.append((n,u,o,s[0],s[1]))
        else:left.append(s)
for st in J['el']:st[4]=[s for s in st[4] if not any(s is q for q in left)] # nowhere to stand: the station keeps its other stairs
json.dump(J,open('site/landmarks.json','w'),ensure_ascii=False,separators=(',',':'));print('moved',len(moved),moved,'\nleft',left)
