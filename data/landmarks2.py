"""Outlines for js/landmarks2.js, added to site/landmarks.json: python3 city/fetch.py, then data/landmarks.py, then this (metres, x east, y north)"""
import json,pyarrow.parquet as pq,shapely
from shapely.geometry import Point
from shapely.strtree import STRtree
loc=lambda a:(a-[69.27965,41.31115])*[83650.,111060.]
def load(f):return shapely.transform(shapely.from_wkb(pq.read_table(f'city/{f}.parquet',columns=['geometry'])['geometry'].to_numpy(zero_copy_only=False)),loc)
b=load('building');bt=STRtree(b);n=load('infrastructure');nt=STRtree(n)
R=lambda q,s=.25:[round(v,1) for c in shapely.geometry.polygon.orient(q).simplify(s).exterior.coords[:-1] for v in c]
def at(x,y,area): # the building at a point whose area is nearest to the one expected: towers stand on podiums
    l=[i for i in bt.query(Point(x,y).buffer(3)) if b[i].distance(Point(x,y))<3];return b[min(l,key=lambda i:abs(b[i].area-area))]
S=dict(hil=(-2556,319,1355),hilp=(-2557,319,5738),itA=(4671,3345,3085),itB=(4750,3354,3157),itA1=(4683,3337,929),itA2=(4654,3361,917),itB1=(4736,3340,797),itB2=(4761,3369,850),dig=(4760,3447,2349),dig1=(4730,3451,964),dig2=(4788,3460,964),uzb=(258,22,1715))
J=json.load(open('site/landmarks.json'))
for k,(x,y,a) in S.items():
    q=at(x,y,a);J['s'][k]=dict(r=R(q,.4),p=[]);print(k,round(q.area),[round(v,1) for v in J['s'][k]['r']])
# footbridges over the lake of Tashkent City park
J['s']['walk']=[[round(v,1) for p in n[i].simplify(.3).coords for v in p] for i in nt.query(shapely.geometry.box(-2770,490,-2440,720)) if n[i].geom_type=='LineString' and n[i].length>20]
print([len(w)//2 for w in J['s']['walk']],J['s']['walk'])
json.dump(J,open('site/landmarks.json','w'),separators=(',',':'),ensure_ascii=False)
