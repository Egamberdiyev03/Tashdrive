"""Amir Temur on horseback for js/landmarks2.js: rounded shapes melted together (signed distances), straps and ornament laid on the surface,
then meshed, thinned, and given normals and shade from the fine shape -> site/statue.json
x to the rider's left, y up from the top of the plinth, z forwards. Modelled at 1.25 times the size in the game. Usage: python statue.py [cell size]"""
import numpy as np,sys
from scipy.spatial import cKDTree
from scipy.ndimage import zoom,gaussian_filter
h=float(sys.argv[1]) if len(sys.argv)>1 else .035
lo=np.array([-2.7,-.12,-7.3]);hi=np.array([2.7,14.9,6.1]);N=np.ceil((hi-lo)/h).astype(int)+1
g=[(lo[i]+h*np.arange(N[i])).astype(np.float32) for i in range(3)]
D=np.full(N,3.,np.float32);TOP=.93
V=lambda x,y,z:np.array([x,y-TOP,z],float)                       # heights were read off with the plinth's lower edge as zero
def box(a,b,m):                                                  # the part of the grid that a shape can touch
    a=np.minimum(a,b)-m;b=np.maximum(a+m,b)+m;s=[]
    for i in range(3):s.append(slice(max(0,int((a[i]-lo[i])/h)),max(1,min(N[i],int((b[i]-lo[i])/h)+2))))
    return tuple(s)
def at(s):return g[0][s[0]][:,None,None],g[1][s[1]][None,:,None],g[2][s[2]][None,None,:]
def melt(s,d,k):
    A=D[s];
    if k<=0:D[s]=np.minimum(A,d);return
    q=np.clip(.5+.5*(A-d)/k,0,1);D[s]=A*(1-q)+d*q-k*q*(1-q)
def carve(s,d,k=.03):
    A=D[s];q=np.clip(.5-.5*(A+d)/k,0,1);D[s]=A*(1-q)-d*q+k*q*(1-q)
def rot(yaw=0,pitch=0,roll=0):                                   # columns: the shape's own axes; pitch>0 lifts its front
    cy,sy,cp,sp,cr,sr=np.cos(yaw),np.sin(yaw),np.cos(pitch),np.sin(pitch),np.cos(roll),np.sin(roll)
    return np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cp,sp],[0,-sp,cp]])@np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])
def loc(s,c,R):x,y,z=at(s);x,y,z=x-c[0],y-c[1],z-c[2];return [x*R[0,i]+y*R[1,i]+z*R[2,i] for i in range(3)]
def ell(c,r,k=.15,R=np.eye(3),cut=False):
    r=np.array(r,float);e=np.abs(R)@r;s=box(c-e,c+e,k+.12);x,y,z=loc(s,c,R)
    a=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2);b=np.sqrt((x/r[0]**2)**2+(y/r[1]**2)**2+(z/r[2]**2)**2)+1e-6;d=(a*(a-1)/b).astype(np.float32)
    carve(s,d,k) if cut else melt(s,d,k)
def cap(a,b,ra,rb,k=.12,sx=1,cut=False):                         # tapered limb; sx<1 flattens it sideways
    m=max(ra,rb);s=box(np.minimum(a,b)-m,np.maximum(a,b)+m,k+.1);x,y,z=at(s);x,y,z=x-a[0],y-a[1],z-a[2];d=b-a;t=np.clip((x*d[0]+y*d[1]+z*d[2])/(d@d+1e-9),0,1)
    q=(np.sqrt(((x-d[0]*t)/sx)**2+(y-d[1]*t)**2+(z-d[2]*t)**2)-(ra+(rb-ra)*t)).astype(np.float32)
    if sx<1:q=q*(.5+.5*sx)
    carve(s,q,k) if cut else melt(s,q,k)
def limb(p,r,k=.1,sx=1):
    for i in range(len(p)-1):cap(p[i],p[i+1],r[i],r[i+1],k,sx)
def curve(p,n):                                                  # smooth line through points
    p=np.array(p,float);t=np.linspace(0,len(p)-1,n);i=np.minimum(t.astype(int),len(p)-2);f=(t-i)[:,None];P=lambda j:p[np.clip(j,0,len(p)-1)]
    a,b,c,d=P(i-1),P(i),P(i+1),P(i+2);return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f**2+(3*b-a-3*c+d)*f**3)
def cloud(q,w,k):                                                # skin of thickness w round a dense set of points
    w=np.broadcast_to(np.asarray(w,float),(len(q),));m=w.max();s=box(q.min(0)-m,q.max(0)+m,k+.1);x,y,z=at(s);P=np.stack(np.broadcast_arrays(x,y,z),-1).reshape(-1,3)
    d,i=cKDTree(q).query(P,distance_upper_bound=m+k+.12);o=np.isfinite(d);v=np.full(len(d),3.,np.float32);v[o]=d[o]-w[i[o]];melt(s,v.reshape(D[s].shape),k)
def rope(p,r,k=.04,n=None,sx=1):
    L=np.linalg.norm(np.diff(np.array(p),axis=0),axis=1).sum();n=int(max(12,L/.012));q=curve(p,n);cloud(q,np.interp(np.linspace(0,1,n),np.linspace(0,1,len(r)),r),k)
def slab(c,half,R,k=.03,rnd=.03):
    half=np.array(half,float);e=np.abs(R)@half;s=box(c-e,c+e,k+.1);q=[np.abs(v)-(a-rnd) for v,a in zip(loc(s,c,R),half)]
    melt(s,(np.sqrt(sum(np.maximum(v,0)**2 for v in q))+np.minimum(np.maximum(np.maximum(q[0],q[1]),q[2]),0)-rnd).astype(np.float32),k)
def lay(a,b,f,t,k=.015,src=None):                                # a layer of thickness t over what is there, where f(x,y,z)<0
    s=box(np.array(a,float),np.array(b,float),.02);S=D[s] if src is None else src[s];melt(s,np.maximum(S-t,f(*at(s))).astype(np.float32),k)
