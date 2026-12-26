// node data/specs.mjs : acceleration, braking, top speed and steering response of every car
import { Car, CARS } from './_car.mjs';
const flat = { height: () => 0, onRoad: () => true, onGrass: () => false, walls: { at() {} }, posts: { at() {} } }, I = { steer: 0, gas: 0, brake: 0, hand: false, direct: false }, run = (c, t, f) => { for (let i = 0; i < t * 60; i++) c.update(1 / 60, f); };
const spin = (c, v) => { c.vz = v; c.wheels.forEach(w => w.om = v / c.S.R); };
for (const id in CARS) {
  let c = new Car(flat, id); run(c, 2, I); const y = c.y, p = c.pitch; let t = 0, wild = 0; while (c.speed < 27.78 && t < 60) { c.update(1 / 60, { ...I, gas: 1 }); t += 1 / 60; wild = Math.max(wild, Math.abs(c.x)); }
  c = new Car(flat, id); spin(c, 27.78); let z = c.z, tb = 0; while (c.speed > .3 && tb < 9) { c.update(1 / 60, { ...I, brake: 1 }); tb += 1 / 60; } const br = c.z - z;
  c = new Car(flat, id); spin(c, 35); run(c, 60, { ...I, gas: 1 }); const vm = c.speed * 3.6, vr = c.rpm | 0, vg = c.gear; let out = [];
  for (const v of [8, 14, 20, 28]) { c = new Car(flat, id); spin(c, v); let t9 = 0, be = 0, ro = 0; const lim = 9.5 / v; for (let i = 0; i < 120; i++) { c.update(1 / 60, { ...I, steer: 1, gas: .35 }); be = Math.max(be, Math.abs(Math.atan2(c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw), c.speed))); ro = Math.max(ro, Math.abs(c.roll)); if (!t9 && c.r > .8 * Math.min(lim * c.S.grip, 1.2)) t9 = i / 60; } out.push(`${(v * 3.6).toFixed(0)}: ${t9.toFixed(2)}s ${(be * 57.3).toFixed(1)}° qiya ${(ro * 57.3).toFixed(1)}°`); }
  c = new Car(flat, id); run(c, 3, { ...I, brake: 1 }); const rv = c.speed; run(c, 3, { ...I, gas: 1 });
  console.log(id.padEnd(7), `y ${y.toFixed(3)} p ${p.toFixed(3)} 0-100 ${t.toFixed(1)}s drift ${wild.toFixed(2)} tormoz ${br.toFixed(0)}m vmax ${vm.toFixed(0)} (${vg}/${vr}) orqaga ${rv.toFixed(1)}→${c.speed.toFixed(1)} |`, out.join(' | '));
}
