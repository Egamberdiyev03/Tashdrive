"""Amir Temur on horseback for js/landmarks2.js: rounded shapes melted together (signed distances), then meshed and thinned -> site/statue.json
x to the rider's left, y up, z forwards; metres."""
import numpy as np,json,base64
from skimage.measure import marching_cubes
import fast_simplification as fs
h=.045
lo=np.array([-1.7,-.05,-3.5]);hi=np.array([1.7,8.9,3.6]);N=((hi-lo)/h).astype(int)+1
g=[np.linspace(lo[i],lo[i]+h*(N[i]-1),N[i],dtype=np.float32) for i in range(3)];X,Y,Z=np.meshgrid(*g,indexing='ij')
D=np.full(X.shape,9.,np.float32)
def melt(d,k):
    global D
    q=np.clip(.5+.5*(D-d)/k,0,1);D=D*(1-q)+d*q-k*q*(1-q)
def ell(c,r,k=.14,rx=0,cut=None): # ellipsoid, pitched by rx about x
    y,z=Y-c[1],Z-c[2];x=X-c[0];cs,s=np.cos(rx),np.sin(rx);y,z=y*cs+z*s,-y*s+z*cs
    a=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2);b=np.sqrt((x/r[0]**2)**2+(y/r[1]**2)**2+(z/r[2]**2)**2)+1e-6;melt((a*(a-1)/b).astype(np.float32),k)
def cap(a,b,ra,rb,k=.12,sx=1): # tapered limb; sx<1 flattens it sideways
    a=np.array(a,float);b=np.array(b,float);x,y,z=(X-a[0])/1,Y-a[1],Z-a[2];d=b-a;t=np.clip((x*d[0]+y*d[1]+z*d[2])/(d@d),0,1);melt((np.sqrt(((x-d[0]*t)/sx)**2+(y-d[1]*t)**2+(z-d[2]*t)**2)-(ra+(rb-ra)*t)).astype(np.float32),k)
def limb(p,r,k=.1,sx=1):
    for i in range(len(p)-1):cap(p[i],p[i+1],r[i],r[i+1],k,sx)