def ridge(a,b,f):                                                # push the surface out by f (metres)
    s=box(np.array(a,float),np.array(b,float),0);d=f(*at(s));D[s]=np.where(np.abs(D[s])<.3,D[s]-d,D[s]).astype(np.float32)
def seg(p,q,w):                                                  # flat distance to a line in the side view (y,z)
    def f(x,y,z):
        u=q-p;t=np.clip(((y-p[1])*u[1]+(z-p[2])*u[2])/(u[1]**2+u[2]**2),0,1);return np.sqrt((y-p[1]-u[1]*t)**2+(z-p[2]-u[2]*t)**2)-w
    return f

# ---------------- horse: trunk
B=rot(pitch=.42)
ell(V(0,7.55,-3.35),(1.32,1.55,1.75),.2,rot(pitch=.25));ell(V(0,7.75,-1.3),(1.36,1.62,2.2),.6,B);ell(V(0,8.35,1.0),(1.32,1.75,1.7),.6,B);ell(V(0,8.35,2.35),(1.12,1.6,1.25),.5,B)
for s in(1,-1):
    ell(V(s*.72,7.35,-3.75),(.72,1.45,1.25),.25,rot(pitch=.35));ell(V(s*.85,8.1,2.0),(.52,1.3,.78),.22,rot(pitch=-.35))   # haunch, shoulder blade
    ell(V(s*.48,7.75,3.15),(.5,.78,.5),.18)                                                                             # breast
cap(V(0,6.35,2.9),V(0,9.2,3.72),.03,.03,.16,cut=True)
# neck: deep and strongly arched
limb([V(0,9.3,2.35),V(.02,10.4,2.45),V(.06,11.35,2.95),V(.1,11.9,3.65),V(.14,12.05,4.1)],[1.42,1.17,.94,.78,.66],.35,.66)
rope([V(0,10.2,.95),V(0,11.35,1.5),V(0,12.25,2.45),V(.05,12.55,3.4),V(.1,12.42,4.2)],[.34,.36,.36,.34,.3],.25,sx=.85)   # crest
for s in(1,-1):rope([V(s*.52+.08,11.75,4.0),V(s*.72,10.7,3.2),V(s*.8,9.55,2.9)],[.12,.16,.1],.25)                                # neck muscle
# head, drawn in and turned a little to its left
HK=1.2
H=lambda x,t,o:V(.12+.45*t+(x*.98+.2*o)*HK,12.42-3.02*t+.36*o*HK,4.5-.42*t+(.92*o-.22*x)*HK)   # x across, t from poll to lip, o out over the face
ell(H(0,.24,.12),HK*np.array([.50,.86,.62]),.2,rot(yaw=.2,pitch=-.15));limb([H(0,.12,.28),H(0,.45,.32),H(0,.72,.22),H(0,.92,.12)],[.5,.45,.37,.32],.18,.9)
for s in(1,-1):
    ell(H(s*.3,.36,-.28),HK*np.array([.2,.6,.52]),.12,rot(yaw=.2,pitch=-.1))                                                                    # jowl
    cap(H(s*.34,.3,.42),H(s*.2,.62,.42),.08,.06,.12);ell(H(s*.40,.33,.34),HK*np.array([.13,.17,.21]),.07,rot(yaw=.2));ell(H(s*.475,.335,.36),HK*np.array([.09,.11,.14]),.02,rot(yaw=.2))   # face ridge, brow, eye
    ell(H(s*.49,.29,.38),HK*np.array([.10,.05,.21]),.04,rot(yaw=.2,pitch=-.3))
    ell(H(s*.25,.87,.26),.95*np.array([.14,.2,.16]),.06);ell(H(s*.36,.86,.29),np.array([.07,.10,.06]),.04,cut=True)                                          # nostril
    a,b=H(s*.24,-.02,.10),H(s*.36,-.30,.42);m_=a*.5+b*.5+np.array([s*.05,.04,0]);limb([a,m_,b],[.19,.17,.02],.05,.85);cap(a*.7+m_*.3+np.array([s*.03,.02,.14]),m_*.3+b*.7+np.array([s*.02,0,.09]),.09,.03,.03,cut=True)
ell(H(0,.97,.12),HK*np.array([.24,.2,.24]),.1);ell(H(0,.93,-.14),HK*np.array([.2,.18,.2]),.08);cap(H(-.3,.93,.0),H(.3,.93,.0),.03,.03,.04,cut=True);ell(H(0,.35,.52),HK*np.array([.16,.5,.1]),.12,rot(yaw=.2,pitch=-.05))
# legs; hooves with their ruffs
def hoof(c,n,r=.36,s=1):
    n=n/np.linalg.norm(n);cap(c,c+n*.34*s,r*.78,r*1.06,.05);rm=c+n*.02
    u=np.cross(n,[1,0,0]);u/=np.linalg.norm(u);w=np.cross(n,u);cap(rm-n*.02,rm+n*.05,r*.90,r*.96,.02)
    for i in range(18):a=i/18*6.283;o=u*np.cos(a)+w*np.sin(a);cap(rm+o*r*.88,rm+n*.13+o*r*.98,.05,.03,.02)
def leg(p,r):
    for i in range(len(p)-1):cap(p[i],p[i+1],r[i],r[i+1],.12)
