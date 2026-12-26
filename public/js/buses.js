// The city's two Yutong buses, drawn after photographs: ZK6126BEVG (electric, silver and black) and ZK6126HG (gas, lime green).
// Every bus of both kinds is one body mesh with one material: the kind picks its half of the texture, and parts of the other kind fold away in the shader.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX = 16, HALF = 6, AX = [3, -3.2], ARCH = .6, BASE = .34, WAIST = 1.14; // most buses in sight, half a length, axles, wheel arch, skirt, top of the arches
export const BUSJ = { W: 1.27, F: HALF, B: -HALF, r: .48, wb: 6.2, H: 3.2 };
/** Route number and destination on the display; a bus takes c.route, or one by its own number. */
export const ROUTES = [['38', 'CHOSHTEPA'], ['57', 'MIROBOD'], ['58', 'RUSTAVELI'], ['51', 'TOSHKENT'], ['47', 'CHORSU'], ['91', 'OLMAZOR']];

/* ---------- texture: 1024 x 768 for each kind. Right side, left side, then front, back, roof and plain colours ---------- */
const PX = 1024 / 12, PY = 80, SW = { body: 0, dark: 1, trim: 2, roof: 3 }, swatch = k => [(1000 + 0) / 1024, (520 + SW[k] * 24) / 768];
const LOOK = [
  { roof: '#c9ced1', body: '#b9bfc3', trim: '#c3c8cb', line: '#22b358', no: '08 008' },
  { roof: '#8ad81c', body: '#8ad81c', trim: '#17191a', line: '#f3f5f1', no: '08 530' },
];
function paint(g, kind, lit) {
  const L = LOOK[kind], gas = kind === 1, C = (day, night = '#000') => (lit ? night : day), box = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, black = C('#0e1113'), glassN = '#d9c9a2';
  box(0, 0, 1024, 768, C(L.body));
  for (const left of [0, 1]) {
    const Y0 = left * 256 + 256, y = m => Y0 - m * PY, X = z => (left ? 6 - z : z + 6) * PX, R = (z0, y0, z1, y1, f) => box(Math.min(X(z0), X(z1)), y(y1), Math.abs(z1 - z0) * PX, (y1 - y0) * PY, f);
    const poly = (f, ...p) => { g.fillStyle = f; g.beginPath(); p.forEach(([z, m], i) => g[i ? 'lineTo' : 'moveTo'](X(z), y(m))); g.fill(); }, line = (w, f, ...p) => { g.strokeStyle = f; g.lineWidth = w * PY; g.lineJoin = 'round'; g.beginPath(); p.forEach(([z, m], i) => g[i ? 'lineTo' : 'moveTo'](X(z), y(m))); g.stroke(); };
    const doors = left ? [] : [[-5.3, -4.1], [-.72, .72], [4.05, 5.3]], lo = gas ? 1.4 : .66, hi = gas ? 2.74 : 2.78;
    R(-5.9, lo, 5.62, hi, black); // the black band: windows only on the gas bus, nearly the whole side on the electric one
    if (gas && !lit) {
      const white = '#f3f5f1'; if (left) { poly(white, [2.1, 1.4], [1.2, 1.4], [-.2, 0], [.9, 0]); poly(white, [-3.7, 1.4], [-4.5, 1.4], [-5.7, 0], [-4.7, 0]); } else { poly(white, [.72, 1.4], [1.0, 1.4], [2.1, 0], [.72, 0]); }
      poly(white, [5.3, 1.05], [6, 1.25], [6, 0], [5.0, 0]); R(-1.3, 2.74, 1.5, 2.86, white); R(-5.9, 1.36, 5.62, 1.42, '#0a0c0d');
    }
    // windows, a little lighter than the pillars between them
    const W = left ? [[-5.7, -4.35], [-4.25, -2.75], [-2.65, -1.15], [-1.05, .45], [.55, 2.05], [2.15, 3.65], [3.75, 5.45]] : [[-3.95, -2.45], [-2.35, -.82], [.82, 2.3], [2.4, 3.95]], w0 = 1.5, w1 = 2.62;
    const pane = (a, b, c, d, open) => {
      if (lit) { const q = g.createLinearGradient(0, y(d), 0, y(c)); q.addColorStop(0, '#f4e6c0'); q.addColorStop(.5, glassN); q.addColorStop(1, '#6b5c3c'); R(a, c, b, d, q); if (!open) for (let z = a + .2; z < b - .3; z += .52) if ((z * 37 | 0) % 3) { g.fillStyle = '#33291a'; g.beginPath(); g.roundRect(X(z + (left ? .34 : 0)), y(c + .3), .34 * PX, .3 * PY, 8); g.arc(X(z + .17), y(c + .4), 7, 0, 7); g.fill(); } return; }
      const q = g.createLinearGradient(0, y(d), 0, y(c)); q.addColorStop(0, '#39464e'); q.addColorStop(.45, '#20292e'); q.addColorStop(1, '#151b1f'); R(a, c, b, d, q); g.globalAlpha = .5; if (!open) { for (let z = a + .18; z < b - .3; z += .52) R(z, c, z + .3, c + .34, '#24406b'); R(a, d - .3, b, d - .27, '#0c0f11'); } g.globalAlpha = 1;
    };
    for (const [a, b] of W) pane(a, b, w0, w1);
    for (const [a, b] of doors) { const m = (a + b) / 2; R(a, .4, b, 2.62, black); for (const [p, q] of [[a + .08, m - .05], [m + .05, b - .08]]) pane(p, q, .56, 2.5, 1); if (!lit) for (const s of [-1, 1]) { R(m + s * .1 - .02, 1, m + s * .1 + .02, 1.8, '#c9a227'); R(m + s * .02 - .012, .42, m + s * .02 + .012, 2.6, '#2b3135'); } }
    if (!lit) {
      if (!gas) { // green lines: one along the roof, one at the waist that drops at the doors
        const g1 = L.line, E = .05; line(E, g1, [-5.9, 2.86], [5.55, 2.86]); if (left) { line(E, g1, [-5.85, 1.18], [-2.2, 1.18], [-1.85, .92], [1.7, .92], [2.05, 1.18], [5.5, 1.18]); } else { line(E, g1, [-3.95, 1.18], [-.82, 1.18]); line(E, g1, [3.95, .8], [3.78, 1.18], [1.1, 1.18], [.86, .8]); line(E, g1, [5.4, 1.5], [5.4, .82], [5.7, .72]); line(E, g1, [-5.85, 1.18], [-5.38, 1.18]); }
        for (const z of AX) { g.strokeStyle = L.body; g.lineWidth = .16 * PY; g.beginPath(); g.ellipse(X(z), y(.48), .69 * PX, .69 * PY, 0, Math.PI, 0); g.stroke(); }
      } else for (const z of AX) { g.strokeStyle = '#5aa012'; g.lineWidth = 2; g.beginPath(); g.ellipse(X(z), y(.48), .66 * PX, .66 * PY, 0, Math.PI, 0); g.stroke(); }
      g.strokeStyle = gas ? '#5aa01290' : '#8d949899'; g.lineWidth = 1; for (const z of [-2, 1.5, 4.6]) { g.beginPath(); g.moveTo(X(z), y(.34)); g.lineTo(X(z), y(gas ? 1.36 : .64)); g.stroke(); }
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 21px Overpass, Arial'; g.fillText(L.no, X(gas ? 2.05 : -1.75), y(gas ? 1.16 : .98)); g.font = '600 10px Overpass, Arial'; g.fillText('YUTONG', X(gas ? 3.9 : -4.9), y(gas ? 1.24 : 2.7));
      for (const z of [-4.8, -1.4, 2.2, 3.85]) R(z, .5, z + .1, .55, '#ff8a1c');
      if (!left) for (const [i, m] of [1.62, 1.42, 1.22].entries()) { g.fillStyle = '#1b62c9'; g.beginPath(); g.arc(X(5.45), y(m), 6.5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(X(5.45) - 1.5, y(m) - 3.5, 3, 7 - i); }
    }
  }
  /* front and back: 2.54 m over 240 px */
  for (const back of [0, 1]) {
    const x0 = back * 256, X = v => x0 + (v + 1.27) / 2.54 * 240, y = m => 768 - m * PY, R = (a, c, b, d, f) => box(X(a), y(d), X(b) - X(a), (d - c) * PY, f), round = (a, c, b, d, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(X(a), y(d), X(b) - X(a), (d - c) * PY, r); g.fill(); };
    if (!back) {
      round(-1.14, .72, 1.14, 2.98, 12, black); if (gas && !lit) { g.fillStyle = '#f3f5f1'; g.beginPath(); g.moveTo(X(-1.27), y(.72)); g.lineTo(X(-.1), y(.72)); g.lineTo(X(-.45), y(.2)); g.lineTo(X(-1.27), y(.2)); g.fill(); }
      const q = g.createLinearGradient(0, y(2.52), 0, y(1.32)); if (lit) { q.addColorStop(0, '#5a4c30'); q.addColorStop(1, '#17130b'); } else { q.addColorStop(0, '#3d4b53'); q.addColorStop(1, '#171d21'); } round(-1.06, 1.3, 1.06, 2.52, 9, q);
      if (!lit) { R(.25, 1.34, .85, 1.56, '#0b0d0f'); R(.42, 1.5, .7, 1.82, '#2a3238'); R(-.16, 2.26, .16, 2.4, '#0c0f11'); g.strokeStyle = '#0a0c0d'; g.lineWidth = 2.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * .75), y(1.28)); g.lineTo(X(s * .1), y(1.42)); g.stroke(); } }
      for (const s of [-1, 1]) for (const [dx, m] of [[0, .92], [.2, .92], [0, .8], [.2, .8]]) round(Math.min(s * (.68 + dx), s * (.85 + dx)), m, Math.max(s * (.68 + dx), s * (.85 + dx)), m + .085, 2, lit ? '#fff' : '#dfe9ee');
      if (!lit) { g.strokeStyle = '#d5dadd'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); [[-.62, .99], [-.34, .82], [.34, .82], [.62, .99]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](X(a), y(b))); g.stroke(); g.beginPath(); g.arc(X(0), y(.95), 7, Math.PI, 0); g.stroke(); g.fillStyle = '#c9ced1'; g.font = '600 9px Overpass, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '4px'; g.fillText('YUTONG', X(0), y(1.2)); g.letterSpacing = '0px'; }
      R(-.27, .42, .27, .54, C('#eceee9')); if (!lit) { g.fillStyle = '#16191b'; g.font = '700 8px Arial'; g.fillText(gas ? '01 910 LKA' : '01 731 OJA', X(0), y(.475)); }
    } else {
      round(-1.12, gas ? 1.5 : .7, 1.12, 2.8, 10, black); round(-1.0, 1.62, 1.0, 2.5, 7, lit ? '#a08f63' : '#263036'); round(-.86, .72, .86, 1.42, 5, C(gas ? '#6bb816' : '#22282b')); if (!lit) for (let i = 0; i < 8; i++) R(-.76, .8 + i * .07, .76, .82 + i * .07, gas ? '#4b850d' : '#0a0c0d');
      for (const s of [-1, 1]) { round(s * 1.06 - .09, .78, s * 1.06 + .09, 1.3, 4, lit ? '#e01208' : '#b0160f'); round(s * 1.06 - .07, 1.36, s * 1.06 + .07, 1.46, 3, C('#ff9a2a', '#000')); } if (!lit) { g.strokeStyle = L.line; g.lineWidth = 4; if (!gas) { g.beginPath(); g.moveTo(X(-1.27), y(2.86)); g.lineTo(X(1.27), y(2.86)); g.stroke(); } } R(-.27, .46, .27, .58, C('#eceee9'));
    }
  }
  /* roof, seen from above: 12 m over 460 px */
  if (!lit) { box(512, 512, 470, 256, L.roof); g.fillStyle = gas ? '#6cbb14' : '#adb4b8'; for (let i = 0; i < 9; i++) g.fillRect(540 + i * 50, 512, 1.5, 256); }
  for (const k in SW) box(988, 508 + SW[k] * 24, 36, 24, lit ? '#000' : k === 'dark' ? '#0c0e0f' : L[k]);
}
function sheet(lit, S) { // both kinds, the electric one on top
  const c = document.createElement('canvas'); c.width = 1024 * S; c.height = 1536 * S; const g = c.getContext('2d'); for (const k of [0, 1]) { g.setTransform(S, 0, 0, S, 0, k * 768 * S); g.save(); g.beginPath(); g.rect(0, 0, 1024, 768); g.clip(); paint(g, k, lit); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lit ? 1 : 8; return t;
}

/* ---------- shape ---------- */
const RIM = [[1.275, WAIST], [1.265, 2.5], [1.225, 2.86], [1.11, 3.05], [.82, 3.14], [0, 3.17]], ENDS = [[-6, .88], [-5.93, .955], [-5.75, 1], [5.5, 1], [5.78, .985], [5.93, .94], [6, .86]]; // half a cross-section above the arches; how the plan narrows at the ends
function geometry() {
  const parts = []; let P, U; const start = () => { P = []; U = []; }, close = (only, crease = .6) => { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g = toCreasedNormals(g, crease); g.setAttribute('only', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(only), 1)); parts.push(g); };
  const lean = ([x, y, z]) => [x, y, z > 5.4 ? z - Math.max(0, y - 1.2) * .075 * (z - 5.4) / .6 : z], tri = (...v) => { for (const [p, u] of v) { P.push(...p); U.push(u[0], 1 - u[1]); } }, quad = (a, b, c, d) => tri(a, b, c, a, c, d); // corners go round anticlockwise, seen from outside
  const side = (x, y, z) => [(x > 0 ? 6 - z : z + 6) / 12, ((x > 0 ? 512 : 256) - y * PY) / 768], roof = (x, z) => [(512 + (z + 6) / 12 * 460) / 1024, (640 + x * 90) / 768], V = (x, y, z, r) => [lean([x, y, z]), r ? roof(x, z) : side(x, y, z)];
  start();
  for (const s of [1, -1]) {
    const Q = (a, b, c, d) => (s > 0 ? quad(a, b, c, d) : quad(d, c, b, a)), kAt = z => { for (let i = 0; i + 1 < ENDS.length; i++) if (z <= ENDS[i + 1][0]) { const [a, k] = ENDS[i], [b, l] = ENDS[i + 1]; return k + (l - k) * (z - a) / (b - a); } return ENDS.at(-1)[1]; };
    const cut = new Set(ENDS.map(e => e[0])); for (const a of AX) for (let i = 0; i <= 10; i++) cut.add(a - ARCH * Math.cos(i / 10 * Math.PI)); const Z = [...cut].sort((a, b) => a - b), foot = z => { for (const a of AX) if (Math.abs(z - a) < ARCH - 1e-6) return .48 + Math.sqrt(ARCH * ARCH - (z - a) ** 2); return BASE; };
    for (let i = 0; i + 1 < Z.length; i++) { const a = Z[i], b = Z[i + 1], m = (a + b) / 2, arch = AX.some(q => Math.abs(m - q) < ARCH), f = z => (arch ? Math.max(.48, foot(z)) : BASE), x0 = 1.27 * kAt(a) * s, x1 = 1.27 * kAt(b) * s; Q(V(x0, f(a), a), V(x0, WAIST, a), V(x1, WAIST, b), V(x1, f(b), b)); }
    for (let i = 0; i + 1 < ENDS.length; i++) for (let j = 0; j + 1 < RIM.length; j++) { const [a, k] = ENDS[i], [b, l] = ENDS[i + 1], p = RIM[j], q = RIM[j + 1], r = j > 2, h = (y, e) => (y > 2.6 ? 2.6 + (y - 2.6) * (.45 + .55 * (e - .86) / .14) : y); Q(V(p[0] * k * s, h(p[1], k), a, r), V(q[0] * k * s, h(q[1], k), a, r), V(q[0] * l * s, h(q[1], l), b, r), V(p[0] * l * s, h(p[1], l), b, r)); }
  }
  for (const [z, k, x0, d] of [[6, .86, 0, 1], [-6, .88, 256, -1]]) { // flat ends, each mapped to its own drawing
    const h = y => (y > 2.6 ? 2.6 + (y - 2.6) * (.45 + .55 * (k - .86) / .14) : y), L = [[1.27, BASE], ...RIM], ring = [...L.map(([x, y]) => [x * k, h(y)]), ...L.slice(0, -1).reverse().map(([x, y]) => [-x * k, h(y)])], at = ([x, y]) => [lean([x, y, z]), [(x0 + (.5 + x * d / 2.54 / k * .985) * 240) / 1024, 1 - y * 1.03 * PY / 768]], c = at([0, 1.6]);
    for (let i = 0; i < ring.length; i++) { const a = at(ring[i]), b = at(ring[(i + 1) % ring.length]); d > 0 ? tri(c, a, b) : tri(c, b, a); }
  }
  close(0);
  start(); for (const s of [1, -1]) for (const a of AX) { const u = swatch('dark'), at = i => { const q = i / 10 * Math.PI; return i < 0 ? [a - ARCH, BASE] : i > 10 ? [a + ARCH, BASE] : [a - ARCH * Math.cos(q), .48 + ARCH * Math.sin(q)]; }; for (let i = -1; i <= 10; i++) { const [z0, y0] = at(i), [z1, y1] = at(i + 1), q = [[[1.26 * s, y0, z0], u], [[1.26 * s, y1, z1], u], [[.9 * s, y1, z1], u], [[.9 * s, y0, z0], u]]; quad(...(s > 0 ? q : q.reverse())); } } close(0); // the inside of the wheel arches
  const block = (x, y, z, w, h, l, k, only) => { start(); const u = swatch(k), g = new THREE.BoxGeometry(w, h, l).toNonIndexed().translate(x, y, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); U.push(u[0], 1 - u[1]); } close(only, .1); };
  for (const a of AX) block(0, .76, a, 1.84, .74, 1.3, 'dark', 0); block(0, .36, 0, 2.2, .1, 11, 'dark', 0); // wheel wells and the floor
  for (const s of [1, -1]) { block(s * 1.36, 2.36, 5.86, .13, .62, .24, 'trim', 1); block(s * 1.27, 2.72, 5.78, .3, .08, .1, 'trim', 1); block(s * 1.42, 2.12, 5.98, .2, .46, .14, 'trim', 2); block(s * 1.3, 2.4, 5.92, .3, .06, .06, 'trim', 2); }
  const hump = (z0, z1, h, w, only) => { // a smooth cover on the roof
    start(); const S = [[z0, 0, .9], [z0 + .12, .6, .97], [z0 + .5, .95, 1], [z1 - .7, 1, 1], [z1 - .22, .82, .96], [z1, 0, .88]], X = [[1, 0], [.97, .62], [.82, 1], [0, 1.04]], y0 = 3.08, u = swatch('roof'), at = (s, [x, y], [z, a, b]) => [[s * x * w * b, y0 + y * a * h, z], [u[0], u[1]]];
    for (const s of [1, -1]) for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < X.length; j++) { const q = [at(s, X[j], S[i]), at(s, X[j + 1], S[i]), at(s, X[j + 1], S[i + 1]), at(s, X[j], S[i + 1])]; quad(...(s > 0 ? q : q.reverse())); } close(only, .9);
  };
  hump(1.5, 5.45, .5, 1.04, 2); hump(-4.9, -1.5, .36, 1.0, 2); hump(-1.7, 1.7, .14, .84, 2); hump(-4.6, 4.3, .15, .86, 1);
  return mergeGeometries(parts);
}

