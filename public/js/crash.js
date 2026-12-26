// Accidents: a free rigid body for cars that leave their wheels, panels that crumple where they were hit, sparks, glass and broken parts.
import * as THREE from 'three';
const G = 9.81, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), V = THREE.Vector3;
const wob = (x, y, z) => .5 + .5 * Math.sin(x * 9.1 + 1.7 * Math.sin(y * 7.3 + z * 3.1)) * Math.cos(z * 8.3 + 1.3 * Math.sin(x * 5.9)); // smooth 0..1 unevenness of bent sheet metal

/* ---------- rolling over ---------- */
export class Tumble {
  /** D: {W, F, B, H, h, m, Ip, Iz, Ir, tr, za, zb}: F and B are the ends, za and zb the axles, all measured from the centre of mass */
  constructor(D, w, x, z, yaw, vx, vy, vz, ox, oy, oz) { // ox, oy, oz: spin about the car's own axes: left, up, forward
    this.D = D; this.w = w; this.p = new V(x, w.height(x, z) + D.h + .02, z); this.q = new THREE.Quaternion().setFromAxisAngle(UP, yaw); this.v = new V(vx, vy, vz); this.o = new V(ox, oy, oz).applyQuaternion(this.q); this.t = 0; this.still = 0; this.acc = 0; this.up = 1; this.hits = []; this.done = null;
    const { W, F, B, H, h } = D, c = W * .74; this.P = []; const P = (x, y, z, k) => { for (const s of [1, -1]) this.P.push([s * x, y - h, z, k]); }; // k 1 tyre, 0 body
    P(D.tr, 0, D.za, 1); P(D.tr, 0, D.zb, 1); P(W, .3, F - .25, 0); P(W, .3, B + .25, 0); P(W * .8, .55, F, 0); P(W * .8, .6, B, 0); P(W, .75, .3, 0); P(W * .86, H * .66, F - .5, 0); P(W * .86, H * .7, B + .35, 0); P(c, H - .05, .35, 0); P(c, H - .06, (B + .2) * .45, 0);
  }
  update(dt) { this.hits.length = 0; this.acc = Math.min(.08, this.acc + dt); while (this.acc >= 1 / 240) { this.step(1 / 240); this.acc -= 1 / 240; } }
  spin(j, r, k = 1) { // angular change from impulse j at arm r
    const D = this.D; T1.copy(r).cross(j).applyQuaternion(QI); T1.set(T1.x / D.Ip, T1.y / D.Iz, T1.z / D.Ir).applyQuaternion(this.q); this.o.addScaledVector(T1, k);
  }
  soft(n, r) { const D = this.D; T2.copy(r).cross(n); T1.copy(T2).applyQuaternion(QI); T1.set(T1.x / D.Ip, T1.y / D.Iz, T1.z / D.Ir).applyQuaternion(this.q); return 1 / D.m + T1.dot(T2); }
  contact(r, n, mu, bounce, axle) { // one impulse at arm r against a surface with normal n; returns the speed of the blow
    const u = U.copy(this.o).cross(r).add(this.v), vn = u.dot(n); if (vn >= 0) return 0; const e = vn < -1.6 ? bounce : 0, j = -(1 + e) * vn / this.soft(n, r); J.copy(n).multiplyScalar(j); this.v.addScaledVector(J, 1 / this.D.m); this.spin(J, r);
    u.addScaledVector(n, -vn); if (axle) u.addScaledVector(axle, -u.dot(axle) * .985); const s = u.length(); if (s > .02) { u.multiplyScalar(1 / s); const f = Math.min(mu * j, s / this.soft(u, r)); J.copy(u).multiplyScalar(-f); this.v.addScaledVector(J, 1 / this.D.m); this.spin(J, r); } return -vn;
  }
  step(dt) {
    const { p, q, v, o, D, w } = this; this.t += dt; v.y -= G * dt; const drag = 1 - dt * .06; v.x *= drag; v.z *= drag; o.multiplyScalar(1 - dt * .22); const ol = o.length(); if (ol > 11) o.multiplyScalar(11 / ol);
    p.addScaledVector(v, dt); DQ.set(o.x * dt / 2, o.y * dt / 2, o.z * dt / 2, 0).multiply(q); q.set(q.x + DQ.x, q.y + DQ.y, q.z + DQ.z, q.w + DQ.w).normalize(); QI.copy(q).invert(); FW.set(0, 0, 1).applyQuaternion(q);
    let deep = 0, touch = 0; for (const c of this.P) {
      R.set(c[0], c[1], c[2]).applyQuaternion(q); const y = p.y + R.y; if (y > .4) continue; const g = w.height(p.x + R.x, p.z + R.z), d = g - y; if (d <= 0) continue; if (d > deep) deep = d; touch++;
      const s = this.contact(R, UP, c[3] ? .95 : .5, c[3] ? .12 : .24, c[3] ? FW : null); if (s > 1.4 && !c[3]) this.hits.push([c, 0, 1, 0, s, 0]);
    }
    if (deep > .004) p.y += (deep - .004) * .25; if (touch > 1) { o.multiplyScalar(1 - dt * 1.1); }
    // walls, posts and other cars: three round sections along the body
    const Rr = D.W; for (const z of [D.F - Rr, (D.F + D.B) / 2, D.B + Rr]) {
      R.set(0, 0, z).applyQuaternion(q); const cx = p.x + R.x, cz = p.z + R.z, cy = p.y + R.y; const go = (nx, nz, dep, obj) => { N.set(nx, 0, nz); p.x += nx * dep; p.z += nz * dep; R.set(cx - p.x - nx * Rr, cy - p.y, cz - p.z - nz * Rr); const vx = v.x, vz = v.z, s = this.contact(R, N, .35, .25); if (s > 1.4) { T2.copy(R).applyQuaternion(QI); this.hits.push([[T2.x, T2.y, T2.z], nx, 0, nz, s, obj ? .9 : 1.4]); } if (obj && s > 0) { const k = D.m / (obj.mass ?? 1150); obj.vx = (obj.vx || 0) - (v.x - vx) * k; obj.vz = (obj.vz || 0) - (v.z - vz) * k; obj.stun = 5; obj.onHit?.(obj); if (s > 2) w.blow?.(obj, -nx, -nz, Math.hypot(v.x - vx, v.z - vz) * k, cx - nx * Rr, cz - nz * Rr, s); } };
      for (const s of w.walls?.at(cx, cz) ?? []) { const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((cx - s[0]) * dx + (cz - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), nx = cx - s[0] - dx * t, nz = cz - s[1] - dz * t, d = Math.hypot(nx, nz); if (d < Rr && d > 1e-4) go(nx / d, nz / d, Rr - d); }
      if (cy < 5) for (const s of w.posts?.at(cx, cz) ?? []) { const nx = cx - s[0], nz = cz - s[1], d = Math.hypot(nx, nz); if (d < Rr + s[2] && d > 1e-4) go(nx / d, nz / d, Rr + s[2] - d); }
      if (cy < 2.2) for (const l of [w.movers, w.parked?.at(cx, cz)]) for (const m of l ?? []) { if (m.gone || m.tum || m === this.self || m.on === false || Math.abs(m.x - cx) > 2 + (m.hl ?? 2) || Math.abs(m.z - cz) > 2 + (m.hl ?? 2)) continue; const hw = m.hw ?? .84, hl = (m.hl ?? 2.24) - hw, ms = Math.sin(m.yaw), mc = Math.cos(m.yaw), t = clamp((cx - m.x) * ms + (cz - m.z) * mc, -hl, hl), nx = cx - m.x - ms * t, nz = cz - m.z - mc * t, d = Math.hypot(nx, nz); if (d < Rr + hw && d > 1e-4) go(nx / d, nz / d, (Rr + hw - d) * .5, m); }
    }
    this.still = v.length() < .45 && ol < .5 ? this.still + dt : 0; T1.set(0, 1, 0).applyQuaternion(q); this.up = T1.y;
    if (this.t > .5 && T1.y > .93 && touch > 2 && Math.abs(v.y) < .7 && Math.hypot(o.x, o.z) < 1.1) this.done = 'wheels'; else if (this.still > .5 || this.t > 14) this.done = T1.y > .6 ? 'wheels' : 'down';
  }
  get yaw() { FW.set(0, 0, 1).applyQuaternion(this.q); return Math.atan2(FW.x, FW.z); }
  matrix(m) { R.set(0, -this.D.h, 0).applyQuaternion(this.q).add(this.p); return m.compose(R, this.q, ONE); } // frame on the ground below the centre of mass
}
const UP = new V(0, 1, 0), ONE = new V(1, 1, 1), T1 = new V(), T2 = new V(), U = new V(), J = new V(), R = new V(), N = new V(), FW = new V(), DQ = new THREE.Quaternion(), QI = new THREE.Quaternion();
/** Spin and lift that a blow gives a car: nl, nf direction of the push in the car's frame (left, forward), dv its change of speed. null if it stays on its wheels. */
export function launch(nl, nf, dv, turn, tall = 1) {
  const side = Math.abs(nl) * dv, front = Math.abs(nf) * dv; if (side < 5.4 / tall && front < 11.5 && side * 1.6 + front < 12.5) return null;
  return { vy: Math.min(5.2, .9 + dv * .15), ox: -nf * dv * .125, oy: turn, oz: clamp(nl * dv * .4 * tall, -6.5, 6.5) + (side < 2 ? (Math.random() - .5) * dv * .12 : 0) };
}

/* ---------- crumpling ---------- */
/** Push every vertex that lies outside the plane (p, n) inwards. depth: how far the metal gave way, reach: size of the hit area. */
export function crumple(geo, p, n, depth, reach) {
  const A = geo.attributes.position, P = A.array, nr = geo.attributes.normal, Na = nr.array, ix = geo.index.array, c = A.count, moved = geo.userData.mv ??= new Float32Array(c); let any = 0; const hit = new Uint8Array(c);
  for (let i = 0, k = 0; i < c; i++, k += 3) {
    const dx = P[k] - p[0], dy = P[k + 1] - p[1], dz = P[k + 2] - p[2], s = dx * n[0] + dy * n[1] + dz * n[2]; if (s >= depth || s < -1.2) continue;
    const l = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - s * s)); if (l > reach) continue; const f = 1 - (l / reach) ** 2.4, u = wob(P[k], P[k + 1], P[k + 2]), d = Math.min((depth - s) * f * (.52 + .5 * u), .62 - moved[i]); if (d < .002) continue;
    const b = d * (u - .5) * .55; P[k] += n[0] * d + (n[1] + n[2]) * b * .4; P[k + 1] += n[1] * d + (Math.abs(n[2]) + Math.abs(n[0])) * b; P[k + 2] += n[2] * d + (Math.abs(n[0]) + Math.abs(n[1])) * b * .4; moved[i] += d; hit[i] = 1; any++;
  }
  if (!any) return 0; const S = new Float32Array(c * 3); // fresh normals where the sheet moved
  for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], d = ix[t + 2]; if (!(hit[a] | hit[b] | hit[d])) continue; const x = a * 3, y = b * 3, z = d * 3, ux = P[y] - P[x], uy = P[y + 1] - P[x + 1], uz = P[y + 2] - P[x + 2], vx = P[z] - P[x], vy = P[z + 1] - P[x + 1], vz = P[z + 2] - P[x + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [x, y, z]) { S[q] += nx; S[q + 1] += ny; S[q + 2] += nz; } }
  for (let i = 0, k = 0; i < c; i++, k += 3) { if (!hit[i]) continue; const l = Math.hypot(S[k], S[k + 1], S[k + 2]); if (l < 1e-12) continue; const w = Math.min(1, moved[i] / .05), sg = S[k] * Na[k] + S[k + 1] * Na[k + 1] + S[k + 2] * Na[k + 2] < -.2 * l ? -1 : 1, x = Na[k] * (1 - w) + S[k] / l * w * sg, y = Na[k + 1] * (1 - w) + S[k + 1] / l * w * sg, z = Na[k + 2] * (1 - w) + S[k + 2] / l * w * sg, m = Math.hypot(x, y, z) || 1; Na[k] = x / m; Na[k + 1] = y / m; Na[k + 2] = z / m; }
  for (let i = 0; i < c; i++) if (hit[i]) { let e = i; for (let j = i + 1; j < c && j - e < 400; j++) if (hit[j]) e = j; for (const a of [A, nr]) a.addUpdateRange(i * 3, (e - i + 1) * 3); i = e; } // only what moved goes to the graphics chip again
  A.needsUpdate = nr.needsUpdate = true; return any;
}
/** The player's bodywork: remembers its first shape so that it can be repaired. */
export class Shell {
  constructor(geos, dz, glass) { this.g = geos.filter(Boolean); this.dz = dz; this.o = this.g.map(g => (g.userData.mv = new Float32Array(g.attributes.position.count), [g.attributes.position.array.slice(), g.attributes.normal.array.slice()])); /* kept from the start, so that the first blow costs no more than the next */ this.todo = []; this.total = 0; this.front = 0; this.crack = []; this.glass = glass; if (glass) cracked(glass, this.u = { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }); }
  hit(p, n, speed, reach) { // p, n in the car's frame (centre of mass on the ground)
    const depth = clamp((speed - 1.6) * .025, 0, .5) * (Math.abs(n[1]) > .7 ? .55 : 1); if (depth < .012) return 0; const q = [p[0], p[1], p[2] - this.dz];
    for (const g of this.g) this.todo.push([g, q, n, depth, reach]); this.total += depth; if (n[2] < -.5) this.front += depth;
    if (this.u && speed > 5) { const k = this.crack.length % 4; this.crack.push(1); this.u.value[k].set(q[0], Math.max(1, q[1]), q[2] + n[2] * .9, Math.min(1, speed / 14)); } return depth;
  }
  step() { const j = this.todo.shift(); if (j) crumple(...j); } // one part of the body per frame: together they would hold the picture up at the moment of the blow
  repair() { this.todo.length = 0; this.g.forEach((g, i) => { const o = this.o[i]; if (!o) return; g.attributes.position.array.set(o[0]); g.attributes.normal.array.set(o[1]); g.userData.mv?.fill(0); g.attributes.position.clearUpdateRanges(); g.attributes.normal.clearUpdateRanges(); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }); this.total = this.front = 0; this.crack.length = 0; this.u?.value.forEach(v => v.set(0, 0, 0, 0)); }
}
function cracked(m, u) { // a web of white lines spreading from each blow
  m.onBeforeCompile = s => {
    s.uniforms.uK = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vKp;uniform vec4 uK[4];float kh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      float web(vec3 q,vec3 c,float s){vec3 d=q-c;float r=length(d);if(r>s*1.7)return 0.;float a=atan(d.y+d.z*.35,d.x+d.z*.6)*3.5,w=abs(fract(a+kh(vec2(floor(a),1.))*.3+sin(r*23.)*.05)-.5),rr=r*9.+kh(vec2(floor(a),3.))*.9,o=abs(fract(rr)-.5);float e=max(1.-smoothstep(0.,.035+.02/max(r,.05),.5-w),1.-smoothstep(0.,.05,.5-o));return e*(1.-smoothstep(s*.5,s*1.7,r));}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{float k=0.;for(int i=0;i<4;i++)if(uK[i].w>0.)k=max(k,web(vKp,uK[i].xyz,uK[i].w));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.93,.95),k);diffuseColor.a=mix(diffuseColor.a,.85,k);}');
  }; m.customProgramCacheKey = () => 'cracked';
}
export const zone = (d, nl, nf, a) => { // dents of the many: [front, rear, left, right], 0..1, bent in the shader
  if (Math.abs(nf) > Math.abs(nl) * .8) d[nf < 0 ? 0 : 1] = Math.min(1, d[nf < 0 ? 0 : 1] + a); if (Math.abs(nl) > Math.abs(nf) * .8) d[nl < 0 ? 2 : 3] = Math.min(1, d[nl < 0 ? 2 : 3] + a); return d;
};