# left foreleg, lifted: elbow back, knee forward, hoof folded under
leg([V(.92,8.0,2.35),V(1.0,7.15,2.45),V(.98,7.3,3.4),V(.95,7.45,4.42)],[.75,.62,.44,.33]);ell(V(1.12,6.95,2.25),(.33,.4,.42),.12);ell(V(1.12,7.5,2.75),(.45,.58,.95),.2,rot(pitch=.1))
ell(V(.95,7.42,4.5),(.33,.36,.36),.1);leg([V(.95,7.4,4.5),V(.92,6.6,4.3),V(.9,5.85,4.02)],[.31,.215,.25]);cap(V(.9,7.1,4.28),V(.9,5.95,3.86),.1,.1,.08);ell(V(.9,5.78,3.9),(.27,.27,.28),.08);cap(V(.9,5.75,3.95),V(.88,5.45,3.6),.23,.24,.08);hoof(V(.88,5.42,3.58),np.array([0,-.55,-.5]),.36)
cap(V(1.36,7.25,2.3),V(1.3,7.45,4.0),.03,.02,.1,cut=True)
# right foreleg, standing
leg([V(-.85,7.6,2.3),V(-.85,6.3,2.7),V(-.85,4.75,3.2)],[.75,.5,.34]);ell(V(-.85,4.62,3.25),(.32,.42,.35),.1);leg([V(-.85,4.55,3.25),V(-.85,3.8,3.5),V(-.85,3.15,3.75)],[.3,.215,.25]);cap(V(-.85,4.3,3.12),V(-.85,3.2,3.52),.1,.1,.08);ell(V(-.85,3.08,3.72),(.27,.26,.28),.08);cap(V(-.85,3.05,3.78),V(-.85,2.78,4.02),.23,.25,.08);hoof(V(-.85,2.72,4.05),np.array([0,-.9,.25]),.38)
# hind legs: left one stepping under, right one pushing back
def hind(x,st,hk,fe,ho,n):
    a=V(x*.75,7.3,-3.7);leg([a,st,hk],[1.02,.66,.3]);ell((st*.62+hk*.38)+np.array([x*.06,.05,-.2]),(.33,.7,.42),.18,rot(pitch=-.3));cap(st+np.array([0,.1,.1]),st+np.array([0,-.3,.05]),.42,.36,.2)
    ell(hk,(.29,.37,.34),.1);cap(hk+np.array([0,.28,-.26]),hk+np.array([0,-.1,-.2]),.13,.14,.1);cap((st*.35+hk*.65)+np.array([0,.1,-.34]),hk+np.array([0,.25,-.28]),.08,.1,.09)
    leg([hk,hk*.5+fe*.5,fe],[.31,.225,.25]);ell(fe+np.array([0,0,-.06]),(.27,.27,.28),.08);cap(fe,ho,.23,.25,.08);hoof(ho,n,.37)
hind(1,V(1.02,6.0,-2.95),V(.98,3.95,-4.2),V(.95,2.7,-2.98),V(.95,2.38,-2.72),np.array([0,-.95,.2]))
hind(-1,V(-1.0,5.75,-2.5),V(-.95,4.05,-4.75),V(-.95,2.55,-5.45),V(-.95,2.15,-5.35),np.array([0,-.95,.25]))
cap(V(0,6.1,-1.6),V(0,6.0,-.2),.3,.22,.3);ell(V(0,5.85,-.6),(.15,.15,.4),.12)
for s_ in(1,-1):
    for p,r,k in(([V(s_*1.30,9.2,1.5),V(s_*1.42,8.2,1.35),V(s_*1.30,7.1,1.7)],.05,.12),([V(s_*1.22,8.7,-2.3),V(s_*1.42,7.7,-2.5),V(s_*1.32,6.7,-2.4)],.05,.14),([V(s_*1.30,7.6,-4.2),V(s_*1.28,6.6,-3.9),V(s_*1.18,5.7,-3.6)],.04,.1)):
        q=curve(p,24)
        for a,b in zip(q,q[1:]):cap(a,b,r,r,k,cut=True)
# tail: long locks, bound near the end
T=[V(0,8.15,-4.9),V(0,8.25,-5.55),V(0,7.55,-6.15),V(0,6.3,-6.35),V(0,5.2,-6.3),V(0,4.82,-6.28)]
rope(T,[.3,.34,.42,.46,.36,.2],.1,n=40)
for i in range(11):
    a=i/11*6.283;o=np.array([np.cos(a),0,np.sin(a)]);rope([p+o*w+np.array([.04*np.sin(3*j+i),0,.05*np.sin(2*j+2*i)]) for j,(p,w) in enumerate(zip(T,[.14,.2,.34,.40,.3,.13]))],[.08,.12,.13,.12,.1,.06],.05,n=40)
for y in(4.86,4.72):ell(V(0,y,-6.28),(.27,.075,.27),.02)
ell(V(0,4.3,-6.36),(.33,.5,.33),.05)
for i in range(8):a=i/8*6.283;o=np.array([np.cos(a),0,np.sin(a)]);rope([V(0,4.68,-6.3)+o*.12,V(0,4.3,-6.36)+o*.31,V(0,3.8,-6.5)+o*.1,V(0,3.45,-6.6)],[.07,.1,.07,.02],.03,n=8)
np.save('/tmp/horse.npy',D) if 0 else None
# ---------------- harness, laid on the coat
C=D.copy()
pl=lambda p,n:(lambda x,y,z:(x-p[0])*n[0]+(y-p[1])*n[1]+(z-p[2])*n[2])
def band(p,n,w,t,a,b,extra=None):n=np.array(n,float);n/=np.linalg.norm(n);f=pl(p,n);lay(a,b,(lambda x,y,z:np.maximum(np.abs(f(x,y,z))-w,extra(x,y,z)) if extra else np.abs(f(x,y,z))-w),t,src=C)
# breast collar: a wide band round the root of the neck, scales hanging from it
c0=V(0,9.35,3.35);n0=np.array([0,.93,.32]);n0/=np.linalg.norm(n0);f0=pl(c0,n0);zc=lambda x,y,z:np.maximum(.55-z,f0(x,y,z)*0-9)
a0,b0=V(-1.7,7.8,.4),V(1.7,11,4.3)
band(c0,n0,.13,.07,a0,b0,lambda x,y,z:.5-z)
for d in(.13,-.13):band(c0+n0*d,n0,.025,.1,a0,b0,lambda x,y,z:.5-z)
def scales(x,y,z):
    u=np.arctan2(x,z-1.8+0*y)*9.;f=f0(x,y,z);return np.maximum(np.maximum(-f-.15-.27*np.sqrt(np.clip(1-((u%1)-.5)**2*3.6,0,1)),f+.1),.5-z)