/* ---------- all buses in sight ---------- */
const FOLD = '#include <begin_vertex>\nif(only>.5&&abs(only-1.-kind)>.5)transformed=vec3(0.,1.,0.);', HEAD = '#include <common>\nattribute float kind;attribute float only;', B4 = new THREE.Matrix4(), W4 = new THREE.Matrix4(), R4 = new THREE.Matrix4(), AMBER = [new THREE.Color(1, .42, .06), new THREE.Color(1, .07, .05)];
export class Buses {
  constructor(scene, night) {
    const S = matchMedia('(pointer:coarse)').matches ? 1 : 1.5; this.night = night; this.map = sheet(0, S); this.m = new THREE.MeshStandardMaterial({ map: this.map, emissiveMap: sheet(1, .5), emissive: '#fff', emissiveIntensity: 0, roughness: .3, metalness: .12 });
    this.m.onBeforeCompile = h => { h.vertexShader = h.vertexShader.replace('#include <common>', HEAD).replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y=(vMapUv.y+1.-kind)*.5;vEmissiveMapUv.y=(vEmissiveMapUv.y+1.-kind)*.5;').replace('#include <begin_vertex>', FOLD); };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = h => { h.vertexShader = h.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', FOLD); };
    const mk = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = shadow; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; };
    const g = geometry(); this.kind = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); g.setAttribute('kind', this.kind); this.body = mk(g, this.m, MAX, true); this.body.customDepthMaterial = depth;
    const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), disc = (x, y, r, f) => { q.fillStyle = f; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); }; q.fillStyle = '#121314'; q.fillRect(0, 0, 128, 128); disc(64, 64, 40, '#24282a'); disc(64, 64, 37, '#b4babd'); for (let i = 0; i < 10; i++) disc(64 + Math.cos(i * .6283) * 28, 64 + Math.sin(i * .6283) * 28, 4.6, '#2e3234'); disc(64, 64, 16, '#8d9497'); disc(64, 64, 10, '#4a5053');
    const ct = new THREE.CanvasTexture(c); ct.colorSpace = THREE.SRGBColorSpace; const wg = new THREE.CylinderGeometry(.48, .48, .28, 18).rotateZ(Math.PI / 2), wu = wg.attributes.uv; for (let i = 0; i < 38; i++) wu.setXY(i, .02, .02); this.wheel = mk(wg, new THREE.MeshStandardMaterial({ map: ct, roughness: .7 }), MAX * 4, false);
    const n = ROUTES.length, s = document.createElement('canvas'); s.width = 512; s.height = 64 * n; const d = s.getContext('2d'); d.fillStyle = '#0a0a0a'; d.fillRect(0, 0, 512, 64 * n); d.fillStyle = '#fff'; d.textBaseline = 'middle'; ROUTES.forEach(([a, b], i) => { d.font = '700 54px Overpass, Arial'; d.fillText(a, 14, 35 + i * 64); d.font = '700 44px Overpass, Arial'; d.fillText(b, 112, 36 + i * 64, 390); }); d.fillStyle = '#0a0a0a'; for (let x = 0; x < 512; x += 4) d.fillRect(x, 0, 1, 64 * n); for (let y = 0; y < 64 * n; y += 4) d.fillRect(0, y, 512, 1); // the dots of a LED panel
    const st = new THREE.CanvasTexture(s); st.colorSpace = THREE.SRGBColorSpace; const sm = new THREE.MeshBasicMaterial({ map: st }); sm.onBeforeCompile = h => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float route;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y=(vMapUv.y+${n - 1}.-route)/${n}.;`); };
    const pl = mergeGeometries([new THREE.PlaneGeometry(1.5, .27).rotateX(-.075).translate(0, 2.7, 5.9), new THREE.PlaneGeometry(1.1, .24).rotateY(Math.PI).translate(0, 2.64, -6.02), new THREE.PlaneGeometry(1.2, .2).rotateY(-Math.PI / 2).translate(-1.285, 2.5, 3.1)]); this.route = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); pl.setAttribute('route', this.route); this.sign = mk(pl, sm, MAX, false); this.sign.setColorAt(0, AMBER[0]);
    const u = document.createElement('canvas'); u.width = 32; u.height = 64; const e = u.getContext('2d'), px = e.createImageData(32, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) { const a = Math.min(1, Math.min(x, 31 - x) / 9), b = Math.min(1, Math.min(y, 63 - y) / 9); px.data[(y * 32 + x) * 4 + 3] = 170 * a * a * (3 - 2 * a) * b * b * (3 - 2 * b); } e.putImageData(px, 0, 0);
    this.soft = mk(new THREE.PlaneGeometry(3.7, 13.4).rotateX(-Math.PI / 2).translate(0, .035, 0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(u), color: '#000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), MAX, false); // the soft dark below it, which stays when shadows are off
  }
  /** Whether the buses throw a real shadow, like Fleet.detail. */
  detail(shadow) { this.body.castShadow = shadow; }
  begin() { this.body.count = this.wheel.count = this.sign.count = this.soft.count = 0; }
  add(c, cam) {
    const far = Math.hypot(c.x - cam.x, c.z - cam.z), i = this.body.count, k = c.kind ? 1 : 0; if (far > 380 || i >= MAX) return;
    const M = B4.makeRotationY(c.yaw).setPosition(c.x, c.y ?? 0, c.z); this.body.setMatrixAt(i, M); this.kind.setX(i, k); this.body.count++; if (far < 180) this.soft.setMatrixAt(this.soft.count++, M);
    if (far < 150) { const j = this.sign.count++; this.sign.setMatrixAt(j, M); this.sign.setColorAt(j, AMBER[k]); this.route.setX(j, (c.route ?? c.i ?? 0) % ROUTES.length); }
    if (far < 220) for (const z of AX) for (const x of [1.1, -1.1]) { W4.makeRotationX(c.rot % 6.2832).premultiply(R4.makeRotationY(z > 0 ? c.st : 0)).setPosition(x, .48, z).premultiply(M); this.wheel.setMatrixAt(this.wheel.count++, W4); }
  }
  end() { this.m.emissiveIntensity = this.night.value * .9; for (const o of [this.body, this.wheel, this.sign, this.soft]) { o.visible = o.count > 0; if (o.visible) o.instanceMatrix.needsUpdate = true; } this.kind.needsUpdate = this.route.needsUpdate = this.sign.instanceColor.needsUpdate = true; }
  envMap(t, k) { this.m.envMap = t; this.m.envMapIntensity = k; this.m.needsUpdate = true; }
}
