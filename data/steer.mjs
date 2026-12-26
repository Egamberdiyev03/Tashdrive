import {Car} from './_car.mjs';
const flat={height:()=>0,onRoad:()=>true,onGrass:()=>false,walls:{at(){}},posts:{at(){}}};
for(const v of [8,14,20,28]){const c=new Car(flat);c.vz=v;c.wheels.forEach(w=>w.om=v/.384);let t90=0,beta=0,end=0;const lim=9.5/v;
 for(let i=0;i<120;i++){c.update(1/60,{steer:1,gas:.35,brake:0,hand:false,direct:false});const b=Math.atan2(c.vx*Math.cos(c.yaw)-c.vz*Math.sin(c.yaw),c.speed);beta=Math.max(beta,Math.abs(b));if(!t90&&c.r>.8*Math.min(lim,1.2))t90=i/60;if(i==29)end=c.x}
 console.log(`${(v*3.6).toFixed(0)} km/h: javob ${t90.toFixed(2)}s, 0.5s da yon siljish ${end.toFixed(2)}m, r ${c.r.toFixed(2)}, max sirpanish ${(beta*57.3).toFixed(1)} grad, ay ${c.ay.toFixed(1)}`)}
