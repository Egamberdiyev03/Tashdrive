// Vehicle dynamics: planar rigid body on four sprung wheels, combined-slip tyres, torque curve, automatic gearbox, ABS and traction control.
// Pure maths, no rendering. Runs at 240 Hz.
import { Tumble, launch } from './crash.js';
const G = 9.81;
// Per-car data. m kg (with driver), a/b axle distances from the centre of mass, R wheel radius, tq [rpm, N m] points, drive f/r/a, grip relative to a sports tyre
const base = { h: .52, rest: .09, idle: 750, red: 6500, rev: 3.3, cd: .42, grip: 1, eb: 26, L: 0, sh: .2 };
const mk = o => { const s = { ...base, ...o }, q = s.m / 1520; return { Iz: 1950 * q * ((s.a + s.b) / 2.8) ** 2, Ip: 2300 * q, Ir: 620 * q, wb: s.a + s.b, q, k: s.m * G / 4 / .0867, c: 4300 * q, arb: 15000 * q, ...s }; };
const wbs = (wb, front) => ({ a: wb * (1 - front), b: wb * front });
export const CARS = {
  cobalt: mk({ name: 'Chevrolet Cobalt', info: '106 ot kuchi, old yuritma', m: 1200, ...wbs(2.684, .57), tr: .765, W: .8675, F: 2.212, B: 2.234, R: .325, H: 1.5, drive: 'f', grip: .9, cyl: 4, tq: [[600, 85], [1500, 120], [3800, 141], [5000, 138], [5800, 130], [6400, 112], [6800, 0]], gears: [4.45, 2.91, 1.89, 1.45, 1, .74], final: 3.72, cd: .43 }),
  malibu: mk({ name: 'Chevrolet Malibu', info: '250 ot kuchi, old yuritma', m: 1610, ...wbs(2.83, .58), tr: .79, W: .927, F: 2.438, B: 2.487, R: .335, H: 1.463, drive: 'f', grip: .97, cyl: 4, tq: [[600, 170], [1500, 330], [2000, 353], [4300, 353], [5300, 335], [6000, 290], [6800, 0]], gears: [4.6, 3.0, 2.1, 1.58, 1.22, 1, .8, .69], final: 3.17, cd: .4, sh: .15 }),
  k5: mk({ name: 'Kia K5', info: '191 ot kuchi, old yuritma', m: 1580, ...wbs(2.85, .58), tr: .8, W: .93, F: 2.429, B: 2.521, R: .327, H: 1.455, drive: 'f', grip: .97, cyl: 4, tq: [[600, 150], [1500, 205], [4000, 246], [5200, 238], [6100, 224], [6600, 195], [7000, 0]], gears: [4.72, 2.9, 1.83, 1.37, 1.14, 1, .84, .65], final: 3.37, cd: .39, sh: .16 }),
  han: mk({ name: 'BYD Han', info: '494 ot kuchi, elektr, to‘liq yuritma', m: 2245, ...wbs(2.88, .5), tr: .81, W: .94, F: 2.432, B: 2.574, R: .35, H: 1.495, h: .47, drive: 'a', ev: 1, grip: 1, tq: [[0, 680], [5000, 680], [6800, 510], [9000, 400], [12000, 312], [16000, 246], [21000, 192], [27000, 152]], gears: [1], final: 11.0, idle: 0, red: 15500, vmax: 83.4, cd: .3, eb: 18 }),
  song: mk({ name: 'BYD Song Plus', info: '218 ot kuchi, gibrid, old yuritma', m: 1790, ...wbs(2.72, .57), tr: .81, W: .945, F: 2.286, B: 2.39, R: .352, H: 1.67, h: .6, drive: 'f', ev: 1, grip: .93, tq: [[0, 325], [4700, 325], [6500, 235], [9000, 168], [12000, 124], [16000, 90]], gears: [1], final: 10.6, idle: 0, red: 15500, vmax: 50, cd: .5, eb: 9 }),
  gentra: mk({ name: 'Chevrolet Gentra', info: '107 ot kuchi, old yuritma', m: 1300, ...wbs(2.6, .59), tr: .735, W: .86, F: 2.168, B: 2.358, R: .301, H: 1.41, drive: 'f', grip: .91, cyl: 4, tq: [[600, 88], [1500, 122], [3800, 141], [5000, 138], [5800, 131], [6400, 112], [6800, 0]], gears: [4.45, 2.91, 1.89, 1.45, 1, .74], final: 3.9, cd: .42 }),
  seal: mk({ name: 'BYD Seal', info: '313 ot kuchi, elektr, orqa yuritma', m: 2130, ...wbs(2.9, .5), tr: .8, W: .925, F: 2.334, B: 2.435, R: .35, H: 1.46, h: .47, drive: 'r', ev: 1, grip: 1, tq: [[0, 360], [6100, 360], [8000, 274], [11000, 200], [15000, 146], [17000, 120]], gears: [1], final: 10.9, idle: 0, red: 15500, vmax: 50, cd: .29, eb: 12 }),
  damas: mk({ name: 'Chevrolet Damas', info: '38 ot kuchi, orqa yuritma', m: 905, ...wbs(1.856, .52), tr: .605, W: .712, F: 1.862, B: 1.609, R: .28, H: 1.916, h: .66, drive: 'r', grip: .8, cyl: 3, tq: [[600, 40], [1500, 54], [2500, 60], [3800, 58], [5000, 52], [5600, 42], [6200, 0]], gears: [3.57, 1.95, 1.36, 1, .84], final: 5.1, red: 5800, cd: .52, eb: 12, sh: .3 }),
  sport: mk({ name: 'Sport kupe', info: '310 ot kuchi, orqa yuritma', m: 1520, a: 1.38, b: 1.42, tr: .93, W: .95, F: 2.3, B: 2.1, R: .384, H: 1.25, h: .46, drive: 'r', cyl: 6, k: 43000, tq: [[600, 180], [1500, 330], [2200, 400], [4500, 400], [5600, 365], [6500, 315], [7000, 220], [7400, 0]], gears: [3.6, 2.19, 1.52, 1.16, .94, .78, .65], final: 3.55, idle: 850, red: 6800 }),
};
const torque = (P, rpm) => { if (rpm <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (rpm < P[i][0]) { const [a, b] = [P[i - 1], P[i]]; return b[1] + (a[1] - b[1]) * (b[0] - rpm) / (b[0] - a[0]); } return 0; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Car {
  constructor(world, id = 'sport') {
    this.w = world; this.assist = true; this.acc = 0; this.use(id); this.place(0, 0, 0);
  }
  use(id) { // switch model, keeping position
    const SPEC = this.S = CARS[id] ?? CARS.sport; this.id = id; this.mend();
    this.wheels = [[SPEC.tr, SPEC.a], [-SPEC.tr, SPEC.a], [SPEC.tr, -SPEC.b], [-SPEC.tr, -SPEC.b]].map(([x, z], i) => ({ x, z, front: i < 2, om: 0, rot: 0, g: 0, comp: SPEC.rest, load: 3700, slip: 0, side: 0, abs: 1, mu: 1, drive: SPEC.drive === 'a' ? .25 : (SPEC.drive === 'f') === i < 2 ? .5 : 0, kk: SPEC.k * (SPEC.drive === 'r' && SPEC.cyl === 6 ? 1 : 2 * (i < 2 ? SPEC.b : SPEC.a) / SPEC.wb) }));
    this.gear = 1; this.rpm = SPEC.idle; if (this.x != null) this.place(this.x, this.z, this.yaw);
  }
  mend() { this.harm = 0; this.dead = false; this.ht = 9; this.hd = 0; }
  /** Wear from a blow of rel m/s. Harm runs from 0 (sound) to 1 (on fire). Knocks within a third of a second count as one. */
  hurt(rel, k = 1) {
    if (this.dead) return 0; const d = clamp((rel - 2.5) * .016 * k, 0, .34); if (this.ht > .35) { this.ht = 0; this.hd = 0; } const a = Math.max(0, d - this.hd); this.hd += a; this.harm = Math.min(1, this.harm + a); return a;
  }
  place(x, z, yaw) {
    Object.assign(this, { x, z, yaw, vx: 0, vz: 0, r: 0, y: 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0, steer: 0, gear: 1, rpm: this.S.idle, shift: 0, thr: 0, brk: 0, turn: 0, held: 0, ready: true, ax: 0, ay: 0, hit: 0, reverse: false, tum: null, bumps: [], calm: 0 });
    const g = this.w.height(x, z); this.y = g; for (const w of this.wheels) { w.om = 0; w.g = g; w.comp = this.S.rest; }
  }
  get speed() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  // input: {steer:-1..1 (+ left), gas:0..1, brake:0..1, hand:bool, direct:bool}
  update(dt, inp) {
    this.acc = Math.min(this.acc + dt, 0.1); this.hit = 0; this.bumps.length = 0; this.calm -= dt; this.ht += dt; if (this.dead) inp = { steer: 0, gas: 0, brake: 0, hand: true };
    if (this.tum) { this.fly(dt); return; }
    const h = 1 / 240;
    for (const w of this.wheels) { // surface lookup once per frame
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), px = this.x + w.x * c + w.z * s, pz = this.z - w.x * s + w.z * c, W = this.w;
      let t = 0; for (const d of [-.24, 0, .24]) t += W.height(px + s * d, pz + c * d);
      w.tg = t / 3; w.road = W.onRoad(px, pz); w.grass = !w.road && W.onGrass(px, pz); w.mu = (w.road ? 1.24 : w.grass ? .72 : 1.1) * this.S.grip;
    }
    while (this.acc >= h) { this.step(h, inp); this.acc -= h; }
    let b = null; for (const q of this.bumps) if (!b || q.dv > b.dv) b = q;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), vl = this.vx * c - this.vz * s, curb = this.wheels.some(w => w.road) && this.wheels.some(w => !w.road);
    if (this.calm < 0) { // thrown off the wheels by a blow, or tripped by the kerb while sliding sideways
      const L = b ? launch(b.nx * c - b.nz * s, b.nx * s + b.nz * c, b.dv, this.r, this.S.h > .58 ? 1.25 : 1) : curb && Math.abs(vl) > 9.5 ? launch(-Math.sign(vl), 0, Math.abs(vl) * .8, this.r, this.S.h > .58 ? 1.25 : 1) : null; if (L) this.roll3(L);
    }
  }
  roll3(L) { const S = this.S; this.acc = 0; this.down = 0; this.tum = new Tumble({ W: S.W, F: S.F, B: -S.B, H: S.H, h: S.h, m: S.m, Ip: S.Ip, Iz: S.Iz, Ir: S.Ir, tr: S.tr, za: S.a, zb: -S.b }, this.w, this.x, this.z, this.yaw, this.vx, L.vy, this.vz, L.ox, L.oy, L.oz); this.tum.self = this; }
  fly(dt) { // rolling over: no wheels on the ground, no controls
    const T = this.tum, S = this.S; this.thr = 0; this.brk = 0; this.rpm += (S.idle - this.rpm) * Math.min(1, dt * 3); this.shift = 0; for (const w of this.wheels) { w.om *= 1 - dt * .5; w.rot += w.om * dt; w.slip = 0; w.load = 0; w.road = w.grass = false; }
    if (this.lift != null) { this.lift += dt / 1.1; const k = Math.min(1, this.lift), e = k * k * (3 - 2 * k); T.q.slerpQuaternions(this.q0, this.q1, e); T.p.y = this.y0 + (S.h + .02 - this.y0) * e + Math.sin(e * Math.PI) * .75; if (k >= 1) { this.lift = null; this.land(); } return; }
    if (!T.done) { T.update(dt); for (const h of T.hits) this.hit = Math.max(this.hit, h[4]); }
    this.x = T.p.x; this.z = T.p.z; this.y = T.p.y - S.h; this.vx = T.v.x; this.vz = T.v.z; this.yaw = T.yaw; this.r = 0;
    if (T.done === 'wheels') this.land(); else if (T.done) { this.vx = this.vz = 0; T.v.set(0, 0, 0); if (!this.dead && (this.down += dt) > 3) { this.lift = 0; this.q0 = T.q.clone(); this.q1 = T.q.clone().set(0, Math.sin(this.yaw / 2), 0, Math.cos(this.yaw / 2)); if (this.q1.dot(this.q0) < 0) this.q1.set(0, -this.q1.y, 0, -this.q1.w); this.y0 = T.p.y; } }
  }
  land() { const { x, z, yaw, vx, vz } = this, w = this.tum; this.tum = null; this.x = x; this.z = z; this.yaw = yaw; this.y = this.w.height(x, z); this.vy = this.vp = this.vr = this.pitch = this.roll = 0; this.r = Math.max(-1.5, Math.min(1.5, w.o.y)); this.vx = vx; this.vz = vz; this.gear = 1; this.reverse = false; this.calm = 1; const s = Math.sin(yaw), c = Math.cos(yaw), v = vx * s + vz * c; for (const q of this.wheels) { q.om = v / this.S.R; q.g = q.tg = this.y; q.comp = this.S.rest; } }
  step(dt, inp) {
    const S = this.S, R = S.R, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    const vf = this.vx * sn + this.vz * cs, vl = this.vx * cs - this.vz * sn; // forward, left
    const av = Math.abs(vf);
    /* pedals: the brake stops the car and holds it there; let go and press again to back up */
    let gas = inp.gas, brk = inp.brake;
    if (!this.reverse) {
      if (vf > .6) this.ready = false; else if (brk < .05) this.ready = true;
      if (this.ready && brk > .1 && gas < .1 && vf < .4) this.reverse = true;
    } else if (gas > .1 && vf > -.6) { this.reverse = false; this.ready = false; }
    this.held = !this.reverse && brk > .1 && Math.abs(vf) < .3 ? this.held + dt : 0; // how long it has been standing on the brake
    if (this.reverse) [gas, brk] = [brk, gas];
    this.thr += clamp(gas - this.thr, -dt * 9, dt * 5); this.brk = brk = brk < this.brk ? Math.max(brk, this.brk - dt * 14) : Math.min(brk, this.brk + dt * 9); // a foot needs a moment
    /* steering: limit follows what the front tyres can use at this speed */
    const keys = !inp.direct, max = .62, use = Math.min(max, Math.atan(S.wb * (12 - 3.4 * clamp((av - 13) / 17, 0, 1)) * S.grip / Math.max(vf * vf, 1)) + .062 - (keys ? .02 * clamp((av - 13) / 17, 0, 1) : 0)) * (1 - .3 * brk * clamp((av - 4) / 6, 0, 1)) * Math.min(1.12, .82 + .18 * (inp.sens ?? 1)), slide = av > 6 ? Math.atan2(vl, av) : 0;
    /* keys and buttons know only left, right and nothing: the hands on the wheel take a moment, longer at speed, so a tap is a small correction */
    if (keys) { const back = Math.abs(inp.steer) < .05 || inp.steer * this.turn < 0, q = (inp.sens ?? 1) * dt / (.2 + .3 * clamp(av / 30, 0, 1)) * (back ? 1.35 : 1); this.turn += clamp(inp.steer - this.turn, -q, q); } else this.turn = inp.steer;
    const ask = keys ? this.turn * (.62 + .38 * Math.abs(this.turn)) : this.turn;
    let target = ask * use + (this.assist && !this.reverse ? (Math.abs(slide) > .06 ? clamp((slide - Math.sign(slide) * .06) * .6, -.3, .3) : 0) : 0);
    target = clamp(target, -max, max);
    const rate = (keys ? 4 : 6 - 3 * clamp(av / 30, 0, 1)) * dt; this.steer += clamp(target - this.steer, -rate, rate);
    /* gearbox */
    const drv = this.wheels.reduce((t, w) => t + w.om * w.drive, 0), ratio = this.reverse ? -S.rev : S.gears[this.gear - 1], tot = ratio * S.final;
    const wr = Math.abs(drv * tot) * 9.549;
    const clutch = S.ev ? wr : Math.max(wr, S.idle + this.thr * 1500 * clamp(1 - av / 6, 0, 1));
    this.rpm += (clutch - this.rpm) * Math.min(1, dt * (this.shift > 0 ? 9 : 22));
    if (this.shift > 0) this.shift -= dt;
    else if (!this.reverse && !S.ev) {
      const road = av / R * S.gears[this.gear - 1] * S.final * 9.549, up = (2300 + this.thr * 4250) * S.red / 6800, down = (1250 + this.thr * 1750) * S.red / 6800;
      if (road > up && this.gear < S.gears.length) { this.gear++; this.shift = S.sh; }
      else if (road < down && this.gear > 1 && av / R * S.gears[this.gear - 2] * S.final * 9.549 < up * .86) { this.gear--; this.shift = .16; }
    }
    const sick = 1 - .55 * this.harm, slow = 1 - .6 * this.harm; // a damaged car pulls less and tops out lower
    let T = 0;
    if (this.shift <= 0) { T = torque(S.tq, this.rpm) * this.thr * tot * .9 * sick * ((S.vmax && av > S.vmax * slow) || (this.reverse && av > 9) ? 0 : 1); if (this.thr < .05 && av > 1.5) T -= Math.sign(drv) * (S.eb * Math.abs(tot) * clamp((this.rpm - 800) / 2500, 0, 1) + S.m * R * (S.ev ? .55 : .35) * clamp(av / 5, 0, 1)); } // off the gas the engine holds the car back
    /* wheels */
    let Fx = 0, Fy = 0, Mz = 0, Fv = 0, Mp = 0, Mr = 0; const ws = this.wheels;
    for (const w of ws) {
      w.g += (w.tg - w.g) * Math.min(1, dt * 45);
      const corner = this.y - this.pitch * w.z + this.roll * w.x; // + pitch = nose down, + roll = left side up
      const cv = this.vy - this.vp * w.z + this.vr * w.x; w.cp = clamp(S.rest - (corner - w.g), 0, .2); w.cv = cv;
    }
    for (let i = 0; i < 4; i++) {
      const w = ws[i], o = ws[i ^ 1], bump = w.cp > .15 ? (w.cp - .15) * 160000 : 0;
      const N = Math.max(0, w.kk * w.cp + bump * S.q - S.c * w.cv * (w.cp > 0 ? 1 : 0) + (w.cp - o.cp) * S.arb); w.load = N; w.comp = w.cp;
      const d = w.front ? this.steer : 0, sd = Math.sin(d), cd = Math.cos(d);
      const cvf = vf - this.r * w.x, cvl = vl + this.r * w.z; // yaw rate + = turn left
      const wf = cvf * cd + cvl * sd, wl = -cvf * sd + cvl * cd;
      const den = Math.max(Math.abs(wf), 2.2), mu = w.mu * (1.06 - N / S.q / 90000);
      let sr = (w.om * R - wf) / den; const ta = -wl / Math.max(Math.abs(wf), 1.6);
      /* driver aids */
      let drive = T * w.drive; if (w.drive && this.assist && Math.sign(drive) * sr > .11) drive *= clamp(1 - (Math.abs(sr) - .11) * 9, .06, 1);
      if (this.assist && !inp.hand && av > 4) drive *= clamp(1.3 - Math.abs(slide) * 3.2, .1, 1);
      const bq = S.q * R / .384; let bt = brk * (w.front ? 2350 : 1350 * clamp(N / (S.m * G * S.a / S.wb / 2), .25, 1)) * bq; /* the rear brakes ease off as weight leaves them */ if (this.assist || true) { if (sr * Math.sign(wf) < -.13 && av > 2.5) w.abs = Math.max(.12, w.abs - dt * 26); else w.abs = Math.min(1, w.abs + dt * 9); } bt *= w.abs;
      if (inp.hand && !w.front) { bt += 2600 * bq; drive = 0; }
      const X = sr / .105, Y = ta / .082, q = Math.hypot(X, Y) || 1e-6, f = Math.sin(1.42 * Math.atan(1.25 * q)) / Math.sin(Math.min(1.42 * Math.PI / 2, Math.PI / 2)), F = mu * N * f;
      const fx = F * X / q, fy = F * Y / q;
      w.slip = Math.max(0, q - 1.15) * Math.min(1, Math.hypot(w.om * R - wf, wl) / 3); w.side = ta;
      /* wheel spin, implicit in the tyre term so it stays stable at 240 Hz */
      const I0 = 1.35 * (R / .384) ** 2, I = w.drive ? I0 + (S.ev ? .02 : .16 * S.m / 1520) * tot * tot * .44 * w.drive : I0, stiff = mu * N * 1.8 / .105 / den * R * R / (1 + q * q * .6);
      const roll = (w.grass ? 95 : 18) * S.q * R * clamp(wf, -1, 1);
      w.om += dt * (drive - fx * R - roll) / I / (1 + dt * stiff / I);
      const bd = bt / I * dt; if (Math.abs(w.om) <= bd + (bt > 0 ? stiff / I * dt * Math.abs(w.om) * 0 : 0)) w.om = bt > 0 ? 0 : w.om; else w.om -= Math.sign(w.om) * bd;
      w.rot += w.om * dt;
      const bx = fx * cd - fy * sd, bl = fx * sd + fy * cd;
      Fx += bx; Fy += bl; Mz += bl * w.z - bx * w.x; Fv += N; Mp += N * w.z; Mr += N * w.x;
    }
    /* stability control: a gentle yaw correction towards what the steering asks for */
    if (this.assist && !inp.hand && av > 4) { const want = clamp(vf * Math.tan(this.steer) / (S.wb + .0032 * vf * vf), -11.4 * S.grip / av, 11.4 * S.grip / av), ki = S.Iz / 1950; Mz += clamp((want - this.r) * 11000, -8500, 8500) * ki; }
    /* body */
    const v = Math.hypot(this.vx, this.vz), drag = S.cd * v * sick / slow ** 3 + (v > .05 ? 6 : 0), grass = ws.reduce((s, w) => s + (w.grass ? 1 : 0), 0) * 90 * S.q;
    Fx -= vf * drag + clamp(vf, -1, 1) * grass; Fy -= vl * (drag * 1.6);
    let axb = Fx / S.m, ayb = Fy / S.m;
    this.ax += (axb - this.ax) * dt * 12; this.ay += (ayb - this.ay) * dt * 12;
    this.vx += (axb * sn + ayb * cs) * dt; this.vz += (axb * cs - ayb * sn) * dt; this.r += Mz / S.Iz * dt;
    if (v < 1.2 && gas < .05) { const k = Math.max(0, 1 - dt * (brk > .05 || inp.hand ? 14 : 2.5)); this.vx *= k; this.vz *= k; this.r *= Math.max(0, 1 - dt * 14); }
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.r * dt;
    this.vy += (Fv / S.m - G) * dt; this.y += this.vy * dt;
    this.vp += (-Mp - Fx * S.h) / S.Ip * dt; this.vr += (Mr + Fy * S.h) / S.Ir * dt; // squat under power, lean out of corners
    this.vp *= 1 - dt * 1.2; this.vr *= 1 - dt * 2.5;
    this.pitch = clamp(this.pitch + this.vp * dt, -.12, .12); this.roll = clamp(this.roll + this.vr * dt, -.14, .14);
    this.collide(dt);
  }
  collide() {
    const S = this.S, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), r = S.W + .02, dz = S.a - S.wb / 2, f = S.F + dz - r, b = -S.B + dz + r;
    for (let i = 0; i < 4; i++) {
      const o = b + (f - b) * i / 3, cx = this.x + sn * o, cz = this.z + cs * o;
      const walls = this.w.walls.at(cx, cz), posts = this.w.posts.at(cx, cz), park = this.w.parked?.at(cx, cz);
      if (walls) for (const s of walls) {
        const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((cx - s[0]) * dx + (cz - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), nx = cx - s[0] - dx * t, nz = cz - s[1] - dz * t, d = Math.hypot(nx, nz);
        if (d < r && d > 1e-4) this.push(nx / d, nz / d, r - d, cx - nx / d * r, cz - nz / d * r);
      }
      if (posts) for (const p of posts) { const nx = cx - p[0], nz = cz - p[1], d = Math.hypot(nx, nz); if (d < r + p[2] && d > 1e-4) this.push(nx / d, nz / d, r + p[2] - d, cx - nx / d * r, cz - nz / d * r, undefined, 1); }
      for (const l of [this.w.movers, park]) if (l) for (const m of l) {
        if (m.gone) continue; const far = 3 + (m.hl ?? 2.24); if (Math.abs(m.x - cx) > far || Math.abs(m.z - cz) > far) continue; const ms = Math.sin(m.yaw), mc = Math.cos(m.yaw), hw = m.hw ?? .84, hl = (m.hl ?? 2.24) - hw;
        for (let st = hl / Math.max(1, Math.ceil(hl / 2)), q = -hl; q <= hl + .01; q += st) { const nx = cx - m.x - ms * q, nz = cz - m.z - mc * q, d = Math.hypot(nx, nz), R2 = r + hw; if (d < R2 && d > 1e-4) this.push(nx / d, nz / d, R2 - d, cx - nx / d * r, cz - nz / d * r, m); }
      }
    }
  }
  push(nx, nz, depth, px, pz, m, post) {
    const S = this.S, im = m ? 1 / (m.mass ?? 1150) : 0, ux = m ? m.vx : 0, uz = m ? m.vz : 0; this.x += nx * depth; this.z += nz * depth;
    const rx = px - this.x, rz = pz - this.z, vx = this.vx + this.r * rz - ux, vz = this.vz - this.r * rx - uz, vn = vx * nx + vz * nz; if (vn >= 0) return;
    const cn = rz * nx - rx * nz, j = -(1 + .12) * vn / (1 / S.m + im + cn * cn / S.Iz); let ix = nx * j, iz = nz * j;
    const tx = -nz, tz = nx, vt = vx * tx + vz * tz, ct = rz * tx - rx * tz, jt = clamp(-vt / (1 / S.m + im + ct * ct / S.Iz), -.35 * j, .35 * j); ix += tx * jt; iz += tz * jt;
    this.vx += ix / S.m; this.vz += iz / S.m; this.r = clamp(this.r + (rz * ix - rx * iz) / S.Iz, -4, 4); this.hit = Math.max(this.hit, -vn); if (-vn > 1.5) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.bumps.push({ nx, nz, px, pz, dv: j / S.m, rel: -vn, m, post, l: [rx * c - rz * s, .55, rx * s + rz * c], n: [nx * c - nz * s, 0, nx * s + nz * c] }); }
    if (m) { m.vx -= ix * im; m.vz -= iz * im; const ax = px - m.x, az = pz - m.z; m.spin = clamp((m.spin || 0) - (az * ix - ax * iz) / (m.I ?? 2100), -3, 3); if (-vn > .6 || m.still) m.stun = 5; m.onHit?.(m); if (-vn > 2) this.w.blow?.(m, -nx, -nz, j * im, px, pz, -vn); }
  }
}
