// On foot: getting out, walking, running and jumping about the city, with a camera that looks wherever the finger or mouse drags it.
import * as THREE from 'three';
import { People, pose, mix, squeeze, free } from './people.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
export class Walker {
  constructor(people, W, snd) { Object.assign(this, { P: people, W, snd, on: false, k: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, look: 0, tilt: .12, v: 0, ph: 0, air: 0, down: 0, fall: 0, me: 1, tint: [1, 1, 1], rows: [120, 120, 0], idle: 0, D: 3.7 }); }
  /** Step out beside the car, on whichever side there is room. */
  out(car) {
    const s = Math.sin(car.yaw), c = Math.cos(car.yaw), w = car.S.W + .55; let best = null;
    for (const [l, f] of [[w, .15], [-w, .15], [w, 1.4], [-w, 1.4], [0, car.S.F + .7], [0, -car.S.B - .7]]) { const x = car.x + l * c + f * s, z = car.z - l * s + f * c; if (free(this.W, x, z, .32)) { best = [x, z, Math.sign(l) || 1]; break; } }
    const [x, z, g] = best ?? [car.x + w * c, car.z - w * s, 1]; Object.assign(this, { on: true, x, z, y: this.W.height(x, z), vx: 0, vz: 0, vy: 0, v: 0, yaw: car.yaw + g * 1.3, look: car.yaw, tilt: .12, air: 0, down: 0, fall: 0 });
  }
  get speed() { return this.v; }
  /** i: {x, y (stick, right and forward), run, jump, lx, ly (look drag, radians)} */
  update(dt, i, cars) {
    this.look -= i.lx; this.tilt = clamp(this.tilt + i.ly, -.55, 1.15); this.idle = i.lx || i.ly ? 0 : this.idle + dt; const W = this.W;
    if (this.down) { this.down += dt; const k = Math.exp(-dt * 2.4); this.vx *= k; this.vz *= k; this.x += this.vx * dt; this.z += this.vz * dt; this.y = W.height(this.x, this.z); squeeze(W, this, .3, []); this.fall = this.down < .45 ? 1 - (1 - this.down / .45) ** 2 : this.down < 2.2 ? 1 : Math.max(0, 1 - (this.down - 2.2) / .9); this.v = 0; if (this.down > 3.1) this.down = this.fall = 0; this.P.live(this.k, pose('idle', .2)); return; }
    const m = Math.min(1, Math.hypot(i.x, i.y)), want = m < .08 ? 0 : i.run ? 5.6 : .5 + m * 1.35;
    if (want) { const a = this.look + Math.atan2(-i.x, i.y), d = turn(a, this.yaw); this.yaw += clamp(d, -dt * 9, dt * 9); if (this.idle > 1.1) this.look -= i.x * dt * (i.run ? 1.1 : .75); } // the view drifts round behind when walking sideways
    this.v += clamp(want - this.v, -dt * 14, dt * (i.run ? 7 : 5)); if (this.v < .02) this.v = 0;
    const x0 = this.x, z0 = this.z; this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt;
    const c = squeeze(W, this, .3, cars), g = W.height(this.x, this.z); if (c) { const u = Math.hypot(c.vx, c.vz); if (u > 3.5) { this.down = .01; this.vx = c.vx * .8; this.vz = c.vz * .8; this.fy = Math.atan2(c.vx, c.vz); this.snd.hit(6); this.onDown?.(); return; } }
    this.vx = (this.x - x0) / Math.max(dt, 1e-4); this.vz = (this.z - z0) / Math.max(dt, 1e-4); const real = Math.min(this.v, Math.hypot(this.vx, this.vz)); if (real < this.v - .4) this.v = Math.max(real + .3, 0);
    if (i.jump && !this.air && !this.vy) { this.vy = 3.5; this.air = 1; }
    if (this.air) { this.vy -= 9.81 * dt; this.y += this.vy * dt; if (this.y <= g && this.vy < 0) { this.y = g; this.air = 0; this.vy = 0; this.snd.step(1); } } else this.y += (g - this.y) * Math.min(1, dt * 14);
    // the legs keep pace with the ground: a longer stride at a run
    const r = smooth((this.v - 2.3) / 1.7), w = smooth(this.v / 1.1), old = this.ph; if (this.v > .05 && !this.air) this.ph += this.v * dt / (1.25 + Math.min(this.v, 2) * .1 + r * 1.35); this.t = (this.t ?? 0) + dt / 7; if (!this.air && this.v > .4 && Math.floor(old * 2) !== Math.floor(this.ph * 2)) this.snd.step(r);
    let o = mix(pose('idle', this.t), mix(pose('walk', this.ph), pose('run', this.ph), r), w); if (this.air) o = mix(o, pose('run', .8), .7); this.P.live(this.k, o);
  }
  eye(out) { return out.set(this.x + Math.sin(this.look) * .12, this.y + this.P.p[this.k].h - .13, this.z + Math.cos(this.look) * .12); }
  /** Place the camera: over the shoulder, or through the eyes when near is true. blocked(ax, az, bx, bz) says whether a wall is in between. */
  view(cam, first, blocked, dt) {
    const s = Math.sin(this.look), c = Math.cos(this.look), h = this.y + this.P.p[this.k].h * .78, ct = Math.cos(this.tilt), st = Math.sin(this.tilt);
    if (first) { this.eye(cam.position); cam.lookAt(cam.position.x + s * ct, cam.position.y - st, cam.position.z + c * ct); cam.fov = innerWidth < innerHeight ? 78 : 66; return; }
    const sx = -c * .38, sz = s * .38, want = 3.5 + clamp(this.v - 1.5, 0, 4) * .16; let D = want; for (let k = .6; k <= want + .3; k += .3) if (blocked(this.x, this.z, this.x + sx - s * ct * k, this.z + sz - c * ct * k)) { D = Math.max(.7, k - .55); break; }
    this.D += (D - this.D) * (D < this.D ? 1 : 1 - Math.exp(-dt * 4)); const q = clamp(this.D / want, .3, 1), px = this.x + sx * q, pz = this.z + sz * q; cam.position.set(px - s * ct * this.D, Math.max(this.y + .22, h + st * this.D), pz - c * ct * this.D); cam.lookAt(px + s * .4, h + .02 - (1 - ct) * .1, pz + c * .4); cam.fov = (innerWidth < innerHeight ? 70 : 54) + clamp(this.v - 2, 0, 4) * 1.6;
  }
}
