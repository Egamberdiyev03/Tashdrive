// People: the walking player and passers-by. Six dressed bodies from MakeHuman's CC0 data (data/people.py) on a 22-bone skeleton.
// Every clip is worked out here from gait tables and baked, bone by bone, into a small texture, so a whole crowd is a handful of draw calls.
import * as THREE from 'three';
import { get } from './early.js';
const D = Math.PI / 180, M4 = THREE.Matrix4, V3 = THREE.Vector3, bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
// periodic curve through [phase, degrees] points
const curve = P => t => { t -= Math.floor(t); let i = 0; while (i < P.length - 1 && P[i + 1][0] <= t) i++; const n = P.length, at = j => { const k = ((j % n) + n) % n, w = Math.floor(j / n); return [P[k][0] + w, P[k][1]]; }, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), h = c[0] - b[0], u = (t - b[0]) / h, m0 = (c[1] - a[1]) / (c[0] - a[0]) * h, m1 = (d[1] - b[1]) / (d[0] - b[0]) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[1] + (u3 - u2) * m1; };
const GAIT = { // hip and knee bend, ankle up, over one stride from heel strike
  walk: [curve([[0, 27], [.12, 22], [.3, 4], [.5, -11], [.62, -5], [.75, 20], [.87, 31]]), curve([[0, 4], [.13, 17], [.3, 7], [.42, 5], [.52, 16], [.63, 42], [.73, 59], [.85, 30], [.95, 3]]), curve([[0, 2], [.08, -6], [.3, 6], [.45, 9], [.6, -17], [.72, -4], [.86, 2]])],
  run: [curve([[0, 36], [.14, 26], [.32, -4], [.41, -11], [.55, 5], [.72, 40], [.86, 50]]), curve([[0, 20], [.14, 42], [.32, 20], [.42, 18], [.58, 78], [.7, 102], [.85, 66], [.95, 26]]), curve([[0, 6], [.16, 22], [.36, -20], [.48, -14], [.7, 0]])],
};
export const CLIPS = { idle: [0, 40], walk: [40, 32], run: [72, 24], phone: [96, 24] }, ROWS = 121, LIVE = 120;
/** Joint angles of a clip at phase t (0..1): {name: [x, y, z]} in degrees plus hip shift. x + bends forward, y + turns left, z + leans to the right. */
export function pose(kind, t) {
  const o = {}, s = Math.sin(t * 2 * Math.PI), c = Math.cos(t * 2 * Math.PI), s2 = Math.sin(t * 4 * Math.PI), G = GAIT[kind];
  if (G) {
    const run = kind === 'run', A = run ? 34 : 19, tw = run ? 9 : 5;
    for (const [L, q] of [['L', 0], ['R', .5]]) {
      const u = t + q, sg = L === 'L' ? 1 : -1, arm = Math.cos((u + .02) * 2 * Math.PI); o['upperleg01.' + L] = [-G[0](u), 0, 0]; o['lowerleg01.' + L] = [G[1](u), 0, 0]; o['foot.' + L] = [-G[2](u), sg * 5, 0];
      o['upperarm01.' + L] = [arm * A + (run ? 8 : 2), 0, sg * (run ? 9 : 3)]; o['lowerarm01.' + L] = run ? [-88 - arm * -12, 0, -sg * 14] : [-17 + arm * 11, 0, -sg * 3]; o['clavicle.' + L] = [0, arm * 3 * sg, 0];
    }
    o.root = [run ? 7 : 1.5, c * tw, s * (run ? 2 : 2.6)]; o.spine05 = [run ? 3 : 1, 0, -s * 1.6]; o.spine03 = [run ? 3 : 1, -c * tw * .9, -s * 1]; o.spine01 = [0, -c * tw * .9, 0]; o.neck01 = [run ? -4 : -1.5, c * tw * .5, 0]; o.head = [run ? -7 : -1.5 + s2 * .6, c * tw * .3, 0];
    o.shift = [s * (run ? .008 : .018), run ? .05 * Math.max(0, Math.sin((t * 2 - .82) * 2 * Math.PI + Math.PI / 2)) : 0, 0]; o.ground = 1; return o;
  }
  const b = Math.sin(t * 6 * Math.PI) * .7, w = s; // standing: weight moves from one leg to the other, slow breathing
  o.root = [0, w * 2, w * 2.2]; o.spine05 = [1, 0, -w * 2]; o.spine03 = [b + 1, 0, -w * 1.4]; o.spine01 = [-b, 0, 0]; o.neck01 = [1, c * 6, 0]; o.head = [1 + s2 * 2, c * 14, 0]; o.shift = [w * .022, 0, 0]; o.ground = 1;
  for (const [L, sg] of [['L', 1], ['R', -1]]) { o['upperleg01.' + L] = [-3 - sg * w * 3, 0, sg * 3 - w * 2.2]; o['lowerleg01.' + L] = [5 + sg * w * 5, 0, 0]; o['foot.' + L] = [-2 - sg * w * 2, sg * 9, 0]; o['upperarm01.' + L] = [b * 1.2 + 2, 0, sg * 4]; o['lowerarm01.' + L] = [-14 + b, 0, -sg * 4]; }
  if (kind === 'phone') { o['upperarm01.R'] = [-20 + b, 0, 5]; o['lowerarm01.R'] = [-82, 0, 22]; o['wrist.R'] = [10, 0, 0]; o.neck01 = [16, -2, 0]; o.head = [16 + b, -5 + c * 3, 0]; }
  return o;
}
/** Mix two poses. */
export function mix(a, b, k) { if (k <= 0) return a; if (k >= 1) return b; const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const p = a[n] ?? [0, 0, 0], q = b[n] ?? [0, 0, 0]; o[n] = n === 'ground' ? 1 : p.map((v, i) => v + (q[i] - v) * k); } return o; }