lay(a0,b0,scales,.045,src=C)
ell(V(0,8.55,3.95),(.36,.42,.16),.03,rot(pitch=.2));ell(V(0,8.55,4.07),(.2,.25,.12),.02,rot(pitch=.2))
for i in range(5):cap(V(0,8.2,3.98)+np.array([.1*(i-2),0,0]),V(0,7.75,3.9)+np.array([.14*(i-2),.03*abs(i-2),0]),.07,.03,.02)
# bridle
hd=lambda t:(H(0,t,0),H(0,t+.01,0)-H(0,t,0))
ha,hb=H(0,0,0)-1.1,H(0,1,0)+1.1;ha,hb=np.minimum(ha,hb),np.maximum(ha,hb);hb[1]=13.0
for t,w in((.68,.075),(.07,.07)):p,n=hd(t);band(p,n,w,.05,ha,hb,lambda x,y,z:3.7-z+0*x)
for s in(1,-1):
    o=[H(s*.5,.09,.1),H(s*.52,.33,.0),H(s*.38,.68,.08),H(s*.33,.86,-.02)]
    for a,b in zip(o,o[1:]):s_=seg(a,b,.06);lay(np.minimum(a,b)-.35,np.maximum(a,b)+.35,(lambda x,y,z,s_=s_,s=s:np.maximum(s_(x,y,z),-(x-.35)*s)),.045,src=C)
    ell(H(s*.52,.1,.12),(.09,.19,.19),.02,rot(yaw=.2));ell(H(s*.58,.1,.12),(.06,.1,.1),.02);ell(H(s*.41,.68,.06),(.08,.15,.15),.02);ell(H(s*.36,.86,-.05),(.07,.14,.14),.02)
rope([H(.3,.9,-.1),H(.1,1.04,-.25),H(-.2,.92,-.12)],[.04,.05,.04],.02)
# mane: locks combed over the crest and lifted by the wind
rng=np.random.default_rng(4)
cr=curve([V(.16,12.68,4.5),V(.08,12.88,3.7),V(0,12.85,2.75),V(0,12.2,1.8),V(0,11.2,1.05),V(0,10.45,.6)],46)
for i,p in enumerate(cr):
    t=i/45;tg=cr[min(i+1,45)]-cr[max(i-1,0)];tg/=np.linalg.norm(tg);L=.75+.55*np.sin(t*3.1)+.2*rng.random()
    for s in(-1,1,0):
        o=.12*rng.random();q=p+np.array([s*(.1+o),0,0]);w=1 if s else .6;y=(.55+.35*rng.random())*L*w*(1.25 if s<0 else .8);nb=np.array([0,-tg[2],tg[1]])*(-1 if tg[2]<0 else 1);e=.10*np.sin(i*1.7+s)
        rope([q,q+tg*L*.30+np.array([s*.24,.06+e*.5,-.03]),q+tg*L*.62+np.array([s*.42,-y*.35+e,0]),q+tg*L*.95+np.array([s*(.55 if s<0 else .50),-y*.8-e*.6,.05]),q+tg*L*1.2+np.array([s*.52,-y-e,.02])],[.07,.105,.10,.07,.015],.02)
for i in range(4):rope([H(.05*(i-1.5),-.06,.1),H(.1*(i-1.5),.03,.42),H(.12*(i-1.5),.16,.56)],[.09,.09,.02],.03,n=7)
# saddle cloth with a border, scrollwork and a fringe of lozenges
S0=D.copy()
def low(z):return np.interp(z,[-5.2,-4.7,-3.2,-1.6,-.2,.7],[6.85,6.8,6.95,7.1,7.9,8.3])-TOP     # its lower edge
ca,cb=V(-1.9,6,-5),V(1.9,10.6,.8)
cloth=lambda x,y,z:np.maximum(np.maximum(low(z)-y,-4.72-z),z-.55)
lay(ca,cb,cloth,.07,src=S0);lay(ca,cb,lambda x,y,z:np.maximum(cloth(x,y,z),np.minimum(y-low(z)-.1,-(z+4.6))),.11,src=S0)
lay(ca,cb,lambda x,y,z:np.maximum(np.maximum(low(z)+.22-y,y-low(z)-1.25),np.maximum(np.abs(np.sin(3.1*z+1.3*np.sin(3.2*y))+np.cos(4.1*y+1.1*np.sin(2.7*z)))*.1-.03,np.maximum(z+1.4,-4.45-z))),.13,src=S0)
def loz(x,y,z):
    e=[]
    for r in range(2):
        u=((z+.17*r)/.34)%1-.5;c=low(z)-.17-.26*r;e.append((np.abs(u)*.34/.15+np.abs(y-c)/.23-1)*.12)
    return np.maximum(np.maximum(np.minimum(*e),-4.75-z),z+.6)
