// Car body from a spec: cross-sections swept along z (front = +z, y up, z=0 halfway between the axles), projected UVs into one atlas.
export const PX = 400, SZ = 2048;                       // atlas pixels per metre
export const AT = { side: [0, 0], front: [0, 768], rear: [800, 768], sw: [1600, 768], top: [0, 1536] };
export const uvSide = (z, y) => [(z + 2.56) * PX / SZ, (768 - y * PX) / SZ];
export const uvFront = (x, y) => [(x + 1) * PX / SZ, (768 + 768 - y * PX) / SZ];
export const uvRear = (x, y) => [(800 + (x + 1) * PX) / SZ, (1536 - y * PX) / SZ];
export const uvTop = (z, x) => [(z + 2.56) * PX / SZ, (1552 + Math.abs(x) * PX) / SZ];
export const SW = { paint: 0, matte: 1, gloss: 2, chrome: 3, alloy: 4, tyre: 5, glass: 6, dark: 7, steel: 8 };
export const uvSw = k => [(1600 + 56 + (SW[k] % 4) * 112) / SZ, (768 + 56 + (SW[k] / 4 | 0) * 112) / SZ];

export const uvWheel = (x, y) => [(1824 + x * 222) / SZ, (1264 - y * 222) / SZ]; // unit disc

export function curve(pts) { // monotone cubic through [x,y], any x order
  const p = [...pts].sort((a, b) => a[0] - b[0]), n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
const mix = (a, b, t) => a + (b - a) * t;

export class Mesh {
  constructor() { this.p = []; this.u = []; this.i = []; this.g = []; } // g: smoothing group
  v(p, u, g) { this.p.push(p); this.u.push(u); this.g.push(g); return this.p.length - 1; }
  grid(rows, uv, g, flip) {
    const id = rows.map((r, a) => r.map((p, b) => this.v(p, uv(p, a, b), g)));
    for (let a = 0; a + 1 < id.length; a++) for (let b = 0; b + 1 < id[0].length; b++) { const q = [id[a][b], id[a][b + 1], id[a + 1][b + 1], id[a + 1][b]]; if (flip) q.reverse(); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  }
  add(o, f = p => p, flip) { const k = this.p.length, gm = new Map(); o.p.forEach((p, i) => { let g = o.g[i]; if (!gm.has(g)) gm.set(g, Mesh.n = (Mesh.n || 1000) + 1); this.v(f(p), o.u[i], gm.get(g)); }); for (let i = 0; i < o.i.length; i += 3) flip ? this.i.push(o.i[i] + k, o.i[i + 2] + k, o.i[i + 1] + k) : this.i.push(o.i[i] + k, o.i[i + 1] + k, o.i[i + 2] + k); }
  lathe(prof, n, sw, axis = 'x', g) { // prof: [[along axis, radius]]
    const G = g ?? (Mesh.n = (Mesh.n || 1000) + 1), rows = prof.map(([a, r]) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n * Math.PI * 2; return axis === 'x' ? [a, r * Math.cos(t), r * Math.sin(t)] : [r * Math.cos(t), a, r * Math.sin(t)]; }));
    const u = uvSw(sw); this.grid(rows, () => u, G, axis !== 'x');
  }
  box(c, s, sw, rot = p => p) {
    const u = typeof sw === 'string' ? uvSw(sw) : sw;
    for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const G = Mesh.n = (Mesh.n || 1000) + 1, a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = [0, 0, 0]; p[ax] = sg * s[ax] / 2; p[a1] = i * s[a1] / 2; p[a2] = j * s[a2] / 2; const r = rot(p); return this.v([r[0] + c[0], r[1] + c[1], r[2] + c[2]], u, G); });
      sg > 0 ? this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]) : this.i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  bake() { // smooth normals over welded positions inside a smoothing group
    const n = this.p.map(() => [0, 0, 0]), key = this.p.map((p, i) => this.g[i] + ':' + p.map(v => Math.round(v * 2000)).join()), acc = new Map();
    for (let i = 0; i < this.i.length; i += 3) {
      const [a, b, c] = [this.i[i], this.i[i + 1], this.i[i + 2]].map(k => this.p[k]), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (let k = 0; k < 3; k++) { const s = key[this.i[i + k]]; const o = acc.get(s) ?? acc.set(s, [0, 0, 0]).get(s); o[0] += q[0]; o[1] += q[1]; o[2] += q[2]; }
    }
    const N = this.p.flatMap((p, i) => { const o = acc.get(key[i]) ?? [0, 1, 0], l = Math.hypot(...o) || 1; return o.map(v => v / l); });
    return { p: new Float32Array(this.p.flat()), n: new Float32Array(N), u: new Float32Array(this.u.flat()), i: new Uint16Array(this.i) };
  }
}