class Person {
  constructor(J, bones, parent, map) {
    this.id = J.id; this.h = J.h; this.names = bones; this.par = parent; this.head = J.heads; const at = n => J.heads[bones.indexOf(n)];
    this.data = new Float32Array(bones.length * 12 * ROWS); this.tex = new THREE.DataTexture(this.data, bones.length * 3, ROWS, THREE.RGBAFormat, THREE.FloatType);
    // the arms of the source stand away from the body: how far to lower each one
    const a = at('upperarm01.L'), w = at('wrist.L'); this.drop = Math.atan2(w[0] - a[0], a[1] - w[1]) - 9 * D;
    const e = at('lowerarm01.L'), hp = at('upperleg01.L'), an = at('foot.L'), up = Math.atan2(e[2] - a[2], Math.hypot(e[0] - a[0], e[1] - a[1])), fo = Math.atan2(w[2] - e[2], Math.hypot(w[0] - e[0], w[1] - e[1])); this.up = up - 3 * D; this.el = fo - up; this.in = Math.atan2(an[0] - hp[0], hp[1] - an[1]) - 1.2 * D; // how the source holds its elbows and spreads its legs
    this.R = bones.map(() => new M4()); this.W = bones.map(() => new M4()); const P = new Float32Array(new Int16Array(bytes(J.p))).map(v => v / 1e4), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(J.n)), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bytes(J.u)), 2, true)); g.setAttribute('bI', new THREE.BufferAttribute(new Uint8Array(bytes(J.j)), 4)); g.setAttribute('bW', new THREE.BufferAttribute(new Uint8Array(bytes(J.w)), 4, true));
    this.hi = g; this.lo = g.clone(); for (const k in g.attributes) this.lo.setAttribute(k, g.attributes[k]); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(J.i)), 1)); this.lo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(J.lo)), 1));
    const f = at('foot.L'); this.sole = [[0, -f[1], -.07], [0, -f[1], .1], [0, -f[1], .17]];
    for (const [k, [r, n]] of Object.entries(CLIPS)) for (let i = 0; i < n; i++) this.bake(pose(k, i / n), r + i); this.bake(pose('idle', 0), LIVE); this.tex.needsUpdate = true;
    this.mat = new THREE.MeshStandardMaterial({ map, roughness: .82, metalness: 0, alphaTest: .45, side: 2 }); skin(this.mat, this.tex, true); this.dep = skin(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .45, side: 2 }), this.tex);
  }
  bake(o, row) {
    const E = Person.E ??= new THREE.Euler(), Q = Person.Q ??= new M4(), n = this.names.length, sh = o.shift ?? [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const nm = this.names[i], a = o[nm], h = this.head[i], p = this.par[i], M = this.R[i]; if (a) M.makeRotationFromEuler(E.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ')); else M.identity();
      const sg = nm.endsWith('L') ? 1 : -1; if (nm.startsWith('upperarm')) M.multiply(Q.makeRotationX(this.up)).multiply(Q.makeRotationZ(-sg * this.drop)); // hang first, then swing
      if (nm.startsWith('lowerarm')) { const s = -sg * this.drop; M.multiply(Q.makeRotationX(this.el)); Q.makeRotationZ(-s).multiply(M); M.copy(Q).multiply(Person.T.makeRotationZ(s)); }
      if (nm.startsWith('upperleg')) M.multiply(Q.makeRotationZ(-sg * this.in)); if (nm.startsWith('foot')) M.premultiply(Q.makeRotationZ(sg * this.in));
      const b = p < 0 ? [0, 0, 0] : this.head[p]; M.setPosition(h[0] - b[0] + (p < 0 ? sh[0] : 0), h[1] - b[1] + (p < 0 ? sh[1] : 0), h[2] - b[2]); if (p < 0) this.W[i].copy(M); else this.W[i].multiplyMatrices(this.W[p], M);
    }
    let dy = 0; if (o.ground) { let lo = 9; for (const L of ['foot.L', 'foot.R']) for (const q of this.sole) lo = Math.min(lo, Person.V.set(...q).applyMatrix4(this.W[this.names.indexOf(L)]).y); dy = -lo + sh[1]; }
    for (let i = 0; i < n; i++) { const e = Q.copy(this.W[i]).multiply(Person.T.makeTranslation(-this.head[i][0], -this.head[i][1], -this.head[i][2])).elements, k = (row * n + i) * 12, d = this.data; d[k] = e[0]; d[k + 1] = e[4]; d[k + 2] = e[8]; d[k + 3] = e[12]; d[k + 4] = e[1]; d[k + 5] = e[5]; d[k + 6] = e[9]; d[k + 7] = e[13] + dy; d[k + 8] = e[2]; d[k + 9] = e[6]; d[k + 10] = e[10]; d[k + 11] = e[14]; }
  }
}
Person.T = new M4(); Person.V = new V3();
const SK = `attribute vec4 bI,bW;attribute vec3 aP;uniform highp sampler2D bT;
mat4 bM(int i,int r){vec4 a=texelFetch(bT,ivec2(i*3,r),0),b=texelFetch(bT,ivec2(i*3+1,r),0),c=texelFetch(bT,ivec2(i*3+2,r),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
mat4 bS(int r){return bM(int(bI.x),r)*bW.x+bM(int(bI.y),r)*bW.y+bM(int(bI.z),r)*bW.z+bM(int(bI.w),r)*bW.w;}
mat4 bAll(){mat4 m=bS(int(aP.x));return aP.z>.01?m*(1.-aP.z)+bS(int(aP.y))*aP.z:m;}`;
function skin(m, tex, tint) {
  m.onBeforeCompile = s => {
    s.uniforms.bT = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SK + (tint ? 'attribute vec3 aC;varying vec3 vT;' : '')).replace('#include <begin_vertex>', (tint ? 'vT=aC;' : 'mat4 bm=bAll();') + 'vec3 transformed=(bm*vec4(position,1.)).xyz;').replace('#include <beginnormal_vertex>', 'mat4 bm=bAll();vec3 objectNormal=mat3(bm)*normal;');
    if (!tint) s.vertexShader = s.vertexShader.replace('mat4 bm=bAll();vec3 objectNormal', 'vec3 objectNormal'); // the depth pass has no normals
    if (tint) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <map_fragment>', '#include <map_fragment>\nif(vMapUv.x<.5&&vMapUv.y<.5)diffuseColor.rgb*=vT;else if(vMapUv.y<.5)diffuseColor.rgb*=vec3(.8,.72,.66);'); // clothes take a tint, skin loses the studio glare
  };
  m.customProgramCacheKey = () => 'person' + !!tint; return m;
}
const TINT = [[1, 1, 1], [.62, .66, .72], [.9, .8, .68], [.5, .52, .5], [.75, .5, .45], [.55, .7, .62], [1, .93, .8], [.42, .45, .6]];
const cloud = (n, g, m, d) => { const o = new THREE.InstancedMesh(g, m, n); o.customDepthMaterial = d; o.frustumCulled = false; o.count = 0; const p = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), c = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); p.setUsage(THREE.DynamicDrawUsage); c.setUsage(THREE.DynamicDrawUsage); return Object.assign(o, { p, c }); };

