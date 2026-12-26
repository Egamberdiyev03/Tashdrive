// Builds the city tile by tile while the car drives: ground, buildings, trees, street furniture, landmarks, plus the lookup structures physics needs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { street } from './street.js';
import { transit } from './transit.js';
import { grounded } from './look.js';
import { landmarks } from './landmarks.js';
import { Mesher, Grid, KERB, hash, fromB64 } from './mesh.js';
import { decode, T, G } from './tiles.js';

const V3 = THREE.Vector3;
export { Grid };
export const night = { value: 0 };          // 0 day .. 1 night, shared by shaders
const camPos = { value: new V3() };

// Large-scale tone variation in world space, hides texture repetition on the ground
function macro(mat, amount, scale = 1, mix2 = 0, big = null) { // big: a photo of 31 m of worn asphalt laid over the fine one: cracks, seams, tyre marks. // mix2: blend in a second, turned and enlarged copy so that the repeat cannot be seen
  mat.onBeforeCompile = s => {
    if (big) s.uniforms.bigT = { value: big };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;${big ? 'uniform sampler2D bigT;' : ''}
      float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `${mix2 ? 'diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,mat2(.8,-.6,.6,.8)*vMapUv*.37+.31),smoothstep(.36,.64,n2(vW.xz*.11+19.)));' : '#include <map_fragment>'}
      {vec2 q=vW.xz*${scale.toFixed(2)};float m=n2(q*.035)*.45+n2(q*.13)*.33+n2(q*.6)*.22;diffuseColor.rgb*=1.+(m-.5)*${amount.toFixed(2)};${big ? 'float bg=mix(texture2D(bigT,vW.xz/31.).r,texture2D(bigT,vec2(-vW.z,vW.x)/47.+.37).r,smoothstep(.35,.65,n2(vW.xz*.021+7.)));diffuseColor.rgb*=mix(1.,bg*2.,.7);' : ''}}`);
  };
  mat.customProgramCacheKey = () => `macro${amount}_${scale}_${mix2}_${!!big}`;
  return mat;
}

// models travel as base64 inside JSON because some hosts serve .glb only as a download
export const glb = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url.split('/').pop() + ' ' + r.status); return fromB64((await r.json()).glb).buffer; };

