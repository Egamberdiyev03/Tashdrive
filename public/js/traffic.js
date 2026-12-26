// Ambient traffic: road cars that follow the mapped road graph, keep their distance and stop at red lights.
import * as THREE from 'three';
import { pick, colour, MASS } from './carmodel.js';
import { clean } from './crash.js';

const ALL = 44, GUESTS = 8; // the same number of cars on every device, so that index i is the same car for friends
export class Traffic {
  constructor(scene, world, n, fleet, glow) {
    this.w = world; this.n = n; this.cars = []; this.friends = []; this.also = []; this.lead = null; this.F = fleet;
    // lamp glare at night: two white dots in front, two red behind
    const g = new THREE.BufferGeometry(); this.gp = new Float32Array((ALL + GUESTS) * 12); this.gc = new Float32Array((ALL + GUESTS) * 12); g.setAttribute('position', new THREE.BufferAttribute(this.gp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.gc, 3));
    this.gl = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, size: 1.15, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.gl.frustumCulled = false; scene.add(this.gl);
    this.E = new Map(); this.out = new Map(); this.main = []; this.px = 1e9;
    for (let i = 0; i < ALL; i++) { const id = pick((i * .381966 + .1) % 1), J = fleet.m[id].J; this.cars.push({ i, id, c: colour(id, (i * .618) % 1), J, mass: MASS[id], hw: J.W - .02, hl: (J.F - J.B) / 2, x: 0, y: 0, z: 1e5, yaw: 0, v: 0, vx: 0, vz: 0, stun: 0, on: false, wait: 0, rot: 0, st: 0 }); }
    this.guests([]);
  }
  guests(l) { this.friends = l; this.w.movers = [...this.cars, ...l]; }
  pack(x, z) { const o = []; for (const c of this.cars) if (c.on && Math.abs(c.x - x) < 320 && Math.abs(c.z - z) < 320) o.push(c.i, Math.round((c.x - x) * 10), Math.round((c.z - z) * 10), Math.round(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)) * 100), Math.round(c.v * 10) * 2 + (c.br ? 1 : 0)); return o; }
  follow(f, dt) { // show the leading friend's traffic instead of our own
    if (this.seen !== f.T) { this.seen = f.T; const q = f.q, [X, Z] = f.s; for (const c of this.cars) c.g = null; for (let i = 0; i + 4 < q.length; i += 5) { const c = this.cars[q[i]]; if (c) c.g = [X + q[i + 1] / 10, Z + q[i + 2] / 10, q[i + 3] / 100, (q[i + 4] >> 1) / 10, q[i + 4] & 1]; } }
    const age = Math.min(.6, Math.max(0, (performance.now() - f.at) / 1000));
    for (const c of this.cars) {
      const g = c.g; if (!g) { c.on = false; c.z = 1e5; c.stun = 0; continue; }
      if (c.on && c.stun > 0) { c.own = (c.own || 0) + dt; if (c.own < .7) { this.slide(c, dt); continue; } } c.stun = 0; c.own = 0; // our own bump shows at once, then the leader's view wins
      const tx = g[0] + Math.sin(g[2]) * g[3] * age, tz = g[1] + Math.cos(g[2]) * g[3] * age, far = !c.on || Math.hypot(tx - c.x, tz - c.z) > 9, k = far ? 1 : 1 - Math.exp(-dt * 8), dy = Math.atan2(Math.sin(g[2] - c.yaw), Math.cos(g[2] - c.yaw)); c.on = true; c.v = g[3]; c.br = g[4];
      c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v; if (!far) { c.x += c.vx * dt; c.z += c.vz * dt; } c.x += (tx - c.x) * k; c.z += (tz - c.z) * k; c.yaw += dy * k; c.rot += c.v * dt / c.J.r; c.st += (Math.max(-.5, Math.min(.5, dy * 2)) - c.st) * Math.min(1, dt * 6); c.wait = 0;
    }
  }
  adopt(c) { // the friend drove off: keep their cars going, each on the lane it is already in
    const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw); let best = 3, e = null, s = 0, r = 0;
    for (const E of this.E.values()) for (const f of E) {
      if (Math.hypot(f.m[0] - c.x, f.m[1] - c.z) > f.L + 9) continue;
      for (let i = 1; i < f.q.length; i++) {
        const a = f.q[i - 1], b = f.q[i], l = f.d[i] - f.d[i - 1]; if (l < .01) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; if (dx * sn + dz * cs < .7) continue;
        const t = Math.max(0, Math.min(l, (c.x - a[0]) * dx + (c.z - a[1]) * dz)), x = c.x - a[0] - dx * t, z = c.z - a[1] - dz * t; if (Math.abs(x) > 20 || Math.abs(z) > 20) continue;
        for (let k = 0; k < 4; k++) { const q = (k + .5) / 4, o = this.lane(f, q), d = Math.hypot(x + dz * o, z - dx * o); if (d < best) { best = d; e = f; s = f.d[i - 1] + t; r = q; } }
      }
    }
    if (e) Object.assign(c, { e, s, r, nx: null, stun: 0, wait: 0, max: (e.c === 'p' ? 14 : 11) + Math.random() * 5 }); else { c.on = false; c.z = 1e5; c.stun = 0; }
  }
  slide(c, dt) { c.x += c.vx * dt; c.z += c.vz * dt; const k = Math.exp(-dt * 3); c.vx *= k; c.vz *= k; c.yaw += (c.spin || 0) * dt; c.spin = (c.spin || 0) * k; c.v = 0; c.br = 1; }
  shove(c) { // a friend's car ran into one of ours
    for (const f of this.friends) {
      const dx = c.x - f.x, dz = c.z - f.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue; const s = Math.sin(f.yaw), k = Math.cos(f.yaw), a = dx * s + dz * k, l = dx * k - dz * s, da = f.hl + c.hl - Math.abs(a), dl = f.hw + c.hw - Math.abs(l); if (da <= 0 || dl <= 0) continue;
      const side = dl < da, n = Math.sign(side ? l : a) || 1, nx = side ? k * n : s * n, nz = side ? -s * n : k * n, d = side ? dl : da, u = Math.max(0, (f.vx - c.vx) * nx + (f.vz - c.vz) * nz); c.x += nx * d; c.z += nz * d; if (u > .5) { c.vx += nx * u; c.vz += nz * u; c.spin = (side ? a : -l) * .12 * u / 4; c.stun = 4; }
    }
  }
  add(t) { // roads of a freshly loaded tile join the graph; the map says which directions never dead-end
    const E = []; for (const r of t.roads) {
      if (!r.live) continue; const add = (q, a, b) => { const d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const e = { q, d, L: d.at(-1), a, b, w: r.w, o: r.o, c: r.c, m: q[q.length >> 1] }; if (e.L < .1) return; E.push(e); (this.out.get(a) ?? this.out.set(a, []).get(a)).push(e); };
      if (r.live & 1) add(r.p, r.a, r.b); if (r.live & 2) add([...r.p].reverse(), r.b, r.a);
    }
    this.E.set(t.key, E); this.px = 1e9;
  }
  remove(t) { const E = new Set(this.E.get(t.key)); for (const e of E) { const l = this.out.get(e.a)?.filter(f => !E.has(f)); l?.length ? this.out.set(e.a, l) : this.out.delete(e.a); } for (const c of this.cars) if (c.on && (E.has(c.e) || E.has(c.nx))) { c.on = false; c.z = 1e5; } this.E.delete(t.key); this.px = 1e9; }
  roam(P) { if (Math.hypot(P.x - this.px, P.z - this.pz) < 50) return; this.px = P.x; this.pz = P.z; this.main = []; for (const E of this.E.values()) for (const e of E) if (e.L > 12 && e.w > 7.4 && Math.hypot(e.m[0] - P.x, e.m[1] - P.z) < 320 + e.L / 2) this.main.push(e); }
  at(e, s, o) { const d = e.d; let i = 1; while (i < d.length - 1 && d[i] < s) i++; const a = e.q[i - 1], b = e.q[i], l = d[i] - d[i - 1] || 1, t = (s - d[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [a[0] + dx * l * t - dz * o, a[1] + dz * l * t + dx * o, dx, dz]; }
  lane(e, r) { if (e.o) { const n = Math.max(1, Math.round((e.w - .8) / 3.6)); return ((Math.floor(r * n) + .5) / n - .5) * (e.w - .8); } const n = Math.max(1, Math.round((e.w / 2 - .4) / 3.6)); return (Math.floor(r * n) + .5) / n * (e.w / 2 - .4); }
  next(e) {
    const l = (this.out.get(e.b) ?? []).filter(f => f.b !== e.a || f.L > 60 && f.o); if (!l.length) return null; const p = this.at(e, e.L, 0); let best = null, bs = -9;
    for (const f of l) { const q = this.at(f, 0, 0), dot = p[2] * q[2] + p[3] * q[3]; if (dot < -.35) continue; const s = dot + Math.random() * 1.3 + (f.w > 8 ? .5 : 0) - (f.L < 6 ? .1 : 0); if (s > bs) { bs = s; best = f; } } return best;
  }
  spawn(c, P, first) {
    if (!this.main.length) return;
    for (let k = 0; k < 12; k++) {
      const e = this.main[Math.random() * this.main.length | 0], s = Math.random() * e.L, r = Math.random(), p = this.at(e, s, this.lane(e, r)), d = Math.hypot(p[0] - P.x, p[1] - P.z);
      if (d > 300 || d < (first ? 28 : 130)) continue;
      if (this.friends.some(o => Math.hypot(o.x - p[0], o.z - p[1]) < 45)) continue;
      if (this.cars.some(o => o !== c && o.on && Math.hypot(o.x - p[0], o.z - p[1]) < 11)) continue;
      clean(c); Object.assign(c, { on: true, e, s, r, x: p[0], z: p[1], yaw: Math.atan2(p[2], p[3]), v: 8, nx: null, stun: 0, wait: 0, max: (e.c === 'p' ? 14 : 11) + Math.random() * 5 }); return;
    }
  }
  update(dt, P, first) {
    this.roam(P); if (this.lead) { this.led = 1; this.follow(this.lead, dt); return; } if (this.led) { this.led = 0; for (const c of this.cars) if (c.on) this.adopt(c); }
    for (const c of this.cars) {
      if (c.i >= this.n && !c.on) continue; if (c.on && this.friends.length) this.shove(c);
      if (!c.on || Math.hypot(c.x - P.x, c.z - P.z) > 340 || (c.wait > 25 || c.rest > 20) && Math.hypot(c.x - P.x, c.z - P.z) > 60) { c.on = false; c.z = 1e5; if (c.i < this.n) this.spawn(c, P, first); if (!c.on) continue; }
      if (c.tum) { c.br = 0; continue; }
      let want = c.max; const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      if (c.stun > 0) { c.stun -= dt; this.slide(c, dt); continue; }
      // obstacles in the lane ahead
      const look = 7 + c.v * 1.5; for (const o of [P, ...this.also, ...this.w.folk ?? [], ...this.friends, ...this.cars]) { if (o === c || o.on === false) continue; const dx = o.x - c.x, dz = o.z - c.z, f = dx * sn + dz * cs; if (f < 0 || f > look + 3) continue; const l = Math.abs(dx * cs - dz * sn); if (l < 1.9 + f * .02) want = Math.min(want, Math.max(0, (f - 6.6) * .75)); }
      for (const g of this.w.signals) { const dx = g.x - c.x, dz = g.z - c.z; if (g.hx * sn + g.hz * cs < .8 || Math.abs(dx) > 40 || Math.abs(dz) > 40) continue; const f = dx * sn + dz * cs, l = dx * cs - dz * sn; if (f > 3 && f < 34 && l < 2 && l > -15 && this.w.stop(g.g)) want = Math.min(want, Math.max(0, (f - 7) * .6)); }
      // advance along the route and steer towards a point ahead
      c.s += c.v * dt; c.nx ??= this.next(c.e);
      const ahead = 3.5 + c.v * .55; let t;
      if (c.s + ahead < c.e.L || !c.nx) { if (!c.nx) want = Math.min(want, Math.max(0, (c.e.L - c.s - 4) * .5)); t = this.at(c.e, Math.min(c.s + ahead, c.e.L), this.lane(c.e, c.r)); }
      else t = this.at(c.nx, Math.min(c.nx.L, c.s + ahead - c.e.L), this.lane(c.nx, c.r));
      if (!c.nx && c.s > c.e.L - 6 && c.v < 1) c.wait += dt * 4;
      if (c.s >= c.e.L && c.nx) { c.s -= c.e.L; c.e = c.nx; c.nx = null; }
      const ty = Math.atan2(t[0] - c.x, t[1] - c.z), dy = Math.atan2(Math.sin(ty - c.yaw), Math.cos(ty - c.yaw)); want = Math.min(want, 13.5 / (1 + Math.abs(dy) * 3.2) + 1.2);
      c.v += Math.max(-7 * dt, Math.min(2.4 * dt, want - c.v)); if (c.v < .05) c.v = 0; c.br = want < c.v - .6 || c.v < .3; c.wait = c.v < .3 ? c.wait + dt : 0;
      const k = 2 * Math.sin(dy) / ahead; c.yaw += Math.max(-.32, Math.min(.32, k)) * c.v * dt; c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v; c.x += c.vx * dt; c.z += c.vz * dt;
      c.rot += c.v * dt / c.J.r; c.st += (Math.max(-.5, Math.min(.5, k * c.J.wb)) - c.st) * Math.min(1, dt * 8);
    }
  }
  draw() {
    const on = this.w.night.value > .2, p = this.gp, q = this.gc, C = this.F.cam; this.gl.visible = on; q.fill(0);
    const R = this.F.reach; for (const c of [...this.cars, ...this.friends]) {
      if (!c.on) continue; if (c.friend) { c.i = ALL + c.slot; this.F.reach = Math.max(R, 420); } if (this.F.m[c.id]) this.F.add(c.id, c.x, c.friend ? c.y : 0, c.z, c.yaw, c.c, c.br ? 1 : 0, c.rot, c.st, c.dent, c.pose); this.F.reach = R; if (!on || c.tum || c.friend && !c.lights) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), J = c.J, dx = C.x - c.x, dz = C.z - c.z, D = Math.hypot(dx, dz) || 1, f = (dx * s + dz * k) / D, near = Math.max(0, Math.min(1, (D - 5) / 14));
      for (let i = 0; i < 4; i++) { const w = (i % 2 ? 1 : -1) * J.W * .7, l = i < 2 ? J.F + .05 : J.B - .05, o = (c.i * 4 + i) * 3, a = i < 2 ? Math.max(0, f) ** 2 * .6 * near : Math.max(0, -f) * (c.br ? .5 : .2) * near; p[o] = c.x + k * w + s * l; p[o + 1] = i < 2 ? .7 : .88; p[o + 2] = c.z - s * w + k * l; q[o] = a; q[o + 1] = a * (i < 2 ? .9 : .06); q[o + 2] = a * (i < 2 ? .74 : .04); }
    }
    if (on) this.gl.geometry.attributes.position.needsUpdate = this.gl.geometry.attributes.color.needsUpdate = true;
  }
}