lay(ca-.2,cb,loz,.085,src=S0)
band(V(0,8,.55),[0,-.25,1],.17,.05,V(-1.7,5.6,-.6),V(1.7,9.6,1.6))                                    # girth
# saddle
ell(V(0,9.5,-.9),(.95,.4,1.25),.12,rot(pitch=.2));ell(V(0,10.05,.25),(.5,.42,.2),.08,rot(pitch=.2));ell(V(0,9.75,-2.0),(.8,.45,.22),.08,rot(pitch=.3))
# ---------------- rider: legs
for s in(1,-1):
    hip,kn,an=V(s*.55,9.85,-1.0),V(s*1.35,9.15,.45),V(s*1.5,7.1,-.75)
    cap(hip,kn,.68,.66,.15);ell(kn+np.array([0,.02,-.05]),(.62,.66,.68),.15);cap(kn,V(s*1.45,8.35,-.05),.6,.46,.12)
    for j in range(3):
        a=kn+np.array([s*.42,.10-.27*j,-.62+.10*j]);rope([a,kn+np.array([s*.60,-.22-.2*j,-.10]),kn+np.array([s*.34,-.42-.12*j,.42])],[.04,.09,.03],.10)
    cap(V(s*1.45,8.65,.12),an,.47,.29,.03);cap(V(s*1.47,8.05,-.42),V(s*1.5,7.5,-.72),.3,.24,.15)           # boot, calf
    d=an-V(s*1.45,8.65,.12);d/=np.linalg.norm(d)
    k0=V(s*1.45,8.65,.12);E0=D.copy()
    def ribs(x,y,z):
        u=(x-k0[0])*d[0]+(y-k0[1])*d[1]+(z-k0[2])*d[2]+.25*(z-k0[2]-d[2]*0)+.10*np.abs(x-k0[0]);return np.maximum(np.maximum(np.abs((u%.21)-.105)-.075,np.maximum(.22-u,u-1.32)),np.maximum(-(z-k0[2]-d[2]*u)-.16,np.sqrt((x-k0[0]-d[0]*u)**2+(y-k0[1]-d[1]*u)**2+(z-k0[2]-d[2]*u)**2)-.56))
    lay(V(s*1.45-.75,7.0,-1.3),V(s*1.45+.75,8.8,.9),ribs,.055,k=.03,src=E0)
    ell(V(s*1.45,8.62,.14),(.52,.16,.52),.03,rot(pitch=.55));ell(V(s*1.72,8.7,.42),(.18,.24,.2),.04)          # cuff and knee plate
    limb([an,V(s*1.55,6.8,-.5),V(s*1.6,6.66,.15),V(s*1.62,6.74,.68),V(s*1.62,7.05,1.02)],[.32,.37,.35,.24,.04],.08);ell(V(s*1.53,6.75,-.95),(.28,.33,.30),.08)
    slab(V(s*1.6,6.33,-.15),(.42,.07,.70),rot(pitch=.14));slab(V(s*1.98,6.55,-.25),(.045,.26,.44),rot(pitch=.14),.03)             # stirrup and its side plate
    rope([V(s*1.96,6.6,-.2),V(s*1.9,7.1,-.15),V(s*1.6,7.6,.05)],[.09,.07,.06],.02,n=10)
    ell(V(s*1.62,7.2,.78),(.06,.56,.17),.03,rot(pitch=.42))
    for j in range(5):ell(V(s*1.62,6.85+.18*j,1.08-.10*j),(.08,.075,.09),.02)
    rope([V(s*1.55,7.5,.05),V(s*1.4,8.5,.3),V(s*1.1,9.4,.2)],[.06,.07,.07],.03)
# trunk: belted coat, chest thrown out
limb([V(0,9.8,-1.05),V(0,10.6,-1.0),V(0,11.35,-.95)],[.8,.66,.74],.15);ell(V(0,11.75,-.95),(.92,.82,.70),.2,rot(pitch=.1));ell(V(0,12.35,-1.2),(1.02,.4,.46),.2)
for s in(1,-1):
    ell(V(s*.36,11.85,-.72),(.55,.62,.38),.3);rope([V(s*.45,10.3,-.35),V(s*.8,9.95,-.3),V(s*1.05,9.6,-.75)],[.2,.24,.12],.1)   # chest, coat skirts
    for j in range(5):cap(V(s*(.15+.14*j),10.35,-.32-.05*j*j*.6),V(s*(.25+.2*j),9.75,-.12-.09*j),.05,.08,.05)
R0=D.copy()
def ry(y0,w,t,z1=-.1):lay(V(-1.1,y0-w-.1,-2),V(1.1,y0+w+.1,.3),lambda x,y,z:np.abs(y-(y0-TOP)-.1*(z+1))-w,t,src=R0)
ry(10.62,.17,.07);ry(10.78,.03,.1);ry(10.46,.03,.1);ell(V(0,10.68,-.28),(.27,.24,.1),.02);ell(V(0,10.68,-.2),(.14,.13,.08),.02)
for s in(1,-1):ell(V(s*.42,10.66,-.42),(.12,.15,.1),.02)
ell(V(.12,12.0,-.30),(.2,.24,.09),.03);ell(V(.12,12.0,-.23),(.09,.11,.08),.02)
for j in range(6):a=j*1.047;ell(V(.12+.2*np.cos(a),12.0+.24*np.sin(a),-.27),(.06,.06,.06),.015)
for y0,y1 in((11.75,11.45),(11.45,11.2),(11.2,11.02)):rope([V(.75,y0+.1,-.55),V(.3,(y0+y1)/2,-.31),V(-.3,y1-.02,-.35)],[.02,.05,.02],.06)
rope([V(-.32,12.55,-.62),V(-.16,12.3,-.42),V(0,11.0,-.28)],[.06,.06,.05],.03);rope([V(.32,12.55,-.62),V(.16,12.3,-.42),V(.03,11.0,-.28)],[.06,.06,.05],.03)
# left arm: short wide sleeve, bracer, fist on the reins
sh,el,wr=V(.95,12.3,-1.3),V(1.35,11.1,-1.1),V(.72,10.98,.05)
cap(sh,sh*.35+el*.65,.44,.56,.12);ell(sh*.35+el*.65,(.6,.2,.6),.04,rot(roll=.25))
for j in range(6):a=j/6*6.283;o=np.array([np.cos(a),0,np.sin(a)]);cap(sh+o*.3,sh*.33+el*.67+o*.54,.06,.09,.06)
ell(sh*.33+el*.67-np.array([-.03,.22,0]),(.47,.14,.47),.05,cut=True);cap(sh*.4+el*.6,el,.4,.38,.08);cap(el,wr,.38,.21,.06)
u=(wr-el)/np.linalg.norm(wr-el)
for t,r in((.18,.42),(.3,.40),(.86,.27),(.95,.26)):cap(el+(wr-el)*t-u*.03,el+(wr-el)*t+u*.03,r,r,.015)
cap(el+(wr-el)*.2+np.array([.08,.14,0]),el+(wr-el)*.85+np.array([.05,.1,0]),.24,.15,.03)
fi=V(.52,10.95,.38);ell(fi,(.2,.23,.24),.07)
for j in range(4):q=fi+np.array([0,.17-.115*j,.1]);rope([q+np.array([.17,0,-.05]),q+np.array([.08,0,.16]),q+np.array([-.12,0,.13])],[.068,.075,.06],.012,n=5)
cap(fi+np.array([.1,.2,-.1]),fi+np.array([-.02,.25,.2]),.075,.06,.03)
# reins: flat braided straps
for s in(1,-1):
    a,b=H(s*.4,.82,-.08),fi+np.array([.0,0,.15]);m=(a+b)/2+np.array([s*.42+.12,-.03,0]);q=curve([a,a*.55+m*.45+np.array([s*.12,0,0]),m,b],14)
    for p0,p1 in zip(q,q[1:]):
        for e in(-1,0,1):cap(p0+np.array([0,.055*e,0]),p1+np.array([0,.055*e,0]),.045,.045,.012)
