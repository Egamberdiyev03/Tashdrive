// Shared geometry helpers: compact mesh builder, spatial hash, instancing, base64.
import * as THREE from 'three';
export const KERB = 0.13;
export const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
export const fromB64 = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const free = function () { this.array = null; }; // the graphics card keeps the only copy

export class Mesher { // position / normal / uv / colour accumulator, stored relative to an origin so far districts stay precise
  constructor(ox = 0, oz = 0) { this.ox = ox; this.oz = oz; this.count = 0; this.ni = 0; this.cap = 64; this.p = new Float32Array(192); this.n = new Int8Array(256); this.u = new Float32Array(128); this.c = new Uint8Array(256); this.ix = new Uint32Array(128); this.i = { push: (...a) => this.idx(a) }; }
  room(k) { if (this.count + k <= this.cap) return; while (this.count + k > this.cap) this.cap *= 2; const g = (a, n) => { const b = new a.constructor(n * this.cap); b.set(a); return b; }; this.p = g(this.p, 3); this.n = g(this.n, 4); this.u = g(this.u, 2); this.c = g(this.c, 4); }
  idx(a) { if (this.ni + a.length > this.ix.length) { const b = new Uint32Array(this.ix.length * 2 + a.length); b.set(this.ix); this.ix = b; } for (let i = 0; i < a.length; i++) this.ix[this.ni++] = a[i]; }
  v(x, y, z, nx, ny, nz, u, v, c) {
    this.room(1); const k = this.count++, a = k * 3, b = k * 4; this.p[a] = x - this.ox; this.p[a + 1] = y; this.p[a + 2] = z - this.oz; this.n[b] = nx * 127; this.n[b + 1] = ny * 127; this.n[b + 2] = nz * 127; this.u[k * 2] = u; this.u[k * 2 + 1] = v;
    this.c[b] = Math.min(255, c[0] * 255); this.c[b + 1] = Math.min(255, c[1] * 255); this.c[b + 2] = Math.min(255, c[2] * 255); this.c[b + 3] = 255;
  }
  quad(a, b, c, d, n, uv, col) { // a b c d counter-clockwise seen from outside
    const k = this.count; this.v(a[0], a[1], a[2], n[0], n[1], n[2], uv[0][0], uv[0][1], col); this.v(b[0], b[1], b[2], n[0], n[1], n[2], uv[1][0], uv[1][1], col); this.v(c[0], c[1], c[2], n[0], n[1], n[2], uv[2][0], uv[2][1], col); this.v(d[0], d[1], d[2], n[0], n[1], n[2], uv[3][0], uv[3][1], col);
    this.idx([k, k + 1, k + 2, k, k + 2, k + 3]);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.count, set = (k, a, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s, norm));
    set('position', this.p, 3); set('normal', this.n, 4, true); set('uv', this.u, 2); set('color', this.c, 4, true);
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.ix.subarray(0, this.ni)) : this.ix.slice(0, this.ni), 1));
    g.computeBoundingSphere(); for (const k in g.attributes) g.attributes[k].onUpload(free); return g;
  }
}

export class Grid { // spatial hash used by physics; entries tagged with T can be dropped tile by tile
  constructor(cell) { this.s = cell; this.m = new Map(); this.log = new Map(); this.tag = null; }
  add(x0, z0, x1, z1, o) {
    const s = this.s, L = this.tag && (this.log.get(this.tag) ?? this.log.set(this.tag, new Set()).get(this.tag)); if (this.tag) o.T = this.tag;
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) {
      const k = i * 100003 + j, l = this.m.get(k); l ? l.push(o) : this.m.set(k, [o]); L?.add(k);
    }
  }
  drop(tag) { const L = this.log.get(tag); if (!L) return; for (const k of L) { const l = this.m.get(k); if (!l) continue; const q = l.filter(o => o.T !== tag); q.length ? this.m.set(k, q) : this.m.delete(k); } this.log.delete(tag); }
  cell(i, j) { return this.m.get(i * 100003 + j); }
  at(x, z) { return this.m.get(Math.floor(x / this.s) * 100003 + Math.floor(z / this.s)); }
}