export function seam(S, f, y) { // where the side sheet meets the nose (f=1) or tail (f=-1) sheet at height y: [half width, z]
  const z = f > 0 ? S.F - S.dF : S.B + S.dB, yb = curve(S.sill ?? [[S.B, .3], [S.B + .5, .2], [0, .19], [S.F - .5, .2], [S.F, .24]])(z), ys = curve(S.sh)(z), p = curve(S.prof ?? PROF);
  const x = S.W * curve(S.w)(z) * p(Math.min(1, (y - yb) / (ys - yb))), q = 1 - Math.min(1, (x / S.W) ** 2), k = Math.min(1, x / S.W) ** 3.2;
  return [x, z + (f > 0 ? S.dF * q - (S.pF ?? .2) * k : -S.dB * q + (S.pB ?? .17) * k)];
}
const PROF = [[0, .93], [.18, .975], [.42, 1], [.62, .997], [.82, .985], [1, .945]];
export function body(S, lo) {
  const M = new Mesh(), W = S.W, top = curve(S.top), sh = curve(S.sh), ww = curve(S.w), we = curve(S.we), cr = curve(S.crown ?? [[-3, .035], [3, .035]]), y0 = curve(S.sill ?? [[S.B, .3], [S.B + .5, .2], [0, .19], [S.F - .5, .2], [S.F, .24]]);
  const zB = S.B + S.dB, zF = S.F - S.dF, NS = lo > 1 ? 24 : lo ? 44 : 84, zs = [];
  for (let i = 0; i <= NS; i++) { const t = i / NS, e = t - .11 * Math.sin(2 * Math.PI * t) / (2 * Math.PI) * 2.4; zs.push(mix(zB, zF, e)); }
  const prof = curve(S.prof ?? PROF);
  const NL = lo > 1 ? 6 : lo ? 12 : 22, NG = lo > 1 ? 3 : lo ? 4 : 7, NC = lo > 1 ? 2 : lo ? 4 : 8;
  // plan curvature of nose and tail applied to every point near the ends
  const bow = p => { const [x, y, z] = p, q = 1 - Math.min(1, (x / W) ** 2), a = z > 0 ? Math.max(0, 1 - (zF - z) / .75) : Math.max(0, 1 - (z - zB) / .6); const e = a * a * (3 - 2 * a), k = Math.min(1, Math.abs(x) / W) ** 3.2; return [x, y, z + (z > 0 ? S.dF * q - (S.pF ?? .2) * k : -S.dB * q + (S.pB ?? .17) * k) * e]; };
  const sec = z => {
    const w = W * ww(z), yb = y0(z), ys = sh(z), yt = top(z), c = cr(z), xe = W * we(z), ye = Math.max(ys + .004, yt - c), pts = [];
    for (let k = 0; k <= NL; k++) { const t = k / NL; const bell = Math.exp(-(((t - .52) / .3) ** 2)), arch = Math.exp(-(((Math.abs(z) - S.wb / 2) / .4) ** 2)), door = Math.exp(-((z / (S.wb * .27)) ** 4)); pts.push([w * prof(t) + (S.flare ?? .022) * arch * bell - (S.scoop ?? .02) * door * Math.exp(-(((t - .34) / .17) ** 2)), mix(yb, ys, t)]); }
    const xs = pts[NL][0], h = ye - ys, bul = S.bulge ?? .02;
    for (let k = 1; k <= NG; k++) { const t = k / NG, r = Math.min(1, h / .25); pts.push([mix(xs, xe, t) + Math.sin(Math.PI * t) * bul * (r + .3), mix(ys, ye, h < .1 ? Math.sin(t * Math.PI / 2) : t)]); }
    const crown = []; for (let k = 0; k <= NC; k++) { const x = xe * (1 - k / NC); crown.push([x, ye + (yt - ye) * (1 - (x / xe) ** 2)]); }
    return { side: pts, crown };
  };
  const secs = zs.map(z => [z, sec(z)]);
  for (const s of [1, -1]) {
    M.grid(secs.map(([z, q]) => q.side.map(([x, y]) => bow([x * s, y, z]))), p => uvSide(p[2], p[1]), 1, s < 0);
    M.grid(secs.map(([z, q]) => q.crown.map(([x, y]) => bow([x * s, y, z]))), p => uvTop(p[2], p[0]), 1, s < 0);
    for (const f of [1, -1]) { // nose and tail panels
      const [z, q] = secs[f > 0 ? NS : 0], v = curve(f > 0 ? S.noseV : S.tailV), rows = [], y1 = q.crown[0][1], yb = q.side[0][1], NX = NC;
      const bulge = (x, y, xs) => f * v((y - yb) / (y1 - yb)) * (1 - Math.abs(x / xs) ** 5);
      for (const [xs, y] of q.side) rows.push(Array.from({ length: NX + 1 }, (_, i) => { const x = xs * (1 - i / NX); return bow([x * s, y, z]).map((c, k) => k === 2 ? c + bulge(x, y, xs) : c); }));
      rows.pop(); rows.push(q.crown.map(([x, y]) => bow([x * s, y, z])));
      M.grid(rows, p => (f > 0 ? uvFront(p[0], p[1]) : uvRear(-p[0], p[1])), 1, (s * f) > 0);
    }
    // underside, wheel housings and arch lips
    const u = uvSw('matte');
    M.grid(secs.map(([z, q]) => [bow([q.side[0][0] * s, q.side[0][1], z]), [0, q.side[0][1], z]]), () => u, 2, s > 0);
    for (const zw of [S.wb / 2, -S.wb / 2]) {
      const R = S.r + S.arch, n = lo > 1 ? 7 : lo ? 14 : 26, x = W * ww(zw), G = Mesh.n = (Mesh.n || 1000) + 1, lip = [], liner = [], a0 = -.22, a1 = Math.PI + .22;
      const xAt = (zz, y) => { const q = sec(zz).side; for (let k = 1; k <= NL; k++) if (q[k][1] >= y) return mix(q[k - 1][0], q[k][0], (y - q[k - 1][1]) / (q[k][1] - q[k - 1][1])); return q[NL][0]; };
      for (let k = 0; k <= n; k++) { const a = mix(a0, a1, k / n), c = Math.cos(a), t = Math.sin(a), at = r => { const y = Math.max(S.r + t * r, y0(zw) + .005), zz = zw + c * r; return [y, zz]; }; const [yo, zo] = at(R + .035), [yi, zi] = at(R - .012), xo = xAt(zo, yo), xi = xAt(zi, yi); lip.push([[(xo + .001) * s, yo, zo], [(xo + .009) * s, mix(yo, yi, .4), mix(zo, zi, .4)], [(xi + .007) * s, yi, zi], [(xi - .05) * s, yi, zi]]); liner.push([[(xi - .03) * s, yi, zi], [(x - .34) * s, yi, zi]]); }
      if (!(lo > 1)) M.grid(lip, () => uvSw(S.lip ?? 'paint'), G, s < 0); M.grid(liner, () => uvSw('dark'), G + 5000, s < 0); if (!(lo > 1)) M.grid(liner, () => uvSw('dark'), G + 6000, s > 0);
      const f = Mesh.n = Mesh.n + 1, back = liner.map(l => [l[1], [l[1][0], S.r, zw]]); M.grid(back, () => uvSw('dark'), f, s < 0); if (!(lo > 1)) M.grid(back, () => uvSw('dark'), f + 7000, s > 0);
    }
    // door mirror
    const [mz, my] = S.mirror, mx = sec(mz).side[NL][0] + .1, G = Mesh.n = (Mesh.n || 1000) + 1, mr = [], MA = lo > 1 ? 3 : lo ? 5 : 8, MB = lo > 1 ? 4 : lo ? 8 : 14;
    for (let a = 0; a <= MA; a++) mr.push(Array.from({ length: MB + 1 }, (_, b) => { const t = a / MA * Math.PI, f = b / MB * Math.PI * 2, e = v => Math.sign(v) * Math.abs(v) ** .7; return [s * (mx + .02 + e(Math.sin(t) * Math.cos(f)) * .115), my + e(Math.sin(t) * Math.sin(f)) * .07, mz + Math.cos(t) * (Math.cos(t) > 0 ? .085 : .035)]; }));
    M.grid(mr, (p, a) => uvSw(a > MA - 2 ? 'chrome' : S.mir ?? 'paint'), G, s > 0);
    M.box([s * (mx - .1), my - .05, mz], [.14, .025, .05], 'gloss');
  }
  S.extra?.(M, { sec, top, bow });
  if (lo > 1) for (const s of [1, -1]) for (const z of [S.wb / 2, -S.wb / 2]) { // wheels baked into the distant model
    const w = new Mesh(), { r, rim, tw = .215 } = S.wheel, h = tw / 2; w.lathe([[-h, rim], [-h, r], [h, r], [h, rim + .01]], 12, 'tyre'); { const q = h, f = [[.001, .7], [.5, .74], [1, 1]]; w.grid(f.map(([k, x]) => Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI * 2; return [q * x - .03 * (k === .001), k * rim * Math.cos(t), k * rim * Math.sin(t)]; })), p => uvWheel(-p[2] / rim * .97, p[1] / rim * .97), Mesh.n = Mesh.n + 1, true); w.lathe([[h * .5, rim * .9], [h * .5, .001]], 10, 'dark'); }
    const hz = s > 0 ? p => [W - h - .03 + p[0], r + p[1], z + p[2]] : p => [-(W - h - .03 + p[0]), r + p[1], z + p[2]]; M.add(w, hz, s < 0);
  }
  return M.bake();
}

