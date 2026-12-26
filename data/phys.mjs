import {Car} from '/home/user/game/site/js/car.mjs';
const flat={height:()=>0,onRoad:()=>true,onGrass:()=>false,walls:{at(){}},posts:{at(){}}};
const run=(c,t,f)=>{for(let i=0;i<t*60;i++)c.update(1/60,typeof f==='function'?f(i/60):f)};
const I={steer:0,gas:0,brake:0,hand:false,direct:false};
let c=new Car(flat);run(c,2,I);console.log('rest y',c.y.toFixed(3),c.pitch.toFixed(4),c.speed.toFixed(3),c.wheels.map(w=>w.load|0));
let t=0;while(c.speed<27.78&&t<30){c.update(1/60,{...I,gas:1});t+=1/60}console.log('0-100',t.toFixed(2),'gear',c.gear,'x drift',c.x.toFixed(3),'pitch',c.pitch.toFixed(3));
let z=c.z;t=0;while(c.speed>.3&&t<10){c.update(1/60,{...I,brake:1});t+=1/60}console.log('100-0 m',(c.z-z).toFixed(1),t.toFixed(2));
c=new Car(flat);run(c,70,{...I,gas:1});console.log('vmax km/h',(c.speed*3.6).toFixed(0),c.gear,c.rpm|0);
for(const v of[10,20,30]){c=new Car(flat);c.vz=v;c.wheels.forEach(w=>w.om=v/.384);let m=0,sl=0;for(let i=0;i<240;i++){c.update(1/60,{...I,steer:1,gas:.35});m=Math.max(m,Math.abs(c.ay));sl=Math.max(sl,Math.abs(Math.atan2(c.vx*Math.cos(c.yaw)-c.vz*Math.sin(c.yaw),c.speed)))}
console.log('corner',v,'ay max',m.toFixed(1),'end v',Math.hypot(c.vx,c.vz).toFixed(1),'yaw',c.yaw.toFixed(2),'slip max',sl.toFixed(2),'roll',c.roll.toFixed(3),'x',c.x.toFixed(0),'steer',c.steer.toFixed(2),'r',c.r.toFixed(2))}
c=new Car(flat);c.vz=16;c.wheels.forEach(w=>w.om=16/.384);run(c,1.3,{...I,steer:1,hand:true});console.log('handbrake yaw',c.yaw.toFixed(2),'v',Math.hypot(c.vx,c.vz).toFixed(1));run(c,3,{...I,gas:.3});console.log('recover r',c.r.toFixed(2),c.speed.toFixed(1));
c=new Car(flat);run(c,3,{...I,brake:1});console.log('reverse',c.speed.toFixed(1),c.reverse);run(c,3,{...I,gas:1});console.log('then fwd',c.speed.toFixed(1),c.reverse);
c=new Car({...flat,walls:{at:(x,z)=>z>18?[[-50,25,50,25]]:null}});run(c,6,{...I,gas:1});console.log('wall',c.z.toFixed(2),c.speed.toFixed(2),c.r.toFixed(2));
c=new Car({...flat,height:(x,z)=>z>10?.13:0});c.vz=10;c.wheels.forEach(w=>w.om=26);let mp=0;for(let i=0;i<120;i++){c.update(1/60,I);mp=Math.max(mp,Math.abs(c.pitch))}console.log('kerb',c.y.toFixed(3),mp.toFixed(3));