/* ---------- sparks, glass, broken parts, steam ---------- */
export class Bits {
  constructor(scene, W) {
    this.W = W; const n = this.n = 70, m = this.m = 90; this.d = Array.from({ length: n }, () => ({ l: 0 })); this.i = 0; this.on = 0; this.o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .4, metalness: .3 }), n); this.o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); this.o.frustumCulled = false; this.o.castShadow = false; this.o.receiveShadow = true; this.o.visible = false; scene.add(this.o);
    this.s = Array.from({ length: m }, () => ({ l: 0 })); this.j = 0; const g = new THREE.BufferGeometry(); this.sp = new Float32Array(m * 6); this.sc = new Float32Array(m * 6); g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.sc, 3)); this.k = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.k.frustumCulled = false; this.k.visible = false; scene.add(this.k);
  }
  burst(x, y, z, nx, nz, speed, paint) {
    const a = Math.min(1, speed / 16), r = () => Math.random() - .5; this.on = 5;
    for (let i = 0; i < a * 26; i++) { const g = i % 3 === 0, s = g ? .02 + Math.random() * .03 : .03 + Math.random() * .1; this.d[this.i++ % this.n] = { l: 9 + Math.random() * 4, x: x + r() * .8, y: y + Math.random() * .4, z: z + r() * .8, vx: nx * speed * .22 + r() * speed * .5, vy: 1 + Math.random() * speed * .28, vz: nz * speed * .22 + r() * speed * .5, a: r() * 6, b: r() * 6, wa: r() * 24, wb: r() * 24, s: [s, g ? .006 : .008 + Math.random() * .02, s * (1 + Math.random())], c: g ? [.75, .85, .88] : i % 3 === 1 ? paint ?? [.5, .5, .5] : [.04, .04, .045] }; }
    this.spark(x, y, z, nx * speed * .35, nz * speed * .35, a * 34);
  }
  spark(x, y, z, vx, vz, n) { this.on = 5; const r = () => Math.random() - .5; for (let i = 0; i < n; i++) this.s[this.j++ % this.m] = { l: .25 + Math.random() * .5, x, y, z, vx: vx + r() * 9, vy: Math.random() * 5, vz: vz + r() * 9 }; }
  update(dt) {
    if (this.on <= 0) return; this.on = 0; let n = 0; const a = this.o.instanceColor.array;
    for (const q of this.d) { if (q.l <= 0) continue; q.l -= dt; this.on = 1; if (!q.rest) { q.vy -= G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.wa * dt; q.b += q.wb * dt; const g = this.W.height(q.x, q.z) + .012; if (q.y < g) { q.y = g; q.vy *= -.32; q.vx *= .6; q.vz *= .6; q.wa *= .5; q.wb *= .5; if (Math.abs(q.vy) < .5) { q.rest = 1; q.a = Math.round(q.a / Math.PI) * Math.PI; } } } T1.set(q.x, q.y, q.z); E.set(q.a, q.b, 0); DQ.setFromEuler(E); T2.set(...q.s).multiplyScalar(Math.min(1, q.l)); M.compose(T1, DQ, T2); this.o.setMatrixAt(n, M); a.set(q.c, n * 3); n++; }
    this.o.count = n; this.o.visible = n > 0; if (n) this.o.instanceMatrix.needsUpdate = this.o.instanceColor.needsUpdate = true; let k = 0;
    this.s.forEach((q, i) => { const o = i * 6; if (q.l <= 0) { this.sc.fill(0, o, o + 6); return; } k++; this.on = 1; q.l -= dt; q.vy -= G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < .03) { q.y = .03; q.vy *= -.4; } const f = Math.max(0, q.l) * 3; this.sp.set([q.x, q.y, q.z, q.x - q.vx * .03, q.y - q.vy * .03, q.z - q.vz * .03], o); this.sc.set([f, f * .75, f * .4, f * .5, f * .2, 0], o); });
    this.k.visible = k > 0; this.k.geometry.attributes.position.needsUpdate = this.k.geometry.attributes.color.needsUpdate = true;
  }
}
const M = new THREE.Matrix4(), E = new THREE.Euler();