export function wheel(S, lo) { // outer face towards +x, centred on the hub
  const M = new Mesh(), { r, rim: R, tw = .215 } = S.wheel, h = tw / 2, n = lo ? 18 : 36, st = S.wheel;
  M.lathe([[-h * .8, R], [-h, R + (r - R) * .35], [-h * .97, r - .02], [-h * .8, r - .004], [h * .8, r - .004], [h * .97, r - .02], [h, R + (r - R) * .35], [h * .84, R + .004]].map(([a, q]) => [a, q]), n, 'tyre');
  if (!lo) for (const x of [-.045, 0, .045]) M.lathe([[x - .004, r - .0035], [x - .003, r + .0005], [x + .003, r + .0005], [x + .004, r - .0035]], n, 'dark');
  M.lathe([[h * .84, R + .006], [h * .9, R - .004], [h * .84, R - .016], [h * .4, R - .03], [-h * .8, R - .035]], n, st.lipSw ?? 'alloy');
  M.lathe([[-.02, 0.001], [-.02, R * .66]].reverse(), lo ? 12 : 28, 'steel'); M.lathe([[-.06, .001], [-.06, R - .03]].reverse(), lo ? 12 : 24, 'dark');
  M.box([.0, R * .5, -R * .3], [.05, .1, .13], 'dark');
  M.lathe([[h * .62, R * .2], [h * .72, R * .16], [h * .74, .001]], 20, st.sw ?? 'alloy');
  // the painted wheel face; its openings are cut away by the aux map, so the brake and the dark barrel show through
  const G = Mesh.n + 1, d = st.dish ?? [[.001, .74], [.16, .74], [.24, .66], [.6, .70], [.9, .82], [1, .86]], nn = lo ? 18 : 40; Mesh.n += 2;
  for (const [k, off, sc] of lo ? [[0, 0, 1]] : [[1, -.022, .97], [0, 0, 1]]) M.grid(d.map(([q, x]) => Array.from({ length: nn + 1 }, (_, i) => { const t = i / nn * Math.PI * 2; return [h * x + off, q * (R - .004) * Math.cos(t) * sc, q * (R - .004) * Math.sin(t) * sc]; })), p => uvWheel(-p[2] / (R - .004) * .985, p[1] / (R - .004) * .985), G + k, true);
  return M.bake();
}
