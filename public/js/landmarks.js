// Tashkent's landmarks and the metro: built by hand on outlines from the map (site/landmarks.json), shown when they come into range.
import * as THREE from 'three';
import { Mesher, hash } from './mesh.js';
import { grounded } from './look.js';

export async function landmarks({ scene, W, Q, std, base, F, TX, lights, night, wall, post }) {
  const J = await (await fetch(base + 'landmarks.json')).json(), S = J.s, list = [], V3 = THREE.Vector3;
  const WHITE = [.88, .872, .85], CREAM = [.93, .88, .78], GREY = [.62, .64, .66], DARK = [.2, .22, .24], GRAN = [.46, .44, .43], TURQ = [.13, .5, .58], GOLD = [.86, .66, .26], STEEL = [.78, .81, .84];
  // rings arrive as flat x,y lists with north up; the world runs x east, z south
  const ring = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], -a[i + 1]]); return r; };
  const mid = r => [(Math.min(...r.map(p => p[0])) + Math.max(...r.map(p => p[0]))) / 2, (Math.min(...r.map(p => p[1])) + Math.max(...r.map(p => p[1]))) / 2];
  const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const shrink = (r, d) => r.map((b, i) => { const a = r[(i + r.length - 1) % r.length], c = r[(i + 1) % r.length]; let ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1]; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb; let mx = -(az + bz), mz = ax + bx; const q = Math.max(.35, (mx * mx + mz * mz) / 2); return [b[0] - mx / q * d, b[1] - mz / q * d]; });

  /* ---------- materials beyond the city's own ---------- */
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const lattice = (() => { // panjara: eight-pointed stars cut through a concrete screen
    const [c, g] = cv(256, 256); g.clearRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'destination-out';
    const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * .74 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
    star(128, 128, 88); for (const x of [0, 256]) for (const y of [0, 256]) star(x, y, 56); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#b9b4a8'; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256); return tex(c, true);
  })();
  const X = {
    screen: std({ map: lattice, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .85 }),
    metal: std({ vertexColors: true, roughness: .38, metalness: .55 }),
    pane: std({ color: '#fff', vertexColors: true, roughness: .07, metalness: .25, emissive: '#ffcf8a', emissiveIntensity: 0, envMapIntensity: 1.3 }),
    tile: std({ vertexColors: true, roughness: .3, metalness: .1 }),
    trim: std({ map: TX.plain(256, [240, 238, 232], .06).map, vertexColors: true, roughness: .82 }),
    sheet: std({ map: F.sheet.map, vertexColors: true, roughness: .5, metalness: .2 }),
  }; X.conc = X.trim.clone(); lights.push([X.pane, .22]); for (const k of ['trim', 'conc', 'tile', 'pane']) grounded(X[k]);
  // floodlights after dark: brightest low down, blue on the television tower's shaft
  for (const [k, c, h] of [['trim', '1.,.8,.52', 26], ['screen', '1.,.76,.44', 30], ['tile', '.9,.86,1.', 90], ['metal', '.55,.72,1.', 400], ['sheet', '.16,.42,1.', 900]]) { const m = X[k], old = m.onBeforeCompile, key = m.customProgramCacheKey(), g = Object.hasOwn(m, 'onBeforeCompile'); m.onBeforeCompile = (s, r) => { if (g) old.call(m, s, r); s.uniforms.uNt = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFY;').replace('#include <project_vertex>', '#include <project_vertex>\nvFY=(modelMatrix*vec4(transformed,1.)).y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNt;varying float vFY;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(${c})*uNt*.27*exp(-max(vFY,0.)/${h}.);`); }; m.customProgramCacheKey = () => (g ? key : '') + 'flood' + k; }
  const warm = new THREE.Group(); warm.visible = false; for (const k in X) { const m = new Mesher(); m.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], WHITE); warm.add(new THREE.Mesh(m.geometry(), X[k])); } scene.add(warm); W.warm = warm; // compiled while loading, so no stutter when the first landmark appears
  const mat = k => X[k] ?? F[k] ?? F.trim, signs = new Map();
  const signM = (text, bg = '#0b4ea2', fg = '#fff', glow = .9) => { // lettering that lights up after dark
    const k = [text, bg, fg].join('|'); let s = signs.get(k); if (s) return s; const [m, q] = cv(8, 8); q.font = '700 84px Overpass, Arial, sans-serif'; const w = Math.min(1500, Math.ceil(q.measureText(text).width + 70)), [c, g] = cv(w, 128);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, 128); } g.font = '700 84px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.fillText(text, w / 2, 70, w - 30); const t = tex(c), M = std({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: glow * night.value, roughness: .5, side: bg ? THREE.FrontSide : THREE.DoubleSide, ...(bg ? {} : { transparent: true, alphaTest: .3 }) });
    lights.push([M, glow]); signs.set(k, s = { m: M, r: w / 128 }); return s;
  };

  /* ---------- building kit: one per landmark ---------- */
  class Kit {
    constructor(x, z) { this.dim = false; this.x = x; this.z = z; this.B = new Map(); this.o = []; }
    m(k) { if (this.dim && k === 'trim') k = 'conc'; let q = this.B.get(k); if (!q) this.B.set(k, q = new Mesher(this.x, this.z)); return q; }
    // walls along an outline; uv 'm' in metres, otherwise window modules of bw x fh
    strip(r, y0, y1, k, col, bw, fh) {
      const M = this.m(k); r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) return; const u = bw ? Math.max(1, Math.round(l / bw)) / TX.BAYS : l / 3, t = bw ? Math.max(1, Math.round((y1 - y0) / fh)) / TX.FLOORS : (y1 - y0) / 3; M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], [[0, 0], [u, 0], [u, t], [0, t]], col); });
    }
    cap(r, y, k, col, down) { const M = this.m(k), all = r.map(p => new THREE.Vector2(p[0], p[1])), f = THREE.ShapeUtils.triangulateShape(all, []), n = M.count; all.forEach(p => M.v(p.x, y, p.y, 0, down ? -1 : 1, 0, p.x / 5, p.y / 5, col)); for (const t of f) { const [a, b, d] = t.map(i => all[i]), up = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) < 0; M.idx([n + t[0], n + t[up !== !!down ? 1 : 2], n + t[up !== !!down ? 2 : 1]]); } }
    slab(r, y0, y1, col, k = 'trim') { this.strip(r, y0, y1, k, col); this.cap(r, y1, k, col); this.cap(r, y0, k, col, true); }
    lathe(x, z, prof, n, k, col, ur = 24, sx = 1) { // prof: [radius, height] from bottom to top
      const M = this.m(k); for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], d = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / d, nr = (y1 - y0) / d, c0 = M.count, cl = typeof col === 'function' ? col((y0 + y1) / 2) : col; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); M.v(x + c * r0, y0, z + s * r0, c * nr, ny, s * nr, i / n * ur, y0 / 4, cl); M.v(x + c * r1, y1, z + s * r1, c * nr, ny, s * nr, i / n * ur, y1 / 4, cl); } for (let i = 0; i < n; i++) { const a = c0 + i * 2; M.idx([a, a + 1, a + 2, a + 2, a + 1, a + 3]); } }
    }
    tube(a, b, r0, r1, n, k, col, turn = 0) { const A = new V3(...a), D = new V3(...b).sub(A), M = this.m(k), t = D.clone().normalize(), u = new V3(Math.abs(t.y) > .99 ? 1 : 0, Math.abs(t.y) > .99 ? 0 : 1, 0).cross(t).normalize(), v = t.clone().cross(u), L = D.length(); for (let i = 0; i < n; i++) { const P = [i, i + 1].map(j => { const q = j / n * Math.PI * 2 + turn; return u.clone().multiplyScalar(Math.cos(q)).addScaledVector(v, Math.sin(q)); }), N = P[0].clone().add(P[1]).normalize(), at = (p, s, r) => [A.x + D.x * s + p.x * r, A.y + D.y * s + p.y * r, A.z + D.z * s + p.z * r]; M.quad(at(P[0], 0, r0), at(P[1], 0, r0), at(P[1], 1, r1), at(P[0], 1, r1), [N.x, N.y, N.z], [[0, 0], [1, 0], [1, L / 3], [0, L / 3]], col); } }
    dome(x, z, y, R, H, k, col, n = 40, bulb = 0) { const p = []; for (let j = 0; j <= 12; j++) { const t = j / 12 * Math.PI / 2; p.push([Math.max(.02, Math.cos(t) * R * (1 + bulb * Math.sin(t * 2))), y + Math.sin(t) * H]); } this.lathe(x, z, p, n, k, col, n); }
    // everything below is placed in a frame: u to the right when looking at the front, v outwards, y up
    at(x, z, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), K = this; const w = (u, y, v) => [x + c * u + s * v, y, z - s * u + c * v]; const nrm = (u, y, v) => [c * u + s * v, y, -s * u + c * v]; // yaw 0 faces +z (south)
      return {
        w, n: nrm, yaw,
        quad(a, b, d, e, n, uv, k, col) { K.m(k).quad(w(...a), w(...b), w(...d), w(...e), nrm(...n), uv, col); },
        box(u, y, v, wd, h, dp, col, k = 'trim', noTop) { const a = wd / 2, d = dp / 2, q = (p, n, l, t) => this.quad(...p, n, [[0, 0], [l / 3, 0], [l / 3, t / 3], [0, t / 3]], k, col); q([[u - a, y, v + d], [u + a, y, v + d], [u + a, y + h, v + d], [u - a, y + h, v + d]], [0, 0, 1], wd, h); q([[u + a, y, v - d], [u - a, y, v - d], [u - a, y + h, v - d], [u + a, y + h, v - d]], [0, 0, -1], wd, h); q([[u + a, y, v + d], [u + a, y, v - d], [u + a, y + h, v - d], [u + a, y + h, v + d]], [1, 0, 0], dp, h); q([[u - a, y, v - d], [u - a, y, v + d], [u - a, y + h, v + d], [u - a, y + h, v - d]], [-1, 0, 0], dp, h); if (!noTop) q([[u - a, y + h, v + d], [u + a, y + h, v + d], [u + a, y + h, v - d], [u - a, y + h, v - d]], [0, 1, 0], wd, dp); if (y > .3) q([[u - a, y, v - d], [u + a, y, v - d], [u + a, y, v + d], [u - a, y, v + d]], [0, -1, 0], wd, dp); },
        // front with n arches: solid piers, pointed heads and a glazed wall set back behind them
        arches(u0, u1, y0, y1, n, { v = 0, depth = .9, pier = .22, top = .14, col = WHITE, back = 'pane', bc = [.2, .3, .36], point = 1.18 } = {}) {
          const b = (u1 - u0) / n, pw = b * pier, oh = (y1 - y0) * (1 - top), r = (b - pw) / 2, rise = Math.min(r * point, oh * .6), sp = y0 + oh - rise, uv = (a, c) => [[0, 0], [a / 3, 0], [a / 3, c / 3], [0, c / 3]];
          this.quad([u0, y0, v - depth], [u1, y0, v - depth], [u1, y1, v - depth], [u0, y1, v - depth], [0, 0, 1], back === 'pane' ? uv(u1 - u0, y1 - y0) : [[0, 0], [Math.max(1, Math.round((u1 - u0) / 3)) / TX.BAYS, 0], [Math.max(1, Math.round((u1 - u0) / 3)) / TX.BAYS, Math.max(1, Math.round((y1 - y0) / 4)) / TX.FLOORS], [0, Math.max(1, Math.round((y1 - y0) / 4)) / TX.FLOORS]], back, bc);
          this.quad([u0, y0 + oh, v], [u1, y0 + oh, v], [u1, y1, v], [u0, y1, v], [0, 0, 1], uv(u1 - u0, y1 - y0 - oh), 'trim', col);
          for (let i = 0; i < n; i++) {
            const c0 = u0 + (i + .5) * b, N = 7, C = []; for (let j = 0; j <= N; j++) { const t = j / N; C.push([-r + r * (1 - Math.pow(1 - t, 1.15)), sp + rise * Math.sin(Math.pow(t, .8) * Math.PI / 2)]); } // half of a four-centred arch
            for (const g of [-1, 1]) {
              const e = c0 + g * (r + pw / 2), P = g < 0 ? [e, c0 - r] : [c0 + r, e]; this.quad([P[0], y0, v], [P[1], y0, v], [P[1], y0 + oh, v], [P[0], y0 + oh, v], [0, 0, 1], uv(pw / 2, oh), 'trim', col);
              const q0 = c0 + g * r; (g < 0 ? this.quad([q0, y0, v], [q0, y0, v - depth], [q0, sp, v - depth], [q0, sp, v], [1, 0, 0], uv(depth, oh), 'trim', col) : this.quad([q0, y0, v - depth], [q0, y0, v], [q0, sp, v], [q0, sp, v - depth], [-1, 0, 0], uv(depth, oh), 'trim', col));
              for (let j = 0; j < N; j++) { const a = [c0 - g * C[j][0] * 1, C[j][1]], d = [c0 - g * C[j + 1][0], C[j + 1][1]], T = y0 + oh, L = g < 0 ? [d, a] : [a, d]; const [p, q] = g < 0 ? [[c0 + C[j][0], C[j][1]], [c0 + C[j + 1][0], C[j + 1][1]]] : [[c0 - C[j + 1][0], C[j + 1][1]], [c0 - C[j][0], C[j][1]]];
                this.quad([p[0], p[1], v], [q[0], q[1], v], [q[0], T, v], [p[0], T, v], [0, 0, 1], uv(Math.abs(q[0] - p[0]), T - p[1]), 'trim', col); const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; this.quad([q[0], q[1], v], [p[0], p[1], v], [p[0], p[1], v - depth], [q[0], q[1], v - depth], [(q[1] - p[1]) / l, -Math.abs(q[0] - p[0]) / l, 0], uv(l, depth), 'trim', col.map(x => x * .82)); }
            }
            if (back === 'pane') { this.box(c0, y0, v - depth + .06, .12, oh, .08, [.8, .82, .82], 'metal'); for (let y = y0 + 3; y < y0 + oh - 1; y += 3) this.box(c0, y, v - depth + .06, r * 2, .1, .08, [.8, .82, .82], 'metal'); }
          }
        },
        sign(text, u, y, v, h, bg, fg) { const s = signM(text, bg, fg), o = new THREE.Mesh(new THREE.PlaneGeometry(h * s.r, h), s.m), p = w(u, y, v); o.position.set(p[0], y, p[2]); o.rotation.y = yaw; K.o.push(o); return h * s.r; },
      };
    }
    // the same treatment for every side of an outline
    sides(r, f, min = 0) { r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < min) return; const yaw = Math.atan2(-(b[1] - a[1]) / l, (b[0] - a[0]) / l), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; f(this.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(nx, nz)), l, i, yaw); }); }
    done() { const G = new THREE.Group(); for (const [k, m] of this.B) if (m.count) { const o = new THREE.Mesh(m.geometry(), mat(k)); o.position.set(this.x, 0, this.z); G.add(o); } for (const o of this.o) G.add(o); G.traverse(o => { o.receiveShadow = true; o.updateMatrix(); o.matrixAutoUpdate = false; }); return G; }
  }
  const add = (x, z, r, reach, build, solid = [], cut = solid) => { for (const q of solid) q.forEach((a, i) => { const b = q[(i + 1) % q.length]; wall(a[0], a[1], b[0], b[1]); }); list.push({ x, z, r, reach, build, cut: cut.map(q => ({ q, b: [Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1]))] })), g: null }); };
  const taken = new Set(), take = (x, z, r) => { for (let i = Math.floor((x - r) / 4); i <= (x + r) / 4; i++) for (let j = Math.floor((z - r) / 4); j <= (z + r) / 4; j++) taken.add(i * 20011 + j); }; // no trees here
  const FAR = Q.farLoad * .95, GIANT = 3800, glassy = (k, r, y0, y1, tint = [1, 1, 1], bw = 3, fh = 3.6) => k.strip(r, y0, y1, 3, tint, bw, fh);
  const fins = (k, r, y0, y1, step, col = WHITE, d = .5, w = .35) => k.sides(r, (f, l) => { const n = Math.max(1, Math.round(l / step)); for (let i = 0; i <= n; i++) f.box(-l / 2 + l * i / n, y0, d / 2, w, y1 - y0, d, col, 'metal', true); }, 1);
  const rows = (r, y, h, d) => [shrink(r, -d), y, y + h];

  /* ---------- the television tower, 375 m ---------- */
  {
    const r = ring(S.tv.r), [x, z] = [432.6, -3834.6], leg = [[[421.2, -3792.6], [430.8, -3826.9]], [[472.3, -3853.4], [440.7, -3837]], [[392.6, -3853.4], [425.8, -3840.5]]];
    add(x, z, 60, GIANT, k => {
      k.slab(shrink(r, -3), 0, .8, GRAN); k.slab(r, .8, 4.6, WHITE); k.strip(shrink(r, -.3), 1.4, 3.6, 'pane', [.18, .27, .33]); k.slab(shrink(r, 14), 4.6, 8.4, [.9, .9, .88]);
      k.lathe(x, z, [[7.4, 4], [6.6, 30], [6.2, 88], [6.2, 95]], 24, 'sheet', [.9, .92, .94], 48);
      for (const [a, b] of leg) { // three leaning lattice struts that grow towards the top
        const A = [a[0], .5, a[1]], B = [b[0], 94, b[1]], P = t => A.map((v, i) => v + (B[i] - v) * t), dx = b[1] - a[1], dz = -(b[0] - a[0]), n = Math.hypot(dx, dz), sx = dx / n, sz = dz / n, H = t => .8 + 3.1 * t;
        const e = (t, i) => { const p = P(t), h = H(t), out = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], q = [[-1, -.5], [1, -.5], [0, 1]][i]; return [p[0] + sx * h * q[0] - out[0] * h * q[1] * .8, p[1] + h * q[1] * .3, p[2] + sz * h * q[0] - out[1] * h * q[1] * .8]; };
        for (let i = 0; i < 3; i++) k.tube(e(0, i), e(1, i), .55, .85, 6, 'metal', STEEL); const N = 15; for (let j = 0; j < N; j++) for (let i = 0; i < 3; i++) { k.tube(e(j / N, i), e((j + 1) / N, (i + 1) % 3), .2, .22, 4, 'metal', STEEL); k.tube(e((j + 1) / N, i), e((j + 1) / N, (i + 1) % 3), .2, .22, 4, 'metal', STEEL); }
        k.at(a[0], a[1], 0).box(0, 0, 0, 5, 2, 5, GRAN);
      }
      k.lathe(x, z, [[6.2, 90], [9, 94], [12.6, 97], [12.6, 98.6]], 48, 'metal', WHITE); k.lathe(x, z, [[12.2, 98.6], [12.2, 102.4]], 48, 'pane', [.12, .2, .28]); k.lathe(x, z, [[13, 102.4], [13, 104]], 48, 'metal', [.72, .16, .14]); k.lathe(x, z, [[12.4, 104], [12.4, 107.4]], 48, 'pane', [.12, .2, .28]); k.lathe(x, z, [[13, 107.4], [13, 109], [11, 110.4]], 48, 'metal', [.12, .33, .62]); k.lathe(x, z, [[11, 110.4], [10.4, 113.6], [6, 115.4]], 48, 'metal', WHITE);
      k.lathe(x, z, [[6, 115], [5.6, 160], [5.2, 199]], 18, 'sheet', [.9, .92, .94], 36); for (let y = 128; y < 198; y += 12) k.lathe(x, z, [[6.2, y], [6.2, y + .7]], 24, 'metal', STEEL);
      k.lathe(x, z, [[5.2, 198], [10, 201], [10.2, 204]], 36, 'metal', WHITE); k.lathe(x, z, [[9.4, 204], [9.4, 207]], 36, 'pane', [.12, .2, .28]); k.lathe(x, z, [[11.3, 207], [11.3, 209], [10, 209.2], [10, 212], [11.3, 212.2], [11.3, 214], [10, 214.2], [10, 217], [10.8, 218], [6, 221], [3, 224]], 36, 'metal', WHITE);
      let y = 224; const steps = [[2.1, 241], [1.6, 260], [1.15, 282], [.85, 305], [.55, 335], [.28, 375]]; steps.forEach(([q, to]) => { while (y < to - .1) { const n = Math.min(to, y + 9.4); k.lathe(x, z, [[q, y], [q, n]], 10, 'metal', Math.round(y / 9.4) & 1 ? [.8, .15, .1] : WHITE, 8); y = n; } });
    }, [r]);
  }

  /* ---------- towers ---------- */
  const tower = (r, H, { tint = [1, 1, 1], fin = 4.4, finC = WHITE, belt = 0, base = 0, crown = 3, bc = WHITE } = {}) => k => {
    if (base) { const b = shrink(r, -3.5); k.slab(b, base - 1, base, bc); for (const p of r) k.lathe(p[0], p[1], [[.5, 0], [.5, base]], 10, 'metal', bc); }
    glassy(k, r, 0, H, tint); if (fin) fins(k, r, base, H + crown, fin, finC); k.cap(r, H, 'flat', [1, 1, 1]); k.strip(shrink(r, .5), H, H + crown, 'pane', [.3, .4, .46]);
    if (belt) for (let y = base + belt; y < H; y += belt) k.slab(shrink(r, -.3), y, y + .9, bc, 'metal'); k.slab(shrink(r, -.35), H + crown, H + crown + .7, bc, 'metal');
  };
  { // Nest One: four slim shafts climbing in steps to 266.5 m
    const all = ring(S.nest.r), P = S.nest.p.map(([h, m, r]) => [h, m, ring(r)]); let [cx, cz] = mid(P.find(p => p[0] > 260)[2]);
    add(cx, cz, 60, GIANT, k => {
      for (const [h, , r] of P) if (h > 230) { glassy(k, r, 0, h, [.84, .95, 1.06], 3, 3.7); fins(k, r, 14, h + 4, 3.4, [.88, .9, .92], .55, .4); k.cap(r, h, 'flat', [1, 1, 1]); k.strip(shrink(r, .4), h, h + 3, 'pane', [.32, .42, .5]); for (let y = 62; y < h; y += 50) k.slab(shrink(r, -.2), y, y + 3.2, [.3, .34, .38], 'metal'); k.slab(shrink(r, -.5), h + 3, h + 3.8, WHITE, 'metal'); }
      for (const [h, , r] of P) if (h <= 230) { if (h > 40) tower(r, h, { tint: [.95, 1, 1.04], fin: 5, base: 0, belt: 14.4 })(k); else { glassy(k, r, 0, h, [.9, .95, 1], 3.4, 3.4); k.slab(shrink(r, -.6), h - .5, h + .5, WHITE); } }
      const f = k.at(cx + 2, -69, 0); f.sign('NEST ONE', 0, 15.5, 1.4, 3.4, null, '#ffffff');
    }, [all]);
  }
  for (const [n, H, o, t] of [['aloqa', 140, { tint: [.86, 1, 1.05], fin: 3.6, base: 9, belt: 21.6 }, 'ALOQABANK'], ['asaka', 136, { tint: [1.05, 1, .92], fin: 3, finC: [.72, .62, .46], base: 9, bc: [.8, .74, .62] }, 'ASAKABANK'], ['bomi', 144, { tint: [.8, .92, 1.08], fin: 6, base: 8, belt: 14.4 }, 'BOMI'], ['sqb', 161, { tint: [.92, 1.02, 1.02], fin: 2.4, base: 10, belt: 0 }, 'SQB']]) { const r = ring(S[n].r), [x, z] = mid(r), b = tower(r, H, o); add(x, z, 40, GIANT, k => { b(k); let best = 0, F0; k.sides(r, (f, l) => { if (l > best) { best = l; F0 = f; } }); F0.sign(t, 0, H - 5, .75, 3.6, null, '#ffffff'); }, [r]); }
  { // National Bank of Uzbekistan, 108 m
    const lot = ring(S.nbu.r), r = ring(S.nbu.p[0][2]), [x, z] = mid(r); add(x, z, 40, GIANT, k => {
      k.slab(lot, 0, 9, CREAM); k.sides(lot, (f, l) => f.arches(-l / 2 + 1, l / 2 - 1, .4, 8, Math.max(1, Math.round((l - 2) / 5)), { v: .5, depth: .45, col: WHITE }), 6); k.slab(shrink(lot, -1), 9, 10, WHITE);
      glassy(k, r, 10, 104, [.62, .84, 1.12], 3, 3.8); // mirrored blue glass between pale stone corners
      r.forEach((p, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], turn = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]); k.lathe(p[0], p[1], [[turn < 0 ? 1.5 : .9, 10], [turn < 0 ? 1.5 : .9, turn < 0 ? 109 : 106]], 12, 'trim', WHITE, 6); });
      for (let y = 29; y < 104; y += 19) k.slab(shrink(r, -.35), y, y + 1.3, WHITE); k.slab(shrink(r, -.8), 104, 106.4, WHITE); k.cap(r, 106.5, 'flat', [1, 1, 1]); const c = shrink(r, 5); k.strip(c, 106.4, 111, 3, [.7, .9, 1.1], 3, 4); k.slab(shrink(c, -.6), 111, 112, WHITE);
      k.sides(r, (f, l) => { if (l > 14) f.sign('NBU', 0, 100, .8, 5, null, '#ffffff'); }); k.lathe(x, z, [[.25, 112], [.12, 126]], 8, 'metal', STEEL);
    }, [lot]);
  }
  { const r = ring(S.nesto.r), [x, z] = mid(r); add(x, z, 40, FAR, k => { glassy(k, r, 0, 17, [.92, 1, 1.05]); fins(k, r, 0, 18, 4.5); k.slab(shrink(r, -1), 17, 18, WHITE); }, [r]); }

  /* ---------- Tashkent City: congress hall, mall, planetarium ---------- */
  {
    const r = ring(S.cong.r), h = ring(S.cong.p[0][2]), [x, z] = mid(r); add(x, z, 90, FAR, k => {
      const g = shrink(r, 5); k.slab(shrink(r, -2), 0, .7, GRAN); k.strip(g, .7, 11, 'pane', [.17, .25, .3]); k.sides(g, (f, l) => { const n = Math.max(1, Math.round(l / 6)); for (let i = 0; i <= n; i++) f.box(-l / 2 + l * i / n, .7, .25, .3, 10.3, .5, GOLD, 'metal', true); for (const y of [4, 7.6]) f.box(0, y, .1, l, .14, .12, STEEL, 'metal'); }, 2);
      k.slab(shrink(r, -1.5), 11, 12.6, WHITE); k.sides(shrink(r, -.5), (f, l) => { const n = Math.max(1, Math.round(l / 12)); for (let i = 0; i <= n; i++) { const p = f.w(-l / 2 + l * i / n, 0, -1.2); k.lathe(p[0], p[2], [[.42, .7], [.42, 9], [1.4, 11]], 12, 'trim', WHITE, 6); } }, 8);
      k.strip(shrink(h, 1.5), 12.6, 19, 'trim', [.5, .4, .28]); k.sides(h, (f, l) => f.quad([-l / 2, 12.6, 0], [l / 2, 12.6, 0], [l / 2, 19, 0], [-l / 2, 19, 0], [0, 0, 1], [[0, 0], [Math.round(l / 3.2), 0], [Math.round(l / 3.2), 2], [0, 2]], 'screen', [.95, .8, .5])); k.slab(shrink(h, -2), 19, 20.2, WHITE);
      let F0, b = 0; k.sides(r, (f, l) => { if (l > b && Math.cos(f.yaw) > .7) { b = l; F0 = f; } }); F0?.sign('TASHKENT CITY CONGRESS HALL', 0, 14, 2.5, 2.4, null, '#ffffff');
    }, [r]);
  }
  {
    const r = ring(S.mall.r), [x, z] = mid(r); add(x, z, 150, FAR, k => {
      k.strip(shrink(r, 2), 0, 25, 'pane', [.2, .3, .36]); k.sides(shrink(r, 2), (f, l) => { const n = Math.max(1, Math.round(l / 5)); for (let i = 0; i <= n; i++) f.box(-l / 2 + l * i / n, 0, .1, .16, 25, .24, STEEL, 'metal', true); }, 3);
      [5.4, 10.8, 16.2, 21.6].forEach((y, i) => k.slab(shrink(r, i % 2 ? .6 : -.8), y, y + 1.7, WHITE)); k.slab(shrink(r, -1.8), 25, 27, WHITE); k.slab(shrink(r, 26), 27, 30.5, [.75, .82, .86], 'metal');
      k.sides(r, (f, l) => { if (l > 50) { f.sign('TASHKENT CITY MALL', 0, 23.4, 1.2, 3.6, null, '#1d4f91'); f.box(0, 0, 2, 22, 7, 5, [.86, .7, .42], 'metal'); f.box(0, 0, 4.4, 18, 6, .5, [.3, .42, .5], 'pane'); } });
    }, [r]);
  }
  {
    const r = ring(S.planet.r), [x, z] = [-2694, -437]; add(x, z, 40, FAR, k => {
      k.slab(shrink(r, -1), 0, 1, GRAN); k.slab(r, 1, 6.4, WHITE); k.sides(r, (f, l) => f.box(0, 2, .05, l - 1, 3, .12, [.16, .24, .3], 'pane'), 4); const R = 15.5, p = []; for (let j = 0; j <= 18; j++) { const a = -.95 + j / 18 * (Math.PI / 2 + .95); p.push([Math.max(.05, Math.cos(a) * R), 17.5 + Math.sin(a) * R]); } k.lathe(x, z, p, 48, 'tile', y => [.16 + y * .004, .25 + y * .006, .52 + y * .008], 48);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, t = []; for (let j = 0; j <= 40; j++) { const q = -.9 + j / 40 * (Math.PI + 1.8), c = Math.cos(q) * (R + .12), y = 17.5 + Math.sin(q) * (R + .12); t.push([x + Math.cos(a) * c, y, z + Math.sin(a) * c]); } for (let j = 0; j < 40; j++) k.tube(t[j], t[j + 1], .16, .16, 4, 'metal', STEEL); }
      k.lathe(x, z, [[17.6, 14.2], [19.4, 14.5], [19.4, 15.1], [17.6, 15.4]], 48, 'metal', GOLD); k.at(x, z, 0).sign('PLANETARIUM', 0, 8, 17, 1.7, null, '#ffffff');
    }, [r]);
  }

  /* ---------- Palace of Peoples' Friendship ---------- */
  {
    const lot = ring(S.dost.r), P = S.dost.p, r = ring(P[1][2]), top = ring(P[0][2]), [x, z] = mid(r); add(x, z, 90, FAR, k => {
      const C = [.9, .86, .77]; k.slab(lot, 0, 1.2, GRAN); k.slab(shrink(lot, 1), 1.2, 2.2, GRAN); k.slab(shrink(lot, 2), 2.2, 3.2, GRAN); const inn = shrink(r, 7); k.strip(inn, 3.2, 19, 3, [.55, .6, .62], 3.6, 5);
      k.sides(r, (f, l) => { // two tiers of pierced stone screens hung between tall piers
        const n = Math.max(2, Math.round(l / 7.4)), b = l / n; for (let i = 0; i <= n; i++) { f.box(-l / 2 + b * i, 3.2, 0, 1.15, 15.6, 1.5, C); f.box(-l / 2 + b * i, 17.2, .1, 2.6, 1.7, 2.2, C); }
        for (let i = 0; i < n; i++) { const u = -l / 2 + b * (i + .5), w = b / 2 - .55; f.quad([u - w, 8.6, .1], [u + w, 8.6, .1], [u + w, 17.6, .1], [u - w, 17.6, .1], [0, 0, 1], [[0, 0], [2, 0], [2, 3], [0, 3]], 'screen', C); f.quad([u - w, 8.6, -.55], [u + w, 8.6, -.55], [u + w, 17.6, -.55], [u - w, 17.6, -.55], [0, 0, 1], [[.5, .5], [2.5, .5], [2.5, 3.5], [.5, 3.5]], 'screen', C.map(v => v * .72)); f.box(u, 8, 0, b, .7, 1.3, C); }
        f.box(0, 18.8, .3, l + 2.4, 2.6, 2.4, C); f.box(0, 21.4, .7, l + 3.6, .8, 3.2, C); const m = Math.round(l / 1.85); for (let i = 0; i < m; i++) f.box(-l / 2 + l * (i + .5) / m, 17.9, 1.5, .8, .9, .9, C.map(v => v * .94)); // stalactite frieze
      }); k.cap(r, 21.5, 'flat', [1, 1, 1]);
      k.strip(shrink(top, 1), 21.4, 28, 'trim', [.6, .57, .5]); k.sides(top, (f, l) => { const n = Math.round(l / 3); f.quad([-l / 2, 21.4, 0], [l / 2, 21.4, 0], [l / 2, 28, 0], [-l / 2, 28, 0], [0, 0, 1], [[0, 0], [n, 0], [n, 2], [0, 2]], 'screen', C); f.box(0, 28, 0, l + 2, 1.6, 2, C); }); k.cap(top, 29, 'flat', [1, 1, 1]);
      k.sides(r, (f, l) => { if (Math.cos(f.yaw) < -.8 || Math.cos(f.yaw) > .8) { f.box(0, 3.2, 3, 26, .9, 9, C); f.box(0, 12, 3, 28, 1.6, 9.6, C); for (const u of [-12, -4, 4, 12]) { const p = f.w(u, 0, 6.6); k.lathe(p[0], p[2], [[.8, 3.2], [.65, 12]], 14, 'trim', C, 6); } f.sign('XALQLAR DO‘STLIGI SAROYI', 0, 14.6, 7.2, 1.7, null, '#7a4d10'); for (let s = 0; s < 6; s++) f.box(0, 0, 11.5 + s * .7, 30, 3 - s * .5, .7, GRAN); } });
      for (const c of P.slice(2)) { const q = ring(c[2]), m = mid(q); k.lathe(m[0], m[1], [[4.3, 21], [4.3, 24.5]], 20, 'trim', C, 12); }
    }, [lot]);
  }

  /* ---------- Magic City ---------- */
  {
    const c = ring(S.mcastle.r), [x, z] = [-3027, 886]; add(x, z, 40, FAR, k => {
      const W1 = [.96, .93, .87], ROOF = [.16, .3, .6]; k.slab(c, 0, 11, W1); k.sides(c, (f, l) => { const n = Math.max(1, Math.round(l / 4.2)); f.arches(-l / 2 + .4, l / 2 - .4, 1, 9.4, n, { v: .35, depth: .32, pier: .5, top: .3, col: W1 }); const m = Math.max(1, Math.round(l / 1.8)); for (let i = 0; i < m; i++) f.box(-l / 2 + l * (i + .5) / m, 11, 0, .9, 1.1, .6, W1); }, 3);
      const spire = (a, b, r, h, cone, col = ROOF) => { k.lathe(a, b, [[r, 0], [r, h - 2], [r * 1.18, h - 1.2], [r * 1.18, h]], 18, 'trim', W1, 12); k.lathe(a, b, [[r * 1.35, h - .3], [r * .7, h + cone * .42], [.05, h + cone]], 18, 'tile', col, 12); k.lathe(a, b, [[.09, h + cone - .3], [.05, h + cone + 2.6]], 6, 'metal', GOLD); k.at(a, b, 0).box(.75, h + cone + 1.4, 0, 1.4, .8, .05, [.85, .2, .3], 'tile'); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.283; k.at(a + Math.cos(q) * r, b + Math.sin(q) * r, Math.atan2(Math.cos(q), Math.sin(q))).box(0, h - 5.4, 0, r * .3, 2.1, .16, [.2, .26, .34], 'pane'); } };
      c.forEach((p, i) => { if (i % 2 === 0) spire(p[0], p[1], 2, 15 + hash(p[0], p[1]) * 5, 8); }); spire(x, z, 4.6, 33, 17); spire(x - 7, z + 8, 3, 26, 13, [.42, .2, .5]); spire(x + 7, z + 7, 3, 25, 13); spire(x + 6, z - 9, 2.6, 23, 11, [.42, .2, .5]); spire(x - 5, z - 10, 2.6, 21, 11);
      k.slab(shrink(c, 5), 11, 18, W1); k.slab(shrink(c, 4.4), 18, 19, W1); k.lathe(x, z, [[9.5, 19], [5, 26]], 4, 'tile', ROOF, 8);
      let b = 0, F0; k.sides(c, (f, l) => { if (l > b) { b = l; F0 = f; } }); F0.sign('MAGIC CITY', 0, 13.8, .8, 2.6, null, '#ffd23e');
    }, [c]);
    const PAL = [[.82, .52, .36], [.42, .6, .74], [.88, .72, .36], [.52, .68, .46], [.78, .42, .42], [.84, .8, .72]], RF = [[.42, .22, .18], [.24, .3, .36], [.36, .3, .28], [.2, .34, .36]];
    const street = [ring(S.mpark.r), ring(S.maqua.r), ...S.mshops.map(ring)];
    street.forEach((r, j) => { const [a, b] = mid(r), aq = j === 1, R = Math.max(...r.map(p => Math.hypot(p[0] - a, p[1] - b))); add(a, b, R, FAR * .7, k => { // rows of narrow storybook fronts, each with its own colour, height and gable
      const top = 8.5; k.slab(shrink(r, .5), 0, top, [.8, .78, .74]); k.sides(r, (f, l, i) => {
        const n = Math.max(1, Math.round(l / 8)), w = l / n; for (let q = 0; q < n; q++) {
          const u = -l / 2 + w * (q + .5), h = hash(f.w(u, 0, 0)[0], f.w(u, 0, 0)[2]), col = aq ? [.5 + h * .2, .78, .88] : PAL[h * 6 | 0], H = 8.6 + (h * 37 % 1) * 3.6, rc = RF[(h * 53 % 1) * 4 | 0]; f.box(u, 0, -1.6, w - .06, H, 3.4, col);
          f.box(u, .5, .12, w * .82, 2.9, .12, [.1, .14, .17], 'pane'); f.box(u, 3.6, .5, w * .9, .16, 1.3, [.75 * (1 - h) + .1, .2 + h * .4, .3], 'tile'); const m = w > 6 ? 3 : 2; for (let y = 4.7; y + 1.6 < H; y += 3) for (let e = 0; e < m; e++) { const p = u + (e - (m - 1) / 2) * w / m; f.box(p, y - .18, .1, w / m * .62, 2.1, .1, WHITE); f.box(p, y, .17, w / m * .44, 1.7, .08, [.1, .15, .19], 'pane'); }
          f.box(u, H, -1.4, w, .4, 3.8, WHITE); if (h < .55) { const g = w / 2, t = H + .4, y = t + g * .95, n1 = Math.hypot(g, y - t); f.quad([u - g, t, .1], [u + g, t, .1], [u, y, .1], [u, y, .1], [0, 0, 1], [[0, 0], [1, 0], [.5, 1], [.5, 1]], 'trim', col); for (const s of [-1, 1]) { const P = [[u + s * g, t, .4], [u + s * g, t, -3.2], [u, y, -3.2], [u, y, .4]]; f.quad(...(s > 0 ? P : [P[1], P[0], P[3], P[2]]), [s * (y - t) / n1, g / n1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 'tile', rc); } } else f.box(u, H + .4, -1.6, w - .5, 1.7, 2.9, rc, 'tile');
        } }, 3); if (j < 2) { let q = 0, F0; k.sides(r, (f, l) => { if (l > q) { q = l; F0 = f; } }); F0.sign(aq ? 'MAGIC AQUARIUM' : 'MAGIC PARK', 0, 14.5, 1, 2.2, '#7a1f5c', '#ffd23e'); }
    }, [r]); });
  }

  /* ---------- stations and airport ---------- */
  const hall = (r, H, face, { bay = 6.5, col = WHITE, name, roof, band = 0, dome } = {}) => k => { // long arcaded hall with a tall portal in the middle of its main front
    k.slab(shrink(r, -2.5), 0, .5, GRAN); const c = mid(r); k.strip(shrink(r, 1.4), .5, H, 3, [.75, .82, .86], 3, 4.5); let best = 0, F0;
    k.sides(r, (f, l) => { const n = Math.max(1, Math.round(l / bay)); if (l > 4) f.arches(-l / 2, l / 2, .5, H, n, { v: 0, depth: 1.2, col, back: 3, bc: [.8, .9, .96] }); else f.quad([-l / 2, .5, 0], [l / 2, .5, 0], [l / 2, H, 0], [-l / 2, H, 0], [0, 0, 1], [[0, 0], [l / 3, 0], [l / 3, H / 3], [0, H / 3]], 'trim', col); f.box(0, H, .3, l + 1.6, 1.4, 2.4, col); if (band) f.box(0, H - 1.7, .06, l, .8, .1, TURQ, 'tile'); const d = Math.cos(f.yaw - face) * l; if (d > best) { best = d; F0 = f; F0.l = l; } });
    k.cap(r, H + 1, 'flat', [1, 1, 1]); return [F0, c];
  };
  const portal = (k, f, w, h, col, name, sub) => { const d = 5; f.box(-w / 2 + 1.6, 0, d / 2, 3.2, h, d, col); f.box(w / 2 - 1.6, 0, d / 2, 3.2, h, d, col); f.box(0, h - 4.2, d / 2, w, 4.2, d, col); f.arches(-w / 2 + 3.2, w / 2 - 3.2, .5, h - 4.2, 1, { v: d - .5, depth: 3.4, pier: .02, top: .02, col, point: .75 }); f.box(0, h, d / 2, w + 1.6, 1, d + 1.4, col); for (const s of [-1, 1]) f.box(s * (w / 2 - 1.6), 2, d + .05, 2, h - 4, .12, TURQ, 'tile'); f.box(0, h - 3.8, d + .04, w - 4.4, 3.4, .1, [.1, .3, .5], 'tile'); f.sign(name, 0, h - 2.1, d + .22, 2.3, null, '#ffffff'); if (sub) f.sign(sub, 0, 4.4, d + .3, 1.1, '#0b4ea2'); };
  {
    const r = ring(S.shim.r), [x, z] = mid(r), b = hall(r, 15, Math.PI * .72 + 0, { bay: 6, band: 1 }); add(x, z, 175, FAR, k => {
      const [F0] = b(k), a = Math.PI + Math.atan2(170.3 + 83.1, 87.4 + 129.6) * 0; let f = null, m = 0; k.sides(r, (q, l) => { const out = Math.cos(q.yaw - (-2.45)); if (out > .8 && l > m && Math.hypot(q.w(0, 0, 0)[0] - 612, q.w(0, 0, 0)[2] - 2140) < 60) { m = l; f = q; } }); f ??= F0;
      const n = shrink(r, 9); k.slab(n, 16, 18, [.8, .84, .87], 'metal'); portal(k, f, 34, 24, WHITE, 'TOSHKENT', 'SHIMOLIY VOKZAL'); for (const u of [-20.5, 20.5]) { const p = f.w(u, 0, 2); k.lathe(p[0], p[2], [[2.4, 0], [2.2, 25]], 18, 'trim', WHITE, 12); k.lathe(p[0], p[2], [[2.7, 25], [2.7, 26.2]], 18, 'trim', WHITE, 12); k.dome(p[0], p[2], 26.2, 2.4, 3.6, 'dome', TURQ, 24, .12); k.lathe(p[0], p[2], [[.1, 29.6], [.05, 31.6]], 6, 'metal', GOLD); }
      for (let i = 0; i < 3; i++) { const g = k.at(596 + 46 + i * 17, 2207 + 52 + i * 13 - 0, Math.atan2(170.3 + 83.1, 0) * 0 + .708 + Math.PI / 2 * 0); }
    }, [r]);
  }
  {
    const r = ring(S.jan.r), [x, z] = mid(r); add(x, z, 90, FAR, k => { // new southern station: pale arcades, tall tiled portal and two turquoise domes
      const [f] = hall(r, 13, Math.PI, { bay: 5.5, col: [.94, .9, .82], band: 1 })(k); portal(k, f, 24, 21, [.94, .9, .82], 'JANUBIY VOKZAL', 'TOSHKENT-JANUBIY'); for (const u of [-24, 24]) { const p = f.w(u, 0, -11); k.lathe(p[0], p[2], [[6, 13], [6, 18]], 28, 'trim', [.94, .9, .82], 18); k.lathe(p[0], p[2], [[6.05, 15.6], [6.05, 17.4]], 28, 'tile', TURQ, 18); k.dome(p[0], p[2], 18, 5.8, 7, 'dome', TURQ, 36, .1); k.lathe(p[0], p[2], [[.14, 24.8], [.06, 27.6]], 6, 'metal', GOLD); }
    }, [r]);
  }
  const bus = (k, x, z, yaw, c) => { const f = k.at(x, z, yaw); f.box(0, .45, 0, 2.5, 1.15, 11.8, c, 'tile'); f.box(0, 1.6, 0, 2.44, 1.1, 11.6, [.1, .14, .17], 'pane'); f.box(0, 2.7, 0, 2.5, .5, 11.8, WHITE, 'tile'); f.box(0, 3.2, -1, 1.9, .25, 5, WHITE, 'tile'); for (const u of [-1.1, 1.1]) for (const v of [-3.9, 3.6]) { const a = f.w(u - .16, .5, v), b = f.w(u + .16, .5, v); k.tube(a, b, .5, .5, 14, 'metal', [.05, .05, .055]); f.box(u, .32, v, .34, .36, .36, STEEL, 'metal'); } const p = f.w(0, 0, 0), q = [f.w(-1.25, 0, 5.9), f.w(1.25, 0, 5.9), f.w(1.25, 0, -5.9), f.w(-1.25, 0, -5.9)]; };
  {
    const r = ring(S.avt.r), [x, z] = mid(r); add(x, z, 90, FAR, k => {
      const [f] = hall(r, 14, .785, { bay: 6, band: 0, col: [.92, .92, .9] })(k); portal(k, f, 26, 19, [.92, .92, .9], 'TOSHKENT AVTOVOKZALI', 'AVTOVOKZAL'); k.slab(shrink(r, 8), 15, 19, [.55, .66, .72], 'metal');
      const s = Math.atan2(.63, -.78), C = [[.92, .93, .92], [.12, .4, .62], [.9, .72, .2], [.15, .5, .35]]; for (let i = 0; i < 7; i++) bus(k, -7296 + i * 5.2 * .66, 5872 - i * 5.2 * .75 * -1 - 26, 2.42, C[i % 4]);
    }, [r]);
  }
  {
    const parts = [...S.air2.p, ...S.air3.p].map(([h, m, r]) => [h, m, ring(r)]).filter(p => p[0] >= 6), L = [ring(S.air2.r), ring(S.air3.r)], [x, z] = [-1010, 5370]; add(x, z, 240, FAR, k => {
      for (const [h, m, r] of parts) { const area = Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2; if (area < 25) { const c = mid(r); k.lathe(c[0], c[1], [[.7, m], [.7, h]], 14, 'trim', WHITE, 6); continue; } const big = area > 1700; if (h - m > 3) { glassy(k, shrink(r, .8), m, h - 1, [.95, 1.06, 1.12], 3.2, 4.2); k.sides(r, (f, l) => { const n = Math.max(1, Math.round(l / 6.4)); for (let i = 0; i <= n; i++) f.box(-l / 2 + l * i / n, m, -.2, .45, h - m - 1, .7, WHITE, 'trim', true); }, 3); } k.slab(shrink(r, big ? -1.6 : -.6), h - 1.2, h + .2, WHITE); if (big) k.slab(shrink(r, 6), h + .2, h + 2.4, [.72, .8, .86], 'metal'); }
      let best = 0, F0; k.sides(parts.find(p => p[0] === 15 && p[1] === 12)[2], (f, l) => { if (l > best && Math.cos(f.yaw - Math.PI) > .3) { best = l; F0 = f; } }); if (F0) { const w = 62; for (let i = -3; i <= 3; i++) { const H = 19.6 - i * i * .42; f0arch(k, F0, i * 9, 9, H); } F0.sign('TOSHKENT', 0, 22.6, 2, 4.4, null, '#0b4ea2'); F0.sign('XALQARO AEROPORTI', 0, 11, 2.4, 1.7, '#0b4ea2'); }
      { const c = [-845, 5452]; k.lathe(c[0], c[1], [[4, 0], [2.9, 8], [2.6, 34], [4.6, 38], [5.4, 39.4]], 20, 'trim', WHITE, 12); k.lathe(c[0], c[1], [[5, 39.4], [5.8, 43.6]], 20, 'pane', [.12, .2, .26]); k.lathe(c[0], c[1], [[6.2, 43.6], [6.2, 44.6], [1.4, 46], [1.4, 49]], 20, 'metal', WHITE); k.lathe(c[0], c[1], [[.2, 49], [.08, 57]], 6, 'metal', [.8, .15, .1]); }
      for (const [a, b, y] of [[-960, 5570, .75], [-890, 5530, .72], [-1040, 5625, .78], [-820, 5490, .7]]) plane(k, a, b, y);
    }, L);
  }
  function f0arch(k, f, u, w, h) { f.box(u - w / 2, 0, 1.4, .7, h - 2, .9, WHITE); f.box(u, h - 2, 1.4, w + .7, 1.3, 1.2, WHITE); f.box(u, 3, .9, w - .7, h - 5, .1, [.2, .34, .42], 'pane'); for (let y = 5; y < h - 3; y += 3) f.box(u, y, 1, w - .7, .12, .16, STEEL, 'metal'); }
  function plane(k, x, z, yaw) { // airliner, nose along +v
    const f = k.at(x, z, yaw), body = (v0, v1, r0, r1, col) => { const N = 16, M = k.m('tile'); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, P = (t, r, v) => f.w(Math.cos(t) * r, 3.9 + Math.sin(t) * r, v), n = f.n(Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0); M.quad(P(b, r0, v0), P(a, r0, v0), P(a, r1, v1), P(b, r1, v1), n, [[0, 0], [1, 0], [1, 1], [0, 1]], Math.sin((a + b) / 2) < -.45 ? [.35, .6, .75] : col); } };
    const Wt = [.95, .96, .97]; body(-19, -9, .5, 2, Wt); body(-9, 13, 2, 2, Wt); body(13, 16.4, 2, 1.5, Wt); body(16.4, 18.4, 1.5, .4, Wt); for (const s of [-1, 1]) { f.box(s * 2, 4.2, 2, .1, .5, 24, [.1, .14, .18], 'pane'); }
    const wing = (u0, v0, u1, v1, c0, c1, y0, y1) => { for (const s of [1, -1]) { const P = [[s * u0, y0, v0], [s * u1, y1, v1], [s * u1, y1, v1 - c1], [s * u0, y0, v0 - c0]], q = s > 0 ? P : [P[1], P[0], P[3], P[2]]; f.quad(...q, [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 'metal', [.82, .84, .86]); f.quad(q[1], q[0], q[3], q[2], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 'metal', [.6, .62, .64]); } }; wing(1.7, 5, 17, -5, 7, 1.8, 3.2, 4.3); wing(.8, -13.6, 6.4, -17.4, 3.6, 1.5, 4.6, 4.8);
    for (const s of [-.12, .12]) { const P = [[s, 5.6, -11.5], [s, 5.6, -18.4], [s, 11.8, -19.8], [s, 11.8, -17]]; f.quad(...(s > 0 ? P : [P[1], P[0], P[3], P[2]]), [Math.sign(s), 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 'tile', [.08, .36, .62]); }
    for (const s of [-1, 1]) { k.tube(f.w(s * 5.6, 2.2, 5.4), f.w(s * 5.6, 2.2, 1.4), 1.05, .8, 14, 'metal', [.85, .87, .9]); k.tube(f.w(s * 2.3, 0, -.5), f.w(s * 2.3, 2.6, -.5), .3, .2, 8, 'metal', DARK); } k.tube(f.w(0, 0, 13), f.w(0, 2.4, 13), .25, .16, 8, 'metal', DARK);
  }

  /* ---------- metro: viaducts, raised stations, street entrances ---------- */
  const lines = J.line.map(a => { const p = ring(a), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, s, L: s.at(-1) }; });
  const onLine = (l, t) => { let i = 1; while (i < l.s.length - 1 && l.s[i] < t) i++; const k = Math.max(0, Math.min(1, (t - l.s[i - 1]) / (l.s[i] - l.s[i - 1] || 1))), a = l.p[i - 1], b = l.p[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  const DK = 8.2; // deck level
  for (const l of lines) for (let s0 = 0; s0 < l.L - 1; s0 += 360) {
    const s1 = Math.min(l.L, s0 + 360), m = onLine(l, (s0 + s1) / 2); add(m[0], m[1], 190, Math.min(FAR, 1500), k => { k.dim = true;
      const P = []; for (let s = s0; ; s = Math.min(s1, s + 15)) { const q = onLine(l, s), e = onLine(l, Math.min(l.L, s + 6)), b = onLine(l, Math.max(0, s - 6)), y = Math.atan2(e[0] - b[0], e[1] - b[1]); P.push([q[0], q[1], Math.cos(y), -Math.sin(y), s]); if (s >= s1) break; } // right-hand vector
      const PR = [[-4.7, 1.1], [-4.4, 1.1], [-4.4, 0], [4.4, 0], [4.4, 1.1], [4.7, 1.1], [4.7, -.5], [2.2, -1.5], [-2.2, -1.5], [-4.7, -.5]], C = [[.8, .79, .76], [.72, .7, .68], [.42, .41, .4], [.72, .7, .68], [.8, .79, .76], [.8, .79, .76], [.62, .61, .59], [.5, .49, .48], [.62, .61, .59], [.8, .79, .76]], M = k.m('trim');
      for (let i = 0; i + 1 < P.length; i++) { const A = P[i], B = P[i + 1], at = (T, o, y) => [T[0] + T[2] * o, DK + y, T[1] + T[3] * o]; for (let j = 0; j < PR.length; j++) { const a = PR[j], b = PR[(j + 1) % PR.length], nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny), g = [A[2] * nx / L, ny / L, A[3] * nx / L], w = (B[4] - A[4]) / 3; M.quad(at(A, b[0], b[1]), at(A, a[0], a[1]), at(B, a[0], a[1]), at(B, b[0], b[1]), g, [[0, 0], [L / 3, 0], [L / 3, w], [0, w]], C[j]); } for (const o of [-2.95, -1.45, 1.45, 2.95]) { const q = (T, e, y) => at(T, o + e, y); k.m('metal').quad(q(A, .06, .2), q(A, -.06, .2), q(B, -.06, .2), q(B, .06, .2), [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [.55, .5, .46]); } }
      for (const [x, y, a] of J.piers) { const z = -y; if (Math.hypot(x - m[0], z - m[1]) > 200) continue; let d = 1e9, sd = 0; for (const q of P) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; sd = q[4]; } } if (d > 9 || sd === s1 && s1 < l.L) continue; k.lathe(x, z, [[1.15, 0], [1.05, DK - 3]], 16, 'trim', [.74, .73, .7], 8); k.at(x, z, Math.PI / 2 + a).box(0, DK - 3, 0, 1.9, 1.6, 6.4, [.74, .73, .7]); }
    });
  }
  for (const [x, y] of J.piers) post(x, -y, 1.15);
  for (const l of lines) for (let q = 0; q < l.L; q += 6) { const p = onLine(l, q); take(p[0], p[1], 5); }
  { // raised stations: platforms under a ribbed glass vault, stairs down to both pavements
    const TONE = [[.12, .4, .62], [.12, .52, .5], [.7, .45, .14], [.5, .2, .3], [.2, .42, .26]];
    J.el.forEach(([name, x, y, a, st], i) => { const z = -y, yaw = a, half = 52, wd = 10.5, cut = S.drop.map(ring).filter(r => Math.hypot(mid(r)[0] - x, mid(r)[1] - z) < 70); add(x, z, 80, FAR * .8, k => {
      const f = k.at(x, z, yaw), T = TONE[i % 5]; f.box(0, DK - 1.4, 0, half * 2, 1.4, wd * 2 + 1, [.8, .79, .76]); for (const s of [-1, 1]) { f.box(0, DK, s * 7.4, half * 2, 1.05, 6, [.58, .57, .55]); f.box(0, DK + 1.05, s * 4.6, half * 2, .02, .35, [.95, .8, .2], 'tile'); f.box(0, DK - 1.6, s * (wd + .5), half * 2 + .4, 2.4, .5, T, 'tile'); f.box(0, DK + .8, s * (wd + .35), half * 2, 3, .14, [.36, .5, .58], 'pane'); for (let u = -half; u <= half; u += 6.5) f.box(u, DK + .8, s * (wd + .4), .22, 3, .3, WHITE, 'metal'); }
      const N = 12, R = wd + .9, H = 6.2, pt = j => { const t = j / N * Math.PI; return [Math.cos(t) * R, DK + 3.8 + Math.sin(t) * H]; }; for (let j = 0; j < N; j++) { const p = pt(j), q = pt(j + 1), n = [(p[0] + q[0]) / 2 / R / R, ((p[1] + q[1]) / 2 - DK - 3.8) / H / H], l = Math.hypot(...n), g = j < 4 || j > 7; for (const o of [1, -1]) { const V = [[-half, p[1] , p[0]], [half, p[1], p[0]], [half, q[1], q[0]], [-half, q[1], q[0]]]; f.quad(...(o > 0 ? V : [V[1], V[0], V[3], V[2]]), [0, o * n[1] / l, o * n[0] / l], [[0, 0], [half / 1.5, 0], [half / 1.5, 1], [0, 1]], g ? 'pane' : 'metal', g ? [.38, .52, .6] : WHITE); } for (let u = -half; u <= half; u += 6.5) { const A = f.w(u, p[1] + .12, p[0]), B = f.w(u, q[1] + .12, q[0]); k.tube(A, B, .2, .2, 4, 'metal', WHITE); } }
      for (const [u, o] of st) { const s = Math.sign(o), e = Math.abs(o); f.box(u, 0, s * e, 12, 3.4, 4.2, WHITE); f.box(u, .4, s * (e + 2.15), 10.6, 2.5, .1, [.24, .34, .4], 'pane'); f.box(u, 3.4, s * e, 13, .5, 5, T, 'tile'); f.box(u - 4 * Math.sign(u), 3.8, s * e, 4.4, DK - 1.6, 4, [.4, .54, .6], 'pane'); f.box(u - 4 * Math.sign(u), DK + 2.2, s * e, 5, .4, 4.6, WHITE); if (e > wd + 1) f.box(u - 4 * Math.sign(u), DK - .6, s * (e + wd) / 2, 3.4, 2.7, e - wd, [.4, .54, .6], 'pane'); const p = f.w(u, 0, s * e), g = k.at(p[0], p[2], yaw + (s < 0 ? Math.PI : 0)); g.sign('M ' + name, 0, 4.5, 2.4, .95, '#0b4ea2'); g.box(-7.4, 0, 1.4, .16, 4.6, .16, STEEL, 'metal'); g.box(-7.4, 4.2, 1.4, 1.1, 1.1, .2, [.04, .3, .64], 'tile'); g.sign('M', -7.4, 4.75, 1.52, .9, '#0b4ea2'); }
      for (const s of [-1, 1]) k.at(...(p => [p[0], p[2]])(f.w(0, 0, s * (wd + .8))), yaw + (s < 0 ? Math.PI : 0)).sign(name.toUpperCase(), 0, DK - .5, .1, 1.7, null, '#ffffff');
    }, [], cut); const c = Math.cos(yaw), s = Math.sin(yaw), w = (u, v) => [x + c * u + s * v, z - s * u + c * v]; for (let u = -52; u <= 52; u += 6) for (const v of [-9, 0, 9]) take(...w(u, v), 4); for (const [u, o] of st) { for (const e of [-6, 0, 6]) take(...w(u + e, o), 4.5); const q = [w(u - 6, o + 2.1), w(u + 6, o + 2.1), w(u + 6, o - 2.1), w(u - 6, o - 2.1)]; q.forEach((a, i) => wall(...a, ...q[(i + 1) % 4])); } });
  }
  for (const [name, X0, Y0, E] of J.ug) if (E.length) { // underground stations: granite stairwells under glass canopies, with the station's name and an M post
    const ex = E.reduce((s, e) => s + e[0], 0) / E.length, ez = -E.reduce((s, e) => s + e[1], 0) / E.length; add(ex, ez, 70, 520, k => { k.dim = true; for (const [x, y, a] of E) {
      const f = k.at(x, -y, a + Math.PI / 2); // v runs along the stairs towards the open end
      for (const s of [-1, 1]) { f.box(s * 2.1, .1, 0, .42, 1, 11, GRAN); f.box(s * 2.1, 1.1, 0, .5, .1, 11.1, [.6, .58, .56]); f.box(s * 2.1, 1.2, -.4, .06, 1.5, 9.8, [.42, .56, .62], 'pane'); for (let v = -5.2; v <= 4.6; v += 2.45) f.box(s * 2.1, 1.1, v, .12, 1.75 + (v + 5.2) * .07, .12, STEEL, 'metal', true); }
      f.box(0, .1, -5.3, 4.6, 2.7, .42, GRAN); f.box(0, .13, 0, 3.8, .02, 10.4, [.05, .05, .055]); for (let i = 0; i < 9; i++) f.box(0, .13, 5 - i * .55, 3.8, .16 - i * .012, .34, [.52 - i * .05, .51 - i * .05, .5 - i * .05]);
      f.quad([-2.7, 2.9, -5.9], [-2.7, 3.7, 6.1], [2.7, 3.7, 6.1], [2.7, 2.9, -5.9], [0, 1, -.07], [[0, 0], [0, 4], [2, 4], [2, 0]], 'metal', WHITE); f.quad([2.7, 2.78, -5.9], [2.7, 3.58, 6.1], [-2.7, 3.58, 6.1], [-2.7, 2.78, -5.9], [0, -1, .07], [[0, 0], [0, 4], [2, 4], [2, 0]], 'metal', [.7, .71, .72]); f.box(0, 3.3, 6.12, 5.4, .75, .16, [.04, .3, .64], 'tile'); for (const s of [-1, 1]) f.box(s * 2.7, 2.95, 0, .1, .55, 12, WHITE, 'metal');
      f.sign('M  ' + name, 0, 3.68, 6.22, .62, '#0b4ea2'); f.box(3.3, .1, 5.6, .15, 4.6, .15, STEEL, 'metal'); f.box(3.3, 4.6, 5.6, 1.05, 1.05, 1.05, [.04, .3, .64], 'tile'); for (let i = 0; i < 4; i++) { const p = f.w(3.3, 0, 5.6), q = f.yaw + i * Math.PI / 2, o = signM('M'), h = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95), o.m); h.position.set(p[0] + Math.sin(q) * .54, 5.12, p[2] + Math.cos(q) * .54); h.rotation.y = q; k.o.push(h); }
    } }); for (const [x, y, a] of E) { const c = Math.cos(a), s = -Math.sin(a), z = -y, w = (u, v) => [x + c * v - s * u, z + s * v + c * u], q = [w(-2.4, 5.6), w(2.4, 5.6), w(2.4, -5.6), w(-2.4, -5.6)]; q.forEach((p, i) => wall(...p, ...q[(i + 1) % 4])); for (const v of [-6, 0, 6, 11]) take(...w(0, v), 4.5); }
  }

  /* ---------- metro trains on the viaducts ---------- */
  const trains = lines.filter(l => l.L > 2500).flatMap(l => { const o = []; for (let i = 0; i * 1900 < l.L; i++) o.push({ l, o: i * 1900, d: i % 2 ? 1 : -1 }); return o; });
  { const k = new Kit(0, 0), f = k.at(0, 0, 0); f.box(0, .5, 0, 2.7, 1.1, 18.6, [.12, .36, .62], 'tile'); f.box(0, 1.6, 0, 2.72, 1, 18.4, [.1, .13, .16], 'pane'); f.box(0, 2.6, 0, 2.7, .75, 18.6, [.9, .92, .93], 'tile'); f.box(0, 3.35, 0, 2.2, .3, 17, [.7, .72, .74], 'metal'); for (let v = -7; v <= 7; v += 4.6) for (const s of [-1, 1]) f.box(s * 1.37, .7, v, .04, 2.3, 1.3, [.9, .92, .93], 'metal'); for (const v of [-6, 6]) f.box(0, .1, v, 2.2, .5, 2.6, DARK, 'metal');
    const parts = [...k.B].map(([q, m]) => { const o = new THREE.InstancedMesh(m.geometry(), mat(q), 24); o.frustumCulled = false; o.count = 0; scene.add(o); return o; }), M4 = new THREE.Matrix4();
    W.dyn.push((cam, t) => { let n = 0; for (const r of trains) { const T = r.l.L + 200, s = ((r.o + r.d * t * 17) % T + T) % T; const h = onLine(r.l, Math.min(r.l.L, s)); if (Math.hypot(h[0] - cam.x, h[1] - cam.z) > 700) continue; for (let c = 0; c < 4 && n < 24; c++) { const q = s - 30 + c * 19.4; if (q < 9 || q > r.l.L - 9) continue; const p = onLine(r.l, q), e = r.d * 2.2; M4.makeRotationY(p[2]); M4.setPosition(p[0] + Math.cos(p[2]) * -e, DK + .2, p[1] + Math.sin(p[2]) * e); for (const o of parts) o.setMatrixAt(n, M4); n++; } } for (const o of parts) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true; } });
  }

  /* ---------- old city, mosques, theatres, stadiums ---------- */
  const SAND = [.82, .67, .45], MARBLE = [.93, .925, .91], BLUE = [.07, .3, .55], face = a => a + Math.PI / 2, band = (y0, H, A = TURQ, B = MARBLE) => y => { const t = (y - y0) / H; return t < .1 ? BLUE : t < .16 ? B : t < .2 ? GOLD : A; };
  const cupola = (k, x, z, y, R, H, { drum = 4, col = TURQ, n = 32, ribs = 24, bulb = .12 } = {}) => { // drum with an inscription band, ribbed dome, gilded finial
    k.lathe(x, z, [[R * .97, y], [R * .97, y + drum * .3]], n, 'trim', MARBLE); k.lathe(x, z, [[R * .96, y + drum * .3], [R * .96, y + drum * .85]], n, 'tile', BLUE); k.lathe(x, z, [[R * 1.03, y + drum * .85], [R * 1.03, y + drum]], n, 'tile', GOLD); k.cap(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * R * 1.03, z + Math.sin(i / n * 6.2832) * R * 1.03]), y + drum, 'tile', GOLD);
    k.dome(x, z, y + drum, R, H, 'tile', band(y + drum, H, col), n, bulb); for (let i = 0; i < ribs; i++) { const a = i / ribs * Math.PI * 2; let p = null; for (let j = 0; j <= 7; j++) { const t = j / 7 * Math.PI / 2 * .97, r = Math.cos(t) * R * (1 + bulb * Math.sin(t * 2)) + .02, q = [x + Math.cos(a) * r, y + drum + Math.sin(t) * H, z + Math.sin(a) * r]; if (p) k.tube(p, q, R * .035, R * .035, 4, 'tile', col.map(v => v * 1.18)); p = q; } }
    k.lathe(x, z, [[R * .06, y + drum + H - .1], [R * .035, y + drum + H * 1.12], [R * .07, y + drum + H * 1.17], [.03, y + drum + H * 1.32]], 8, 'metal', GOLD);
  };
  const minaret = (k, x, z, H, R, col = SAND) => { // tapering brick shaft with tiled belts, balcony and lantern
    k.lathe(x, z, [[R * 1.35, 0], [R * 1.35, 2.4], [R, 2.8], [R * .74, H * .8]], 18, 'trim', col); for (const t of [.2, .36, .52, .68]) k.lathe(x, z, [[R * (1.03 - t * .31), H * t], [R * (1.02 - t * .33), H * (t + .035)]], 18, 'tile', TURQ);
    k.lathe(x, z, [[R * .76, H * .8], [R * 1.25, H * .83], [R * 1.25, H * .845], [R * .7, H * .85]], 18, 'tile', MARBLE); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; k.tube([x + Math.cos(a) * R * .62, H * .85, z + Math.sin(a) * R * .62], [x + Math.cos(a) * R * .62, H * .925, z + Math.sin(a) * R * .62], R * .08, R * .08, 5, 'trim', col); } k.lathe(x, z, [[R * .8, H * .925], [R * .8, H * .935]], 18, 'tile', BLUE); k.dome(x, z, H * .935, R * .72, H * .045, 'tile', TURQ, 18, .1); k.lathe(x, z, [[R * .08, H * .975], [.02, H]], 6, 'metal', GOLD);
  };
  const iwan = (f, u, v, w, h, d, col = SAND, text) => { // tall portal with one deep pointed arch in a tiled frame
    f.arches(u - w / 2, u + w / 2, 0, h, 1, { v, depth: d * .55, pier: .34, top: .17, col, back: 'tile', bc: [.1, .33, .5], point: 1.15 }); f.box(u, 0, v - d * .8, w, h, d * .4 - .1, col); for (const g of [-1, 1]) f.box(u + g * (w / 2 - .3), 0, v - d * .3, .6, h, d * .6, col); f.box(u, h * .86, v - d * .3, w, h * .14, d * .58, col); for (const g of [-1, 1]) f.box(u + g * w * .455, .8, v + .06, w * .055, h - 1.8, .12, TURQ, 'tile'); f.box(u, h * .87, v + .07, w * .93, h * .085, .14, BLUE, 'tile'); if (text) f.sign(text, u, h * .913, v + .16, h * .055, null, '#fff'); f.box(u, h, v - d / 2, w + .7, .7, d + .7, col); f.box(u, 0, v - d * .5, w * .16, h * .2, .3, [.3, .18, .1]);
  };
  const place = (key, a, reach, build, { r = 60, cut } = {}) => { const q = ring(S[key].r), [x, z] = mid(q); add(x, z, r, reach, k => build(k, k.at(x, z, face(a)), q, x, z), cut ? [] : [q], [q]); };
  place('chorsu', 2.5, GIANT, (k, f, q, x, z) => { // the great blue dome of the bazaar
    k.lathe(x, z, [[46.5, 0], [46.5, .7]], 48, 'trim', GRAN); const n = 24; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, g = k.at(x + Math.cos(a) * 44.6, z + Math.sin(a) * 44.6, Math.PI / 2 - a), w = 2 * 44.6 * Math.tan(Math.PI / n); g.arches(-w / 2, w / 2, .4, 8, 2, { depth: 1.6, col: CREAM }); g.box(0, 8, .2, w + .3, 1.3, .8, BLUE, 'tile'); g.box(0, 9.3, .3, w + .4, .5, 1.2, CREAM); }
    k.dome(x, z, 9.4, 45, 19, 'tile', y => { const t = (y - 9.4) / 19; return t < .09 ? BLUE : t < .13 ? MARBLE : t < .3 ? TURQ : t < .35 ? [.16, .55, .36] : t < .62 ? [.1, .42, .6] : t < .66 ? MARBLE : TURQ; }, 48); for (let i = 0; i < 48; i++) { const a = i / 48 * 6.2832; let p = null; for (let j = 0; j <= 8; j++) { const t = j / 8 * 1.42, b = [x + Math.cos(a) * Math.cos(t) * 45.1, 9.4 + Math.sin(t) * 19.1, z + Math.sin(a) * Math.cos(t) * 45.1]; if (p) k.tube(p, b, .5, .5, 4, 'tile', i % 2 ? TURQ : [.8, .84, .82]); p = b; } }
    k.lathe(x, z, [[8, 27.4], [8, 30.6]], 24, 'pane', [.25, .42, .5]); k.lathe(x, z, [[8.6, 30.6], [8.6, 31.4]], 24, 'tile', MARBLE); k.dome(x, z, 31.4, 8.4, 5.4, 'tile', TURQ, 24); k.lathe(x, z, [[.6, 36.4], [.1, 41]], 8, 'metal', GOLD); f.sign('CHORSU BOZORI', 0, 11.4, 45.8, 3, null, '#fff');
  }, { r: 48 });
  place('sirk', 1.51, 1800, (k, f, q, x, z) => {
    k.slab(q, 0, 6.5, CREAM); k.sides(q, (g, l) => { if (l > 7) g.arches(-l / 2, l / 2, .6, 6.2, Math.max(1, Math.round(l / 5)), { v: .55, depth: .5, col: WHITE }); }); k.lathe(x, z, [[37, 6.5], [35.5, 15]], 48, 'trim', WHITE); for (let i = 0; i < 48; i++) { const a = i / 48 * 6.2832; k.tube([x + Math.cos(a) * 38, 6.4, z + Math.sin(a) * 38], [x + Math.cos(a) * 36.4, 16, z + Math.sin(a) * 36.4], .5, .4, 4, 'trim', MARBLE); }
    k.lathe(x, z, [[38, 15.6], [38.6, 17], [37, 17.6]], 48, 'tile', [.75, .18, .14]); k.dome(x, z, 17, 37, 13, 'tile', y => (Math.floor((y - 17) / 2.2) & 1 ? [.16, .42, .62] : [.2, .5, .7]), 48); k.lathe(x, z, [[5, 29], [5, 31.6], [.2, 34]], 24, 'metal', [.8, .84, .86]); f.box(0, 0, 60, 34, 8.4, 9, WHITE); f.arches(-17, 17, .5, 8.2, 5, { v: 64.9, depth: .35, col: WHITE }); f.sign('SIRK', 0, 11, 64, 3.6, null, '#ff5a36');
  }, { r: 75 });
  place('navoiy', 2.84, 1500, (k, f, q) => { // Shchusev's theatre: honey brick, three great arches, corner turrets
    const H = 16.5, C = [.84, .67, .43]; k.slab(shrink(q, -1.2), 0, 1.2, GRAN); k.slab(q, 1.2, H, C); k.sides(q, (g, l) => { if (l > 11) g.arches(-l / 2 + .6, l / 2 - .6, 1.4, H - 3.4, Math.max(2, Math.round(l / 5.4)), { v: .75, depth: .7, col: C, bc: [.2, .24, .26] }); if (l > 2) { g.box(0, H - 2.4, .5, l + .8, .8, .9, [.94, .88, .76]); g.box(0, H - .5, .6, l + 1.2, 1.1, 1.2, [.94, .88, .76]); } });
    const [, d] = [47, 53]; f.box(0, 1.2, d - 1.5, 34, H + 2.6, 6, C); f.arches(-17, 17, 1.2, H + 3, 3, { v: d + 4.8, depth: 3.2, pier: .2, col: [.86, .71, .48], bc: [.35, .22, .12] }); f.box(0, H + 3.6, d + .2, 36, 1.2, 10, [.95, .9, .78]); for (const g of [-1, 1]) { f.box(g * 19, 0, d - 1, 4.4, H + 5.4, 5, C); const p = f.w(g * 19, 0, d - 1); k.lathe(p[0], p[2], [[1.7, H + 5.4], [1.7, H + 7.6], [2.1, H + 7.8], [2.1, H + 8.3], [.1, H + 10.4]], 12, 'trim', [.95, .9, .78]); } f.box(0, H, -4, 26, 9, 40, [.84, .74, .57]); f.box(0, H + 9, -4, 27.4, .9, 41.4, [.95, .9, .78]); f.sign('NAVOIY TEATRI', 0, H + 1.3, d + 5, 1.5, null, '#7a4a1c');
    const p = f.w(0, 0, d + 38); k.lathe(p[0], p[2], [[13, 0], [13, .8], [12.2, .8], [12.2, .35]], 32, 'trim', [.8, .72, .62]); k.lathe(p[0], p[2], [[12.2, .5], [.1, .52]], 32, 'pane', [.2, .45, .6]); k.lathe(p[0], p[2], [[1.4, .4], [1, 2], [3.4, 2.6], [3.2, 2.8], [.6, 2.7], [.5, 4.6], [1.6, 5], [.1, 5.1]], 20, 'trim', [.85, .78, .68]);
  });
  place('imom', .3, 2600, (k, f, q) => { // Hazrati Imam: long arcade, portal, two sky-blue domes, two 53 m minarets
    k.slab(shrink(q, -1), 0, .9, GRAN); k.slab(q, .9, 11, SAND); k.sides(q, (g, l) => { if (l > 12) { g.arches(-l / 2, l / 2, .9, 10.6, Math.max(3, Math.round(l / 5.2)), { v: 1.05, depth: 1, col: SAND, back: 'trim', bc: [.5, .4, .28] }); g.box(0, 10.6, .65, l + 1.4, 1.4, 1.3, BLUE, 'tile'); g.box(0, 12, .6, l + 1.5, .4, 1.5, CREAM); } });
    iwan(f, 0, 32, 21, 24, 9, SAND, 'HAZRATI IMOM'); for (const g of [-1, 1]) { const p = f.w(g * 21, 0, 2), m = f.w(g * 47, 0, 26); cupola(k, p[0], p[2], 11.4, 10.5, 13, { drum: 6 }); minaret(k, m[0], m[2], 53, 3.1); }
  }, { r: 70 });
  place('minor', -.82, 2600, (k, f, q) => { // the white mosque on the Ankhor canal
    k.slab(shrink(q, -1.6), 0, 1.3, GREY); k.slab(q, 1.3, 11.5, MARBLE); k.sides(q, (g, l) => { if (l > 9) { g.arches(-l / 2, l / 2, 1.3, 11, Math.max(2, Math.round(l / 4.6)), { v: 1.15, depth: 1.1, col: MARBLE, bc: [.4, .54, .62] }); g.box(0, 11, .7, l + 1.4, .9, 1.4, MARBLE); } }); iwan(f, 0, 25, 16, 19, 6, MARBLE, 'MINOR MASJIDI'); const p = f.w(0, 0, -2); cupola(k, p[0], p[2], 11.5, 13, 16, { drum: 6 }); for (const g of [-1, 1]) { const m = f.w(g * 28, 0, 27); minaret(k, m[0], m[2], 42, 2.2, MARBLE); }
  });
  place('civ', -2.85, GIANT, (k, f, q, x, z) => { // Centre of Islamic Civilisation: four portals round a 65 m dome
    k.slab(shrink(q, -1.6), 0, 1.6, GRAN); k.slab(q, 1.6, 21, SAND); k.sides(q, (g, l) => { if (l > 8) { g.arches(-l / 2, l / 2, 1.6, 19.6, Math.max(1, Math.round(l / 7.4)), { v: 1.15, depth: 1.1, col: SAND, back: 'pane', bc: [.16, .26, .34] }); g.box(0, 19.6, .7, l + 1.4, 1.8, 1.4, BLUE, 'tile'); g.box(0, 21.4, .7, l + 1.6, .6, 1.7, CREAM); } });
    iwan(f, 0, 82, 36, 36, 13, SAND, 'ISLOM SIVILIZATSIYASI MARKAZI'); iwan(k.at(x, z, face(-2.85) + Math.PI), 0, 82, 36, 36, 13); for (const g of [-1, 1]) iwan(k.at(x, z, face(-2.85) + g * Math.PI / 2), 0, 61, 34, 34, 12); k.lathe(x, z, [[27, 21], [27, 30]], 48, 'trim', SAND); cupola(k, x, z, 30, 22, 24, { drum: 10, n: 48, ribs: 40, bulb: .1 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = f.w(a * 38, 0, b * 56); cupola(k, p[0], p[2], 21, 7, 8, { drum: 4, ribs: 16 }); }
  }, { r: 100 });
  place('kok', 1.81, 1500, (k, f, q) => { // Kukeldash madrasa: cells round a yard, a 20 m portal, two corner towers
    const B = [.8, .66, .47]; k.slab(shrink(q, -1.5), 0, 1.6, [.72, .62, .48]); const W2 = 29, D = 40; for (const [u, v, w, d, t] of [[0, D - 5, 58, 10, 0], [0, -D + 5, 58, 10, 1], [W2 - 5, 0, 10, 62, 2], [-W2 + 5, 0, 10, 62, 3]]) f.box(u, 1.6, v, w, 9.4, d, B);
    f.arches(-29, -11, 1.6, 11, 4, { v: D + .95, depth: .9, col: B, back: 'trim', bc: [.52, .4, .27] }); f.arches(11, 29, 1.6, 11, 4, { v: D + .95, depth: .9, col: B, back: 'trim', bc: [.52, .4, .27] }); iwan(f, 0, D + 3, 20, 20.5, 11, B, 'KO‘KALDOSH MADRASASI'); for (const g of [-1, 1]) { const p = f.w(g * 29.5, 0, D); k.lathe(p[0], p[2], [[2.6, 0], [2.1, 14], [2.6, 14.6], [2.6, 15.2], [1.9, 15.4]], 16, 'trim', B); for (const y of [4, 8, 12]) k.lathe(p[0], p[2], [[2.55 - y * .035, y], [2.52 - y * .035, y + .7]], 16, 'tile', TURQ); k.dome(p[0], p[2], 15.4, 2, 2.6, 'tile', TURQ, 16, .1); }
    for (const g of [-1, 1]) { const s = f.w(g * 21, 0, D - 8); cupola(k, s[0], s[2], 11, 4.6, 4.6, { drum: 2, ribs: 14 }); } const c = k.at(...(([x, , z]) => [x, z])(f.w(0, 0, 0)), face(1.81)); for (const [a, w, o] of [[0, 38, -30], [Math.PI, 38, -30], [Math.PI / 2, 60, -19], [-Math.PI / 2, 60, -19]]) { const g = k.at(...(([x, , z]) => [x, z])(c.w(0, 0, 0)), face(1.81) + a); g.arches(-w / 2, w / 2, 1.6, 10.8, Math.round(w / 5), { v: o + .95, depth: .9, col: B, back: 'trim', bc: [.5, .38, .26] }); }
  });
  place('forum', 2.49, 2200, (k, f, q) => { // Palace of International Forums: white colonnade, low dome crowned with storks
    k.slab(shrink(q, -3), 0, 1.8, GREY); k.slab(shrink(q, 5), 1.8, 24, MARBLE); k.sides(shrink(q, 5), (g, l) => { g.arches(-l / 2, l / 2, 1.8, 22, Math.round(l / 7), { v: .65, depth: .6, col: MARBLE, bc: [.2, .28, .34] }); }); k.sides(q, (g, l) => { const n = Math.round(l / 6.2); for (let i = 0; i <= n; i++) { const p = g.w(-l / 2 + 1 + (l - 2) * i / n, 0, -1); k.lathe(p[0], p[2], [[1, 1.8], [1, 2.6], [.72, 3], [.64, 22], [1, 22.8], [1.1, 23.6]], 12, 'trim', MARBLE); } });
    k.slab(q, 23.6, 27.4, MARBLE); k.slab(shrink(q, -.7), 27.4, 28.3, [.96, .95, .93]); const p = f.w(0, 0, 0); k.lathe(p[0], p[2], [[24, 28.3], [24, 31]], 48, 'trim', MARBLE); k.lathe(p[0], p[2], [[23, 31], [23, 34]], 48, 'pane', [.25, .4, .5]); k.dome(p[0], p[2], 34, 24, 12, 'pane', [.32, .5, .62], 48); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; let o = null; for (let j = 0; j <= 7; j++) { const t = j / 7 * 1.5, b = [p[0] + Math.cos(a) * Math.cos(t) * 24.1, 34 + Math.sin(t) * 12.1, p[2] + Math.sin(a) * Math.cos(t) * 24.1]; if (o) k.tube(o, b, .28, .28, 4, 'metal', MARBLE); o = b; } }
    k.lathe(p[0], p[2], [[1.6, 45.6], [.5, 49]], 10, 'metal', GOLD); k.lathe(p[0], p[2], [[.1, 48.6], [1.5, 49.6], [1.5, 50.6], [.1, 51.6]], 14, 'metal', GOLD); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832; k.tube([p[0], 49.6, p[2]], [p[0] + Math.cos(a) * 3, 53, p[2] + Math.sin(a) * 3], .3, .1, 5, 'metal', GOLD); }
    f.sign('ANJUMANLAR SAROYI', 0, 25.6, 44, 2.4, null, '#8a6a2c');
  }, { r: 80 });
  place('timur', -1.51, 1600, (k, f, q, x, z) => { // Amir Temur museum: round hall, slender columns, fluted blue dome
    k.lathe(x, z, [[37, 0], [37, 1.4]], 48, 'trim', GREY); k.cap(Array.from({ length: 48 }, (_, i) => [x + Math.cos(i / 48 * 6.2832) * 37, z + Math.sin(i / 48 * 6.2832) * 37]), 1.4, 'trim', GREY); k.lathe(x, z, [[27, 1.4], [27, 14]], 48, 'trim', MARBLE); const n = 20; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, g = k.at(x + Math.cos(a) * 28, z + Math.sin(a) * 28, Math.PI / 2 - a), w = 2 * 28 * Math.tan(Math.PI / n); g.arches(-w / 2, w / 2, 1.4, 13, 1, { depth: .8, col: MARBLE, back: 'pane', bc: [.18, .3, .4] }); const p = [x + Math.cos(a + Math.PI / n) * 34.4, z + Math.sin(a + Math.PI / n) * 34.4]; k.lathe(p[0], p[1], [[.8, 1.4], [.8, 2.2], [.42, 2.6], [.36, 12.4], [.9, 14]], 10, 'trim', MARBLE); }
    k.lathe(x, z, [[36, 14], [36.6, 15], [36.6, 16.4]], 48, 'trim', MARBLE); k.lathe(x, z, [[36.4, 14.3], [36.8, 15.6]], 48, 'tile', BLUE); k.cap(Array.from({ length: 48 }, (_, i) => [x + Math.cos(i / 48 * 6.2832) * 36.6, z + Math.sin(i / 48 * 6.2832) * 36.6]), 16.4, 'trim', [.8, .79, .77]); cupola(k, x, z, 16.4, 16.5, 13.5, { drum: 5, n: 48, ribs: 56, bulb: .14 }); f.sign('TEMURIYLAR TARIXI MUZEYI', 0, 15.1, 37, 1, null, '#fff');
  }, { r: 45 });
  // stadium bowls: an elliptical shell with a cantilevered roof ring, seats in rows and the pitch
  const bowl = (key, a, A, B, H, { shell = WHITE, roof = STEEL, seat = [.12, .36, .66], mast = 0, track = [.2, .4, .16], name, lift = 5 } = {}) => place(key, a, GIANT, (k, f, q, x, z) => {
    const n = 72, P = (t, s, y) => f.w(Math.cos(t) * A * s, y, Math.sin(t) * B * s), hoop = (s0, y0, s1, y1, mt, col, flip) => { for (let i = 0; i < n; i++) { const t0 = i / n * 6.2832, t1 = (i + 1) / n * 6.2832, c = typeof col === 'function' ? col(i) : col, p = [P(t0, s0, y0), P(t1, s0, y0), P(t1, s1, y1), P(t0, s1, y1)], u = new V3(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]), v = new V3(p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]), nn = u.cross(v).normalize(); if (flip) { p.reverse(); nn.negate(); } k.m(mt).quad(...p, [nn.x, nn.y, nn.z], [[0, 0], [2, 0], [2, 2], [0, 2]], c); } };
    hoop(1.02, 0, 1.02, lift, 'pane', [.14, .2, .26], true); hoop(1, lift, 1.05, H * .8, 'screen', shell, true); hoop(1.05, H * .8, 1.0, H, 'metal', shell, true); for (let i = 0; i < n; i += 2) { const t = i / n * 6.2832; k.tube(P(t, 1.06, 0), P(t, 1.08, H * .8), .5, .4, 5, 'metal', roof); k.tube(P(t, 1.05, H * .8), P(t, .7, H * 1.06), .35, .22, 4, 'metal', roof); }
    hoop(1.0, H, .68, H * 1.05, 'metal', roof, true); hoop(1.0, H - .6, .68, H * 1.05 - .5, 'metal', [.7, .72, .74]); for (let j = 0; j < 9; j++) { const s = .62 + j * .038, y = 1.2 + j * (H * .7 / 9); hoop(s, y, s + .038, y, 'trim', i => (i % 9 < 1 ? [.7, .7, .68] : seat)); hoop(s + .038, y, s + .038, y + H * .7 / 9, 'trim', seat.map(v => v * .7)); } hoop(.62, 0, .62, 1.2, 'trim', [.8, .8, .8]);
    k.cap(Array.from({ length: 48 }, (_, i) => { const e = P(i / 48 * 6.2832, .625, 0); return [e[0], e[2]]; }), .3, 'trim', track); f.box(0, .24, 0, A * 1.02, .1, B * .92, [.13, .34, .1], 'trim'); for (let i = 0; i < 6; i++) f.box(-A * .425 + A * .17 * i, .35, 0, A * .085, .01, B * .88, [.17, .42, .12]); for (const [u, v, w, d] of [[0, 0, .3, B * .86], [0, B * .43, A * .94, .3], [0, -B * .43, A * .94, .3], [A * .47, 0, .3, B * .86], [-A * .47, 0, .3, B * .86]]) f.box(u, .37, v, w, .01, d, WHITE);
    if (mast) for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const b = f.w(u * A * .86, 0, v * B * .92); k.tube([b[0], 0, b[2]], [b[0], mast, b[2]], 1, .6, 8, 'metal', STEEL); const g = k.at(b[0], b[2], Math.atan2(x - b[0], z - b[2])); g.box(0, mast - 2, .6, 11, 6.5, 1, [.95, .95, .9], 'pane'); } if (name) for (const g of [f, k.at(x, z, face(a) + Math.PI)]) { g.box(0, H * .46, B * 1.12, name.length * 3.1, H * .26, 1, [.1, .22, .36], 'pane'); g.sign(name, 0, H * .59, B * 1.12 + .7, H * .16, null, '#fff'); }
  }, { r: Math.max(A, B) + 10 });
  bowl('bstad', -1.61 + Math.PI / 2, 106, 88, 27, { shell: [.78, .82, .85], seat: [.75, .18, .16], name: 'MILLIY STADION' }); bowl('pax', 1.49 + Math.PI / 2, 124, 94, 17, { shell: [.86, .84, .78], roof: [.9, .9, .9], seat: [.92, .74, .14], mast: 44, track: [.62, .27, .2], name: 'PAXTAKOR' }); bowl('olim', 1.89, 108, 108, 28, { shell: [.9, .91, .92], seat: [.12, .45, .4], name: 'OLIMPIYA STADIONI' }); bowl('yts', 1.54 + Math.PI / 2, 148, 130, 38, { shell: [.88, .88, .86], roof: [.75, .8, .86], seat: [.1, .42, .7], name: 'YANGI TOSHKENT' });
  place('humo', 2.78, 2600, (k, f, q) => { // Humo Arena: white shell like folded wings over glass, lit bands at night
    k.slab(shrink(q, -2), 0, 1, GREY); k.strip(shrink(q, 2.5), 1, 9, 'pane', [.12, .2, .27]); k.sides(shrink(q, 2.5), (g, l) => { const n = Math.max(1, Math.round(l / 4)); for (let i = 0; i <= n; i++) g.box(-l / 2 + l * i / n, 1, .15, .22, 8, .3, STEEL, 'metal', true); }, 1);
    let y = 9; for (const [d, h] of [[-1.5, 4], [-3, 4.4], [-1.2, 4.4], [1.6, 4], [6, 3]]) { k.slab(shrink(q, d), y, y + h - .5, MARBLE, 'metal'); k.strip(shrink(q, d + .5), y + h - .5, y + h, 'pane', [.2, .6, .95]); y += h; } k.cap(shrink(q, 9), y, 'metal', [.86, .87, .88]); k.strip(shrink(q, 9), y - .5, y, 'metal', MARBLE); f.box(0, 11, 64, 48, 6.4, 1.2, [.1, .3, .52], 'pane'); f.sign('HUMO ARENA', 0, 14.2, 64.8, 4.6, null, '#ffffff');
  }, { r: 100 });

  /* ---------- show, hide, forget ---------- */
  // building the shapes and handing them to the graphics card take a frame each, so neither can be felt while driving
  const show = (l, now) => { if (!l.k) { l.k = new Kit(l.x, l.z); l.build(l.k); if (!now) return; } l.g = l.k.done(); l.k = null; scene.add(l.g); }, hide = l => { scene.remove(l.g); l.g.traverse(o => o.geometry?.dispose()); l.g = null; };
  const shR = Q.reach * 1.7 + 40;
  return {
    make(l) { const k = new Kit(l.x, l.z); l.build(k); return k.done(); }, list, hides: (x, z) => list.some(l => l.cut.some(({ q, b }) => x > b[0] - 1 && x < b[2] + 1 && z > b[1] - 1 && z < b[3] + 1 && inside(q, x, z))),
    clear(x, z) { return !taken.has(Math.floor(x / 4) * 20011 + Math.floor(z / 4)) && !this.hides(x, z); },
    covers(r) { let sx = 0, sz = 0; for (const p of r) { sx += p[0]; sz += p[1]; } return this.hides(sx / r.length, sz / r.length) || mid(r).every(isFinite) && this.hides(...mid(r)); },
    update(x, z, all) { let done = 0; for (const l of list) { const d = Math.hypot(l.x - x, l.z - z) - l.r; if (!l.g && d < l.reach && (all || !done)) { show(l, all); done++; } else if (l.g && d > l.reach + 150) hide(l); if (l.g) { const c = d < shR; if (c !== l.c) { l.c = c; l.g.children.forEach(o => { o.castShadow = c && !o.material.transparent; }); } } } return done; },
  };
}
