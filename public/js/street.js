// Street-level detail: road wear, manholes, signs, benches, hedges, railings, bus shelters, grass blades, far suburbs and the mountains.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { Mesher, KERB, hash } from './mesh.js';
const V3 = THREE.Vector3;
const canv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const ctex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

function decals() { // 4 x 2 cells of 256: manhole, grate, dark patch, pale patch / oil stain, crack web, long repair, soft wheel track
  const [c, g] = canv(1024, 512), cell = (i, j, f) => { g.save(); g.beginPath(); g.rect(i * 256, j * 256, 256, 256); g.clip(); g.translate(i * 256 + 128, j * 256 + 128); f(); g.restore(); }, R = TX.rnd; TX.reseed(91);
  cell(0, 0, () => { g.fillStyle = 'rgba(40,40,40,.55)'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.fillStyle = '#4b4741'; g.beginPath(); g.arc(0, 0, 104, 0, 7); g.fill(); g.strokeStyle = '#26241f'; g.lineWidth = 7; g.stroke(); g.save(); g.beginPath(); g.arc(0, 0, 92, 0, 7); g.clip(); for (let y = -92; y < 92; y += 22) for (let x = -92; x < 92; x += 22) { g.fillStyle = '#6d675d'; g.fillRect(x + 3, y + 3, 14, 14); g.fillStyle = '#2b2924'; g.fillRect(x + 3, y + 15, 14, 3); } g.restore(); });
  cell(1, 0, () => { g.fillStyle = '#3f3c37'; g.fillRect(-116, -80, 232, 160); g.fillStyle = '#0b0b0b'; for (let x = -104; x < 100; x += 24) g.fillRect(x, -66, 13, 132); });
  const patch = (w, h, col, a) => { g.fillStyle = '#0d0d0d'; g.globalAlpha = .75; g.fillRect(-w - 3, -h - 3, 2 * w + 6, 2 * h + 6); g.globalAlpha = 1; g.fillStyle = col; g.fillRect(-w, -h, 2 * w, 2 * h); for (let i = 0; i < 3200; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '190,186,176'},${a * R()})`; g.fillRect(-w + R() * 2 * w, -h + R() * 2 * h, 2, 2); } };
  cell(2, 0, () => patch(118, 96, '#33322f', .3)); cell(3, 0, () => patch(118, 88, '#5f5d57', .3)); cell(2, 1, () => patch(120, 40, '#3a3936', .3));
  cell(0, 1, () => { for (let i = 0; i < 26; i++) { const a = R() * 6.3, d = R() * 50, r = 18 + R() * 46, x = Math.cos(a) * d, y = Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(12,11,10,.16)'); q.addColorStop(1, 'rgba(12,11,10,0)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); } });
  cell(1, 1, () => { g.strokeStyle = 'rgba(18,17,16,.85)'; for (let k = 0; k < 13; k++) { let x = (R() - .5) * 70, y = (R() - .5) * 70, a = k / 13 * 6.3; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { a += (R() - .5) * 1.5; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); } });
  cell(3, 1, () => { const q = g.createLinearGradient(-128, 0, 128, 0); q.addColorStop(0, 'rgba(16,15,14,0)'); q.addColorStop(.35, 'rgba(16,15,14,.3)'); q.addColorStop(.65, 'rgba(16,15,14,.3)'); q.addColorStop(1, 'rgba(16,15,14,0)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); });
  return ctex(c);
}
function signTex() { // pedestrian crossing, main road, 60, no stopping
  const [c, g] = canv(1024, 256), cell = (i, f) => { g.save(); g.translate(i * 256 + 128, 128); f(); g.restore(); };
  cell(0, () => { g.fillStyle = '#fff'; g.fillRect(-124, -124, 248, 248); g.fillStyle = '#0b4ea2'; g.fillRect(-114, -114, 228, 228); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -98); g.lineTo(100, 84); g.lineTo(-100, 84); g.fill(); g.fillStyle = g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.arc(6, -40, 11, 0, 7); g.fill(); g.lineWidth = 15; const l = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }; l([2, -20], [-4, 18]); g.lineWidth = 10; l([-4, 18], [16, 38], [18, 62]); l([-4, 18], [-14, 42], [-32, 60]); g.lineWidth = 8; l([2, -16], [22, 2], [34, 2]); l([0, -16], [-20, -4], [-24, 14]); for (let i = -3; i < 4; i++) { g.fillRect(i * 24 - 8, 68, 14, 10); } });
  cell(1, () => { g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-84, -84, 168, 168); g.fillStyle = '#111'; g.fillRect(-78, -78, 156, 156); g.fillStyle = '#fff'; g.fillRect(-75, -75, 150, 150); g.fillStyle = '#ffc20e'; g.fillRect(-50, -50, 100, 100); });
  cell(2, () => { g.fillStyle = '#d4161c'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 92, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '700 118px Overpass, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('60', 0, 10); });
  cell(3, () => { g.fillStyle = '#d4161c'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.fillStyle = '#0b4ea2'; g.beginPath(); g.arc(0, 0, 98, 0, 7); g.fill(); g.strokeStyle = '#d4161c'; g.lineWidth = 24; g.beginPath(); g.moveTo(-72, -72); g.lineTo(72, 72); g.moveTo(72, -72); g.lineTo(-72, 72); g.stroke(); });
  return ctex(c);
}
const box = (w, h, d, x, y, z, r = 0) => new THREE.BoxGeometry(w, h, d).rotateX(r).translate(x, y, z);
const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };


/** Prepares shared materials once; tile() is a generator that dresses one map tile, night() switches the lamps. */
export function street({ scene, W, Q, std, instances, put, at, post, wall, stucco, ground, lights, night }) {
  const F = Q.fine, mesh = (t, m, mat, o) => { if (m.count) put(t, new THREE.Mesh(m.geometry(), mat), o); };
  const wearM = std({ map: decals(), transparent: true, depthWrite: false, vertexColors: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function* wear(t) {
    const M = new Mesher(t.ox, t.oz), put = (x, z, a, w, l, i, j, y = .007) => { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => [x + s * l * v + c * w * u, y, z + c * l * v - s * w * u], e = .004; M.quad(q(-.5, -.5), q(-.5, .5), q(.5, .5), q(.5, -.5), [0, 1, 0], [[i / 4 + e, 1 - (j + 1) / 2 + e], [i / 4 + e, 1 - j / 2 - e], [(i + 1) / 4 - e, 1 - j / 2 - e], [(i + 1) / 4 - e, 1 - (j + 1) / 2 + e]], [1, 1, 1]); };
    for (const r of t.roads) {
      const w = r.w, big = 'pet'.includes(r.c); if (r.c === 's' || w < 5) continue; const p = r.p, one = r.o, n = Math.max(1, Math.round((one ? w - .8 : w / 2 - .4) / 3.6)), lw = (one ? w - .8 : w / 2 - .4) / n, lanes = []; for (let k = 0; k < n; k++) { const o = one ? (k + .5) * lw - (w - .8) / 2 : (k + .5) * lw; lanes.push(o); if (!one) lanes.push(-o); }
      let d0 = 0; for (let i = 0; i + 1 < p.length; i++) {
        const [x0, z0] = p[i], [x1, z1] = p[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < .3) continue; const a = Math.atan2(x1 - x0, z1 - z0), nx = Math.cos(a), nz = -Math.sin(a), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        if (big) for (const o of lanes) for (const e of [-.78, .78]) put(mx + nx * (o + e), mz + nz * (o + e), a, .85, l + .05, 3, 1, .006);
        for (let s = 14 - d0 % 14; s < l; s += 14) { const h = hash(x0 + s, z0), h2 = hash(z0, x1 + s), o = lanes[lanes.length * h2 | 0], x = x0 + (x1 - x0) * s / l, z = z0 + (z1 - z0) * s / l, P = (oo, ...q) => put(x + nx * oo, z + nz * oo, a, ...q); if (h < .2) P(o, .82, .82, 0, 0, .009); else if (h < .3) P(o + (h2 - .5), 1.6 + h2 * 1.4, 2 + h2 * 5, h2 < .4 ? 3 : 2, 0, .008); else if (h < .46) P(o, 1.3 + h2, 1.6 + h2 * 2, 0, 1, .008); else if (h < .56) P(o + h2, 2.4, 2.4, 1, 1, .008); else if (h < .62) P(o, w * .8 / Math.max(1, n), .7, 2, 1, .008); else if (h < .74) { const e = (h2 < .5 ? 1 : -1) * (w / 2 - .42); P(e, .5, .72, 1, 0, .01); } }
        d0 += l;
      }
      yield;
    }
    mesh(t, M, wearM, { far: F });
  }

  /* ---- signs ---- */
  const steel = std({ color: '#8b9296', metalness: .7, roughness: .4 }), signPole = new THREE.CylinderGeometry(.032, .032, 3.1, 8).translate(0, 1.55, -.03);
    const signM = std({ map: signTex(), alphaTest: .5, roughness: .35 }), back = std({ color: '#7f8689', roughness: .5, metalness: .6, side: THREE.BackSide });

    const face = (i, y) => { const g = new THREE.PlaneGeometry(.68, .68).translate(0, y, .01), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (i + u.getX(k)) / 4); return g; };
  const signG = [0, 1, 2, 3].map(i => face(i, i ? 2.05 : 2.76)), backG = [new THREE.PlaneGeometry(.66, .66).translate(0, 2.76, .005), null, new THREE.CircleGeometry(.32, 20).translate(0, 2.05, .005)];
  const lift = l => { for (const e of l) e[1] = KERB; return l; };
  function* signs(t) {
    const L = lift(t.signs); L.forEach(e => post(e[0], e[2], .06)); if (!L.length) return; yield* instances(t, signPole, steel, L, { far: F * 1.4, set: at });
    const kinds = [L, L.filter((e, i) => i % 5 === 1), L.filter((e, i) => i % 5 === 3), L.filter((e, i) => i % 7 === 4 && i % 5 !== 1 && i % 5 !== 3)];
    for (let i = 0; i < 4; i++) { yield* instances(t, signG[i], signM, kinds[i], { far: F * 1.4, set: at }); if (backG[i]) yield* instances(t, backG[i], back, kinds[i], { far: F * 1.4, set: at }); }
  }

  /* ---- benches and bins ---- */
    const wood = '#8a5a34', iron = '#1d2022', parts = []; for (const z of [-.17, -.06, .05, .16]) parts.push(paint(box(1.75, .035, .09, 0, .45, z), wood)); for (const y of [.6, .72, .84]) parts.push(paint(box(1.75, .085, .03, 0, y, -.26 - (y - .6) * .28, -.27), wood));
    for (const x of [-.72, .72]) parts.push(paint(box(.05, .05, .44, x, .42, 0), iron), paint(box(.05, .43, .05, x, .21, .17), iron), paint(box(.05, .9, .05, x, .45, -.27, -.14), iron), paint(box(.05, .035, .4, x, .64, -.02), iron), paint(box(.05, .2, .035, x, .53, .16), iron));
  const benchG = mergeGeometries(parts), woodM = std({ vertexColors: true, roughness: .7 }), binM = std({ vertexColors: true, roughness: .55, metalness: .2 });
    const bin = mergeGeometries([paint(new THREE.CylinderGeometry(.21, .17, .62, 14).translate(0, .42, 0), '#2f4d3c'), paint(new THREE.CylinderGeometry(.225, .225, .05, 14).translate(0, .74, 0), '#23272a'), paint(new THREE.CylinderGeometry(.035, .05, .14, 8).translate(0, .07, 0), '#23272a')]);

  /* ---- clipped hedges, railings, yard walls with gates ---- */
    const slab = (M, a, b, d, n, acc, y0, y1, w0, w1, us, cs, ct) => { const P = (p, s, y, w) => [p[0] + n[0] * s * w, y, p[1] + n[1] * s * w], u0 = acc / us, u1 = (acc + d) / us, v = (y1 - y0) / us; M.quad(P(b, 1, y0, w0), P(a, 1, y0, w0), P(a, 1, y1, w1), P(b, 1, y1, w1), [n[0], .15, n[1]], [[u1, 0], [u0, 0], [u0, v], [u1, v]], cs); M.quad(P(a, -1, y0, w0), P(b, -1, y0, w0), P(b, -1, y1, w1), P(a, -1, y1, w1), [-n[0], .15, -n[1]], [[u0, 0], [u1, 0], [u1, v], [u0, v]], cs); M.quad(P(a, 1, y1, w1), P(a, -1, y1, w1), P(b, -1, y1, w1), P(b, 1, y1, w1), [0, 1, 0], [[u0, v], [u0, v + w1 * 2 / us], [u1, v + w1 * 2 / us], [u1, v]], ct); for (const [p, s] of [[a, -1], [b, 1]]) { const e = [(b[0] - a[0]) / d * s, 0, (b[1] - a[1]) / d * s]; M.quad(P(p, -s, y0, w0), P(p, s, y0, w0), P(p, s, y1, w1), P(p, -s, y1, w1), e, [[0, 0], [w0 * 2 / us, 0], [w0 * 2 / us, v], [0, v]], cs); } };
    const [hc, hg] = canv(512, 512); TX.reseed(63); hg.fillStyle = '#1b2a10'; hg.fillRect(0, 0, 512, 512); for (let i = 0; i < 9500; i++) { const v = TX.rnd(), x = TX.rnd() * 512, y = TX.rnd() * 512, k = i / 9500; hg.fillStyle = `rgb(${28 + v * 52 * k | 0},${46 + v * 74 * k | 0},${16 + v * 24 * k | 0})`; for (const [ox, oy] of [[0, 0], [x > 500 ? -512 : 0, y > 500 ? -512 : 0]]) { hg.beginPath(); hg.ellipse(x + ox, y + oy, 6.5, 3.4, v * 40, 0, 7); hg.fill(); } } const ht = ctex(hc); ht.wrapS = ht.wrapT = THREE.RepeatWrapping;
    const [fc, f] = canv(256, 192); f.clearRect(0, 0, 256, 192); f.fillStyle = '#23282b'; f.fillRect(0, 14, 256, 9); f.fillRect(0, 44, 256, 6); f.fillRect(0, 168, 256, 9); f.fillRect(0, 0, 14, 192); for (let x = 32; x < 250; x += 21) { f.fillRect(x, 6, 6, 170); f.beginPath(); f.moveTo(x - 3, 8); f.lineTo(x + 3, 0); f.lineTo(x + 9, 8); f.fill(); } f.strokeStyle = '#23282b'; f.lineWidth = 4; for (let x = 45; x < 250; x += 42) { f.beginPath(); f.arc(x, 33, 8, 0, 7); f.stroke(); } const ft = ctex(fc); ft.wrapS = THREE.RepeatWrapping;

  const hedgeM = std({ map: ht, bumpMap: ht, bumpScale: 3, vertexColors: true, roughness: 1 }), wallM = std({ ...stucco, normalScale: new THREE.Vector2(.25, .25), vertexColors: true, roughness: .92 }), fenceM = std({ map: ft, alphaTest: .4, side: 2, vertexColors: true, roughness: .5, metalness: .4 });
  const [gc, gg] = canv(256, 192); { gg.fillStyle = '#e8e8e8'; gg.fillRect(0, 0, 256, 192); gg.strokeStyle = '#4a4a4a'; gg.lineWidth = 6; gg.strokeRect(3, 3, 250, 186); gg.beginPath(); gg.moveTo(128, 0); gg.lineTo(128, 192); gg.stroke(); gg.lineWidth = 3; gg.strokeStyle = '#8a8a8a'; for (const x of [16, 144]) { gg.strokeRect(x, 14, 96, 74); gg.strokeRect(x, 102, 96, 74); gg.beginPath(); gg.moveTo(x, 14); gg.lineTo(x + 96, 88); gg.moveTo(x + 96, 14); gg.lineTo(x, 88); gg.stroke(); } gg.fillStyle = '#222'; gg.fillRect(116, 92, 7, 18); gg.fillRect(133, 92, 7, 18); }
  const gateM = std({ map: ctex(gc), vertexColors: true, roughness: .5, metalness: .35 }), GATE = [[.16, .33, .5], [.12, .36, .26], [.42, .2, .12], [.5, .52, .54], [.24, .26, .28], [.5, .36, .2]], CLAY = [[.92, .87, .78], [.86, .76, .62], [.78, .72, .64], [.95, .94, .9], [.72, .5, .4], [.84, .82, .78]];
  function* lines(t) {
    const H = new Mesher(t.ox, t.oz), R = new Mesher(t.ox, t.oz), K = new Mesher(t.ox, t.oz), D = new Mesher(t.ox, t.oz);
    const seg = (l, f) => { let acc = 0; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < .15) continue; f(a, b, d, [(b[1] - a[1]) / d, -(b[0] - a[0]) / d], acc % 60); acc += d; wall(a[0], a[1], b[0], b[1]); } };
    for (const l of t.hedge) seg(l, (a, b, d, n, acc) => slab(H, a, b, d, n, acc, KERB - .02, .88, .36, .33, 1.1, [.72, .75, .7], [1, 1.02, .95])); yield;
    let c = 0; for (const l of t.wall) {
      seg(l, (a, b, d, n, acc) => { // every household paints its own stretch
        const parts = Math.max(1, Math.round(d / 17)); for (let k = 0; k < parts; k++) {
          const A = [a[0] + (b[0] - a[0]) * k / parts, a[1] + (b[1] - a[1]) * k / parts], B = [a[0] + (b[0] - a[0]) * (k + 1) / parts, a[1] + (b[1] - a[1]) * (k + 1) / parts], q = d / parts, h = hash(A[0], A[1]), col = CLAY[h * 6 | 0], top = 1.8 + (h * 7 % 1) * .6;
          slab(K, A, B, q, n, acc, KERB - .02, top, .12, .12, 3, col, col); if (Q.detail) slab(K, A, B, q, n, acc, top, top + .09, .19, .19, 3, col.map(v => v * .8), col.map(v => v * .8));
          if (q > 6 && h > .25) { const g = GATE[(h * 31 % 1) * 6 | 0], w = 1.65, y1 = 2.25, u = [(B[0] - A[0]) / q, (B[1] - A[1]) / q], m = q * (.35 + .3 * (h * 13 % 1)), P = (s, y, o) => [A[0] + u[0] * (m + s * w) + n[0] * o, y, A[1] + u[1] * (m + s * w) + n[1] * o], N = [n[0], 0, n[1]], N2 = [-n[0], 0, -n[1]], uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; D.quad(P(1, KERB, .16), P(-1, KERB, .16), P(-1, y1, .16), P(1, y1, .16), N, uv, g); D.quad(P(-1, KERB, -.16), P(1, KERB, -.16), P(1, y1, -.16), P(-1, y1, -.16), N2, uv, g); D.quad(P(1, y1, .16), P(-1, y1, .16), P(-1, y1, -.16), P(1, y1, -.16), [0, 1, 0], [[0, 0], [.01, 0], [.01, .01], [0, .01]], g); }
        }
      }); if (++c % 6 === 0) yield;
    }
    for (const l of t.fence) seg(l, (a, b, d, n, acc) => { const y0 = KERB, y1 = KERB + 1.15; R.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [n[0], 0, n[1]], [[acc / 1.6, 0], [(acc + d) / 1.6, 0], [(acc + d) / 1.6, 1], [acc / 1.6, 1]], [1, 1, 1]); });
    yield; mesh(t, H, hedgeM, { far: 400, shadow: true }); yield; mesh(t, K, wallM, { far: 650, shadow: true }); yield; mesh(t, D, gateM, { far: 420 }); yield; mesh(t, R, fenceM, { far: 260, shadow: Q.detail > 0 });
  }

  /* ---- bus shelters: solid parts, glass, sign ---- */
  const cy = '#30383c', shelter = mergeGeometries([paint(box(4.4, .1, 1.7, 0, 2.45, .1), '#0f6f8f'), ...[-2.05, 0, 2.05].map(a => paint(box(.08, 2.4, .08, a, 1.2, -.6), cy)), ...[-2.05, 2.05].map(a => paint(box(.08, 2.4, .08, a, 1.2, .55), cy)), paint(box(3.2, .07, .42, 0, .48, -.3), '#8a5a34'), ...[-1.3, 1.3].map(a => paint(box(.06, .45, .3, a, .24, -.3), cy))]);
  const panes = mergeGeometries([box(4.1, 1.9, .02, 0, 1.3, -.6), box(.02, 1.9, 1.1, -2.05, 1.3, 0)]), paneM = new THREE.MeshPhysicalMaterial({ color: '#9fb9bd', transparent: true, opacity: .28, roughness: .05, depthWrite: false }), shelterM = std({ vertexColors: true, roughness: .45, metalness: .3 });
  const [sc, sq] = canv(512, 64); sq.fillStyle = '#0b4ea2'; sq.fillRect(0, 0, 512, 64); sq.fillStyle = '#fff'; sq.font = '700 40px Overpass, Arial'; sq.textAlign = 'center'; sq.textBaseline = 'middle'; sq.fillText('AVTOBUS BEKATI', 256, 35); const stopG = new THREE.PlaneGeometry(2.6, .32).translate(0, 2.7, .97), stopM = std({ map: ctex(sc), roughness: .4 });
  function* stops(t) {
    const L = lift(t.stops); if (!L.length) return; const o = { cell: 0, far: 600, set: at }; yield* instances(t, shelter, shelterM, L, { ...o, shadow: true }); yield* instances(t, panes, paneM, L, o); yield* instances(t, stopG, stopM, L, o);
    for (const [x, , z, a] of L) { const c = Math.cos(a), s = Math.sin(a), v = [[-2.05, -.6], [2.05, -.6], [-2.05, .55], [2.05, .55]].map(([i, j]) => [x + c * i + s * j, z - s * i + c * j]); v.forEach(p => post(p[0], p[1], .06)); wall(...v[0], ...v[1]); }
  }

  /* ---- lamps ---- */
  const lampG = mergeGeometries([new THREE.CylinderGeometry(.05, .1, 9, 8).translate(0, 4.5, 0), new THREE.CylinderGeometry(.04, .05, 2.4, 6).rotateX(Math.PI / 2 - .12).translate(0, 9.05, 1.1), new THREE.BoxGeometry(.3, .1, .75).translate(0, 9.18, 2.5), new THREE.CylinderGeometry(.16, .19, .9, 8).translate(0, .45, 0)]), lampM = std({ color: '#5d6467', metalness: .6, roughness: .45 });
  const lens = new THREE.MeshBasicMaterial({ color: '#000' }), lensG = new THREE.PlaneGeometry(.24, .6).rotateX(Math.PI / 2).translate(0, 9.12, 2.5), gl = TX.glow(), poolG = new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2).translate(0, .06, 3.5);
  const pool = new THREE.MeshBasicMaterial({ map: gl, color: '#ffb36b', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .3, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  const halo = new THREE.PointsMaterial({ map: gl, color: '#ffc58a', size: 2.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .85 });
  function* lamps(t) {
    const L = lift(t.lamps); if (!L.length) return; const hp = []; for (const e of L) { const x = e[0] + Math.sin(e[3]) * 2.5, z = e[2] + Math.cos(e[3]) * 2.5; hp.push(x - t.ox, 9.1, z - t.oz); W.lampGrid.add(x, z, x, z, [x, z]); post(e[0], e[2], .16); }
    yield* instances(t, lampG, lampM, L, { far: F * 2.6, shadow: true, set: at }); yield* instances(t, lensG, lens, L, { far: 700, set: at }); yield* instances(t, poolG, pool, L, { cell: 0, far: 500, receive: false, set: at }); t.items.at(-1).o.renderOrder = 2;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); g.computeBoundingSphere(); put(t, new THREE.Points(g, halo), { receive: false });
  }

  /* ---- traffic lights with a shared timer ---- */
  const sigG = mergeGeometries([new THREE.CylinderGeometry(.06, .07, 3.6, 8).translate(0, 1.8, -.12), new THREE.BoxGeometry(.34, .95, .22).translate(0, 3.1, 0)]), sigM = std({ color: '#2b2f31', roughness: .5, metalness: .3 });
  const dots = ['#ff2a1a', '#ffb000', '#19ff6a'].map((c, i) => { const m = new THREE.MeshBasicMaterial(); return { c, A: m, B: m.clone(), g: new THREE.CircleGeometry(.105, 14).translate(0, 3.4 - i * .3, .115) }; });
  const phase = t => { t %= 40; return t < 17 ? 2 : t < 20 ? 1 : 0; }, grp = a => (Math.abs(Math.sin(a + .3)) < .7 ? 0 : 1);
  W.dyn.push((_, t) => { const a = phase(t), b = phase(t + 20); dots.forEach((d, i) => { d.A.color.set(d.c).multiplyScalar(i === a ? 3 : .05); d.B.color.set(d.c).multiplyScalar(i === b ? 3 : .05); }); }); W.stop = g => phase(W.time.value + (g ? 20 : 0)) < 2;
  function* signals(t) {
    const L = lift(t.signals); t.sig = L.map(e => ({ x: e[0], z: e[2], hx: -Math.sin(e[3]), hz: -Math.cos(e[3]), g: grp(e[3]) })); if (!L.length) return; L.forEach(e => post(e[0], e[2], .12)); yield* instances(t, sigG, sigM, L, { cell: 0, far: 450, set: at });
    for (const d of dots) for (const [m, k] of [[d.A, 0], [d.B, 1]]) yield* instances(t, d.g, m, L.filter(e => grp(e[3]) === k), { cell: 0, far: 600, set: at });
  }

  /* ---- fountains, railway, barriers at the city limit ---- */
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: W.time, m: { value: gl }, L: night }, vertexShader: 'attribute vec4 d;uniform float t;void main(){float a=fract(t*.55+d.z*7.31);float r=.9*a;vec3 p=vec3(d.x+cos(d.w)*r,.15+a*(1.-a)*9.,d.y+sin(d.w)*r);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(40.,150./-q.z);}', fragmentShader: 'uniform sampler2D m;uniform float L;void main(){gl_FragColor=vec4(vec3(.85,.92,.95)*mix(1.,.25,L),texture2D(m,gl_PointCoord).a*.32);}' });
  function* fountains(t) {
    if (!t.fount.length) return; const N = 60, fp = [], ps = []; t.fount.forEach((e, k) => { for (let i = 0; i < N; i++) { fp.push(e[0], e[2], k + i / N, i * 2.399); ps.push(e[0] - t.ox, 2, e[2] - t.oz); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('d', new THREE.Float32BufferAttribute(fp, 4)); g.computeBoundingSphere(); put(t, new THREE.Points(g, fm), { far: 300, receive: false }); yield;
  }
  const [rc, rg] = canv(256, 256); { TX.reseed(29); rg.fillStyle = '#6e675d'; rg.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = 60 + TX.rnd() * 110 | 0; rg.fillStyle = `rgb(${v},${v * .95 | 0},${v * .88 | 0})`; rg.fillRect(TX.rnd() * 256, TX.rnd() * 256, 3, 3); } rg.fillStyle = '#a39e94'; for (let y = 8; y < 256; y += 51.2) rg.fillRect(36, y, 184, 20); for (const x of [66, 180]) { rg.fillStyle = '#3c332c'; rg.fillRect(x - 3, 0, 16, 256); rg.fillStyle = '#c9c9c9'; rg.fillRect(x + 1, 0, 7, 256); } }
  const rt = ctex(rc); rt.wrapT = THREE.RepeatWrapping; const railM = std({ map: rt, vertexColors: true, roughness: .8, side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function* rails(t) { const M = new Mesher(t.ox, t.oz), y = KERB + .05; for (const l of t.rail) { let s = 0; for (let i = 0; i + 1 < l.length; i++) { const [x0, z0] = l[i], [x1, z1] = l[i + 1], d = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / d * 1.7, nz = -(x1 - x0) / d * 1.7, u = s / 3.2; s = (s + d) % 3200; M.quad([x0 - nx, y, z0 - nz], [x1 - nx, y, z1 - nz], [x1 + nx, y, z1 + nz], [x0 + nx, y, z0 + nz], [0, 1, 0], [[0, u], [0, u + d / 3.2], [1, u + d / 3.2], [1, u]], [1, 1, 1]); } yield; } mesh(t, M, railM, { far: 700 }); }
  const blockG = new THREE.CylinderGeometry(.16, .32, .85, 4, 1).rotateY(Math.PI / 4).scale(4.6, 1, 1).translate(0, .42, 0), blockM = std({ color: '#fff', roughness: .7 });
  function* limits(t) {
    const L = [], e = 8, S = 500, side = (x0, z0, x1, z1, a) => { wall(x0, z0, x1, z1); for (let s = 0; s < S; s += 2.2) { const x = x0 + (x1 - x0) * s / S, z = z0 + (z1 - z0) * s / S; if (W.onRoad(x, z)) L.push([x, 0, z, a]); } }, no = (i, j) => !W.index.has((t.ix + i) + '_' + (t.iy + j)), x = t.ox, z = t.oz;
    if (no(0, -1)) side(x, z - e, x + S, z - e, 0); if (no(0, 1)) side(x, z - S + e, x + S, z - S + e, 0); if (no(-1, 0)) side(x + e, z, x + e, z - S, Math.PI / 2); if (no(1, 0)) side(x + S - e, z, x + S - e, z - S, Math.PI / 2);
    yield* instances(t, blockG, blockM, L, { set: at, color: (q, c) => c.set((Math.round((q[0] + q[2]) / 2.2) & 1) ? '#b3261c' : '#e9e6de') });
  }

  function* tile(t) {
    yield* lines(t); yield* lamps(t); yield* signals(t); yield* signs(t); yield* stops(t); yield* rails(t); yield* limits(t); yield* fountains(t);
    lift(t.bench).forEach(e => post(e[0], e[2], .35)); yield* instances(t, benchG, woodM, t.bench, { far: F, shadow: Q.detail > 0, set: at }); yield* instances(t, bin, binM, lift(t.bins), { far: F, set: at });
    yield* wear(t);
  }

  /* ---- grass blades around the camera ---- */
  if (Q.detail) {
    const [c, g] = canv(256, 128); TX.reseed(17); for (let i = 0; i < 95; i++) { const x = 10 + TX.rnd() * 236, h = 40 + TX.rnd() * 82, b = (TX.rnd() - .5) * 44, w = 2.5 + TX.rnd() * 2.5, v = .7 + TX.rnd() * .6; g.fillStyle = `rgb(${66 * v | 0},${92 * v | 0},${34 * v | 0})`; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x, 128 - h * .6, x + b, 128 - h); g.quadraticCurveTo(x + w * 1.6, 128 - h * .5, x + w, 128); g.fill(); }
    const t = ctex(c), geo = mergeGeometries([0, 1.05, 2.1].map(a => new THREE.PlaneGeometry(.95, .2).translate(0, .095, 0).rotateY(a))); { const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
    const m = std({ map: t, alphaTest: .4, side: 2, roughness: 1 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    const cap = Q.detail > 1 ? 9000 : 4200, R = Q.detail > 1 ? 34 : 23, st = .62, im = new THREE.InstancedMesh(geo, m, cap); im.frustumCulled = false; im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; scene.add(im); let lx = 1e9, lz = 1e9; const E = new Float32Array(16);
    W.dyn.push(cam => { if (Math.hypot(cam.x - lx, cam.z - lz) < 3) return; lx = cam.x; lz = cam.z; const gx = Math.round(lx / 100) * 100, gz = Math.round(lz / 100) * 100; im.position.set(gx, 0, gz); let n = 0; const i0 = Math.floor((lx - R) / st), i1 = (lx + R) / st, j0 = Math.floor((lz - R) / st), j1 = (lz + R) / st; for (let i = i0; i < i1; i++) for (let j = j0; j < j1 && n < cap; j++) { const h = hash(i, j), x = (i + h) * st, z = (j + hash(j, i)) * st, d = Math.hypot(x - lx, z - lz); if (d > R || !ground(x, z)) continue; const s = (.38 + h * .5) * Math.min(1, (R - d) / 7), a = h * 90, q = Math.cos(a) * (.7 + .3 * s), w = Math.sin(a) * (.7 + .3 * s); E.set([q, 0, -w, 0, 0, s, 0, 0, w, 0, q, 0, x - gx, KERB - .01, z - gz, 1]); im.instanceMatrix.array.set(E, n++ * 16); } im.count = n; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true; });
  }

  /* ---- the Chimgan range on the eastern horizon ---- */
  {
    const [c, g] = canv(2048, 256), ridge = (seed, base, amp, col, snow) => { const y = x => { let v = 0, a = 1, f = 2.3; for (let o = 0; o < 6; o++) { const p = x * f + seed * (o + 3), i = Math.floor(p), t = p - i, s = t * t * (3 - 2 * t); v += a * (hash(i, seed) * (1 - s) + hash(i + 1, seed) * s); a *= .52; f *= 2.05; } return v / 2.05; }; const env = x => Math.sin(Math.PI * x) ** .6; const Y = []; for (let i = 0; i <= 2048; i++) Y.push(256 - (base + amp * y(i / 2048 * 6)) * env(i / 2048)); g.fillStyle = col; g.beginPath(); g.moveTo(0, 256); Y.forEach((v, i) => g.lineTo(i, v)); g.lineTo(2048, 256); g.fill(); if (snow) for (let i = 0; i < 2048; i++) { const s = (Y[i + 1] - Y[Math.max(0, i - 1)]), dep = Math.max(0, 150 - Y[i]) * (.35 + .5 * hash(i >> 1, 5) + s * .16); if (dep > 1) { const q = g.createLinearGradient(0, Y[i], 0, Y[i] + dep); q.addColorStop(0, snow); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(i, Y[i], 1, dep); } } };
    ridge(7.3, 60, 165, '#8fa3b8', 'rgba(250,252,255,.95)'); ridge(3.1, 20, 100, '#7d92a6'); { const q = g.createLinearGradient(0, 120, 0, 256); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, 2048, 256); }
    const R = 5200, geo = new THREE.CylinderGeometry(R, R, 560, 64, 1, true, .62, 2.35).translate(0, 235, 0), m = new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, opacity: .8, side: THREE.BackSide, fog: false, depthWrite: false }), o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = -5; scene.add(o); W.peaks = m; // spans south-east to north-north-east
    W.dyn.push(p => { o.position.set(p.x, 0, p.z); });
  }
  const nightOn = v => { lens.color.set('#ffdcb0').multiplyScalar(v * 2.6 + .15); pool.visible = halo.visible = v > .15; pool.opacity = .3 * v; halo.opacity = .45 * v; };
  return { tile, night: nightOn };
}
