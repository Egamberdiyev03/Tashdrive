// Reads a glTF car into flat world-space parts: node data/ext.mjs
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
export async function parts(file){
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),doc=await io.read(file),out=[];
  for(const n of doc.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const M=n.getWorldMatrix();
    for(const p of me.listPrimitives()){const P=p.getAttribute('POSITION'),N=p.getAttribute('NORMAL'),U=p.getAttribute('TEXCOORD_0'),c=P.getCount(),pos=new Float32Array(c*3),nor=new Float32Array(c*3),uv=new Float32Array(c*2),v=[],w=[];
      const [a,b,d,,e,f,g,,h,i,j,,x,y,z]=M;const C=[f*j-g*i,g*h-e*j,e*i-f*h,i*d-j*b,j*a-h*d,h*b-i*a,b*g-d*f,d*e-a*g,a*f-b*e],det=a*C[0]+b*C[1]+d*C[2];
      for(let k=0;k<c;k++){P.getElement(k,v);pos[k*3]=a*v[0]+e*v[1]+h*v[2]+x;pos[k*3+1]=b*v[0]+f*v[1]+i*v[2]+y;pos[k*3+2]=d*v[0]+g*v[1]+j*v[2]+z;N.getElement(k,v);const q=[C[0]*v[0]+C[3]*v[1]+C[6]*v[2],C[1]*v[0]+C[4]*v[1]+C[7]*v[2],C[2]*v[0]+C[5]*v[1]+C[8]*v[2]],l=Math.sign(det)/(Math.hypot(...q)||1);nor[k*3]=q[0]*l;nor[k*3+1]=q[1]*l;nor[k*3+2]=q[2]*l;if(U){U.getElement(k,w);uv[k*2]=w[0];uv[k*2+1]=w[1]}}
      const I=p.getIndices(),idx=I?Uint32Array.from(I.getArray()):Uint32Array.from({length:c},(_,k)=>k);if(det<0)for(let k=0;k<idx.length;k+=3)[idx[k],idx[k+1]]=[idx[k+1],idx[k]];
      const m=p.getMaterial();out.push({name:n.getName()||me.getName(),mat:m?.getName(),pos,nor,uv,idx,m})}}
  return{parts:out,doc}}
