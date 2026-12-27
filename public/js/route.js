// The street graph of the whole city and the quickest way through it. nav.json comes from data/nav.py. World metres: x east, z south.
import { inflateSync } from 'three/addons/libs/fflate.module.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), bend = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const PACE = [15, 12, 10.5, 7.5, 4.5, 3], TOP = 15, G = 250; // metres a second on each class of street, lights and traffic counted in; side of the search grid

export class Streets {
  /** b: the packed file, latin: spelling of the names */
  constructor(b, latin = s => s) {
    b = inflateSync(b); const V = new DataView(b.buffer, b.byteOffset), nl = V.getUint32(0, true), E = this.E = V.getUint32(4, true), N = this.N = V.getUint32(8, true); this.names = JSON.parse(new TextDecoder().decode(b.subarray(12, 12 + nl))).map(latin); let p = 12 + nl;
    const u = () => { let r = 0, s = 0, c; do { c = b[p++]; r |= (c & 127) << s; s += 7; } while (c > 127); return r; }, z = () => { const v = u(); return v & 1 ? -((v + 1) >> 1) : v >> 1; };
    this.a = new Int32Array(E); this.b = new Int32Array(E); this.c = new Uint8Array(E); this.ow = new Uint8Array(E); this.w = new Float32Array(E); this.n = new Uint16Array(E); this.L = new Float32Array(E); this.at = new Uint32Array(E + 1); this.h = [new Float32Array(E), new Float32Array(E)]; // h: heading at the first and the last point
    const X = [], Z = []; let last = 0, x = 0, y = 0; const cell = this.cell = new Map();
    for (let e = 0; e < E; e++) {
      this.a[e] = last += z(); this.b[e] = last += z(); const f = u(); this.c[e] = f & 7; this.ow[e] = f >> 3 & 1; this.w[e] = u() / 10; this.n[e] = u(); const k = u(); this.at[e] = X.length; let L = 0, seen = null;
      for (let i = 0; i < k; i++) { const x0 = x, y0 = y; x += z(); y += z(); X.push(x / 2); Z.push(-y / 2); if (!i) continue; const l = Math.hypot(x - x0, y - y0) / 2; L += l; for (let s = 0, m = Math.ceil(l / 100) || 1; s <= m; s++) { const q = Math.floor((x0 + (x - x0) * s / m) / 2 / G) * 4096 + Math.floor(-(y0 + (y - y0) * s / m) / 2 / G); if (q !== seen) { seen = q; const c = cell.get(q); if (!c) cell.set(q, [e]); else if (c.at(-1) !== e) c.push(e); } } }
      this.L[e] = L;
    }
    this.at[E] = X.length; this.X = Float32Array.from(X); this.Z = Float32Array.from(Z); const n = this.first = new Uint32Array(N + 1), go = (s) => [s & 1 ? this.b[s >> 1] : this.a[s >> 1], s & 1 ? this.a[s >> 1] : this.b[s >> 1]]; this.ends = go; // a directed street: number × 2, + 1 when driven from its last point to its first
    for (let s = 0; s < E * 2; s++) if (!(s & 1 && this.ow[s >> 1])) n[go(s)[0] + 1]++; for (let i = 0; i < N; i++) n[i + 1] += n[i]; const w = n.slice(); this.out = new Uint32Array(n[N]); for (let s = 0; s < E * 2; s++) if (!(s & 1 && this.ow[s >> 1])) this.out[w[go(s)[0]]++] = s;
    for (let e = 0; e < E; e++) { const i = this.at[e], j = this.at[e + 1] - 1, dir = (p, d) => { let q = p + d; while (q > i && q < j && Math.hypot(this.X[q] - this.X[p], this.Z[q] - this.Z[p]) < 9) q += d; return Math.atan2((this.X[q] - this.X[p]) * d, (this.Z[q] - this.Z[p]) * d); }; this.h[0][e] = dir(i, 1); this.h[1][e] = dir(j, -1); }
  }
  head(s, end) { const e = s >> 1; return s & 1 ? this.h[end ? 0 : 1][e] + Math.PI : this.h[end ? 1 : 0][e]; } // heading at the start or the end of a directed street
  /** The streets within reach of a point: [{e, d, s (metres from the first point), yaw}], the nearest first */
  near(x, z, R = 60, most = 6) {
    const o = [], did = new Set(), X = this.X, Z = this.Z, cx = Math.floor(x / G), cz = Math.floor(z / G), r = Math.ceil(R / G);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const e of this.cell.get((cx + i) * 4096 + cz + j) ?? []) {
      if (did.has(e)) continue; did.add(e); let best = R, m = null, run = 0; for (let k = this.at[e]; k + 1 < this.at[e + 1]; k++) { const dx = X[k + 1] - X[k], dz = Z[k + 1] - Z[k], l = Math.hypot(dx, dz) || 1e-6, t = clamp(((x - X[k]) * dx + (z - Z[k]) * dz) / (l * l), 0, 1), d = Math.hypot(X[k] + dx * t - x, Z[k] + dz * t - z); if (d < best) { best = d; m = { e, d, s: run + t * l, yaw: Math.atan2(dx, dz), x: X[k] + dx * t, z: Z[k] + dz * t }; } run += l; } if (m) o.push(m);
    }
    return o.sort((p, q) => p.d - q.d).slice(0, most);
  }
  reach(x, z, most) { for (const R of [40, 150, 600, 2500]) { const l = this.near(x, z, R, most); if (l.length) return l.filter(q => q.d < l[0].d + 35); } return []; }
  cost(s, t) { // seconds lost between two directed streets
    if (s >> 1 === t >> 1 && s !== t) return this.first[this.ends(s)[1] + 1] - this.first[this.ends(s)[1]] > 1 ? 45 : 14; // turning round in the street
    const a = bend(this.head(s, true), this.head(t, false)), m = Math.abs(a), big = Math.min(this.c[s >> 1], this.c[t >> 1]) < 2 ? 1.6 : 1; return m < .45 ? 0 : (m > 2.6 ? 14 : a > 0 ? 7 : 3) * big; // +a turns to the left
  }
  /** Generator: yields now and then so a frame is never held up; returns [{s: directed street, from, to}] or null.  yaw: which way the car points, null on foot */
  *find(x, z, yaw, tx, tz) {
    const E2 = this.E * 2, g = new Float32Array(E2).fill(1e9), back = new Int32Array(E2).fill(-1), shut = new Uint8Array(E2), A = this.reach(x, z, 8), B = this.reach(tx, tz, 6), goal = new Map(); if (!A.length || !B.length) return null;
    const both = q => (this.ow[q.e] ? [q.e * 2] : [q.e * 2, q.e * 2 + 1]), along = (s, q) => (s & 1 ? this.L[q.e] - q.s : q.s), v = s => PACE[this.c[s >> 1]], d0 = B[0].d;
    for (const q of B) for (const s of both(q)) { const side = Math.sin((s & 1 ? q.yaw + Math.PI : q.yaw) - Math.atan2(tx - q.x, tz - q.z)); goal.set(s, { at: along(s, q), more: (q.d - d0) * 2 + (q.d > 3 && side < 0 ? (this.w[q.e] > 11 ? 60 : this.w[q.e] > 6 ? 25 : 2) : 0) }); } // better to stop with the place on the right
    const H = [], K = []; let n = 0; const push = (k, s) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; H[i] = H[p]; i = p; } K[i] = k; H[i] = s; }, pop = () => { const r = H[0], k = K[--n], s = H[n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; H[i] = H[c]; i = c; } K[i] = k; H[i] = s; return r; };
    const togo = s => { const e = s >> 1, i = s & 1 ? this.at[e] : this.at[e + 1] - 1; return Math.max(0, Math.hypot(this.X[i] - tx, this.Z[i] - tz) - d0 - 40) / TOP; }, start = new Map(); let best = 1e9, end = null; const done = (s, c) => { if (c < best) { best = c; end = s; } };
    for (const q of A) for (const s of both(q)) { const at = along(s, q), h = s & 1 ? q.yaw + Math.PI : q.yaw, off = yaw === null ? 0 : (1 - Math.cos(h - yaw)) * 13, c = q.d * .35 + off, o = goal.get(s); if (o && o.at >= at - 2) done([s, at, o.at, true], c + (o.at - at) / v(s) + o.more); const k = c + (this.L[q.e] - at) / v(s); if (k < g[s]) { g[s] = k; start.set(s, at); push(k + togo(s), s); } }
    let count = 0;
    while (n) {
      if (K[0] >= best) break; const s = pop(); if (shut[s]) continue; shut[s] = 1; if (++count % 1500 === 0) yield count; const nd = this.ends(s)[1];
      for (let i = this.first[nd]; i < this.first[nd + 1]; i++) { const t = this.out[i]; if (shut[t]) continue; const c = g[s] + this.cost(s, t), o = goal.get(t); if (o) done([t, 0, o.at, false, s], c + o.at / v(t) + o.more); const k = c + this.L[t >> 1] / v(t); if (k < g[t]) { g[t] = k; back[t] = s; start.delete(t); push(k + togo(t), t); } }
    }
    if (!end) return null; const R = [{ s: end[0], from: end[1], to: end[2] }]; let s = end[3] ? -1 : end[4]; while (s >= 0) { R.push({ s, from: start.get(s) ?? 0, to: this.L[s >> 1] }); if (start.has(s)) break; s = back[s]; } this.count = count; return R.reverse();
  }
  /** Points of a directed street from one distance to another */
  cut(s, from, to) { const e = s >> 1, i = this.at[e], j = this.at[e + 1] - 1, o = []; let run = 0, p = s & 1 ? j : i; const d = s & 1 ? -1 : 1, end = s & 1 ? i : j, X = this.X, Z = this.Z; if (from <= .01) o.push([X[p], Z[p]]); while (p !== end) { const q = p + d, l = Math.hypot(X[q] - X[p], Z[q] - Z[p]) || 1e-6; for (const w of [from, to]) if (w > run + .01 && w < run + l - .01) o.push([X[p] + (X[q] - X[p]) * (w - run) / l, Z[p] + (Z[q] - Z[p]) * (w - run) / l]); run += l; p = q; if (run > from + .01 && run <= to + .02) o.push([X[p], Z[p]]); if (run >= to) break; } return o; }
}