/* ---------- smoke, flames, explosion ---------- */
const HOT = [[1, .72, .3], [1, .4, .07], [.72, .14, .02], [.1, .04, .025]], puffs = { flame: 0, soot: 1, flash: 2 };
export class Fire {
  constructor(scene, n) {
    this.n = n; this.d = Array.from({ length: n }, () => ({ l: 0 })); this.i = 0; this.on = 0; this.day = 1; const g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.k = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('k', new THREE.BufferAttribute(this.k, 3)); // k: size, how much light it adds, seed
    this.u = { h: { value: 800 } }; this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      vertexShader: 'attribute vec4 col;attribute vec3 k;uniform float h;varying vec4 c;varying vec2 q;void main(){c=col;q=k.yz;vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;gl_PointSize=min(900.,k.x*h/max(.4,-e.z));if(k.x<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader: `varying vec4 c;varying vec2 q;float r(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1,0)),f.x),mix(r(i+vec2(0,1)),r(i+1.),f.x),f.y);}
        void main(){vec2 p=gl_PointCoord-.5;float w=n(p*5.+q.y*37.)*.65+n(p*11.+q.y*91.)*.35,a=smoothstep(.5,.12,length(p)+(w-.5)*.34)*c.a;if(a<.004)discard;gl_FragColor=vec4(c.rgb*(.72+w*.56),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-q.x));}` })); this.m.frustumCulled = false; this.m.renderOrder = 8; this.m.visible = false; scene.add(this.m);
  }
  add(k, x, y, z, vx, vy, vz, life, s0, s1, a, o = {}) { this.on = 1; Object.assign(this.d[this.i++ % this.n], { k: puffs[k], x, y, z, vx, vy, vz, l: life, T: life, s0, s1, a, tone: .05, drag: 1.2, seed: Math.random(), ...o }); }
  /** One frame of a sick car: stage 1 thin smoke, 2 thick smoke, 3 flames, 4 burnt out. at: where it comes from. */
  car(dt, at, vx, vz, stage, wide = .5) {
    const r = () => Math.random() - .5, few = this.n < 150 ? .6 : 1, go = n => Math.random() < n * few * dt; if (!stage) return;
    if (stage === 1 && go(13)) this.add('soot', at.x + r() * wide, at.y, at.z + r() * wide, vx * .3 + r(), 1.1 + Math.random(), vz * .3 + r(), 1.5, .4, 2, .28, { tone: .5 });
    if (stage === 2 && go(20)) this.add('soot', at.x + r() * wide, at.y, at.z + r() * wide, vx * .3 + r(), 1.5 + Math.random(), vz * .3 + r(), 2.1, .5, 2.9, .5, { tone: .07 });
    if (stage >= 3) { if (go(stage === 3 ? 46 : 24)) this.add('flame', at.x + r() * wide * 1.7, at.y - .1, at.z + r() * wide * 1.7, vx * .5 + r() * .8, 1.9 + Math.random() * 1.7, vz * .5 + r() * .8, .45 + Math.random() * .4, .85, .25, .8); if (go(18)) this.add('soot', at.x + r() * wide, at.y + .7, at.z + r() * wide, vx * .3 + r(), 2.2 + Math.random(), vz * .3 + r(), 2.6, .7, 3.6, .55, { tone: .03 }); }
  }
  boom(x, y, z) {
    const r = () => Math.random() - .5, q = this.n < 150 ? .55 : 1; this.add('flash', x, y + 1.6, z, 0, 0, 0, .2, 8, 11, .75);
    for (let i = 0; i < 34 * q; i++) { const a = Math.random() * 6.283, v = 3 + Math.random() * 9; this.add('flame', x + r(), y + .3 + Math.random(), z + r(), Math.sin(a) * v, 1.5 + Math.random() * 8, Math.cos(a) * v, .55 + Math.random() * .75, 1.3, 3.7, .95, { drag: 3.4 }); }
    for (let i = 0; i < 26 * q; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 5; this.add('soot', x + r() * 2, y + .6 + Math.random() * 1.5, z + r() * 2, Math.sin(a) * v, 2 + Math.random() * 4.5, Math.cos(a) * v, 2.6 + Math.random() * 1.8, 1.6, 5.4, .62, { tone: .025, drag: 1.7 }); }
  }
  update(dt) {
    if (!this.on) return; let n = 0; this.d.forEach((q, i) => {
      if (q.l <= 0) { this.k[i * 3] = 0; return; } q.l -= dt; n++; const f = Math.exp(-q.drag * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f + (q.k === 0 ? 2.4 : 1) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const t = 1 - Math.max(0, q.l) / q.T; this.p[i * 3] = q.x; this.p[i * 3 + 1] = q.y; this.p[i * 3 + 2] = q.z; let r, g, b, a = q.a, add = 0;
      if (q.k === 0) { const u = t * 2.99, j = u | 0, w = u - j, A = HOT[j], B = HOT[j + 1], e = 1.15 * (1 - t) + .45; r = (A[0] + (B[0] - A[0]) * w) * e; g = (A[1] + (B[1] - A[1]) * w) * e; b = (A[2] + (B[2] - A[2]) * w) * e; a *= Math.min(1, (1 - t) * 2.2); add = .35 * (1 - t); } else if (q.k === 1) { r = g = b = q.tone * this.day; a *= Math.min(1, t * 7) * (1 - t) ** .8; } else { r = 2; g = 1.2; b = .5; a *= (1 - t) ** 2; add = 1; }
      this.c.set([r, g, b, a], i * 4); this.k[i * 3] = q.s0 + (q.s1 - q.s0) * Math.sqrt(t); this.k[i * 3 + 1] = add; this.k[i * 3 + 2] = q.seed;
    }); this.on = n; this.m.visible = n > 0; for (const k of ['position', 'col', 'k']) this.m.geometry.attributes[k].needsUpdate = true;
  }
}
export const stageOf = (h, dead) => (dead ? 4 : h >= 1 ? 3 : h > .6 ? 2 : h > .3 ? 1 : 0);

/* ---------- other cars that were knocked over ---------- */
export class Wrecks {
  constructor(W, bits) { this.W = W; this.b = bits; this.l = new Set(); }
  /** m was pushed by dv along (nx, nz) at (px, pz) */
  blow(m, nx, nz, dv, px, pz, rel) {
    if (m.bus || m.city) return; // too heavy to throw
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw), nl = nx * c - nz * s, nf = nx * s + nz * c; if (rel > 2.2) zone(m.dent ??= [0, 0, 0, 0], nl, nf, clamp((rel - 1.5) * .055, 0, .8)); if (m.tum || m.friend || this.W.guest?.()) return; const J = m.J ?? m; if (!J.W) return;
    const L = launch(nl, nf, dv, clamp(m.spin || 0, -3, 3), J.H > 1.6 ? 1.25 : 1); if (!L) return; const q = (m.mass ?? 1150) / 1520, F = J.F, B = J.B, wb = J.wb;
    m.tum = new Tumble({ W: J.W, F, B, H: J.H, h: J.H > 1.6 ? .64 : .54, m: m.mass ?? 1150, Ip: 2300 * q, Iz: 1950 * q, Ir: 620 * q, tr: J.W - .13, za: wb / 2, zb: -wb / 2 }, this.W, m.x, m.z, m.yaw, m.vx, L.vy, m.vz, L.ox, L.oy, L.oz); m.tum.self = m; m.pose = new THREE.Matrix4(); m.rest = 0; this.l.add(m);
  }
  update(dt) {
    for (const m of this.l) { const T = m.tum; if (!T || m.on === false || m.gone) { this.l.delete(m); clean(m); continue; }
      if (!T.done) { T.update(dt); for (const h of T.hits) if (h[4] > 2.5) { this.b.spark(T.p.x + h[0][0], .1 + (h[0][1] < 0 ? 0 : .3), T.p.z + h[0][2], T.v.x * .5, T.v.z * .5, Math.min(12, h[4] * 1.5)); if (h[1] || h[3]) { const s = Math.sin(T.yaw), c = Math.cos(T.yaw); zone(m.dent ??= [0, 0, 0, 0], h[1] * c - h[3] * s, h[1] * s + h[3] * c, Math.min(.5, h[4] * .03)); } } m.x = T.p.x; m.z = T.p.z; m.y = T.p.y - T.D.h; m.yaw = T.yaw; m.vx = T.v.x; m.vz = T.v.z; m.v = 0; m.spin = 0; T.matrix(m.pose); if (T.done) { m.vx = m.vz = 0; if (T.done === 'wheels') { m.y = this.W.height(m.x, m.z); m.pose = null; } } }
      else { m.vx = m.vz = 0; m.spin = 0; m.rest += dt; }
    }
  }
}
export function clean(m) { m.tum = m.pose = null; m.dent = null; m.rest = 0; }