rope([fi+np.array([0,-.2,0]),V(.55,10.3,.55),V(.7,9.7,.6)],[.05,.05,.03],.02)
# right arm stretched out over the horse's neck, palm down
sh,el,wr=V(-.95,12.4,-1.1),V(-1.35,12.45,.35),V(-1.35,12.75,1.75)
cap(sh,sh*.3+el*.7,.42,.52,.12)
for j in range(6):a=j/6*6.283;o=np.array([np.cos(a),np.sin(a),0]);cap(sh+o*.3,sh*.3+el*.7+o*.48,.06,.085,.06)
ell(sh*.22+el*.78,(.44,.44,.2),.05,cut=True);cap(sh*.4+el*.6,el,.37,.34,.06);cap(el,wr,.34,.2,.06);u=(wr-el)/np.linalg.norm(wr-el)
for t,r in((.2,.37),(.32,.35),(.84,.25),(.94,.24)):cap(el+(wr-el)*t-u*.03,el+(wr-el)*t+u*.03,r,r,.015)
pa=V(-1.33,12.84,2.12);ell(pa,(.22,.11,.28),.07,rot(pitch=.12))
for j in range(4):q=pa+np.array([-.16+.107*j,0,.2]);L=[.34,.42,.45,.38][j];rope([q,q+np.array([0,.03,L*.55]),q+np.array([0,-.03,L])],[.068,.062,.045],.015,n=5)
rope([pa+np.array([.18,-.02,-.1]),pa+np.array([.33,-.05,.1]),pa+np.array([.34,-.08,.28])],[.075,.07,.045],.03,n=5)
# neck and head, looking ahead
cap(V(0,12.5,-1.2),V(0,13.45,-1.22),.41,.33,.12);Q=rot(yaw=-.45,pitch=.03);hc=V(0,14.10,-1.27);h_=lambda x,y,z:hc+Q@np.array([x,y,z],float)
E=lambda c,r,k,R=np.eye(3),cut=False:ell(c,r,k,Q@R,cut)
E(h_(0,.12,-.08),(.44,.52,.54),.06);E(h_(0,-.18,.10),(.40,.45,.43),.12)
cap(h_(-.24,.17,.40),h_(.24,.17,.40),.075,.075,.06)                                                          # brow
for s in(1,-1):
    E(h_(s*.17,.06,.475),(.11,.075,.09),.04,cut=True);E(h_(s*.17,.055,.41),(.085,.055,.06),.012);E(h_(s*.25,-.1,.35),(.12,.09,.12),.08);cap(h_(s*.05,.185,.49),h_(s*.28,.2,.40),.035,.03,.02)
    E(h_(s*.46,-.02,-.05),(.055,.15,.1),.025,rot(yaw=s*.3));E(h_(s*.5,-.02,-.03),(.03,.08,.05),.02,cut=True)
    rope([h_(s*.03,-.225,.52),h_(s*.15,-.27,.47),h_(s*.24,-.42,.36)],[.055,.055,.03],.025,n=6)                    # moustache
    rope([h_(s*.40,.02,.05),h_(s*.37,-.3,.14),h_(s*.24,-.5,.3)],[.03,.05,.08],.09)                             # beard along the jaw
