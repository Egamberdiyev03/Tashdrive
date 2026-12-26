// CarConcept.glb (Khronos, CC-BY 4.0) -> site/car.glb: grouped for animation, lighter textures, no Khronos marks
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import * as F from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const doc=await io.read('dl/CarConcept.glb');const root=doc.getRoot();
await MeshoptSimplifier.ready;
const v=root.listExtensionsUsed().find(e=>e.extensionName==='KHR_materials_variants');v?.dispose();
const heavy={BodyWindshieldWipers:.15,WheelFrontLBrakePad:.3,WheelFrontRBrakePad:.3,WheelRearLBrakePad:.3,WheelRearRBrakePad:.3,InteriorSeatsFrame1:.4,InteriorSeatsFrame2:.4};
const drop=/^(Engine|InteriorSteeringEmblem)$/;
const groups={};
const scene=root.listScenes()[0];
const visit=(n,g)=>{
  const nm=n.getName();
  const m=nm.match(/^Wheel(Front|Rear)(L|R)$/); if(m)g='w'+m[1][0]+m[2];
  if(nm==='InteriorSteeringCylinder')g='steer';
  if(n.getMesh()&&!drop.test(nm)){let gg=g;if(/BrakePad/.test(nm))gg=g+'hub';(groups[gg]??=[]).push(n)}
  n.listChildren().forEach(c=>visit(c,g));
};
scene.listChildren().forEach(n=>visit(n,'body'));
const out=[];
for(const[g,ns]of Object.entries(groups)){ if(/^w(F|RR)/.test(g))continue; // one wheel is reused for all four (front ones are modelled turned)
  const by=new Map();
  for(const n of ns)for(const p0 of n.getMesh().listPrimitives()){
    const p=p0.clone();for(const s of p.listSemantics())p.setAttribute(s,p.getAttribute(s).clone());p.setIndices(p.getIndices().clone());
    F.transformPrimitive(p,n.getWorldMatrix());
    p.getExtension('KHR_materials_variants')&&p.setExtension('KHR_materials_variants',null);
    const r=heavy[n.getName()];if(r){F.weldPrimitive(p);F.simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:r,error:.004})}
    for(const s of p.listSemantics())if(!/POSITION|NORMAL|TEXCOORD_[01]/.test(s))p.setAttribute(s,null);
    const k=p.getMaterial();const sig=p.listSemantics().sort().join();(by.get(k)??by.set(k,{}).get(k))[sig]??=[];by.get(k)[sig].push(p)}
  const mesh=doc.createMesh(g);
  for(const o of by.values())for(const ps of Object.values(o))mesh.addPrimitive(ps.length>1?F.joinPrimitives(ps):ps[0]);
  // pivot = bbox centre
  const lo=[9,9,9],hi=[-9,-9,-9];
  for(const p of mesh.listPrimitives()){const a=p.getAttribute('POSITION');const e=[];for(let i=0;i<a.getCount();i++){a.getElement(i,e);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],e[k]);hi[k]=Math.max(hi[k],e[k])}}}
  console.log(g,lo.map(x=>x.toFixed(2)),hi.map(x=>x.toFixed(2)),mesh.listPrimitives().length,mesh.listPrimitives().reduce((s,p)=>s+p.getIndices().getCount()/3,0));
  out.push([g,mesh,lo,hi]);
}
const piv={};for(const[g,,lo,hi]of out)if(g!=='body')piv[g]=lo.map((x,i)=>(x+hi[i])/2);
for(const g in piv)if(g.endsWith('hub'))piv[g]=piv[g.slice(0,-3)];
scene.listChildren().forEach(n=>scene.removeChild(n));root.listNodes().forEach(n=>n.dispose());
for(const[g,mesh]of out){const n=doc.createNode(g).setMesh(mesh);scene.addChild(n);
  if(piv[g]){const t=piv[g];n.setTranslation(t);for(const p of mesh.listPrimitives())F.transformPrimitive(p,[1,0,0,0,0,1,0,0,0,0,1,0,-t[0],-t[1],-t[2],1])}}
for(const m of root.listMaterials()){
  if(m.getEmissiveTexture()&&!/Dashboard/.test(m.getName())){m.setEmissiveTexture(null);m.setEmissiveFactor([0,0,0])}
  m.setExtension('KHR_materials_transmission',null);m.setExtension('KHR_materials_iridescence',null);
  if(m.getName()==='License')m.setBaseColorTexture(null)}
await doc.transform(F.prune(),F.dedup());
for(const t of root.listTextures()){const im=sharp(t.getImage());const md=await im.metadata();const max=Math.min(1024,md.width);
  t.setImage(await im.resize(max,max,{fit:'inside'}).webp({quality:82}).toBuffer()).setMimeType('image/webp')}
await doc.transform(F.quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:14}));
await io.write('site/car.glb',doc);