# the horse rears a little: hindquarters low, chest high, neck arched, one foreleg folded
ell((0,3.05,-1.25),(.72,.86,.98),rx=-.25);ell((0,3.45,-.1),(.70,.80,1.2),.3,rx=-.3);ell((0,3.95,1.0),(.66,.88,.85),.3,rx=-.35)
limb([(0,4.25,1.25),(0,5.1,1.75),(0,5.85,2.0),(0,6.15,2.12)],[.68,.52,.38,.30],.2,.72)          # neck
limb([(0,6.18,2.1),(0,5.75,2.52),(0,5.30,2.80)],[.34,.27,.17],.1,.78);ell((0,5.22,2.84),(.16,.17,.17),.06);ell((0,5.72,2.24),(.21,.30,.24),.1) # head tucked in, cheek
for s in(1,-1):cap((s*.13,6.38,2.0),(s*.17,6.72,2.02),.09,.03,.05)
for i in range(9):t=i/8;cap((0,4.5+1.95*t,.72+1.1*t-.15*np.sin(t*3)),(.03,4.3+1.95*t,.5+1.0*t-.2*np.sin(t*3)),.16,.1,.05,.6)   # mane
limb([(.42,3.5,1.35),(.45,2.35,1.55),(.45,1.2,1.32),(.45,.42,1.5),(.45,.14,1.66)],[.38,.23,.145,.13,.17]);ell((.45,.1,1.72),(.18,.13,.22),.06)   # standing foreleg
limb([(-.42,3.6,1.45),(-.45,3.15,2.45),(-.45,2.35,2.25),(-.45,1.95,1.92)],[.38,.23,.14,.14]);ell((-.45,1.86,1.84),(.16,.17,.18),.06)              # raised foreleg
for s,dz in((1,-.35),(-1,.35)):limb([(s*.42,2.9,-1.35),(s*.46,2.0,-1.15+dz),(s*.46,1.3,-1.95+dz),(s*.46,.45,-1.75+dz),(s*.46,.14,-1.6+dz)],[.58,.36,.18,.15,.18]);ell((s*.46,.1,-1.54+dz),(.18,.13,.23),.06)
limb([(0,3.35,-2.05),(0,3.35,-2.55),(0,2.5,-2.85),(0,1.5,-2.75),(0,1.05,-2.6)],[.16,.24,.30,.22,.08],.08,.8)    # tail
for s in(1,-1):cap((s*.12,5.3,2.7),(s*.45,4.7,.75),.035,.035,.02)                               # reins
# saddle cloth
ell((0,3.95,-.35),(.80,.52,.80),.08,rx=-.3)
# rider
limb([(0,4.55,-.35),(0,5.35,-.42),(0,5.95,-.38)],[.46,.42,.46],.12,1.05);ell((0,6.12,-.38),(.62,.24,.3),.12)
cap((0,6.2,-.36),(0,6.45,-.3),.18,.16,.06);ell((0,6.72,-.24),(.24,.31,.27),.06);cap((0,6.52,-.08),(0,6.3,-.04),.13,.05,.06)      # neck, head, beard
limb([(0,6.86,-.27),(0,7.06,-.28)],[.30,.26],.03);cap((0,7.06,-.28),(0,7.3,-.3),.2,.05,.04);cap((0,7.15,-.42),(0,7.55,-.75),.05,.03,.03) # crown and plume
for s in(1,-1):limb([(s*.35,4.45,-.2),(s*.86,4.1,.3),(s*.9,3.2,.05),(s*.9,2.75,-.05)],[.30,.25,.19,.15]);ell((s*.92,2.62,.12),(.14,.11,.3),.05)
limb([(.56,6.05,-.35),(.92,5.6,.05),(.55,5.2,.62)],[.2,.17,.12]);ell((.5,5.18,.68),(.13,.13,.15),.05)                # left hand on the reins
limb([(-.56,6.1,-.35),(-.98,5.95,.35),(-1.0,6.05,1.15)],[.2,.17,.12]);ell((-1.0,6.06,1.28),(.12,.12,.17),.05)         # right arm stretched forwards
# cloak streaming back
for i in range(13):t=i/12;ell((.0,6.05-1.0*t+.25*np.sin(t*5),-.62-1.35*t),(.60+.35*np.sin(t*2.6),.34,.24),.16,rx=.5)
# round shield on the left hip, sword on the other side
x=X-.84;r=np.sqrt((Y-4.05)**2+(Z+.75)**2);melt((np.maximum(np.abs(x+.12*r*r)-.06,r-.62)).astype(np.float32),.05);ell((.92,4.05,-.75),(.1,.15,.15),.05)
limb([(-.86,4.7,.1),(-1.02,4.1,-.7),(-.98,3.75,-1.55)],[.06,.075,.05],.03)
# low rock under the hooves
ell((0,-.18,-.1),(1.25,.36,2.9),.12);D=np.maximum(D,-Y-.02)
v,f,_,_=marching_cubes(D,0,spacing=(h,)*3);v=(v+lo).astype(np.float32);print('raw',len(f))
v,f=fs.simplify(v,f.astype(np.uint32),target_count=9000,agg=5);print(len(v),len(f),v.min(0),v.max(0))
# hidden inner shells away
import scipy.sparse as sp,scipy.sparse.csgraph as cg
A=sp.coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(len(v),)*2);n,l=cg.connected_components(A,False);big=np.bincount(l).argmax();f=f[l[f[:,0]]==big]
u=np.unique(f);m=np.full(len(v),0);m[u]=np.arange(len(u));v=v[u];f=m[f]
q=np.round(v*500).astype(np.int16);J=dict(n=len(q),p=base64.b64encode(q.tobytes()).decode(),i=base64.b64encode(f.astype(np.uint16).tobytes()).decode())
json.dump(J,open('site/statue.json','w'));print('KB',len(json.dumps(J))/1e3,len(f))
np.savez('/tmp/statue.npz',v=v,f=f)
