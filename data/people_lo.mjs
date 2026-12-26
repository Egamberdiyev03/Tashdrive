// adds a light index list to every person, for those further away: node data/people_lo.mjs
import fs from 'fs';import {MeshoptSimplifier as S} from 'meshoptimizer';await S.ready;
const F='site/people.json',J=JSON.parse(fs.readFileSync(F)),d=(s,T)=>{const b=Buffer.from(s,'base64');return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const e64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
for(const p of J.people){const P=Float32Array.from(d(p.p,Int16Array),v=>v/1e4),u=Float32Array.from(d(p.u,Uint16Array),v=>v/65535),ix=Uint32Array.from(d(p.i,Uint16Array)),cut=(x,n,e,f=['Permissive'])=>S.simplifyWithAttributes(x,P,3,u,2,[.35,.35],null,n*3,e,f)[0],two=(a,b)=>{const o=new Uint32Array(a.length+b.length);o.set(a);o.set(b,a.length);return o},H=ix.slice(0,p.hn),Bd=ix.slice(p.hn);
 const hh=cut(H,2600,.01,['LockBorder']),hb=cut(Bd,4400,.02),hi=two(hh,hb),lo=two(cut(hh,560,.05),cut(hb,1050,.08)),m=new Map(),o=[];for(const i of hi)if(!m.has(i)){m.set(i,o.length);o.push(i)}for(const i of lo)if(!m.has(i)){m.set(i,o.length);o.push(i)}
 for(const[k,T,n]of[['p',Int16Array,3],['n',Int8Array,3],['u',Uint16Array,2],['j',Uint8Array,4],['w',Uint8Array,4]]){const a=d(p[k],T),b=new T(o.length*n);o.forEach((i,q)=>{for(let c=0;c<n;c++)b[q*n+c]=a[i*n+c]});p[k]=e64(b)}
 delete p.hn;p.i=e64(Uint16Array.from(hi,i=>m.get(i)));p.lo=e64(Uint16Array.from(lo,i=>m.get(i)));console.log(p.id,ix.length/3,hi.length/3,lo.length/3,o.length)}
fs.writeFileSync(F,JSON.stringify(J));console.log(fs.statSync(F).size/1024|0,'KB');
