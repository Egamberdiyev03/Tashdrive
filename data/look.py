import pyarrow.parquet as pq,shapely,collections,math
from PIL import Image,ImageDraw
t=pq.read_table('data/segment.parquet').to_pylist()
C=collections.Counter()
for r in t:
    if r['subtype']!='road' or r['class'] in('footway','steps','path','cycleway','pedestrian'):continue
    fl=[f for x in (r['road_flags'] or []) for f in x['values']]
    lv=[(x['value'],x['between']) for x in (r['level_rules'] or [])]
    ow=any(a['access_type']=='denied' and (a['when'] or {}).get('heading')=='backward' and not (a['when'] or {}).get('mode') for a in (r['access_restrictions'] or []))
    w=[x['value'] for x in r['width_rules'] or []]
    C[(r['class'],ow,tuple(fl),str(lv)[:40],str(w))]+=1
for k,v in C.most_common(60):print(k,v)
print(collections.Counter((r['names'] or {}).get('primary') for r in t if r['class'] in('primary','secondary','tertiary','residential')).most_common(40))
K=1.0
X=lambda lo:(lo-69.27965)*83650; Y=lambda la:(la-41.31115)*111060
im=Image.new('RGB',(2400,2400),'white');d=ImageDraw.Draw(im)
P=lambda c:[(X(a[0])/K+1200,1150-Y(a[1])/K) for a in c]
def poly(f,col):
    for r in pq.read_table(f'data/{f}.parquet').to_pylist():
        g=shapely.from_wkb(r['geometry'])
        for q in getattr(g,'geoms',[g]):
            if q.geom_type=='Polygon':d.polygon(P(q.exterior.coords),fill=col(r) if callable(col) else col)
poly('land_use',lambda r:{'grass':'#cfe8c0','park':'#b5dba0','garden':'#b5dba0'}.get(r['class'],'#eee'))
poly('land','#a5cf90');poly('water','#8bc5f0');poly('building','#c0a898')
cw={'primary':('red',10),'secondary':('orange',8),'tertiary':('gold',7),'residential':('blue',5),'living_street':('cyan',4),'service':('gray',3),'unclassified':('blue',5)}
for r in t:
    if r['class'] in cw:
        c,w=cw[r['class']]
        fl=[f for x in (r['road_flags'] or []) for f in x['values']]
        if 'is_tunnel' in fl or 'is_bridge' in fl:c='magenta'
        d.line(P(shapely.from_wkb(r['geometry']).coords),fill=c,width=w)
im.resize((1500,1500)).save('data/map.png')
