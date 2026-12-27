// Shared car paint material, loader for the baked road cars and the instanced fleet that draws traffic and parked cars.
import * as THREE from 'three';
import { get } from './early.js';
export function carMaterial(t, inst, box) { // t: col, orm (R paint mask, G rough, B metal), nor, aux (R front lamps, G tail lamps, B wheel-arch cut-out)
  const m = new THREE.MeshPhysicalMaterial({ map: t.col, normalMap: t.nor, roughnessMap: t.orm, metalnessMap: t.orm, clearcoatMap: t.orm, roughness: 1, metalness: 1, clearcoat: .8, clearcoatRoughness: .26 });
  const lamp = m.userData.lamp = { value: new THREE.Vector2() }, sig = m.userData.sig = { value: new THREE.Vector2() }; // x front, y tail; sig: left and right turn signal lit
  m.onBeforeCompile = s => { // instance attribute brake: -1 lamps off, 0 rolling, 1 braking, +4 left signal lit, +8 right signal lit
    s.uniforms.uAux = { value: t.aux }; s.uniforms.uLamp = lamp; if (!inst) s.uniforms.uSig = sig;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${inst ? 'attribute float brake;attribute vec4 dent;uniform vec4 uBox;varying float vBr;float wb(vec3 p){return .5+.5*sin(p.x*9.1+1.7*sin(p.y*7.3+p.z*3.1))*cos(p.z*8.3+1.3*sin(p.x*5.9));}' : ''}varying float vSx;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvSx=position.x;${inst ? 'vBr=brake;transformed+=dq;' : ''}`);
    if (inst) { s.uniforms.uBox = box; s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 dq=vec3(0.);if(dent.x+dent.y+dent.z+dent.w>.01){vec3 p=position;float u=wb(p),g=wb(p.zxy*1.7+3.),up=smoothstep(.1,.5,p.y);
      float a=dent.x*smoothstep(uBox.x-1.25,uBox.x,p.z),b=dent.y*(1.-smoothstep(uBox.y,uBox.y+1.15,p.z)),c=dent.z*smoothstep(uBox.z-.5,uBox.z,p.x)*(1.-smoothstep(.3,1.7,abs(p.z))),d=dent.w*smoothstep(uBox.z-.5,uBox.z,-p.x)*(1.-smoothstep(.3,1.7,abs(p.z)));
      dq.z=(-a*(.38+.3*u)+b*(.34+.3*u));dq.x=(-c+d)*(.2+.2*u);dq.y=(a+b)*(u-.45)*.3*up+(c+d)*(g-.5)*.16;dq.x+=(a+b)*(g-.5)*.22;float k=clamp(a+b+c+d,0.,1.);objectNormal=normalize(objectNormal+k*vec3(g-.5,u-.5,wb(p.yzx*2.+7.)-.5)*1.5);}`); }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uAux;uniform vec2 uLamp;varying float vSx;${inst ? 'varying float vBr;' : 'uniform vec2 uSig;'}`)
      .replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv);vec3 ax=texture2D(uAux,vMapUv).rgb;if(ax.b>.5)discard;
        float pm=texture2D(roughnessMap,vMapUv).r;vec3 pc=diffuseColor.rgb;`)
      .replace('#include <color_fragment>', `${inst ? 'pc*=vColor.rgb;' : ''}diffuseColor.rgb=tx.rgb+pc*pm;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=max(max(roughnessFactor,.17),max(.46*metalnessFactor,.4*pm));') // satin rather than mirror: lamps and sun leave a soft sheen, not a dazzling spot
      .replace('#include <emissivemap_fragment>', `float sg=${inst ? 'floor((vBr+1.5)/4.)' : 'uSig.x+2.*uSig.y'};float br=${inst ? 'vBr-sg*4.' : '0.'};float am=smoothstep(.42,.5,abs(vSx))*(vSx>0.?mod(sg,2.):step(1.5,sg));if(br>-.5)totalEmissiveRadiance+=mix(ax.r*vec3(1.,.96,.88)*uLamp.x+ax.g*vec3(1.,.05,.03)*(uLamp.y+br*5.),(ax.r+ax.g)*vec3(1.,.3,.01)*5.,am);`);
  };
  m.customProgramCacheKey = () => 'car' + !!inst;
  return m;
}
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const geo = q => {
  const g = new THREE.BufferGeometry(), p = Float32Array.from(dec(q.p, Int16Array), v => v / 10000), n = dec(q.n, Int8Array);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n, v => v / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(dec(q.u, Uint16Array), 2, true)); g.setIndex(new THREE.BufferAttribute(dec(q.i, q.w ? Uint32Array : Uint16Array), 1)); return g;
};
export async function loadModel(base, id, size, side = size, fine = false) { // side: resolution of the maps that are not colour; fine: also the detailed version, for the player's own car
  const json = get(base + `cars/${id}.json`).then(r => { if (!r.ok) throw new Error(id + ' ' + r.status); return r.json(); }), [tex, J, more] = await Promise.all([skin(base, id, size, side), json, fine ? get(base + `cars/${id}_hi.json`).then(r => (r.ok ? r.json() : null), () => null) : null]); if (more) Object.assign(J, more);
  return { ...J, ...shapes(J), id, tex };
}
async function skin(base, id, size, side) {
  const L = new THREE.TextureLoader(), T = await Promise.all(['col', 'orm', 'nor', 'aux'].map(k => new Promise((ok, no) => L.load(base + `cars/${id}_${k}.webp`, t => {
    const px = k === 'col' ? size : side; if (px < t.image.width) { const c = document.createElement('canvas'); c.width = c.height = px; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(t.image, 0, 0, px, px); t = new THREE.CanvasTexture(c); }
    t.flipY = false; t.anisotropy = 8; if (k === 'col') t.colorSpace = THREE.SRGBColorSpace; ok(t);
  }, undefined, no))));
  return { col: T[0], orm: T[1], nor: T[2], aux: T[3] };
}
function shapes(J) { const G = {}; for (const k of ['body', 'wheel', 'bodyLo', 'wheelLo', 'far', 'hi', 'hwheel', 'glass']) if (J[k]) G[k] = geo(J[k]); // hi, hwheel, glass: finer versions for the player's own car
  return G;
}
/** Every road car in its plainest form, from one small file: what the fleet starts with. loadNear brings the closer versions of one car, Fleet.make builds them. */
export async function loadNear(base, id) { const r = await get(base + `cars/${id}.json`); if (!r.ok) throw new Error(id + ' ' + r.status); const J = await r.json(); delete J.far; return shapes(J); }
export async function loadFar(base, size, side) {
  const r = await get(base + 'cars/far.json'); if (!r.ok) throw new Error('cars ' + r.status); const A = await r.json();
  return Promise.all(IDS.map(async id => ({ ...A[id], ...shapes(A[id]), id, tex: await skin(base, id, size, side) })));
}

export const IDS = ['cobalt', 'gentra', 'malibu', 'damas', 'k5', 'han', 'song', 'seal'];
// Every frame: begin(camera), add(...) for each visible car, end(). Three detail levels per model.
export class Fleet {
  constructor(scene, models, Q, glow) {
    this.near = [11, 18, 26][Q.detail]; this.mid = [32, 55, 80][Q.detail]; this.reach = [120, 230, 380][Q.detail]; this.full = [this.near, this.mid, this.reach]; this.m = {}; this.mats = [];
    this.scene = scene; this.shadows = true;
    for (const J of models) { const mat = carMaterial(J.tex, true, { value: new THREE.Vector4(J.F, J.B, J.W, J.H) }); if (!Q.detail) { mat.clearcoat = 0; mat.clearcoatMap = null; } this.mats.push(mat); this.m[J.id] = { J, mat, im: {} }; this.m[J.id].im = this.make(J.id, J); }
    this.sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, color: '#000', transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 }), 700); this.sh.frustumCulled = false; this.sh.renderOrder = 1; this.sh.count = 0; scene.add(this.sh);
    this.F = new THREE.Frustum(); this.P = new THREE.Matrix4(); this.S = new THREE.Sphere(new THREE.Vector3(), 3.4); this.lamps = new THREE.Vector2();
  }
  /** Build the meshes for those versions of a car that G holds; put them into m[id].im to use them. Until the closer ones are there, the far one is drawn at any distance. */
  make(id, G) {
    const { mat } = this.m[id], im = {};
    for (const [k, cap, sh] of [['body', 24, 1], ['wheel', 96, 1], ['bodyLo', 90, 1], ['wheelLo', 360, 0], ['far', 420, 0]]) {
      const s = G[k]; if (!s) continue; const g = new THREE.BufferGeometry(); g.index = s.index; for (const a in s.attributes) g.setAttribute(a, s.attributes[a]);
      const br = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); br.setUsage(THREE.DynamicDrawUsage); g.setAttribute('brake', br); const dn = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); dn.setUsage(THREE.DynamicDrawUsage); g.setAttribute('dent', dn);
      const o = new THREE.InstancedMesh(g, mat, cap); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); o.instanceColor.setUsage(THREE.DynamicDrawUsage);
      o.frustumCulled = false; o.castShadow = !!sh && this.shadows; o.receiveShadow = k !== 'far'; o.count = 0; o.visible = false; o.br = br; o.dn = dn; o.dirty = false; o.cap = cap; this.scene.add(o); im[k] = o;
    }
    return im;
  }
  detail(near, reach, shadows) { this.near = this.full[0] * near; this.mid = this.full[1] * near; this.reach = this.full[2] * reach; this.shadows = shadows; for (const k in this.m) for (const j of ['body', 'wheel', 'bodyLo']) if (this.m[k].im[j]) this.m[k].im[j].castShadow = shadows; }
  envMap(t, k) { for (const m of this.mats) { m.envMap = t; m.envMapIntensity = k; m.needsUpdate = true; } }
  light(night) { for (const m of this.mats) m.userData.lamp.value.set(night > .2 ? 3.2 : .25, night > .2 ? .7 : .4); }
  begin(cam) { this.cam = cam.position; cam.updateMatrixWorld(); this.P.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.F.setFromProjectionMatrix(this.P); for (const k in this.m) for (const j in this.m[k].im) this.m[k].im[j].count = 0; this.sh.count = 0; }
  put(o, el, c, br, dn) { if (o.count >= o.cap) return; const i = o.count++; if (dn) { o.dn.array.set(dn, i * 4); o.dirty = true; } else if (o.dn.array[i * 4] + o.dn.array[i * 4 + 1] + o.dn.array[i * 4 + 2] + o.dn.array[i * 4 + 3]) { o.dn.array.fill(0, i * 4, i * 4 + 4); o.dirty = true; } o.instanceMatrix.array.set(el, i * 16); o.instanceColor.array.set(c, i * 3); o.br.array[i] = br; }
  add(id, x, y, z, yaw, c, br, spin = 0, steer = 0, dent = null, pose = null) { // c linear rgb
    const dx = x - this.cam.x, dz = z - this.cam.z, d = Math.hypot(dx, dz); if (d > this.reach) return; if (d > 13) { this.S.center.set(x, 1, z); if (!this.F.intersectsSphere(this.S)) return; }
    if (d < 5 && this.cam.y < y + 2.9) { const { J } = this.m[id], s = Math.sin(yaw), k = Math.cos(yaw), l = -(dx * s + dz * k), w = -(dx * k - dz * s); if (l < J.F + .5 && l > J.B - .3 && Math.abs(w) < J.W + .3) return; } // the camera hangs over or inside this car, which waits right behind the player: it would fill the screen
    const { J, im } = this.m[id], s = Math.sin(yaw), k = Math.cos(yaw), hi = d < this.near, far = d > this.mid || !im.body; EL.set([k, 0, -s, 0, 0, 1, 0, 0, s, 0, k, 0, x, y, z, 1]); if (pose) EL.set(pose.elements);
    if (!pose && this.sh.count < 700 && d < this.reach * .7) { const w = J.W * 2 + .75, l = J.F - J.B + .7, m = (J.F + J.B) / 2; E2.set([k * w, 0, -s * w, 0, 0, 1, 0, 0, s * l, 0, k * l, 0, x + s * m, y + .022, z + k * m, 1]); this.sh.instanceMatrix.array.set(E2, this.sh.count++ * 16); }
    if (far) { this.put(im.far, EL, c, br, dent); return; }
    this.put(hi ? im.body : im.bodyLo, EL, c, br, dent); const wo = J.W - J.tw / 2 - .03, wm = hi ? im.wheel : im.wheelLo;
    for (const sx of [1, -1]) for (const sz of [1, -1]) { // car yaw * hub offset * steering * (mirror for the right side) * rolling
      const a = (pose ? 0 : yaw) + (sz > 0 ? steer : 0) + (sx < 0 ? Math.PI : 0), ca = Math.cos(a), sa = Math.sin(a), t = sx * spin, ct = Math.cos(t), st = Math.sin(t), ox = sx * wo, oz = sz * J.wb / 2;
      E2.set([ca, 0, -sa, 0, sa * st, ct, ca * st, 0, sa * ct, -st, ca * ct, 0, x + k * ox + s * oz, y + J.r, z - s * ox + k * oz, 1]); if (pose) { E2[12] = ox; E2[13] = J.r; E2[14] = oz; PM.multiplyMatrices(pose, WM.fromArray(E2)); E2.set(PM.elements); } this.put(wm, E2, c, br);
    }
  }
  end() { for (const k in this.m) for (const j in this.m[k].im) { const o = this.m[k].im[j]; o.visible = o.count > 0; if (!o.count) continue; o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, o.count * 16); o.instanceColor.clearUpdateRanges(); o.instanceColor.addUpdateRange(0, o.count * 3); o.br.clearUpdateRanges(); o.br.addUpdateRange(0, o.count); o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = o.br.needsUpdate = true; if (o.dirty) { o.dn.needsUpdate = true; o.dirty = false; } } this.sh.instanceMatrix.needsUpdate = true; this.sh.visible = this.sh.count > 0; }
}
const PM = new THREE.Matrix4(), WM = new THREE.Matrix4(), EL = new Float32Array(16), E2 = new Float32Array(16);

export const MASS = { damas: 830, cobalt: 1120, gentra: 1170, malibu: 1540, k5: 1500, han: 2170, song: 1720, seal: 1980 };
// Cars left at the kerb and in car parks. They only move when something hits them.
const PCOL = ['#c2c2be', '#c2c2be', '#c6c6c1', '#bdbcb5', '#8f9497', '#5f656a', '#17191c', '#17191c', '#2c3238', '#7d1512', '#143a78', '#a08f70', '#23483a', '#4b2320'].map(c => new THREE.Color(c)), LIN = PCOL.map(c => [c.r, c.g, c.b]);
const MIX = [['cobalt', .28], ['gentra', .54], ['damas', .67], ['malibu', .77], ['k5', .84], ['song', .91], ['han', .95], ['seal', 1.01]];
export const pick = r => MIX.find(q => r < q[1])[0];
export const colour = (id, r) => (id === 'damas' ? LIN[r < .8 ? 0 : 5] : LIN[r * LIN.length | 0]);
export class Parked {
  constructor(W, Grid, models) { this.W = W; this.act = new Set(); this.g = W.parked = new Grid(8); this.b = new Grid(60); W.moreGrids = [this.g, this.b]; this.J = Object.fromEntries(models.map(m => [m.id, m])); }
  add(t) {
    this.g.tag = this.b.tag = t.key; for (const [x, , z, yaw] of t.parked) {
      const r = Math.abs(Math.sin(x * 91.7 + z) * 43758.5) % 1, r2 = Math.abs(Math.sin(z * 37.1 + x) * 24634.6) % 1, id = pick(r), m = this.J[id];
      const c = { x, z, y: this.W.height(x, z), yaw: yaw + (r2 - .5) * .07, id, c: colour(id, r2), vx: 0, vz: 0, spin: 0, still: 1, J: m, hw: m.W - .02, hl: (m.F - m.B) / 2, mass: MASS[id], onHit: q => this.act.add(q) };
      this.reg(c); this.b.add(x, z, x, z, c);
    }
    this.g.tag = this.b.tag = null;
  }
  reg(c) { this.g.add(c.x - 3.4, c.z - 3.4, c.x + 3.4, c.z + 3.4, c); }
  /** Take away every car whose body, not just its middle, comes nearer than r. */
  sweep(x, z, r) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of this.g.at(x + i * 6, z + j * 6) ?? []) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; if (Math.hypot(Math.max(0, Math.abs(dx * s + dz * k) - c.hl), Math.max(0, Math.abs(dx * k - dz * s) - c.hw)) < r) c.gone = 1; } }
  clear(x, z, r) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of this.g.at(x + i * 6, z + j * 6) ?? []) if (Math.hypot(c.x - x, c.z - z) < r) c.gone = 1; }
  update(dt) { // locked wheels scrub the speed off quickly
    for (const c of this.act) { if (c.tum) { if (c.tum.done) { this.act.delete(c); this.g.tag = c.T; this.reg(c); this.g.tag = null; } continue; } const v = Math.hypot(c.vx, c.vz), k = Math.max(0, 1 - 6.2 * dt / (v || 1)); c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.spin * dt; c.vx *= k; c.vz *= k; c.spin *= Math.max(0, 1 - 4 * dt); if (v < .05 && Math.abs(c.spin) < .03) { c.vx = c.vz = c.spin = 0; this.act.delete(c); this.g.tag = c.T; this.reg(c); this.g.tag = null; } }
  }
  draw(F) { const R = F.reach, p = F.cam, N = F.parkedNear = []; for (let i = Math.floor((p.x - R) / 60); i <= (p.x + R) / 60; i++) for (let j = Math.floor((p.z - R) / 60); j <= (p.z + R) / 60; j++) for (const c of this.b.cell(i, j) ?? []) if (!c.gone) { if (Math.abs(c.x - p.x) < 20 && Math.abs(c.z - p.z) < 20) N.push(c); F.add(c.id, c.x, c.y, c.z, c.yaw, c.c, -1, 0, 0, c.dent, c.pose); } }
}