export const STEP = 3;
/** The way as the car drives it: a smooth line on the right-hand side, how long each part takes, and the turns. */
export function lay(S, R, yaw = null) {
  const P = [], T = [], Y = [], turns = []; let t = 0;
  const parts = R.map((r, i) => { // offset to the lane, ends drawn back where the way bends, so the corner comes out round
    const e = r.s >> 1, w = S.w[e], off = S.ow[e] ? 0 : w < 6.5 ? Math.max(0, w - 3.6) / 2 : w / 4, L = r.to - r.from, cut = k => { const o = R[k]; if (!o) return 0; const [p, q] = k < i ? [o.s, r.s] : [r.s, o.s], a = Math.abs(bend(S.head(p, true), S.head(q, false))); return a < .5 ? 0 : Math.min(S.w[o.s >> 1] / 2 + 3, L * .4); }; let l = S.cut(r.s, r.from + cut(i - 1), r.to - cut(i + 1));
    if (l.length > 1 && off) l = l.map((p, k) => { const a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / d * off, p[1] + (b[0] - a[0]) / d * off]; }); return { l, r, v: PACE[S.c[e]], c: S.c[e] };
  });
  let last = null, left = 0; const ends = []; // every STEP metres
  for (const { l, v, c } of parts) { for (const p of l) { if (!last) { P.push(p); T.push(0); last = p; left = STEP; continue; } let d = Math.hypot(p[0] - last[0], p[1] - last[1]); while (d >= left && d > 0) { const k = left / d; last = [last[0] + (p[0] - last[0]) * k, last[1] + (p[1] - last[1]) * k]; t += STEP / v; P.push(last); T.push(t); d -= left; left = STEP; } left -= d; last = p; } ends.push(P.length - 1); while (Y.length < P.length) Y.push(c); }
  if (last && Math.hypot(last[0] - P.at(-1)[0], last[1] - P.at(-1)[1]) > .3) { P.push(last); T.push(t += STEP / 7); }
  if (P.length < 2) { const q = R[0], h = S.head(q.s, false), p = P[0] ?? S.cut(q.s, 0, q.to)[0]; P.splice(0, 9, p, [p[0] + Math.sin(h) * .5, p[1] + Math.cos(h) * .5]); T.splice(0, 9, 0, .1); } // already there: still a line, if a short one
  const O = P.map((p, i) => { let x = 0, z = 0, n = 0; const m = Math.min(3, i, P.length - 1 - i); for (let k = -m; k <= m; k++) { x += P[i + k][0]; z += P[i + k][1]; n++; } return [x / n, z / n]; });
  const dir = i => { const a = O[clamp(i - 2, 0, O.length - 1)], b = O[clamp(i + 2, 0, O.length - 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); }, name = i => { for (let k = i, d = 0; k < R.length && d < 160; k++) { const n = S.names[S.n[R[k].s >> 1]]; if (n) return n; d += R[k].to - R[k].from; } return ''; };
  // junctions that lie close together make one turn: across a street in two halves, into a slip road, right round
  for (let i = 0; i + 1 < R.length; i++) {
    let j = i; while (j + 2 < R.length && R[j + 1].to - R[j + 1].from < 32) j++; const q0 = ends[i], q1 = ends[j], a0 = Math.max(0, q0 - 6), a1 = Math.min(O.length - 1, q1 + 6); let a = 0; for (let k = a0; k < a1; k++) a += bend(dir(k), dir(k + 1));
    const e = R[i].s >> 1, f = R[j + 1].s >> 1; let rival = false; for (let k = i; k <= j; k++) { const nd = S.ends(R[k].s)[1], h = S.head(R[k].s, true); for (let o = S.first[nd]; o < S.first[nd + 1]; o++) { const u = S.out[o]; if (u === R[k + 1].s || u >> 1 === R[k].s >> 1) continue; const m = Math.abs(bend(h, S.head(u, false))); if (S.c[u >> 1] <= S.c[f] + 1 && m < Math.abs(a) + .2 && m < .7) rival = true; } }
    const m = Math.abs(a), same = S.n[e] === S.n[f] && S.c[e] === S.c[f], flip = R.slice(i, j + 1).some((r, k) => r.s >> 1 === R[i + k + 1].s >> 1); let k = null; if (flip || m > 2.55) k = 'uturn'; else if (m > .95) k = a > 0 ? 'left' : 'right'; else if (m > .42 && (rival || !same)) k = a > 0 ? 'sleft' : 'sright'; else if (m > .16 && rival) k = a > 0 ? 'sleft' : 'sright';
    if (k) turns.push({ k, i: Math.round((q0 + q1) / 2), street: name(j + 1) }); i = j;
  }
  if (yaw !== null && O.length > 3 && Math.cos(dir(2) - yaw) < -.3) turns.unshift({ k: 'uturn', i: 0, street: name(0), start: true });
  turns.push({ k: 'arrive', i: O.length - 1, street: name(R.length - 1) }); return { P: O, T, Y, turns, L: (O.length - 1) * STEP };
}