export class People {
  static IDS = ['m1', 'm2', 'm3', 'w1', 'w2', 'w3']; // in the order of people.json
  static async load(base, scene, Q, glow) {
    const r = await get(base + 'people.json'); if (!r.ok) throw new Error('people ' + r.status); const J = await r.json(), S = Q.detail ? 1024 : 512, me = new People(); me.scene = scene; me.Q = Q;
    me.p = await Promise.all(J.people.map(async q => {
      const i = new Image(); i.src = base + `people/${Q.small ? 's/' : ''}${q.id}.webp`; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').drawImage(i, 0, 0, S, S); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new Person(q, J.bones, J.parent, t);
    }));
    me.sets = me.p.map(q => ['hi', 'lo'].map((k, i) => { const n = i ? 24 : 6, o = cloud(n, q[k].clone(), q.mat, q.dep); for (const a in q[k].attributes) o.geometry.setAttribute(a, q[k].attributes[a]); o.geometry.setAttribute('aP', o.p); o.geometry.setAttribute('aC', o.c); o.castShadow = !i || !!Q.detail; o.receiveShadow = true; scene.add(o); return o; }));
    me.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, color: '#000', transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 }), 64); me.blob.frustumCulled = false; me.blob.count = 0; me.blob.renderOrder = 1; scene.add(me.blob); return me;
  }
  begin(cam) { this.cam = cam; for (const s of this.sets) for (const o of s) o.count = 0; this.blob.count = 0; }
  /** Draw one person. a: {k, x, y, z, yaw, tint, rows: [a, b, mix], fall (0..1), fy (direction of the fall)} */
  add(a) {
    const dx = a.x - this.cam.x, dz = a.z - this.cam.z, d = Math.hypot(dx, dz), hi = this.sets[a.k][0], o = (a.me || d < (this.Q.detail ? 15 : 7)) && hi.count < 6 ? hi : this.sets[a.k][1]; if (o.count >= o.instanceMatrix.count) return; const i = o.count++, M = People.M, Q = People.Qt.setFromAxisAngle(People.U, a.yaw);
    if (a.fall) { Q.premultiply(People.Q2.setFromAxisAngle(People.V.set(Math.cos(a.fy), 0, -Math.sin(a.fy)), a.fall * Math.PI * .47)); } M.compose(People.V.set(a.x, a.y + (a.fall ? a.fall * .13 : 0), a.z), Q, People.S.setScalar(a.size ?? 1)); o.setMatrixAt(i, M); o.p.setXYZ(i, ...a.rows); o.c.setXYZ(i, ...a.tint);
    if (this.blob.count < 64) { M.makeScale(.95 + (a.fall ?? 0) * .7, 1, .95 + (a.fall ?? 0) * .7).setPosition(a.x, a.y + .012, a.z); this.blob.setMatrixAt(this.blob.count++, M); }
  }
  end() { for (const s of this.sets) for (const o of s) { o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = o.p.needsUpdate = o.c.needsUpdate = true; } this.blob.visible = this.blob.count > 0; this.blob.instanceMatrix.needsUpdate = true; }
  live(k, o) { const q = this.p[k]; q.bake(o, LIVE); q.tex.needsUpdate = true; } // the player's own pose, worked out every frame
  static rows(kind, t) { const [r, n] = CLIPS[kind], f = (t - Math.floor(t)) * n, i = Math.floor(f) % n; return [r + i, r + (i + 1) % n, f - Math.floor(f)]; }
}
Object.assign(People, { M: new M4(), Qt: new THREE.Quaternion(), Q2: new THREE.Quaternion(), U: new V3(0, 1, 0), V: new V3(), S: new V3() });

