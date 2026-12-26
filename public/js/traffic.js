// Ambient traffic: road cars that follow the mapped road graph, keep their distance and stop at red lights.
import * as THREE from 'three';
import { pick, colour, MASS } from './carmodel.js';
import { clean } from './crash.js';
import { lamp } from './transit.js';
import { Buses, BUSJ } from './buses.js';

const CARS = 44, BUS = 6, CITY = 8, ALL = CARS + BUS + CITY, GUESTS = 8, BOTS = 6; // the same number of cars on every device, so that index i is the same car for friends
const PM = new THREE.Matrix4();
function pool() { // two soft cones on the ground, brightest a few metres ahead
  const c = document.createElement('canvas'), w = c.width = 64, h = c.height = 128, g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = y / h, u = (x / w - .5) * 2, wide = .3 + .62 * Math.sqrt(f), a = Math.exp(-(((Math.abs(u) - .2 * (1 - f)) / wide) ** 2) * 2.6) * Math.min(1, f * 7) * Math.max(0, 1 - f) ** 1.5 * Math.min(1, (1 - Math.abs(u)) * 5), v = 165 * a; d.data.set([v, v, v, 255], (y * w + x) * 4); }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Traffic {
  constructor(scene, world, n, fleet, glow) {
    this.w = world; this.town = n < 25 ? 5 : n < 40 ? 6 : CITY; this.n = Math.max(0, n - this.town); // buses take the place of cars
    this.cars = []; this.friends = []; this.bots = []; this.first = ALL + GUESTS; this.thin = 0; this.also = []; this.lead = null; this.F = fleet;
    // lamp glare at night: two white dots in front, two red behind
    const g = new THREE.BufferGeometry(); this.gp = new Float32Array((ALL + GUESTS + BOTS) * 12); this.gc = new Float32Array((ALL + GUESTS + BOTS) * 12); g.setAttribute('position', new THREE.BufferAttribute(this.gp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.gc, 3));
    this.gl = new THREE.Points(g, new THREE.PointsMaterial({ map: glow, size: 1.15, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.gl.frustumCulled = false; scene.add(this.gl);
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pool(), color: '#ffe6bd', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), 60); this.pools.frustumCulled = false; this.pools.renderOrder = 2; this.pools.count = 0; scene.add(this.pools); // light of other cars' headlamps on the road
    this.E = new Map(); this.out = new Map(); this.main = []; this.px = 1e9;
    for (let i = 0; i < CARS; i++) { const id = pick((i * .381966 + .1) % 1), J = fleet.m[id].J; this.cars.push({ i, id, c: colour(id, (i * .618) % 1), J, mass: MASS[id], hw: J.W - .02, hl: (J.F - J.B) / 2, x: 0, y: 0, z: 1e5, yaw: 0, v: 0, vx: 0, vz: 0, stun: 0, on: false, wait: 0, rot: 0, st: 0 }); }
    for (let i = CARS; i < ALL; i++) this.cars.push({ i, id: 'bus', bus: 1, kind: 0, c: [1, 1, 1], J: BUSJ, mass: 11500, I: 160000, hw: BUSJ.W, hl: BUSJ.F, x: 0, y: 0, z: 1e5, yaw: 0, v: 0, vx: 0, vz: 0, stun: 0, on: false, wait: 0, rot: 0, st: 0 });
    for (let i = CARS + BUS; i < ALL; i++) this.cars.push({ i, id: 'bus', city: 1, kind: i % 2 ? 0 : 1, c: [1, 1, 1], J: BUSJ, mass: 11500, I: 160000, hw: BUSJ.W, hl: BUSJ.F, x: 0, y: 0, z: 1e5, yaw: 0, v: 0, vx: 0, vz: 0, stun: 0, on: false, wait: 0, rot: 0, st: 0 }); // ordinary routes on the big streets
    this.buses = new Buses(scene, world.night); this.guests([]);
  }
  guests(l) { this.friends = l; this.w.movers = [...this.cars, ...l, ...this.bots]; }
  racers(l) { this.bots = l; this.guests(this.friends); }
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
    for (const E of c.bus ? [this.w.busway] : this.E.values()) for (const f of E) {
      if (Math.hypot(f.m[0] - c.x, f.m[1] - c.z) > f.L + 9 || f.dir && !c.bus) continue;
      for (let i = 1; i < f.q.length; i++) {
        const a = f.q[i - 1], b = f.q[i], l = f.d[i] - f.d[i - 1]; if (l < .01) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; if (dx * sn + dz * cs < .7) continue;
        const t = Math.max(0, Math.min(l, (c.x - a[0]) * dx + (c.z - a[1]) * dz)), x = c.x - a[0] - dx * t, z = c.z - a[1] - dz * t; if (Math.abs(x) > 20 || Math.abs(z) > 20) continue;
        for (let k = 0; k < 4; k++) { const q = (k + .5) / 4, o = this.lane(f, q), d = Math.hypot(x + dz * o, z - dx * o); if (d < best) { best = d; e = f; s = f.d[i - 1] + t; r = q; } }
      }
    }
    if (e) Object.assign(c, { e, s, r, nx: null, stun: 0, wait: 0, max: c.city ? 11.5 : (e.c === 'p' ? 14 : 11) + Math.random() * 5, halt: 0 }); else { c.on = false; c.z = 1e5; c.stun = 0; }
  }
  slide(c, dt) { c.x += c.vx * dt; c.z += c.vz * dt; const k = Math.exp(-dt * 3); c.vx *= k; c.vz *= k; c.yaw += (c.spin || 0) * dt; c.spin = (c.spin || 0) * k; c.v = 0; c.br = 1; }
  pass(c, P, sn, cs) { // someone slow or parked ahead: take the lane beside it if that is free
    c.chg = 1.2; const e = c.e, n = e.o ? Math.max(1, Math.round((e.w - .8) / 3.6)) : Math.max(1, Math.round((e.w / 2 - .4) / 3.6)); if (n < 2 || c.s > e.L - 14 || c.s < 6) return; const i = Math.min(n - 1, Math.floor(c.r * n)), o0 = this.lane(e, c.r);
    for (const j of [i + 1, i - 1]) { if (j < 0 || j >= n) continue; const r = (j + .5) / n, sh = this.lane(e, r) - o0; if (this.free(c, P, sn, cs, sh)) { c.r = r; return; } }
  }
  free(c, P, sn, cs, sh) { // nobody beside or close behind in the strip sh metres to the right
    return ![P, ...this.also, ...this.friends, ...this.bots, ...this.cars].some(q => { if (q === c || q.on === false) return false; const dx = q.x - c.x, dz = q.z - c.z, f = dx * sn + dz * cs, l = c.hl + (q.hl ?? 2.3); return f > -l - 4.4 && f < l + 21 && Math.abs(dz * sn - dx * cs - sh) < 2.1; });
  }
  shove(c) { // a friend's car ran into one of ours
    for (const f of [...this.friends, ...this.bots]) {
      if (f.on === false || f.tum) continue; const dx = c.x - f.x, dz = c.z - f.z; if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue; const s = Math.sin(f.yaw), k = Math.cos(f.yaw), a = dx * s + dz * k, l = dx * k - dz * s, da = f.hl + c.hl - Math.abs(a), dl = f.hw + c.hw - Math.abs(l); if (da <= 0 || dl <= 0) continue;
      const side = dl < da, n = Math.sign(side ? l : a) || 1, nx = side ? k * n : s * n, nz = side ? -s * n : k * n, d = side ? dl : da, u = Math.max(0, (f.vx - c.vx) * nx + (f.vz - c.vz) * nz); c.x += nx * d; c.z += nz * d; if (u > .5) { c.vx += nx * u; c.vz += nz * u; c.spin = (side ? a : -l) * .12 * u / 4; c.stun = 4; if (f.bot) f.v *= .7; }
    }
  }
  add(t) { // roads of a freshly loaded tile join the graph; the map says which directions never dead-end
    const E = []; for (const r of t.roads) {
      if (!r.live) continue; const add = (q, a, b) => { const d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const e = { q, d, L: d.at(-1), a, b, w: r.w, o: r.o, c: r.c, n: r.n, m: q[q.length >> 1] }; if (e.L < .1) return; E.push(e); (this.out.get(a) ?? this.out.set(a, []).get(a)).push(e); };
      if (r.live & 1) add(r.p, r.a, r.b); if (r.live & 2) add([...r.p].reverse(), r.b, r.a);
    }
    for (const p of t.stops ?? []) { let b = 13, B = null, S = 0; for (const e of E) { if (e.L < 40 || e.w < 6.9) continue; for (let i = 1; i < e.q.length; i++) { const a = e.q[i - 1], c = e.q[i], l = e.d[i] - e.d[i - 1]; if (l < .1) continue; const dx = (c[0] - a[0]) / l, dz = (c[1] - a[1]) / l, x = p[0] - a[0], z = p[2] - a[1], u = x * dx + z * dz, o = z * dx - x * dz; if (u >= 0 && u <= l && o > 0 && o < b) { b = o; B = e; S = e.d[i - 1] + u; } } } if (B && S > 16 && S < B.L - 9) (B.stops ??= []).push(S); } // bus stops standing to the right of a street
    for (const e of E) e.stops?.sort((a, b) => a - b); this.E.set(t.key, E); this.px = 1e9;
  }
  remove(t) { const E = new Set(this.E.get(t.key)); for (const e of E) { const l = this.out.get(e.a)?.filter(f => !E.has(f)); l?.length ? this.out.set(e.a, l) : this.out.delete(e.a); } for (const c of this.cars) if (c.n2 && E.has(c.n2.e)) c.n2 = null; for (const c of this.cars) if (c.on && (E.has(c.e) || E.has(c.nx))) { c.on = false; c.z = 1e5; } this.E.delete(t.key); this.px = 1e9; }
  roam(P) { if (Math.hypot(P.x - this.px, P.z - this.pz) < 50) return; this.px = P.x; this.pz = P.z; this.main = []; for (const E of this.E.values()) for (const e of E) if (e.L > 12 && e.w > 7.4 && Math.hypot(e.m[0] - P.x, e.m[1] - P.z) < 320 + e.L / 2) this.main.push(e); }
  at(e, s, o) { const d = e.d; let i = 1; while (i < d.length - 1 && d[i] < s) i++; const a = e.q[i - 1], b = e.q[i], l = d[i] - d[i - 1] || 1, t = (s - d[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [a[0] + dx * l * t - dz * o, a[1] + dz * l * t + dx * o, dx, dz]; }
  lane(e, r) { if (e.off) return e.off; if (e.o) { const n = Math.max(1, Math.round((e.w - .8) / 3.6)); return ((Math.floor(r * n) + .5) / n - .5) * (e.w - .8); } const n = Math.max(1, Math.round((e.w / 2 - .4) / 3.6)); return (Math.floor(r * n) + .5) / n * (e.w / 2 - .4); }
  next(e, city) {
    let l = (this.out.get(e.b) ?? []).filter(f => f.b !== e.a || f.L > 60 && f.o); if (city) { const p = this.at(e, e.L, 0), m = l.filter(f => { const q = this.at(f, 0, 0); return f.w > 6.9 && p[2] * q[2] + p[3] * q[3] > (f.w > 8 ? .1 : .5); }); if (m.length) l = m; } if (!l.length) return null; const p = this.at(e, e.L, 0); let best = null, bs = -9;
    const on = l.map(f => { const q = this.at(f, 0, 0); return p[2] * q[2] + p[3] * q[3]; }); if (e.o && on.some(d => d > .93)) { const m = l.filter((f, i) => on[i] > .93 || f.L > 9 || f.n !== e.n); if (m.length) l = m; } // the short links for turning back through the median only tie a knot of cars
    for (const f of l) { const q = this.at(f, 0, 0), dot = p[2] * q[2] + p[3] * q[3]; if (dot < -.35) continue; const s = dot + Math.random() * 1.3 + (f.w > 8 ? .5 : 0) - (f.L < 6 ? .1 : 0); if (s > bs) { bs = s; best = f; } } return best;
  }
  may(c) { return c.bus || (c.city ? !this.thin && c.i < CARS + BUS + this.town : c.i < (this.thin ? Math.min(this.thin, this.n) : this.n)); }
  spawn(c, P, first) {
    if (c.bus) { // only where the busway passes near the player
      const e = this.w.busway[Math.random() * 2 | 0]; if ((c.try = (c.try || 0) - 1) > 0) return; c.try = first ? 0 : 20;
      for (let k = 0; k < 9; k++) { const s = 15 + Math.random() * (e.L - 60), p = this.at(e, s, e.off), d = Math.hypot(p[0] - P.x, p[1] - P.z); if (k === 0 && !e.q.some(q => Math.hypot(q[0] - P.x, q[1] - P.z) < 420)) return; let u = s, best = d; if (d > 300) { for (let i = 0; i < 40; i++) { const v = 15 + Math.random() * (e.L - 60), q = this.at(e, v, e.off), D = Math.hypot(q[0] - P.x, q[1] - P.z); if (D < 310 && D > (first ? 30 : 150)) { u = v; best = D; break; } } } if (best > 310 || best < (first ? 30 : 150)) continue;
        const q = this.at(e, u, e.off); if (!this.w.tiles.get(Math.floor(q[0] / 500) + '_' + Math.floor(-q[1] / 500))?.ready || this.friends.some(o => Math.hypot(o.x - q[0], o.z - q[1]) < 45) || this.cars.some(o => o !== c && o.on && Math.hypot(o.x - q[0], o.z - q[1]) < (o.bus ? 45 : 11))) continue;
        Object.assign(c, { on: true, e, s: u, r: 0, x: q[0], z: q[1], yaw: Math.atan2(q[2], q[3]), v: 8, nx: null, stun: 0, wait: 0, max: 12.5, halt: 0 }); return; }
      return;
    }
    if (!this.main.length) return;
    for (let k = 0; k < 12; k++) {
      const e = this.main[Math.random() * this.main.length | 0]; if (c.city && !(e.w > 8 && e.L > 45)) continue; const s = c.city ? 14 + Math.random() * (e.L - 30) : Math.random() * e.L, r = c.city ? .99 : Math.random(), p = this.at(e, s, this.lane(e, r)), d = Math.hypot(p[0] - P.x, p[1] - P.z);
      if (d > 300 || d < (first ? 28 : 130)) continue;
      if (this.friends.some(o => Math.hypot(o.x - p[0], o.z - p[1]) < 45)) continue;
      if (this.cars.some(o => o !== c && o.on && Math.hypot(o.x - p[0], o.z - p[1]) < (c.city ? o.city ? 90 : 16 : o.city ? 16 : 11))) continue;
      clean(c); Object.assign(c, { on: true, e, s, r, x: p[0], z: p[1], yaw: Math.atan2(p[2], p[3]), v: 8, nx: null, stun: 0, wait: 0, max: c.city ? 11.5 : (e.c === 'p' ? 14 : 11) + Math.random() * 5, halt: 0, done: undefined }); return;
    }
  }
  update(dt, P, first) {
    this.roam(P); if (this.lead) { this.led = 1; this.follow(this.lead, dt); return; } if (this.led) { this.led = 0; for (const c of this.cars) if (c.on) this.adopt(c); }
    for (const c of this.cars) {
      if (!c.on && !this.may(c)) continue; if (c.on && (this.friends.length || this.bots.length)) this.shove(c);
      if (!c.on || Math.hypot(c.x - P.x, c.z - P.z) > 340 || this.done(c, P)) { c.on = false; c.z = 1e5; if (this.may(c)) this.spawn(c, P, first); if (!c.on) continue; }
      if (c.tum) { c.br = 0; continue; }
      let want = c.max, red = false; const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      if (c.stun > 0) { c.stun -= dt; this.slide(c, dt); continue; }
      // obstacles in the lane ahead; when cars from different sides wait for each other, the one with the lower number goes first
      let block = false; c.push = c.wait > 12 ? 5 : (c.push ?? 0) - dt; const look = 5 + c.hl + c.v * 1.5; for (const o of [P, ...this.also, ...this.w.folk ?? [], ...this.friends, ...this.bots, ...this.cars]) { if (o === c || o.on === false) continue; if (c.push > 0 && o.wait > 6 && o.i > c.i && (Math.cos(o.yaw - c.yaw) < .94 || Math.hypot(o.x - c.x, o.z - c.z) < c.hl + (o.hl ?? .5))) continue; if (c.bus && o.bus && o.e !== c.e) continue; const long = o.hl > 4, ol = long ? 1.3 : o.hl ?? .5;
        for (let j = long ? -1 : 0; j <= (long ? 1 : 0); j++) { // a bus counts at its tail, middle and nose, so that one standing askew is not driven into
          const a = j && j * (o.hl - 1.3), dx = o.x - c.x + (a && a * Math.sin(o.yaw)), dz = o.z - c.z + (a && a * Math.cos(o.yaw)), f = dx * sn + dz * cs; if (f < 0 || f > look + ol + 1) continue; const l = Math.abs(dx * cs - dz * sn); if (l < c.hw + (o.hw ?? .85) + .22 + f * .02) { const w = Math.max(0, (f - c.hl - ol - 2.2) * .75); if (w < want) { want = w; block = f > c.hl + ol + 3 && Math.hypot(o.vx || 0, o.vz || 0) < Math.max(1.5, c.v * .6); } }
        } }
      if (c.nx && !c.bus && !(c.push > 0) && c.e.L - c.s < 24) { // two streets run into one: the car nearer to it goes first, the other drops in behind
        const rest = c.e.L - c.s, l0 = this.lane(c.nx, c.r); for (const o of this.cars) {
          if (o === c || !o.on || o.tum || o.e === c.e || Math.abs(o.x - c.x) > 40 || Math.abs(o.z - c.z) > 40) continue; const g = o.v < .8 ? -1 : o.e === c.nx ? rest + o.s : o.nx === c.nx ? rest - o.e.L + o.s : -1; if (g < 0 || g === 0 && o.i > c.i || Math.abs(this.lane(c.nx, o.r) - l0) > c.hw + o.hw + .1) continue;
          want = Math.min(want, Math.max(o.v * .6, (g - c.hl - o.hl - 1.5) * .75));
        }
      }
      if (c.nx && !c.bus && c.e.L - c.s < 32) { // round the corner: a line just behind it would come up too late to brake for
        let m = c.e.L - c.s; if (c.nx.L < 24 && c.n2?.of !== c.nx) c.n2 = { of: c.nx, e: this.next(c.nx, c.city) }; // a crossing is made of short pieces, so look two ahead
        for (const e of c.nx.L < 24 && c.n2.e ? [c.nx, c.n2.e] : [c.nx]) {
          const q = this.at(e, 0, this.lane(e, c.r)); if (q[2] * sn + q[3] * cs < .8) for (const g of this.w.signals) {
            const dx = g.x - q[0], dz = g.z - q[1]; if (Math.abs(dx) > 24 || Math.abs(dz) > 24 || g.hx * q[2] + g.hz * q[3] < .8) continue; const f = dx * q[2] + dz * q[3], l = dz * q[2] - dx * q[3], u = g.arm < 0 ? -l : l; if (f < 1 || f > 22 || u < 0 || u > Math.abs(g.arm) * 2 + 1) continue;
            if (lamp(g.k, g.o, this.w.time.value)[0] !== 2) want = Math.min(want, Math.max(0, (m + f - c.hl - .7) * .55));
          }
          m += e.L;
        }
      }
      for (const g of this.w.signals) { // stop with the bumper at the line, unless it turns yellow too late to brake
        const dx = g.x - c.x, dz = g.z - c.z; if (Math.abs(dx) > 55 || Math.abs(dz) > 55 || g.hx * sn + g.hz * cs < .8) continue; const f = dx * sn + dz * cs - c.hl, l = dz * sn - dx * cs, u = g.arm < 0 ? -l : l; if (f < -.6 || f > 45 || (c.bus ? Math.abs(l) > 24 : u < 0 || u > Math.abs(g.arm) * 2 + 1)) continue; // l: how far right of the car the pole stands
        const [go] = lamp(g.k, g.o, this.w.time.value); if (go === 2 || go === 1 && c.v * c.v / 11 > f) continue; want = Math.min(want, Math.max(0, (f - .7) * .65)); if (go === 0) red = true;
      }
      if ((c.bus || c.city) && c.e.stops) { const S = c.e.stops, k = S.findIndex(q => q > c.s - 3); if (k >= 0 && S[k] !== c.done) { const f = S[k] - c.s; if (f < 45) want = Math.min(want, Math.max(0, f * .45)); if (f < .8 && c.v < .5) { want = 0; if ((c.halt += dt) > (c.city ? 5 : 7)) { c.done = S[k]; c.halt = 0; } } } } // doors open for seven seconds at each platform
      if (block && !c.bus && (c.v > 1.5 || c.city) && (c.chg = (c.chg ?? 0) - dt) < 0) this.pass(c, P, sn, cs);
      // advance along the route and steer towards a point ahead
      c.s += c.v * dt; if (!c.bus) { if (!c.nx) { c.nx = c.n2?.of === c.e ? c.n2.e : this.next(c.e, c.city); c.n2 = null; } } else if (c.s > c.e.L - 12) { c.on = false; c.z = 1e5; continue; } c.wait = c.halt ? 0 : c.wait;
      const ahead = 3.5 + c.v * .55; let t;
      if (c.s + ahead < c.e.L || !c.nx) { if (!c.nx) want = Math.min(want, Math.max(0, (c.e.L - c.s - 4) * .5)); t = this.at(c.e, Math.min(c.s + ahead, c.e.L), this.lane(c.e, c.r)); }
      else t = this.at(c.nx, Math.min(c.nx.L, c.s + ahead - c.e.L), this.lane(c.nx, c.r));
      if (!c.nx && c.s > c.e.L - 6 && c.v < 1) c.wait += dt * 4;
      if (c.nx && !c.bus && c.s > c.e.L - 32) { if (c.sg === undefined) { const L = c.e.L, a = this.at(c.e, L - .5, 0), b = this.at(c.nx, Math.min(12, c.nx.L * .5), 0), q = Math.atan2(b[2], b[3]) - Math.atan2(a[2], a[3]), k = Math.atan2(Math.sin(q), Math.cos(q)); c.sg = k > .45 ? 1 : k < -.45 ? 2 : 0; c.sgt = 0; } } else if (c.sg !== undefined && c.s > 9) c.sg = undefined; // signal before a turn and until it is done
      if (c.s >= c.e.L && c.nx) { c.s -= c.e.L; c.e = c.nx; c.nx = null; if (c.city) { c.done = undefined; if (c.r < .99 && this.free(c, P, sn, cs, this.lane(c.e, .99) - this.lane(c.e, c.r))) c.r = .99; } }
      const ty = Math.atan2(t[0] - c.x, t[1] - c.z), dy = Math.atan2(Math.sin(ty - c.yaw), Math.cos(ty - c.yaw)); want = Math.min(want, 13.5 / (1 + Math.abs(dy) * 3.2) + 1.2);
      c.v += Math.max((red ? -11 : -7) * dt, Math.min(2.4 * dt, want - c.v)); if (c.v < .05 && want < .05) c.v = 0; c.br = want < c.v - .6 || c.v < .3; c.wait = c.v < .3 ? c.wait + dt : 0;
      const k = 2 * Math.sin(dy) / ahead; c.yaw += Math.max(-.32, Math.min(.32, k)) * c.v * dt; c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v; c.x += c.vx * dt; c.z += c.vz * dt;
      c.rot += c.v * dt / c.J.r; c.st += (Math.max(-.5, Math.min(.5, k * c.J.wb)) - c.st) * Math.min(1, dt * 8);
    }
  }
  done(c, P) { // a car that will not move again leaves, sooner when nobody is looking at it
    if (!(c.wait > 25 || c.rest > 20)) return false; const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz); return d > 60 || d > 14 && dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw) < -9 || c.wait > 60 && d > 24;
  }
  pool(c, s, k, high) { const o = this.pools; if (o.count >= 60) return; const l = high ? 34 : 15, w = high ? 9 : 6.5, m = c.J.F + l / 2 - .4; PM.set(k * w, 0, s * l, c.x + s * m, 0, 1, 0, (c.friend ? c.y : 0) + .04, -s * w, 0, k * l, c.z + k * m, 0, 0, 0, 1); o.setMatrixAt(o.count++, PM); }
  draw(T = 0) {
    const on = this.w.night.value > .2, p = this.gp, q = this.gc, C = this.F.cam; this.gl.visible = on; q.fill(0);
    this.sig?.begin(); this.pools.count = 0; this.buses.begin(); const R = this.F.reach; for (const c of [...this.cars, ...this.friends, ...this.bots]) {
      if (!c.on) continue; if (c.bus || c.city) this.buses.add(c, C); if (c.friend) { c.i = ALL + c.slot; this.F.reach = Math.max(R, 420); } const sg = c.friend ? c.sig : c.sg, lit = sg && (T + (c.i ?? 0) * .17) % .72 < .38 ? sg : 0; if (lit && !c.tum && Math.hypot(c.x - C.x, c.z - C.z) < 260) this.sig?.add(c.x, c.friend ? c.y : 0, c.z, c.yaw, c.J.W, c.J.F, c.J.B, lit);
      if (this.F.m[c.id]) this.F.add(c.id, c.x, c.friend ? c.y : 0, c.z, c.yaw, c.c, (c.br ? 1 : 0) + lit * 4, c.rot, c.st, c.dent, c.pose); this.F.reach = R; if (!on || c.tum || c.friend && !c.lights) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), J = c.J, dx = C.x - c.x, dz = C.z - c.z, D = Math.hypot(dx, dz) || 1, f = (dx * s + dz * k) / D, near = Math.max(0, Math.min(1, (D - 5) / 14)) * (c.high ? 2.2 : 1); if (D < 120 && !c.bus) this.pool(c, s, k, c.high);
      for (let i = 0; i < 4; i++) { const w = (i % 2 ? 1 : -1) * J.W * .64, l = i < 2 ? J.F - .06 : J.B - .05, o = (c.i * 4 + i) * 3, a = i < 2 ? Math.max(0, f) ** 2 * .6 * near : Math.max(0, -f) * (c.br ? .5 : .2) * near; p[o] = c.x + k * w + s * l; p[o + 1] = i < 2 ? .7 : .88; p[o + 2] = c.z - s * w + k * l; q[o] = a; q[o + 1] = a * (i < 2 ? .9 : .06); q[o + 2] = a * (i < 2 ? .74 : .04); }
    }
    this.pools.visible = this.pools.count > 0; this.pools.instanceMatrix.needsUpdate = true; this.buses.end(); if (on) this.gl.geometry.attributes.position.needsUpdate = this.gl.geometry.attributes.color.needsUpdate = true;
  }
}