/** city: the parsed city.json. Resolves to W: lookups for physics plus goto() / update() that keep the tiles around the car loaded. */
export async function buildWorld(scene, city, Q, base, step) {
  const W = { leafGlow: { value: .3 }, time: { value: 0 }, night, camPos, dyn: [], tiles: new Map(), signals: [], onTile: [], offTile: [] };
  const lights = [], S = Q.tex, std = o => new THREE.MeshStandardMaterial(o);

  /* ---------- materials ---------- */
  await step('Yo‘llar');
  const C = TX.plain(256, [176, 172, 163], 0.25);
  const loader = new THREE.TextureLoader();
  const load = (u, srgb = true) => new Promise((ok, no) => loader.load(base + u, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, no));
  const photo = async (n, k = 1) => { const [map, normalMap] = await Promise.all([load(`tex/${n}.webp`), load(`tex/${n}_n.webp`, false)]); return { map, normalMap, normalScale: new THREE.Vector2(k, k) }; }; // real surfaces, photographed (Poly Haven, CC0)
  const [grassT, A, P, Y, stucco, roofT, bigT, detailT] = await Promise.all([load('tex/grass.jpg'), photo('road', .4), photo('pave'), photo('yard'), photo('wall', .7), load('tex/roof.webp'), load('tex/road_m.webp', false), load('tex/detail.webp', false)]);
  const ground = { // material, metres per texture repeat (divides the tile size), height
    road: [macro(std({ ...A, roughness: .93 }), 0.3, 1, 1, bigT), 2.5, 0],
    pave: [macro(std({ ...P, roughness: 0.86 }), 0.35), 2, KERB - 0.008],
    grass: [macro(std({ map: grassT, color: '#c2bf98', roughness: 1 }), 0.8, 1, 1), 5, KERB - 0.008],
    yard: [macro(std({ ...Y, roughness: 1 }), 0.55, 1, 1), 2.5, KERB - 0.016],
    water: [std({ color: '#2f6470', roughness: 0.06, metalness: 0.25 }), 5, 0.06],
  };
  const curbM = std({ ...C, vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const markM = std({ map: TX.plain(256, [226, 226, 220], 0.55, 1, 40).map, vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  await step('Binolar');
  const F = {};
  for (const k of [0, 1, 2, 3, 6, 7, 8, 9]) {
    F[k] = std({ ...TX.facade(k, S), vertexColors: true, roughness: 1, metalness: 1, emissive: '#fff', emissiveIntensity: 0, envMapIntensity: 1.1 }); lights.push([F[k], k === 6 ? 0.5 : 1.25]);
    await step();
  }
  F.shop = std({ ...TX.shops(S), vertexColors: true, roughness: 1, metalness: 1, emissive: '#fff', emissiveIntensity: 0 }); lights.push([F.shop, 1.5]);
  const PICK = { 0: [.7, 0, .3], 1: [.1, 0, .9], 2: [.3, 0, .7], 3: [0, 0, 0], 6: [.4, 0, .6], 7: [0, 1, 0], 8: [.6, 0, .4], 9: [1, 0, 0], shop: [.8, 0, .2] }; // which photographed wall shows between the windows: plaster, brick, concrete
  for (const k in F) { // own headlights must not blind the driver in window glass
    const pick = new V3(...PICK[k]); F[k].onBeforeCompile = s => {
      s.uniforms.detailT = { value: detailT }; s.uniforms.pick = { value: pick }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW,vFN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFW=(modelMatrix*vec4(transformed,1.)).xyz;vFN=mat3(modelMatrix)*normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW,vFN;uniform sampler2D detailT;uniform vec3 pick;').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        {float w=smoothstep(.55,.8,roughnessFactor)*step(.001,pick.x+pick.y+pick.z);vec2 q=vec2(abs(vFN.x)>abs(vFN.z)?vFW.z:vFW.x,vFW.y);float v=dot(texture2D(detailT,pick.y>.5?q/1.05:q/2.6).rgb,pick)*2.,v2=texture2D(detailT,q/vec2(9.,17.)).r*2.;diffuseColor.rgb*=mix(1.,v*mix(1.,v2,.55),w);}`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(1.1));'); }; F[k].customProgramCacheKey = () => 'facade'; }
  F.trim = std({ ...stucco, vertexColors: true, roughness: 0.9 });
  const rib = document.createElement('canvas'); rib.width = 64; rib.height = 64; { const g = rib.getContext('2d'), q = g.createLinearGradient(0, 0, 64, 0); q.addColorStop(0, '#9a9a9a'); q.addColorStop(.5, '#fff'); q.addColorStop(1, '#9a9a9a'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  const ribT = new THREE.CanvasTexture(rib); ribT.wrapS = ribT.wrapT = THREE.RepeatWrapping; ribT.colorSpace = THREE.SRGBColorSpace; ribT.anisotropy = 8;
  F.sheet = std({ map: ribT, vertexColors: true, roughness: 0.55, metalness: 0.25 });
  F.flat = std({ map: roofT, vertexColors: true, roughness: 0.95 });
  F.dome = std({ map: ribT, color: '#fff', vertexColors: true, roughness: 0.25, metalness: 0.15 });


  for (const k of ['trim', 'sheet', 'shop', 0, 1, 2, 3, 6, 7, 8, 9]) if (F[k]) grounded(F[k]);

  /* ---------- lookups for physics ---------- */
  W.walls = new Grid(8); W.posts = new Grid(8); W.treeGrid = new Grid(24); W.lampGrid = new Grid(40);
  const grids = [W.walls, W.posts, W.treeGrid, W.lampGrid];
  const wall = (x0, z0, x1, z1) => W.walls.add(Math.min(x0, x1) - 1.2, Math.min(z0, z1) - 1.2, Math.max(x0, x1) + 1.2, Math.max(z0, z1) + 1.2, [x0, z0, x1, z1]);
  const post = (x, z, r) => W.posts.add(x - r - 1.2, z - r - 1.2, x + r + 1.2, z + r + 1.2, [x, z, r]);
  const CELL = 6, NC = Math.ceil(T / CELL) + 1; // each tile keeps its own triangle lookup in 5 cm units
  const surf = (x, z, a, b) => {
    const ix = Math.floor(x / T), iy = Math.floor(-z / T), t = W.tiles.get(ix + '_' + iy); if (!t?.tri) return -1; const u = (x - ix * T) / G, v = (-z - iy * T) / G, l = t.tri[(u * G / CELL | 0) + (v * G / CELL | 0) * NC]; if (!l) return 0;
    const I = t.triI, V = t.V; for (let k = 0; k < l.length; k++) { const q = l[k], kind = q & 3; if (kind !== a && kind !== b) continue; const i = q >> 2, a0 = I[i] * 2, b0 = I[i + 1] * 2, c0 = I[i + 2] * 2, ax = V[a0], ay = V[a0 + 1], bx = V[b0], by = V[b0 + 1], cx = V[c0], cy = V[c0 + 1]; if ((bx - ax) * (v - ay) - (by - ay) * (u - ax) >= 0 && (cx - bx) * (v - by) - (cy - by) * (u - bx) >= 0 && (ax - cx) * (v - cy) - (ay - cy) * (u - cx) >= 0) return kind + 1; }
    return 0;
  }; // 1 road, 2 paving, 3 lawn, 0 bare ground, -1 not loaded
  W.onRoad = (x, z) => { const s = surf(x, z, 0, 0); return s === 1 || s === -1; };
  W.onGrass = (x, z) => { const s = surf(x, z, 0, 1); return s === 0; };
  W.height = (x, z) => (W.onRoad(x, z) ? 0 : KERB);
  const lawn = (x, z) => surf(x, z, 2, 2) === 3;

  /* ---------- adding things to a tile ---------- */
  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), UP = new V3(0, 1, 0), SC = new V3(), PS = new V3(), CL = new THREE.Color();
  // far: hide beyond this distance; shadow: 0 never, 1 only near the car
  const put = (t, o, { far = 1e9, shadow = false, receive = true, own = true } = {}) => {
    o.receiveShadow = receive; o.castShadow = false; o.matrixAutoUpdate = false; t.group.add(o); o.updateMatrixWorld(true); const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
    const e = { o, x: s.center.x + t.ox, z: s.center.z + t.oz, r: s.radius, far, shadow, own }; t.items.push(e); see(e); return o;
  };
  let sx = 1e9, sz = 1e9; const shR = Q.reach * 1.7 + 40;
  const see = e => { const d = Math.hypot(e.x - sx, e.z - sz) - e.r; e.o.visible = d < e.far; e.o.castShadow = e.shadow && d < shR; };
  function* instances(t, geo, mat, list, { cell = 250, set, color, ...o } = {}) {
    const C = new Map(); for (const e of list) { const k = cell ? Math.floor(e[0] / cell) * 1000 + Math.floor(e[2] / cell) : 0; (C.get(k) ?? C.set(k, []).get(k)).push(e); }
    for (const l of C.values()) {
      const im = new THREE.InstancedMesh(geo, mat, l.length);
      l.forEach((e, i) => { set(e); PS.x -= t.ox; PS.z -= t.oz; M4.compose(PS, QT, SC); im.setMatrixAt(i, M4); if (color) im.setColorAt(i, color(e, CL)); });
      im.computeBoundingSphere(); put(t, im, o); yield;
    }
  }
  const at = e => { PS.set(e[0], e[1], e[2]); QT.setFromAxisAngle(UP, e[3]); SC.set(1, 1, 1); };

  /* ---------- ground ---------- */
  function* groundTile(t) {
    const n = t.V.length / 2, base = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) base[i] = t.V[i] * G;
    const total = t.layers.road.length + t.layers.pave.length + t.layers.grass.length, I = new Uint32Array(total), cells = new Array(NC * NC); let at0 = 0;
    for (const k in ground) {
      const [mat, rep, y] = ground[k], idx = t.layers[k], m = idx.length; if (!m) continue;
      const map = new Int32Array(n).fill(-1), p = [], u = [], ii = new Uint32Array(m); let c = 0;
      for (let i = 0; i < m; i++) { const v = idx[i]; if (map[v] < 0) { map[v] = c++; p.push(base[v * 2], y, -base[v * 2 + 1]); u.push(base[v * 2] / rep, base[v * 2 + 1] / rep); } ii[i] = map[v]; }
      const g = new THREE.BufferGeometry(), nr = new Int8Array(c * 4); for (let i = 1; i < c * 4; i += 4) nr[i] = 127;
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(c < 65536 ? new Uint16Array(ii) : ii, 1)); g.computeBoundingSphere(); put(t, new THREE.Mesh(g, mat)); yield;
      const kind = k === 'road' ? 0 : k === 'pave' ? 1 : k === 'grass' ? 2 : -1; if (kind < 0) continue;
      for (let i = 0; i < m; i += 3) {
        const a = idx[i], b = idx[i + 1], d = idx[i + 2]; I[at0] = a; I[at0 + 1] = b; I[at0 + 2] = d; const ax = base[a * 2], ay = base[a * 2 + 1], bx = base[b * 2], by = base[b * 2 + 1], cx = base[d * 2], cy = base[d * 2 + 1];
        const i0 = Math.min(ax, bx, cx) / CELL | 0, i1 = Math.max(ax, bx, cx) / CELL | 0, j0 = Math.min(ay, by, cy) / CELL | 0, j1 = Math.max(ay, by, cy) / CELL | 0, big = (i1 - i0) * (j1 - j0) > 6, ref = at0 << 2 | kind;
        for (let q = i0; q <= i1; q++) for (let w = j0; w <= j1; w++) {
          if (big) { // skip cells the triangle misses
            const X = q * CELL, Y = w * CELL, out = (ex, ey, fx, fy) => { const nx = -(fy - ey), ny = fx - ex; return (X + (nx > 0 ? CELL : 0) - ex) * nx + (Y + (ny > 0 ? CELL : 0) - ey) * ny < 0; }; if (out(ax, ay, bx, by) || out(bx, by, cx, cy) || out(cx, cy, ax, ay)) continue;
          }
          const k2 = q + w * NC, l = cells[k2]; l ? l.push(ref) : cells[k2] = [ref];
        }
        at0 += 3; if (i % 600 === 0) yield;
      }
    }
    t.triI = I; t.tri = cells;
    { // kerbs: a face towards the carriageway and a stone top behind it
      const m = new Mesher(t.ox, t.oz); let k = 0; const c = [.8, .8, .8], top = [1, 1, 1];
      for (let e = 0; e < t.edgeN.length; e++) {
        const l = []; for (let i = 0; i < t.edgeN[e]; i++, k++) { const v = t.edgeI[k]; l.push([t.ox + base[v * 2], t.oz - base[v * 2 + 1]]); }
        const N = []; for (let i = 0; i + 1 < l.length; i++) { const dx = l[i + 1][0] - l[i][0], dz = l[i + 1][1] - l[i][1], d = Math.hypot(dx, dz) || 1; N.push([dz / d, -dx / d, d]); }
        const closed = l[0][0] === l.at(-1)[0] && l[0][1] === l.at(-1)[1], O = l.map((p, i) => { const a = N[i - 1] ?? (closed ? N.at(-1) : N[0]), b = N[i] ?? (closed ? N[0] : N.at(-1)), x = a[0] + b[0], z = a[1] + b[1], q = .28 / Math.max(.45, (x * x + z * z) / 2); return [p[0] - x * q, p[1] - z * q]; });
        let s = 0; for (let i = 0; i + 1 < l.length; i++) {
          const a = l[i], b = l[i + 1], [nx, nz, d] = N[i], u0 = s / 1.25, u1 = (s + d) / 1.25; s += d;
          m.quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], KERB, a[1]], [b[0], KERB, b[1]], [nx, 0, nz], [[u1, 0], [u0, 0], [u0, .1], [u1, .1]], c);
          m.quad([a[0], KERB, a[1]], [O[i][0], KERB, O[i][1]], [O[i + 1][0], KERB, O[i + 1][1]], [b[0], KERB, b[1]], [0, 1, 0], [[u0, 0], [u0, .22], [u1, .22], [u1, 0]], top);
        }
        if (e % 8 === 7) yield;
      }
      if (m.count) put(t, new THREE.Mesh(m.geometry(), curbM), { far: Q.fine * 2.4 }); yield;
    }
    { // painted lines
      const m = new Mesher(t.ox, t.oz), paint = (x, z, c, s, len, w) => { const L = len / 2, H = w / 2, q = (i, j) => [x + c * L * i - s * H * j, 0.014, z + s * L * i + c * H * j], k = 0.78 + hash(x, z) * 0.2, u = x / 3 % 50, v = z / 3 % 50; m.quad(q(-1, 1), q(1, 1), q(1, -1), q(-1, -1), [0, 1, 0], [[u, v], [u + len / 3, v], [u + len / 3, v + .2], [u, v + .2]], [k, k, k * 0.98]); };
      let c0 = 0; for (const l of t.lanes) {
        const kind = l.e[0], on = kind === 2 ? 1e9 : 3, off = kind === 1 ? 5 : 6; let s = 0;
        for (let i = 0; i + 1 < l.length; i++) {
          const [x0, z0] = l[i], [x1, z1] = l[i + 1], d = Math.hypot(x1 - x0, z1 - z0); if (d < .05) continue; const c = (x1 - x0) / d, n = (z1 - z0) / d;
          if (kind === 2) { for (const o of [-.16, .16]) paint((x0 + x1) / 2 - n * o, (z0 + z1) / 2 + c * o, c, n, d + .05, .13); } // double solid
          else for (let p = -(s % (on + off)); p < d; p += on + off) { const a = Math.max(0, p), b = Math.min(d, p + on); if (b - a > .1) paint(x0 + c * (a + b) / 2, z0 + n * (a + b) / 2, c, n, b - a, .13); }
          s += d;
        }
        if (++c0 % 10 === 0) yield;
      }
      for (const [x, z, a, n] of t.zebra) { const c = Math.cos(a), s = -Math.sin(a); for (let k = 0; k < n; k++) { const o = k - (n - 1) / 2; paint(x - s * o, z + c * o, c, s, 3.6, .5); } }
      for (const [x, z, a, w] of t.bars) paint(x, z, Math.cos(a), -Math.sin(a), .4, w / 10);
      for (const [x, z, a, w] of W.stopLines(t.key)) if (!t.bars.some(b => Math.hypot(b[0] - x, b[1] - z) < 7 && Math.cos(b[2] - a) > .8)) paint(x, z, Math.cos(a), -Math.sin(a), .4, w);
      if (m.count) put(t, new THREE.Mesh(m.geometry(), markM), { far: 420 }); yield;
    }
  }

  /* ---------- buildings ---------- */
  const TINT = { 0: [[1, .97, .9], [1, 1, 1], [.93, .86, .72], [.86, .9, .9], [1, .9, .78]], 1: [[1, 1, 1], [1, .95, .87], [.93, .95, .97], [1, .9, .8]], 2: [[1, 1, 1], [1, .95, .86], [.95, .91, .85], [1, .98, .94]], 3: [[1, 1, 1], [.85, .95, 1], [.9, 1, .95]], 4: [[1, 1, 1]], 5: [[1, 1, 1]], 6: [[1, 1, 1]] };
  const offset = (r, d) => { // mitred outline offset, ring is counter-clockwise in map space
    const n = r.length, out = [];
    for (let i = 0; i < n; i++) {
      const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n];
      let ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1]; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
      let mx = -(az + bz), mz = ax + bx; const q = Math.max(0.35, (mx * mx + mz * mz) / 2) ; mx /= q; mz /= q;
      out.push([b[0] + mx * d, b[1] + mz * d]);
    }
    return out;
  };
  let mesher, balc, acs; // set for the tile that is being built
  function building({ rings, top, bot, st, shop, roof }) {
    const [cx, cz] = rings[0][0], id = hash(cx, cz), b = { g: shop }, detail = Q.detail;
    const area = Math.abs(rings[0].reduce((s, p, i, r) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
    if (roof === 2) return dome(rings[0], area, bot, top);
    if (st === 7) return mast(rings, bot, top);
    if (st === 4) return slab(rings, bot, top);
    if (st === 5) return palace(rings[0], top);
    const shopH = b.g && st !== 0 && top > 8 ? 4.2 : 0;
    const BW = st === 3 ? 4.5 : st === 0 ? 4 : st === 6 ? 3.6 : 3.3, y0 = bot + shopH;
    const fl = Math.max(1, Math.round((top - y0) / (st === 0 ? 3.1 : 3.3))), hip = roof === 1 && ridge(rings[0]);
    const v1 = hash(cz, cx), fk = st === 1 ? (v1 < .45 ? 1 : v1 < .78 ? 7 : 8) : st === 2 && top < 32 ? (v1 < .5 ? 2 : v1 < .84 ? 9 : 8) : st, tint = (TINT[fk] ?? TINT[2])[id * (TINT[fk] ?? TINT[2]).length | 0];
    const M = mesher(cx, cz, fk), X = shopH && mesher(cx, cz, 'shop'), TR = mesher(cx, cz, 'trimd'), PT = mesher(cx, cz, 'trim');
    rings.forEach((r, ri) => {
      for (let i = 0; i < r.length; i++) {
        const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue;
        const n = [-(bz - az) / l, 0, (bx - ax) / l]; // outward: map rings are ccw with y north
        if (bot < 3) wall(ax, az, bx, bz);
        const k = Math.round(l / BW), blank = k < 1 || l < BW * 0.6, off = (hash(ax, bz) * TX.BAYS) | 0;
        const uv = (h0, h1) => blank ? [[.004, h0], [.012, h0], [.012, h1], [.004, h1]] : [[off / TX.BAYS, h0], [(off + k) / TX.BAYS, h0], [(off + k) / TX.BAYS, h1], [off / TX.BAYS, h1]];
        const foff = (id * TX.FLOORS | 0) / TX.FLOORS;
        M.quad([ax, y0, az], [bx, y0, bz], [bx, top, bz], [ax, top, az], n, uv(foff, foff + fl / TX.FLOORS), tint);
        if (shopH) {
          const s = Math.max(1, Math.round(l / 4.6)), so = hash(bx, az) * 12 | 0;
          X.quad([ax, bot, az], [bx, bot, bz], [bx, y0, bz], [ax, y0, az], n, l < 2.4 ? [[.0005, 0], [.002, 0], [.002, 1], [.0005, 1]] : [[so / 12, 0], [(so + s) / 12, 0], [(so + s) / 12, 1], [so / 12, 1]], tint);
        }
        if (!blank && ri === 0 && (st === 1 || st === 2)) for (let q = 0; q < k; q++) for (let f = 0; f < fl; f++) {
          const t = (q + .5) / k, px = ax + (bx - ax) * t, pz = az + (bz - az) * t, py = y0 + f * (top - y0) / fl, col = ((off + q) % TX.BAYS) % 3 === 1;
          if ((fk === 1 || fk === 7) && col && l > 14) balc.push([px + n[0] * .5, py + .62, pz + n[2] * .5, Math.atan2(n[0], n[2]), l / k * .86]);
          else if (fk !== 8 && hash(px * 3, py + pz) < (st === 1 ? .3 : .1)) acs.push([px + n[0] * .22 + (bx - ax) / l * 1.15, py + 1.0, pz + n[2] * .22 + (bz - az) / l * 1.15, Math.atan2(n[0], n[2])]);
        }
      }
      // stone plinth and a string course give the wall real relief close up
      if (bot < .5) for (const [y1, y2, d, c, on] of [[0, st === 0 ? .45 : .75, .07, [.5, .47, .43], !shopH], [y0 - .18, y0 + .14, .2, [.93, .9, .84], !!shopH], [bot + (top - bot) * .999 - 1.1, bot + (top - bot) * .999 - .85, .12, [.95 * tint[0], .93 * tint[1], .9 * tint[2]], fk === 9 || fk === 2]]) if (on) { const o = offset(r, d); for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length, a = o[i], c1 = o[j], l = Math.hypot(c1[0] - a[0], c1[1] - a[1]) || 1, n = [-(c1[1] - a[1]) / l, 0, (c1[0] - a[0]) / l], u = l / 3; TR.quad([a[0], y1, a[1]], [c1[0], y1, c1[1]], [c1[0], y2, c1[1]], [a[0], y2, a[1]], n, [[0, 0], [u, 0], [u, .2], [0, .2]], c); TR.quad([a[0], y2, a[1]], [c1[0], y2, c1[1]], [r[j][0], y2, r[j][1]], [r[i][0], y2, r[i][1]], [0, 1, 0], [[0, 0], [u, 0], [u, .1], [0, .1]], c); if (y1 > 1) TR.quad([r[i][0], y1, r[i][1]], [r[j][0], y1, r[j][1]], [c1[0], y1, c1[1]], [a[0], y1, a[1]], [0, -1, 0], [[0, 0], [u, 0], [u, .1], [0, .1]], c.map(v => v * .7)); } }
      if (!hip && st === 0) { // plain eaves on low houses
        const o = offset(r, .25), ct = [.8 * tint[0], .78 * tint[1], .74 * tint[2]];
        for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length, a = o[i], c = o[j], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, n = [-(c[1] - a[1]) / l, 0, (c[0] - a[0]) / l], u = l / 3; TR.quad([a[0], top - .1, a[1]], [c[0], top - .1, c[1]], [c[0], top + .22, c[1]], [a[0], top + .22, a[1]], n, [[0, 0], [u, 0], [u, .1], [0, .1]], ct); TR.quad([a[0], top + .22, a[1]], [c[0], top + .22, c[1]], [r[j][0], top + .22, r[j][1]], [r[i][0], top + .22, r[i][1]], [0, 1, 0], [[0, 0], [u, 0], [u, .1], [0, .1]], ct); }
      } else if (!hip) { // parapet / cornice
        const d = st === 0 ? .3 : .38, o = offset(r, d), th = st === 3 ? .35 : .55, ct = st === 3 ? [.55, .6, .62] : [.95 * tint[0], .93 * tint[1], .9 * tint[2]], pin = offset(r, -.3), yT = top + th;
        for (let i = 0; i < r.length; i++) {
          const j = (i + 1) % r.length, a = o[i], c = o[j], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, n = [-(c[1] - a[1]) / l, 0, (c[0] - a[0]) / l], u = l / 3;
          PT.quad([a[0], top - .05, a[1]], [c[0], top - .05, c[1]], [c[0], yT, c[1]], [a[0], yT, a[1]], n, [[0, 0], [u, 0], [u, .2], [0, .2]], ct);
          TR.quad([r[i][0], top - .05, r[i][1]], [r[j][0], top - .05, r[j][1]], [c[0], top - .05, c[1]], [a[0], top - .05, a[1]], [0, -1, 0], [[0, 0], [u, 0], [u, .1], [0, .1]], ct.map(v => v * .8));
          TR.quad([a[0], yT, a[1]], [c[0], yT, c[1]], [pin[j][0], yT, pin[j][1]], [pin[i][0], yT, pin[i][1]], [0, 1, 0], [[0, 0], [u, 0], [u, .2], [0, .2]], ct);
          TR.quad([pin[j][0], top, pin[j][1]], [pin[i][0], top, pin[i][1]], [pin[i][0], yT, pin[i][1]], [pin[j][0], yT, pin[j][1]], n.map(v => -v), [[0, 0], [u, 0], [u, .2], [0, .2]], ct);
        }
      }
    });
    if (hip) hipRoof(rings[0], hip, top, id); else cap(rings, top + .02, mesher(cx, cz, 'flat'), [1, 1, 1]);
    if (st !== 0 && area > 300 && !hip) rooftop(rings[0], top, id, area);
  }
  function cap(rings, y, M, col, down) {
    const c = rings[0].map(p => new THREE.Vector2(p[0], p[1])), h = rings.slice(1).map(r => r.map(p => new THREE.Vector2(p[0], p[1])));
    const f = THREE.ShapeUtils.triangulateShape(c, h), all = c.concat(...h), k = M.count;
    all.forEach(p => M.v(p.x, y, p.y, 0, down ? -1 : 1, 0, p.x / 5, p.y / 5, col));
    for (const t of f) {
      const [a, b, d] = t.map(i => all[i]), cr = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x), up = cr < 0;
      M.i.push(k + t[0], k + t[up !== !!down ? 1 : 2], k + t[up !== !!down ? 2 : 1]);
    }
  }
  function ridge(r) { // long axis of a roughly rectangular footprint, or null
    if (r.length < 4 || r.length > 7) return null;
    let best = 0, d = null; r.forEach((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } });
    const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
    let a = 0, w = 0; r.forEach(p => { a = Math.max(a, Math.abs((p[0] - cx) * d[0] + (p[1] - cz) * d[1])); w = Math.max(w, Math.abs((p[1] - cz) * d[0] - (p[0] - cx) * d[1])); });
    return w > 11 ? null : { cx, cz, d, e: Math.max(0, a - w), w };
  }
  function hipRoof(r, { cx, cz, d, e, w }, top, id) {
    const o = offset(r, .45), h = Math.min(w * .55, 3.2), M = mesher(r[0][0], r[0][1], 'sheet');
    const col = [[.62, .64, .66], [.5, .2, .15], [.55, .57, .56], [.3, .42, .34], [.66, .5, .38]][id * 5 | 0];
    const at = p => { const t = THREE.MathUtils.clamp((p[0] - cx) * d[0] + (p[1] - cz) * d[1], -e, e); return [cx + d[0] * t, top + h, cz + d[1] * t]; };
    o.forEach((a, i) => {
      const b = o[(i + 1) % o.length], A = [a[0], top - .08, a[1]], Bq = [b[0], top - .08, b[1]], Ca = at(b), D = at(a);
      const n = new V3(Bq[0] - A[0], 0, Bq[2] - A[2]).cross(new V3((Ca[0] + D[0]) / 2 - A[0], h, (Ca[2] + D[2]) / 2 - A[2])).normalize(), l = Math.hypot(b[0] - a[0], b[1] - a[1]) / .4;
      if (n.y < 0) n.negate();
      M.quad(A, Bq, Ca, D, n.toArray(), [[0, 0], [l, 0], [l * .75, 1], [l * .25, 1]], col);
    });
    cap([o], top - .09, mesher(r[0][0], r[0][1], 'trim'), [.75, .7, .62], true);
  }
  function rooftop(r, top, id, area) { // lift housings and vents
    const M = mesher(r[0][0], r[0][1], 'trim'), cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
    if (!inside(r, cx, cz)) return;
    const a = Math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0]);
    box(M, cx, top, cz, 3 + id * 2, 2.6, 2.6, a, [.85, .84, .8]);
    if (area > 700) for (let k = 0; k < 4; k++) { const x = cx + Math.cos(a) * (k * 5 - 11), z = cz + Math.sin(a) * (k * 5 - 11); if (inside(r, x, z)) box(M, x, top, z, 1.3, 1, 1.3, a, [.7, .72, .74]); }
  }
  function box(M, x, y, z, w, h, d, a, col) {
    const c = Math.cos(a), s = Math.sin(a), q = (i, j) => [x + c * w / 2 * i - s * d / 2 * j, z + s * w / 2 * i + c * d / 2 * j];
    const e = [q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)];
    e.forEach((p, i) => { const t = e[(i + 1) % 4], l = Math.hypot(t[0] - p[0], t[1] - p[1]); M.quad([p[0], y, p[1]], [t[0], y, t[1]], [t[0], y + h, t[1]], [p[0], y + h, p[1]], [-(t[1] - p[1]) / l, 0, (t[0] - p[0]) / l], [[0, 0], [l / 3, 0], [l / 3, h / 3], [0, h / 3]], col); });
    M.quad([e[0][0], y + h, e[0][1]], [e[1][0], y + h, e[1][1]], [e[2][0], y + h, e[2][1]], [e[3][0], y + h, e[3][1]], [0, 1, 0], [[0, 0], [w / 3, 0], [w / 3, d / 3], [0, d / 3]], col);
  }
  function slab(rings, y0, y1) {
    const M = mesher(rings[0][0][0], rings[0][0][1], 'trim'), r = rings[0], c = [.86, .87, .88];
    r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], [[0, 0], [l / 3, 0], [l / 3, .2], [0, .2]], c); });
    cap(rings, y1, M, c); cap(rings, y0, M, c, true);
    if (r.length < 9 && y0 < 12) r.forEach(p => { box(M, p[0], 0, p[1], .25, y0, .25, 0, [.6, .6, .6]); post(p[0], p[1], .15); });
  }
  function mast(rings, y0, y1) { // plain steel and concrete: the TV tower
    const r = rings[0], M = mesher(r[0][0], r[0][1], 'trim'), c = y0 > 235 ? (Math.round(y0 / 19) & 1 ? [.8, .16, .1] : [.95, .95, .95]) : [.8, .84, .87];
    r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], [[0, 0], [l / 3, 0], [l / 3, (y1 - y0) / 3], [0, (y1 - y0) / 3]], c); if (y0 < 1) wall(a[0], a[1], b[0], b[1]); });
    cap(rings, y1, M, c); if (y0 > 1) cap(rings, y0, M, c, true);
  }
  function domeGeo(M, x, y, z, R, H, col, ribs = 48) {
    const nu = 48, nv = 14, k = M.count;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const t = j / nv * Math.PI / 2, a = i / nu * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = new V3(Math.cos(a) * c / R, s / H, Math.sin(a) * c / R).normalize();
      M.v(x + Math.cos(a) * c * R, y + s * H, z + Math.sin(a) * c * R, n.x, n.y, n.z, i / nu * ribs, j / nv, col);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * (nu + 1) + i, b = a + nu + 1; M.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  function cyl(M, x, y, z, R, H, col, n = 48, u = 24) {
    const k = M.count;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); M.v(x + c * R, y, z + s * R, c, 0, s, i / n * u, 0, col); M.v(x + c * R, y + H, z + s * R, c, 0, s, i / n * u, H / 4, col); }
    for (let i = 0; i < n; i++) { const a = k + i * 2; M.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  function dome(r, area, bot, top) {
    const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length, R = Math.sqrt(area / Math.PI), h = top - bot, big = R > 20, dr = big ? h * .25 : h * .3;
    cyl(mesher(cx, cz, 'trim'), cx, bot, cz, R, dr, [.96, .94, .9]);
    domeGeo(mesher(cx, cz, 'dome'), cx, bot + dr, cz, R * .97, h - dr, big && Math.hypot(cx + 3726, cz + 1735) > 60 ? [.75, .8, .82] : [.12, .52, .58], big ? 64 : 40);
    cyl(mesher(cx, cz, 'trim'), cx, top - .2, cz, .25, 3.2, [.95, .75, .3], 10, 1);
  }
  function palace(r, h) { // International Forums Palace: marble colonnade around a glazed hall
    const M = mesher(r[0][0], r[0][1], 'trim'), G = mesher(r[0][0], r[0][1], 3), inn = offset(r, -4.5), W1 = [1, .985, .95], L = [];
    const strip = (ring, y0, y1, m, uv, col) => ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) return; const u = uv ? Math.max(1, Math.round(l / 4.5)) / TX.BAYS : l / 3, t = uv ? Math.round((y1 - y0) / 5) / TX.FLOORS : (y1 - y0) / 3; m.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], [[0, 0], [u, 0], [u, t], [0, t]], col); });
    strip(inn, 0, h - 5, G, true, [1, 1, 1]); strip(offset(r, 1.4), 0, .9, M, false, W1); cap([offset(r, 1.4)], .9, M, W1);
    strip(offset(r, 1), h - 6, h, M, false, W1); strip(offset(r, 2), h, h + 1.2, M, false, W1); cap([offset(r, 2)], h + 1.2, M, W1); cap([offset(r, 2)], h, M, W1, true); cap([offset(r, 1)], h - 6, M, W1, true);
    let acc = 0;
    r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); wall(a[0], a[1], b[0], b[1]); while (acc < l) { L.push([a[0] + (b[0] - a[0]) * acc / l, a[1] + (b[1] - a[1]) * acc / l]); acc += 6; } acc -= l; });
    for (const [x, z] of L) { cyl(M, x, .9, z, .95, h - 7, W1, 14, 6); cyl(M, x, .9, z, 1.35, .8, W1, 14, 2); cyl(M, x, h - 7.3, z, 1.4, 1.3, W1, 14, 2); }
  }

  const matOf = m => F[m] ?? F.trim;
  function* buildingTile(t) {
    const B = new Map(); mesher = (x, z, m) => { const k = `${x - t.ox < 250 ? 0 : 1}${!Q.detail || t.oz - z < 250 ? 0 : 1}|${m}`; let o = B.get(k); if (!o) B.set(k, o = new Mesher(t.ox, t.oz)); return o; }; balc = []; acs = [];
    const mine = mesher, bl = balc, ac = acs; let n = 0;
    for (const b of t.bld) { if (LM.covers(b.rings[0])) continue; mesher = mine; balc = bl; acs = ac; building(b); if (++n % 3 === 0) yield; }
    for (const [k, m] of B) { const id = k.split('|')[1]; if (m.count) put(t, new THREE.Mesh(m.geometry(), matOf(id === 'trimd' ? 'trim' : id)), { shadow: id !== 'trimd', far: id === 'trimd' ? Q.fine : 1e9 }); yield; }
    if (Q.detail) { yield* instances(t, balcG, balcM, bl, { shadow: Q.detail > 1, far: Q.fine * 1.5, set: e => { at(e); SC.set(e[4], 1, 1); }, color: (e, c) => c.set(['#efe9db', '#c4d0d2', '#dcc9a5', '#f4f1ea', '#a9b8a6'][hash(e[0], e[1]) * 5 | 0]) }); yield* instances(t, acG, acM, ac, { far: Q.fine, set: at }); }
  }
  const balcG = new THREE.BoxGeometry(1, 1.15, 1), balcM = std({ ...stucco, roughness: .85 }), acM = std({ color: '#d9dad6', roughness: .6 });
  const acG = mergeGeometries([new THREE.BoxGeometry(.85, .58, .32), new THREE.CylinderGeometry(.22, .22, .02, 14).rotateX(Math.PI / 2).translate(-.12, 0, .165)]);

  /* landmarks that OSM only knows as points */
  await step('Yodgorliklar');
  {
    const B = new Map(); mesher = (x, z, m) => { let o = B.get(m); if (!o) B.set(m, o = new Mesher()); return o; };
    // Chimes (Kuranty): two brick towers
    for (const [x, z] of [[9, 170], [96, 165]]) {
      const M = mesher(x, z, 'trim'), D = mesher(x, z, 'dome'), br = [.86, .7, .5], wh = [1, .97, .9], w = 5.4;
      box(M, x, 0, z, w + 1.6, 3.2, w + 1.6, 0, wh); box(M, x, 3.2, z, w, 17, w, 0, br); box(M, x, 20.2, z, w + .9, .8, w + .9, 0, wh); box(M, x, 21, z, w + .1, 5.6, w + .1, 0, wh); box(M, x, 26.6, z, w + 1.2, .7, w + 1.2, 0, wh);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(M, x + i * w / 2, 3.2, z + j * w / 2, .8, 17, .8, 0, wh);
      for (let k = 0; k < 4; k++) box(M, x, 6 + k * 3.8, z, w + .15, .35, w + .15, 0, wh);
      cyl(M, x, 27.3, z, 2.2, 1.6, wh, 24, 6); domeGeo(D, x, 28.9, z, 2.3, 2.6, [.12, .52, .62], 20); cyl(M, x, 31.3, z, .12, 2.4, [.9, .75, .3], 8, 1);
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f6f1e2'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.strokeStyle = '#1b2a33'; g.lineWidth = 8; g.stroke(); g.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = i % 3 ? 5 : 10; g.beginPath(); g.moveTo(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98); g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); g.stroke(); }
      const now = new Date(), hh = (now.getHours() % 12 + now.getMinutes() / 60) * Math.PI / 6, mm = now.getMinutes() * Math.PI / 30;
      for (const [a, l, t] of [[hh, 56, 12], [mm, 86, 7]]) { g.lineWidth = t; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); }
      const ct = new THREE.CanvasTexture(c); ct.colorSpace = THREE.SRGBColorSpace; const cm = std({ map: ct, emissiveMap: ct, emissive: '#fff', emissiveIntensity: 0, roughness: .4 }); lights.push([cm, .9]);
      for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CircleGeometry(2, 40), cm); f.position.set(x + Math.sin(k * Math.PI / 2) * 2.77, 23.8, z + Math.cos(k * Math.PI / 2) * 2.77); f.rotation.y = k * Math.PI / 2; scene.add(f); }
      for (const [a, b, c1, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) wall(x + a * 3.5, z + b * 3.5, x + c1 * 3.5, z + d * 3.5);
    }
    // Amir Temur monument: rider on a granite plinth
    const M = mesher(0, 0, 'trim'), gr = [.42, .24, .2];
    box(M, 0, 0, 0, 12, .5, 12, .3, [.75, .7, .66]); box(M, 0, .5, 0, 8, .5, 10, .3, [.7, .64, .6]); box(M, 0, 1, 0, 3.6, 5.2, 7, .3, gr); box(M, 0, 6.2, 0, 4.2, .45, 7.6, .3, gr);
    const bz = std({ color: '#4d5a43', metalness: .85, roughness: .42 }), G = new THREE.Group(), el = (r, s, p, rot = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), bz); m.scale.set(...s); m.position.set(...p); m.rotation.set(...rot); m.castShadow = true; G.add(m); };
    const limb = (a, b, r0, r1) => { const A1 = new V3(...a), B1 = new V3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, A1.distanceTo(B1), 10), bz); m.position.copy(A1).lerp(B1, .5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), B1.clone().sub(A1).normalize()); m.castShadow = true; G.add(m); };
    el(1, [.72, .8, 1.65], [0, 2.75, 0]); el(1, [.7, .85, .8], [0, 2.85, -1.05]); el(1, [.66, .85, .75], [0, 2.95, 1.1]);
    limb([0, 3, 1.4], [0, 4.55, 2.35], .62, .36); el(1, [.27, .34, .72], [0, 4.55, 2.75], [.55, 0, 0]); limb([.1, 4.8, 2.35], [.14, 5.1, 2.3], .08, .02); limb([-.1, 4.8, 2.35], [-.14, 5.1, 2.3], .08, .02);
    limb([.38, 2.4, 1.3], [.4, 1.2, 1.5], .28, .16); limb([.4, 1.2, 1.5], [.4, 0, 1.4], .16, .17); limb([-.38, 2.5, 1.4], [-.42, 1.9, 2.35], .28, .17); limb([-.42, 1.9, 2.35], [-.42, 1.05, 2.1], .16, .15);
    limb([.4, 2.5, -1.2], [.42, 1.2, -1.6], .36, .18); limb([.42, 1.2, -1.6], [.42, 0, -1.3], .18, .18); limb([-.4, 2.5, -1.2], [-.42, 1.2, -.9], .36, .18); limb([-.42, 1.2, -.9], [-.42, 0, -.7], .18, .18);
    limb([0, 3.1, -1.75], [0, 1.2, -2.5], .2, .3);
    el(1, [.52, .85, .42], [0, 4.4, -.1]); el(1, [.62, .35, .45], [0, 4.95, -.1]); el(.3, [1, 1.25, 1.05], [0, 5.65, -.02]); limb([0, 5.8, 0], [0, 6.3, 0], .34, .04); limb([.55, 5, 0], [1.15, 5.3, .9], .17, .12); limb([-.55, 5, 0], [-.45, 4.1, .8], .17, .13);
    limb([.45, 3.8, .1], [.75, 2.9, .55], .26, .2); limb([.75, 2.9, .55], [.78, 2, .3], .19, .15); limb([-.45, 3.8, .1], [-.75, 2.9, .55], .26, .2); limb([-.75, 2.9, .55], [-.78, 2, .3], .19, .15);
    el(1, [.75, 1.25, .16], [0, 4, -.62], [.35, 0, 0]);
    G.position.y = 6.65; G.rotation.y = Math.PI - .3; G.scale.setScalar(1.12); G.updateMatrixWorld(true); const rider = new THREE.Mesh(mergeGeometries(G.children.map(m => m.geometry.clone().applyMatrix4(m.matrixWorld))), bz); rider.castShadow = rider.receiveShadow = true; scene.add(rider); W.dyn.push(c => { rider.visible = Math.hypot(c.x, c.z) < 900; }); post(0, 0, 5.6);
    for (const [k, m] of B) { const o = new THREE.Mesh(m.geometry(), matOf(k)); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); }
  }

  const LM = W.landmarks = await landmarks({ scene, W, Q, std, base, F, TX, lights, night, wall, post });

  /* ---------- trees ---------- */
  await step('Daraxtlar');
  const treeKind = h => (h < .5 ? 0 : h < .82 ? 1 : 2); let treeTile, farTrees;
  {
    const gl = new GLTFLoader(), bark = await load('tex/bark.jpg'); bark.repeat.set(1, 1);
    const barkM = std({ map: bark, color: '#b9b3a6', roughness: .95 });
    const kinds = [];
    for (const k of ['a', 'b', 'c']) {
      const [g, leaf] = await Promise.all([glb(base + `tex/tree_${k}.json`).then(b => gl.parseAsync(b, '')), load(`tex/leaf_${k}.png`)]);
      const get = n => { let r; g.scene.traverse(o => { if (o.isMesh && o.name.startsWith(n)) r = o; }); return r.geometry; };
      const lg = get('leaf'), bg = get('bark');
      // rounder, softer foliage lighting: bend leaf normals away from the crown centre
      const p = lg.attributes.position, n = lg.attributes.normal, v = new V3(), o = new V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.y = (v.y - .52) * 1.1 + .1; v.normalize(); o.fromBufferAttribute(n, i).multiplyScalar(.25).add(v).normalize(); n.setXYZ(i, o.x, o.y, o.z); }
      const lm = std({ map: leaf, alphaTest: .42, side: THREE.DoubleSide, roughness: 1, color: k === 'c' ? '#c3cb98' : '#b0bd88' });
      lm.onBeforeCompile = s => { // wind sway + light passing through leaves, no back-face normal flip
        s.uniforms.uT = W.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; transformed.xz+=vec2(sin(uT*1.3+ph+position.y*5.),cos(uT*1.7+ph+position.x*7.))*.006*position.y;
          #endif`);
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=vec3(0.);material.specularColorBlended=vec3(0.);material.specularF90=0.;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.95,.55)*uG;').replace('#include <common>', '#include <common>\nuniform float uG;');
        s.uniforms.uG = W.leafGlow;
      };
      kinds.push({ lg, bg, lm, h: k === 'c' ? 13 : k === 'a' ? 12 : 14 });
    }
    // impostors rendered from the real models
    const R = Q.renderer, sz = 256, imp = [];
    for (const k of kinds) {
      const rt = new THREE.WebGLRenderTarget(sz, sz, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.52, .52, 1.02, -.02, -3, 3);
      const l = new THREE.Mesh(k.lg, new THREE.MeshBasicMaterial({ map: k.lm.map, alphaTest: .4, side: 2, color: k.lm.color })), b = new THREE.Mesh(k.bg, new THREE.MeshBasicMaterial({ map: bark, color: '#8d8577' })); sc.add(l, b);
      const oldT = R.toneMapping, a = R.getClearAlpha(), col = R.getClearColor(new THREE.Color()); R.toneMapping = THREE.NoToneMapping;
      R.setClearColor('#5f6f3c', 0); R.setRenderTarget(rt); R.clear(); R.render(sc, cam); R.setRenderTarget(null); R.setClearColor(col, a); R.toneMapping = oldT;
      imp.push(rt.texture);
    }
    const near = W.treeNear = { value: Q.treeNear }, pg = new THREE.PlaneGeometry(1.04, 1.04, 1, 1).translate(0, .5, 0);
    const mk = (k, near) => {
      const m = new THREE.MeshLambertMaterial({ map: imp[k], alphaTest: .38, color: '#cfc8a8' });
      m.onBeforeCompile = s => {
        s.uniforms.uC = camPos; s.uniforms.uN = near; s.uniforms.uG = W.leafGlow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uG;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.95,1.,.75)*uG*1.5;');
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uC; uniform float uN; varying vec2 vQ;')
          .replace('#include <beginnormal_vertex>', `vec3 iP=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz; vec2 tc=uC.xz-iP.xz; float dC=length(tc); tc/=max(dC,.01); vec3 rt=vec3(tc.y,0.,-tc.x); vQ=position.xy;
            vec3 objectNormal=normalize(rt*position.x*1.3+vec3(tc.x,0.,tc.y)*.55+vec3(0.,position.y*.9,0.));`)
          .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*objectNormal;')
          .replace('#include <begin_vertex>', 'float sC=length(instanceMatrix[1].xyz); vec3 transformed=rt*position.x*sC+vec3(0.,position.y*sC,0.); if(dC<uN) transformed*=0.;')
          .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(iP+transformed,1.); gl_Position=projectionMatrix*mvPosition;')
          .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(iP+transformed,1.);');
      };
      return m;
    };
    const IMP = kinds.map((_, k) => mk(k, near)), IFAR = mk(0, { value: 1 }), size = (x, z, k) => kinds[k].h * (.72 + hash(z, x) * .5), tone = (e, c) => { const v = .82 + hash(e[0], e[4]) * .3; return c.setRGB(v * (.95 + hash(e[2], 1) * .12), v, v * .95); }, set = e => { at(e); SC.setScalar(e[4]); };
    treeTile = function* (t) {
      const lists = [[], [], []]; let n = 0;
      for (const [x, z] of t.trees) { if (!LM.clear(x, z)) continue; const h = hash(x, z), k = treeKind(h), s = size(x, z, k), e = [x, z, s, h * 40, k]; W.treeGrid.tag = W.posts.tag = t.key; W.treeGrid.add(x, z, x, z, e); lists[k].push([x, KERB, z, e[3], s]); post(x, z, .12 + s * .011); if (++n % 60 === 0) yield; }
      for (let k = 0; k < 3; k++) yield* instances(t, pg, IMP[k], lists[k], { cell: 0, receive: false, set, color: tone });
    };
    farTrees = function* (t, n) { const l = []; for (let i = 0; i < n; i++) { const x = t.ox + hash(i, t.ix) * T, z = t.oz - hash(t.iy, i) * T; l.push([x, -.3, z, 0, size(x, z, 0) * 1.1]); } yield* instances(t, pg, IFAR, l, { cell: 0, receive: false, set, color: tone }); };
    const cap3 = Q.treeMax, IM = kinds.map(k => [k.bg, k.lg].map((g, j) => { const o = new THREE.InstancedMesh(g, j ? k.lm : barkM, cap3); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); return o; }));
    let lx = 1e9, lz = 1e9, stamp = -1, was = 0, vw = null;
    W.dyn.push(cam => {
      if (Math.hypot(cam.x - lx, cam.z - lz) < 4 && stamp === W.stamp && was === near.value && (W.view === vw || W.view && vw && W.view[0] * vw[0] + W.view[1] * vw[1] > .994 && W.view[2] === vw[2])) return; const V = vw = W.view; stamp = W.stamp; was = near.value; lx = Math.round(cam.x / 100) * 100; lz = Math.round(cam.z / 100) * 100; IM.forEach(p => p.forEach(o => { o.position.set(lx, 0, lz); })); const ox = lx, oz = lz; lx = cam.x; lz = cam.z;
      const n = [0, 0, 0], r = near.value + 5;
      for (let i = Math.floor((cam.x - r) / 24); i <= (cam.x + r) / 24; i++) for (let j = Math.floor((cam.z - r) / 24); j <= (cam.z + r) / 24; j++) {
        const l = W.treeGrid.cell(i, j); if (!l) continue;
        for (const [x, z, s, a, k] of l) { const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); if (d > r || n[k] >= cap3 || V && d > 15 && dx * V[0] + dz * V[1] < d * V[2]) continue; // trees behind the driver need no leaves
          PS.set(x - ox, KERB - .05, z - oz); QT.setFromAxisAngle(UP, a); SC.setScalar(s); M4.compose(PS, QT, SC); IM[k][0].setMatrixAt(n[k], M4); IM[k][1].setMatrixAt(n[k]++, M4); }
      }
      IM.forEach((p, k) => p.forEach(o => { o.count = n[k]; o.instanceMatrix.needsUpdate = true; }));
    });
  }

  /* ---------- street furniture ---------- */
  await step('Ko‘cha jihozlari');
  const moves = await transit({ scene, W, Q, base, std, put, post, wall });
  const furniture = street({ moves, scene, W, Q, std, instances, put, at, post, wall, stucco, ground: lawn, lights, night, city });
  W.setNight = v => { night.value = v; for (const [m, k] of lights) m.emissiveIntensity = k * v; furniture.night(v); };

  /* ---------- the rest of the city, seen from afar ---------- */
  {
    const u = macro(std({ color: '#74795c', roughness: 1 }), .9, .25); u.depthWrite = false; const under = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), u); under.renderOrder = -4; scene.add(under); W.dyn.push(p => under.position.set(Math.round(p.x / 200) * 200, -.35, Math.round(p.z / 200) * 200));
    const C = new Map(), K = 2000, WD = [7.4, 5.4, 4.2], m = std({ color: '#4d4e50', roughness: .95 }); m.depthWrite = false;
    for (const r of city.roads) { const w = WD[r[0]]; for (let i = 1; i + 3 < r.length; i += 2) { const x0 = r[i] / 2, z0 = -r[i + 1] / 2, x1 = r[i + 2] / 2, z1 = -r[i + 3] / 2, d = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / d * w, nz = -(x1 - x0) / d * w, a = Math.floor(x0 / K), b = Math.floor(z0 / K), k = a + '_' + b; let q = C.get(k); if (!q) C.set(k, q = { m: new Mesher(a * K, b * K), a, b }); q.m.quad([x0 + nx, -.34, z0 + nz], [x1 + nx, -.34, z1 + nz], [x1 - nx, -.34, z1 - nz], [x0 - nx, -.34, z0 - nz], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], [1, 1, 1]); q.m.idx([q.m.count - 4, q.m.count - 2, q.m.count - 3, q.m.count - 4, q.m.count - 1, q.m.count - 2]); } }
    for (const q of C.values()) { const o = new THREE.Mesh(q.m.geometry(), m); o.position.set(q.a * K, 0, q.b * K); o.updateMatrix(); o.matrixAutoUpdate = false; o.renderOrder = -3; scene.add(o); W.dyn.push(p => { o.visible = Math.hypot(q.a * K + 1000 - p.x, q.b * K + 1000 - p.z) < 4500; }); }
  }
  function* farTile(t) { // tall buildings as plain blocks and a scatter of trees
    const f = city.far[t.key], B = {}, boxes = f.length; let n = 0;
    for (let i = 0; i < boxes; i += 8) {
      const [x, y, l, w, a, h, st, b0] = f.slice(i, i + 8), kind = st === 7 ? 'trim' : st === 5 ? 'trim' : F[st] ? st : 2, M = B[kind] ??= new Mesher(t.ox, t.oz), an = a * Math.PI / 128, c = Math.cos(an), s = -Math.sin(an), cx = t.ox + x, cz = t.oz - y; if (LM.hides(cx, cz)) continue; const tn = (TINT[kind] ?? TINT[2])[hash(cx, cz) * (TINT[kind] ?? TINT[2]).length | 0], q = (i, j) => [cx + c * l / 4 * i - s * w / 4 * j, cz + s * l / 4 * i + c * w / 4 * j], e = [q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)];
      e.forEach((p, i) => { const r = e[(i + 1) % 4], d = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, U = kind === 'trim' ? d / 3 : Math.max(1, Math.round(d / 3.3)) / TX.BAYS, V = kind === 'trim' ? (h - b0) / 3 : Math.max(1, Math.round((h - b0) / 3.3)) / TX.FLOORS; M.quad([p[0], b0 - .3, p[1]], [r[0], b0 - .3, r[1]], [r[0], h, r[1]], [p[0], h, p[1]], [-(r[1] - p[1]) / d, 0, (r[0] - p[0]) / d], [[0, 0], [U, 0], [U, V], [0, V]], tn); });
      M.quad([e[0][0], h, e[0][1]], [e[1][0], h, e[1][1]], [e[2][0], h, e[2][1]], [e[3][0], h, e[3][1]], [0, 1, 0], [[.004, .004], [.004, .004], [.004, .004], [.004, .004]], [.6, .6, .58]); if (++n % 12 === 0) yield;
    }
    for (const k in B) { put(t, new THREE.Mesh(B[k].geometry(), F[k]), { receive: false }); yield; }
    yield* farTrees(t, Q.farTrees);
  }

  /* ---------- streaming ---------- */
  const files = new Map(), index = new Set(Object.keys(city.far)); W.stamp = 0; W.index = index;
  const dist = (ix, iy, x, z) => Math.hypot(Math.max(ix * T - x, 0, x - ix * T - T), Math.max(-iy * T - T - z, 0, z + iy * T));
  const file = (ix, iy) => { const k = Math.floor(ix / 4) + '_' + Math.floor(iy / 4); let f = files.get(k); if (!f || f.bad && performance.now() > f.bad) { f = { d: null }; files.set(k, f); f.p = fetch(`${base}city/${k}.json?v=41747f32`).then(r => { if (!r.ok) throw new Error('xarita ' + r.status); return r.json(); }).then(d => { f.d = d; }).catch(e => { f.bad = performance.now() + 3000; f.err = e; W.offline = true; }); } f.used = performance.now(); return f; };
  function* full(t) { yield* groundTile(t); t.ready = 1; yield* buildingTile(t); yield* treeTile(t); yield* furniture.tile(t); }
  const fresh = (key, extra) => { const [ix, iy] = key.split('_').map(Number), t = { key, ix, iy, ox: ix * T, oz: -iy * T, ...extra, group: new THREE.Group(), items: [] }; t.group.position.set(t.ox, 0, t.oz); t.group.updateMatrix(); t.group.updateMatrixWorld(true); t.group.matrixAutoUpdate = false; scene.add(t.group); return t; };
  const wipe = t => { scene.remove(t.group); for (const e of t.items) { if (e.o.isInstancedMesh) e.o.dispose(); if (!e.o.isInstancedMesh || e.o.ownGeo) e.o.geometry.dispose(); } };
  const fars = new Map(); let want = [], wantFar = [], wx = 1e9, wz = 1e9, cur = null;
  const resig = () => { W.signals = [...W.tiles.values()].flatMap(t => t.sig ?? []); W.stamp++; };
  function drop(t) { wipe(t); W.tiles.delete(t.key); for (const g of [...grids, ...(W.moreGrids ?? [])]) g.drop(t.key); W.offTile.forEach(f => f(t)); resig(); }
  function plan(x, z, vx = 0, vz = 0) {
    wx = x; wz = z; const list = (R, px, pz) => { const o = []; for (let i = Math.floor((x - R) / T); i <= (x + R) / T; i++) for (let j = Math.floor((-z - R) / T); j <= (-z + R) / T; j++) { const k = i + '_' + j, d = dist(i, j, x, z); if (d < R && index.has(k)) o.push([k, d < 30 ? d - 1e3 : dist(i, j, px, pz), d, i, j]); } return o.sort((a, b) => a[1] - b[1]); };
    want = list(Q.load, x + vx * 9, z + vz * 9); wantFar = list(Q.farLoad, x, z);
    for (const t of [...W.tiles.values()]) if (dist(t.ix, t.iy, x, z) > Q.load + 170 && t !== cur?.t) drop(t);
    for (const t of [...fars.values()]) if (dist(t.ix, t.iy, x, z) > Q.farLoad + 300 && t !== cur?.t) { wipe(t); fars.delete(t.key); }
    if (files.size > 12) for (const [k, f] of [...files].sort((a, b) => a[1].used - b[1].used).slice(0, files.size - 10)) files.delete(k);
  }
  function next() {
    let busy = 0; for (const f of files.values()) if (!f.d && !f.bad) busy++;
    for (const [k, , , i, j] of want) {
      if (W.tiles.has(k)) continue; const q = files.get(Math.floor(i / 4) + '_' + Math.floor(j / 4)); if (!q && busy > 2) continue; const f = file(i, j); if (!f.d) { if (!q) busy++; continue; }
      W.offline = false; const t = fresh(k, decode(f.d[k], i, j)); W.tiles.set(k, t); return { t, full: true, g: full(t) };
    }
    for (const [k] of wantFar) if (!fars.has(k)) { const t = fresh(k, {}); fars.set(k, t); return { t, g: farTile(t) }; }
    return null;
  }
  const tag = k => { for (const g of grids) g.tag = k; };
  function pump(ms) { // spend at most this long building
    const end = performance.now() + ms; do {
      if (!cur && !(cur = next())) return false; tag(cur.t.key); const r = cur.g.next(); tag(null);
      if (r.done) { const { t } = cur; if (cur.full) { t.done = 1; t.layers = t.edgeI = t.edgeN = t.lanes = null; t.trees = null; resig(); W.onTile.forEach(f => f(t)); const f = fars.get(t.key); if (f) f.group.visible = false; } else t.group.visible = !W.tiles.get(t.key)?.done; cur = null; }
    } while (performance.now() < end); return true;
  }
  W.offTile.push(t => { const f = fars.get(t.key); if (f) f.group.visible = true; });
  W.update = (x, z, vx, vz) => { if (Math.hypot(x - wx, z - wz) > 40) plan(x, z, vx, vz); if (Math.hypot(x - sx, z - sz) > 8) { sx = x; sz = z; for (const t of W.tiles.values()) for (const e of t.items) see(e); } LM.update(x, z); pump(Q.budget); };
  W.loaded = (x, z, r) => want.length > 0 && want.every(([k, , d]) => d > r || W.tiles.get(k)?.done);
  W.goto = async (x, z, r, say = () => {}) => { // blocks until everything within r is there
    plan(x, z); sx = x; sz = z; LM.update(x, z, true); const need = want.filter(w => w[2] <= r); let tries = 0;
    for (;;) { const n = need.filter(([k]) => W.tiles.get(k)?.done).length; say(n / Math.max(1, need.length)); if (n === need.length) break; if (W.offline && ++tries > 1500) throw new Error('internet uzildi'); const work = pump(24); await new Promise(r => setTimeout(r, work ? 0 : 20)); }
    for (const t of W.tiles.values()) for (const e of t.items) see(e);
  };
  W.stats = () => ({ tiles: W.tiles.size, far: fars.size, files: files.size, left: want.filter(([k]) => !W.tiles.get(k)?.done).length });
  return W;
}
function inside(r, x, z) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