const near2 = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); return [x - s[0] - dx * t, z - s[1] - dz * t]; };
/** Is there room for a person here? */
export function free(W, x, z, r = .45) { for (const s of W.walls.at(x, z) ?? []) if (Math.hypot(...near2(x, z, s)) < r) return false; for (const p of W.posts.at(x, z) ?? []) if (Math.hypot(x - p[0], z - p[1]) < r + p[2]) return false; for (const c of W.parked?.at(x, z) ?? []) if (!c.gone && inCar(c, x, z, r)) return false; return true; }
const inCar = (c, x, z, r) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z, f = dx * s + dz * k, l = dx * k - dz * s; return Math.abs(f) < c.hl + r && Math.abs(l) < c.hw + r; };
/** Push a person at o.x, o.z out of walls, posts and cars. Returns the car that touched them. */
export function squeeze(W, o, r, cars) {
  for (let n = 0; n < 2; n++) { for (const s of W.walls.at(o.x, o.z) ?? []) { const [a, b] = near2(o.x, o.z, s), d = Math.hypot(a, b); if (d < r && d > 1e-5) { o.x += a / d * (r - d); o.z += b / d * (r - d); } } for (const p of W.posts.at(o.x, o.z) ?? []) { const a = o.x - p[0], b = o.z - p[1], d = Math.hypot(a, b), R = r + p[2]; if (d < R && d > 1e-5) { o.x += a / d * (R - d); o.z += b / d * (R - d); } } }
  let hit = null; for (const c of cars) { if (c.on === false || c.gone || Math.abs(c.x - o.x) > 3 + (c.hl ?? 2) || Math.abs(c.z - o.z) > 3 + (c.hl ?? 2)) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = o.x - c.x, dz = o.z - c.z, f = dx * s + dz * k, l = dx * k - dz * s, a = c.hl + r - Math.abs(f), b = c.hw + r - Math.abs(l); if (a <= 0 || b <= 0) continue; const side = b < a, g = Math.sign(side ? l : f) || 1; if (side) { o.x += k * g * b; o.z -= s * g * b; } else { o.x += s * g * a; o.z += k * g * a; } hit = c; }
  return hit;
}