limb([h_(0,.14,.46),h_(0,-.08,.60),h_(0,-.13,.585)],[.055,.08,.09],.05)
for s in(1,-1):E(h_(s*.075,-.135,.535),(.055,.05,.07),.02)
cap(h_(-.08,-.325,.475),h_(.08,-.325,.475),.045,.045,.02)
limb([h_(0,-.40,.38),h_(0,-.52,.45),h_(0,-.62,.48)],[.24,.21,.11],.05)
for i in range(7):a=(i-3)*.085;rope([h_(a,-.4,.50-abs(a)*.5),h_(a*.95,-.54,.57-abs(a)*.6),h_(a*.5,-.66,.50)],[.04,.045,.02],.015,n=5)
# crown, worn far back on the head: a double rim from the hairline to the nape, walls that open outwards to eight points, a dome, and a finial along its axis
K=Q@rot(pitch=.90);kc=h_(0,.10,-.05);k_=lambda x,y,z:kc+K@np.array([x,y,z],float)
s=box(kc-1.1,kc+1.1,0);x,y,z=loc(s,kc,K);r=np.sqrt((x/.93)**2+z**2);an=np.arctan2(x/.93,z);saw=np.abs(((an/6.2832*8)%1)*2-1)
w=.50+.20*np.clip(y,0,.6)**.9;tip=.40+.11*saw**1.3;w=w+.035*saw*np.clip(y/.4,0,1)
melt(s,(np.maximum(np.maximum(r-w,-.04-y),y-tip)*.8).astype(np.float32),.015)                                  # walls and points, filled
melt(s,((np.sqrt((x/.50)**2+(np.maximum(y,0)/.60)**2+(z/.53)**2)-1)*.46+np.maximum(-y,0)).astype(np.float32),.03)   # dome
for y0,t in((.0,.045),(.115,.032)):melt(s,(np.sqrt((r-w-.012)**2+(y-y0)**2)-t).astype(np.float32),.012)       # double rim
orn=np.abs(np.sin(an*12+2.5*np.sin(y*16))+.8*np.cos(y*30+2*np.sin(an*12)))*.05-.018
melt(s,np.maximum(np.maximum(orn,np.abs(r-w-.01)-.03),np.maximum(.16-y,y-tip+.05)).astype(np.float32),.012)      # leafwork
melt(s,np.maximum(np.maximum(np.abs(r-w-.005)-.03,y-tip-.012),tip-.045-y).astype(np.float32),.012)               # raised edge along the points
for i in range(8):a=i/8*6.2832;ell(k_(.62*.93*np.sin(a),.29,.62*np.cos(a)),(.05,.05,.05),.015)
for y0,r0 in((.58,.16),(.64,.12)):cap(k_(0,y0,0),k_(0,y0+.02,0),r0,r0*.9,.02)
limb([k_(0,.55,0),k_(0,.70,0),k_(0,.95,0),k_(0,1.12,0),k_(0,1.26,0)],[.09,.055,.055,.075,.11],.03);cap(k_(0,.84,0),k_(0,.86,0),.08,.08,.015);ell(k_(0,1.30,0),(.12,.09,.12),.03,K)
# cloak: collar, over the shoulders, then streaming back in folds
def sheet(rows,t,k):                                              # rows of points across, a skin between them
    a=np.array(rows);cloud(zoom(a,(max(1,int(a.shape[0]*6)/a.shape[0]),max(1,int(a.shape[1]*5)/a.shape[1]),1),order=3).reshape(-1,3),t,k)
rope([V(.42,12.62,-.62),V(.58,12.75,-1.0),V(.4,12.85,-1.5),V(0,12.9,-1.65),V(-.4,12.85,-1.5),V(-.58,12.75,-1.0),V(-.42,12.62,-.62)],[.13,.17,.17,.17,.17,.17,.13],.05,n=22)
prof=curve([[.98,12.78,-.95,.30],[1.36,12.62,-1.5,.45],[1.46,12.1,-2.15,.6],[1.42,11.5,-2.8,.72],[1.3,11.2,-3.55,.62],[1.15,11.12,-4.25,.42]],22)   # half width, height, z, droop of the sides
n=33;rows=[]
for j,(w,y,z,d) in enumerate(prof):
    t=j/21;row=[]
    for i in range(n):
        u=i/(n-1)*2-1;a=abs(u);fold=np.cos(u*6.2+.9*np.sin(t*3)+.6)*(.03+.17*t)
        row.append(V(w*np.sin(u*1.45)*1.02,y+.12-d*1.5*(a**2.4)*(1+.5*t)+fold*(1-.3*a),z+.28*t*np.sin(u*5+1)-.28*(1-t)*(1-a)))
    rows.append(row)
sheet(rows,.10,.14)
# the left side of the cloak hangs lower behind the arm
rows=[]
for j in range(14):
    t=j/13;rows.append([V(1.38-.2*v+.20*np.sin(3.1*(1-t)**.7)*(1-v*.4)+.09*np.sin(v*6+t*3)*(.3+t),12.5-1.55*t**.85-v*(1.45-.45*t),-1.35-2.75*t-.45*v*(1-t)+.12*np.sin(v*7)*t) for v in np.linspace(0,1,14)])
