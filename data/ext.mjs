// Reads a glTF car into flat world-space parts: node data/ext.mjs
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
export async function parts(file){
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),doc=await io.read(file),out=[];
  for(const n of doc.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const M=n.getWorldMatrix();
    for(const p of me.listPrimitives()){if(p.getMode()!==4)continue;const P=p.getAttribute('POSITION'),N=p.getAttribute('NORMAL'),U=p.getAttribute('TEXCOORD_0'),c=P.getCount(),pos=new Float32Array(c*3),nor=new Float32Array(c*3),uv=new Float32Array(c*2),v=[],w=[];
      const [a,b,d,,e,f,g,,h,i,j,,x,y,z]=M;const C=[f*j-g*i,g*h-e*j,e*i-f*h,i*d-j*b,j*a-h*d,h*b-i*a,b*g-d*f,d*e-a*g,a*f-b*e],det=a*C[0]+b*C[1]+d*C[2];
      for(let k=0;k<c;k++){P.getElement(k,v);pos[k*3]=a*v[0]+e*v[1]+h*v[2]+x;pos[k*3+1]=b*v[0]+f*v[1]+i*v[2]+y;pos[k*3+2]=d*v[0]+g*v[1]+j*v[2]+z;if(N)N.getElement(k,v);else{v[0]=0;v[1]=1;v[2]=0}const q=[C[0]*v[0]+C[3]*v[1]+C[6]*v[2],C[1]*v[0]+C[4]*v[1]+C[7]*v[2],C[2]*v[0]+C[5]*v[1]+C[8]*v[2]],l=Math.sign(det)/(Math.hypot(...q)||1);nor[k*3]=q[0]*l;nor[k*3+1]=q[1]*l;nor[k*3+2]=q[2]*l;if(U){U.getElement(k,w);uv[k*2]=w[0];uv[k*2+1]=w[1]}}
      const I=p.getIndices(),idx=I?Uint32Array.from(I.getArray()):Uint32Array.from({length:c},(_,k)=>k);if(det<0)for(let k=0;k<idx.length;k+=3)[idx[k],idx[k+1]]=[idx[k+1],idx[k]];
      if(!N){nor.fill(0);for(let k=0;k<idx.length;k+=3){const T=[0,1,2].map(q=>idx[k+q]*3),[a,b,c]=T.map(q=>[pos[q],pos[q+1],pos[q+2]]),u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]),e=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];for(const q of T)for(let i=0;i<3;i++)nor[q+i]+=e[i]}for(let k=0;k<nor.length;k+=3){const l=Math.hypot(nor[k],nor[k+1],nor[k+2])||1;for(let i=0;i<3;i++)nor[k+i]/=l}} // no normals in the file
      const m=p.getMaterial();out.push({name:n.getName()||me.getName(),mat:m?.getName(),pos,nor,uv,idx,m})}}
  return{parts:out,doc}}