/** Passers-by on the pavements around the player. */
export class Crowd {
  constructor(people, W, traffic, n) { Object.assign(this, { P: people, W, T: traffic, n }); this.l = Array.from({ length: n }, (_, i) => ({ i, on: false, k: i % 6, tint: TINT[(i * 5 + (i / 6 | 0)) % TINT.length], size: .95 + ((i * 7) % 10) / 100, ph: Math.random(), s0: 1, x: 0, y: 0, z: 1e5, yaw: 0, fall: 0 })); this.px = 1e9; this.E = []; this.t = 0; W.folk = []; }
  roam(P) { if (this.T.px === this.seen && Math.hypot(P.x - this.px, P.z - this.pz) < 25) return; this.seen = this.T.px; this.px = P.x; this.pz = P.z; this.E = []; for (const E of this.T.E.values()) for (const e of E) if (e.L > 8 && e.c !== 'e' && e.w > 5 && Math.hypot(e.m[0] - P.x, e.m[1] - P.z) < 110 + e.L / 2) this.E.push(e); }
  spawn(p, P, first) {
    for (let q = 0; q < 6 && this.E.length; q++) {
      const e = this.E[Math.random() * this.E.length | 0], s = Math.random() * e.L, side = Math.random() < .5 ? -1 : 1, o = side * (e.w / 2 + 1.1 + Math.random() * 1.8), a = this.T.at(e, s, o), d = Math.hypot(a[0] - P.x, a[1] - P.z); if (d > 95 || d < (first ? 5 : 42) || this.W.onRoad(a[0], a[1]) || !free(this.W, a[0], a[1], .7)) continue;
      const still = Math.random(); Object.assign(p, { on: true, e, s, o, x: a[0], z: a[1], dir: Math.random() < .5 ? 1 : -1, v: 1.05 + Math.random() * .5, yaw: Math.random() * 6.28, act: still < .1 ? 'idle' : still < .2 ? 'phone' : 'walk', stop: 0, fall: 0, down: 0, scare: 0, y: this.W.height(a[0], a[1]), vx: 0, vz: 0 }); if (p.act === 'walk') p.yaw = Math.atan2(a[2], a[3]) + (p.dir < 0 ? Math.PI : 0); return;
    } p.on = false;
  }
  update(dt, P, cars, first) {
    this.roam(P); this.t++; const W = this.W, on = W.folk; on.length = 0;
    for (const p of this.l) {
      if (!p.on || Math.hypot(p.x - P.x, p.z - P.z) > 115) { p.on = false; if (first || this.t % 4 === p.i % 4) this.spawn(p, P, first); if (!p.on) continue; }
      if (p.down) { // knocked over: slides, lies for a moment, gets up
        p.down += dt; const k = Math.exp(-dt * 2.6); p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= k; p.vz *= k; squeeze(W, p, .3, []); p.fall = p.down < .45 ? 1 - (1 - p.down / .45) ** 2 : p.down < 3.4 ? 1 : Math.max(0, 1 - (p.down - 3.4) / 1.1); if (p.down > 4.5) { p.down = 0; p.fall = 0; p.scare = 5; } on.push(p); continue;
      }
      let kind = p.act, v = kind === 'walk' ? p.v : 0, ty = p.yaw; const e = p.e;
      if (p.act === 'walk') { p.s += dt * v * p.dir; if (p.s < 0 || p.s > e.L) { // on to the next street, or back
        const nx = p.dir > 0 ? (this.T.out.get(e.b) ?? []).filter(f => f.c !== 'e' && f.b !== e.a) : []; if (nx.length) { const f = nx[Math.random() * nx.length | 0]; p.o = Math.sign(p.o) * (f.w / 2 + 1.1 + Math.random() * 1.6); p.e = f; p.s = 0; } else { p.dir *= -1; p.s = Math.max(.1, Math.min(e.L - .1, p.s)); } }
        const s2 = p.s + p.dir * 2.2, a = this.T.at(p.e, Math.max(0, Math.min(p.e.L, s2)), p.o); ty = Math.atan2(a[0] - p.x, a[1] - p.z); const gap = Math.hypot(a[0] - p.x, a[1] - p.z); if (gap > 7) v *= 1.25; if ((this.t + p.i) % 20 === 0 && gap < 9 && !free(W, p.x + Math.sin(ty) * .9, p.z + Math.cos(ty) * .9, .35)) { p.stuck = (p.stuck ?? 0) + 1; p.o += (Math.random() - .5) * 1.6; if (p.stuck > 4) { p.dir *= -1; p.stuck = 0; } } }
      let thr = null, td = 9; for (const c of cars) { if (c.on === false) continue; const sp = Math.hypot(c.vx, c.vz); if (sp < 3) continue; const dx = p.x - c.x, dz = p.z - c.z, f = (dx * c.vx + dz * c.vz) / sp, l = (dx * c.vz - dz * c.vx) / sp; if (f > 0 && f < sp * 1.1 + 3 && Math.abs(l) < 1.9 && f / sp < td) { td = f / sp; thr = [c, l]; } }
      if (thr && (W.onRoad(p.x, p.z) || Math.hypot(thr[0].vx, thr[0].vz) > 9 || thr[0].player)) { const c = thr[0], g = Math.sign(thr[1]) || 1, sp = Math.hypot(c.vx, c.vz); ty = Math.atan2(c.vz / sp * g, -c.vx / sp * g); v = 5; kind = 'run'; p.scare = 1.2; } // jump out of the way
      else if (p.scare > 0) { p.scare -= dt; if (p.act !== 'walk') { v = 0; } else { v = 3.2; kind = 'run'; } }
      const dy = Math.atan2(Math.sin(ty - p.yaw), Math.cos(ty - p.yaw)); p.yaw += Math.max(-dt * 5, Math.min(dt * 5, dy)); p.now = (p.now ?? v) + (v - (p.now ?? v)) * Math.min(1, dt * 6); p.vx = Math.sin(p.yaw) * p.now; p.vz = Math.cos(p.yaw) * p.now; p.x += p.vx * dt; p.z += p.vz * dt;
      const c = squeeze(W, p, .3, cars), y = W.height(p.x, p.z); p.y += (y - p.y) * Math.min(1, dt * 12); if (c && Math.hypot(c.vx, c.vz) > 3.5) { p.down = .01; p.vx = c.vx * .75; p.vz = c.vz * .75; p.fy = Math.atan2(c.vx, c.vz); this.onKnock?.(p, c); }
      p.kind = kind; p.ph += kind === 'walk' ? p.now * dt / (1.42 * p.s0) : kind === 'run' ? p.now * dt / 2.5 : dt / (kind === 'phone' ? 9 : 7); if (W.onRoad(p.x, p.z)) on.push(p);
    }
  }
  hides(p, c) { const e = this.eye; if (!e) return false; const dx = p.x - c.x, dz = p.z - c.z, X = e.x - c.x, Z = e.z - c.z, D = Math.hypot(X, Z) || 1, f = (dx * X + dz * Z) / D, l = Math.abs(dx * Z - dz * X) / D; return Math.hypot(dx, dz) < 1.4 || f > -.3 && f < D - 1 && l < .55 + .6 * f / D; } // someone between the lens and the player is left out
  draw() { const c = this.P.cam; for (const p of this.l) { if (!p.on || Math.hypot(p.x - c.x, p.z - c.z) > (this.P.Q.detail ? 110 : 80) * (this.far ?? 1) || !p.fall && this.hides(p, c)) continue; p.rows = People.rows(p.kind ?? p.act, p.ph); this.P.add(p); } }
}