sheet(rows,.10,.14)
for v in(.0,.33,.66,1):rope([r[int(v*13)] for r in rows],[.07,.1,.13],.06,n=14)
rope(rows[-1],[.1,.12,.1],.04,n=16)
# shield on the left hip: pierced border and a rosette
sc=V(2.0,8.42,-1.45);SR=rot(yaw=.12,roll=.12);s=box(sc-1.45,sc+1.45,0);x,y,z=loc(s,sc,SR);r=np.sqrt(y*y+z*z);an=np.arctan2(y,z);b=x+.10*r*r
dsk=np.maximum(np.abs(b)-.055,r-1.2);melt(s,dsk.astype(np.float32),.02)
for R1 in(1.2,.76):melt(s,(np.sqrt((r-R1)**2+(b-.04)**2)-.06).astype(np.float32),.02)
pat=np.abs(np.sin(an*13+3.5*np.sin(r*11))+.8*np.cos(r*17+2*np.sin(an*13)))*.09-.035;melt(s,np.maximum(np.maximum(pat,np.abs(b-.05)-.055),np.maximum(r-1.14,.80-r)).astype(np.float32),.015)
pt=.40*(.80+.20*np.abs(np.cos(an*4)));melt(s,(np.maximum(r-pt,np.abs(b-.02)-.09*np.clip(1.5-r/pt,0,1)*(.45+.55*np.abs(np.cos(an*4)))-.02)*.8).astype(np.float32),.02);ell(sc+SR@np.array([.1,0,0]),(.07,.08,.08),.02)
# sabre: hilt in front, scabbard behind the shield
q=curve([V(1.32,10.05,-.78),V(1.5,9.4,-1.6),V(1.72,8.75,-2.7),V(1.75,8.3,-3.8),V(1.68,8.0,-4.95)],16)
for e in(-.07,0,.07):cloud(curve(q+np.stack([0*q[:,0],e*(1-np.arange(16)/16),0*q[:,0]],1),500),np.linspace(.15,.05,500),.02)
for i in(9,13):cap(q[i],q[i]*.8+q[i+1]*.2,.165,.165,.02)
a,b=V(1.3,10.12,-.72),V(1.22,10.78,.05);limb([a,b],[.11,.13],.03);limb([b,V(1.2,10.76,.22)],[.15,.12],.04)
for j in range(5):p=a+(b-a)*(.2+.15*j);cap(p,p+(b-a)*.03,.145,.145,.012)
cap(V(1.28,9.8,-.45),V(1.32,10.42,-.95),.08,.08,.02);[ell(p,(.12,.12,.12),.02) for p in(V(1.28,9.75,-.42),V(1.32,10.47,-.98))]
# ---------------- low rock under the hooves
s=box(np.array([-2.2,-.2,-6.5]),np.array([2.2,2,6.1]),0);x,y,z=at(s)
sh_=D[s].shape;rg=np.random.default_rng(2);nz=sum(a*gaussian_filter(rg.standard_normal(sh_).astype(np.float32),w/h)*(w/h)**1.5*2.5 for w,a in((.10,.022),(.3,.05)))
top=nz*.8+np.interp(z,[-6.4,-6.0,-4,-1,1.5,3.6,5.2,5.75,6],[.25,.55,.80,.78,.95,1.22,1.16,.75,.3]).astype(np.float32)+.05*np.sin(x*2.3+z*1.1)+.05*np.sin(z*3.1-x*1.7)
f=np.maximum(np.sqrt((x/1.72)**4+(((z+.1)/6.)**2)**4)**.25*1.0-1,-9)
e=((np.abs(x)/1.72)**4+(np.abs(z+.1)/6.)**8);e=(e**.2-1)*1.5;rk=np.maximum(e+.05*np.sin(z*1.3+2*y+1)+.03*np.sin(3.1*z+x*2+y)+nz+.25*np.clip(y,0,2),y-top)
melt(s,rk.astype(np.float32),.05)
np.savez('/tmp/sdf.npz',D=D,lo=lo,h=h)
if len(sys.argv)>2:                                              # mesh: python statue.py .03 26000 site/statue.json
    import json,base64,scipy.sparse as sp,scipy.sparse.csgraph as cg
    from scipy.ndimage import map_coordinates as mc
    from skimage.measure import marching_cubes
    import fast_simplification as fs
    v,f,_,_=marching_cubes(D,0,spacing=(h,)*3);T_=int(sys.argv[2])
    for t_ in(T_*4,T_*2,T_*1.4,T_):v,f=fs.simplify(v.astype(np.float32),f.astype(np.uint32),target_count=int(t_),agg=3)   # in steps: gentler on straps and ornament
    A=sp.coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(len(v),)*2);_,l=cg.connected_components(A,False);big=np.bincount(l[f[:,0]]).argmax();f=f[l[f[:,0]]==big]
    f=f[np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)>1e-7]
    u=np.unique(f);m=np.zeros(len(v),int);m[u]=np.arange(len(u));v=v[u];f=m[f];g_=np.round(v*1600);f=f[np.linalg.norm(np.cross(g_[f[:,1]]-g_[f[:,0]],g_[f[:,2]]-g_[f[:,0]]),axis=1)>1.5];smp=lambda P:mc(D,(P/h).T,order=1,mode='nearest')
    e=h*.9;nr=np.stack([smp(v+np.eye(3)[i]*e)-smp(v-np.eye(3)[i]*e) for i in range(3)],1);nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);fv=np.zeros_like(v);[np.add.at(fv,f[:,i],fn) for i in range(3)]
    if (fv*nr).sum()<0:f=f[:,::-1];fv=-fv;fn=-fn
    fv/=np.linalg.norm(fv,axis=1,keepdims=True)+1e-9;bad=(fv*nr).sum(1)<.45;nr[bad]=fv[bad];z0=np.linalg.norm(nr,axis=1)<.9;fu=fn/(np.linalg.norm(fn,axis=1,keepdims=True)+1e-12)
    for i in range(3):e_=z0[f[:,i]];nr[f[e_,i]]=fu[e_]
    nr[np.linalg.norm(nr,axis=1)<.9]=(0,1,0)
    t=nr[f];w=np.minimum(np.minimum((t[:,0]*t[:,1]).sum(1),(t[:,1]*t[:,2]).sum(1)),(t[:,2]*t[:,0]).sum(1))<-.3   # corners facing away from each other: the blend between them would vanish, so these get flat corners of their own
    fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12;fn*=np.sign((fn*fv[f[:,0]]).sum(1).mean());k=np.where(w)[0];n0=len(v);v=np.r_[v,v[f[k].ravel()]];nr=np.r_[nr,np.repeat(fn[k],3,0)];f[k]=n0+np.arange(3*len(k)).reshape(-1,3);print('flat corners',len(k))
    ins=D<=0;occ=[np.clip(1-2*mc(gaussian_filter(ins.astype(np.float32),w/h),((v+nr*w*.6)/h).T,order=1),0,1) for w in(.07,.2,.5)];ao=np.clip(.25+.75*(.35*occ[0]+.35*occ[1]+.3*occ[2])*1.35,0,1)
    o=np.lexsort((v[:,2].round(1),v[:,1].round(1)));r=np.empty(len(o),int);r[o]=np.arange(len(o));v,nr,ao,f=v[o],nr[o],ao[o],r[f];f=f[np.argsort(f.min(1),kind='stable')]
    b=lambda a:base64.b64encode(a.tobytes()).decode();P=(v+lo)*.8
    json.dump(dict(n=len(v),p=b(np.round(P*2000).astype(np.int16)),m=b(np.round(nr*127).astype(np.int8)),a=b(np.round(ao*255).astype(np.uint8)),i=b(f.astype(np.uint16))),open(sys.argv[3],'w'));assert len(v)<65536 and np.linalg.norm(nr,axis=1).min()>.9;print(len(v),len(f),P.min(0),P.max(0),'bad',bad.mean())
