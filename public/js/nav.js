// The navigator: takes the quickest way through the city (route.js), leads the car along it and finds a new one when the driver leaves it.
//   state: off | find | go | back (looking again) | done | none        onchange(): called when something new is to be shown
import * as THREE from 'three';
import { fromB64 } from './mesh.js';
import { latin } from './tiles.js';
import { Streets, lay, STEP } from './route.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), N = 72, AHEAD = 3; // slices of the strip on the road, metres between them

export class Nav {
  /** o: { base, scene, who: () => the car or the walker, foot: the walker, say(event), beep(hz), ready(x, z): is the ground there, clear(x, z, r): take parked cars away } */
  constructor(o) { Object.assign(this, o); this.state = 'off'; this.name = ''; this.left = this.eta = this.s = 0; this.turn = this.next = null; this.R = null; this.t = this.lost = this.wrong = this.wait = 0; this.said = new Set(); this.strip(); }
  get on() { return this.state !== 'off'; }
  get walk() { const e = this.R?.P.at(-1), d = e && this.goal ? Math.hypot(e[0] - this.goal.x, e[1] - this.goal.z) : 0; return d > 60 ? d : 0; } // metres left on foot where no street goes up to the place
  load() { return this.loading ??= fetch(this.base + 'nav.json').then(r => { if (!r.ok) throw new Error('nav ' + r.status); return r.json(); }).then(j => (this.S = new Streets(fromB64(j.d), latin))).catch(e => { this.loading = null; throw e; }); }
  /** Lead to a place. Resolves to true when a way has been found. */
  async to(x, z, name = '') { const id = this.id = (this.id ?? 0) + 1; this.goal = { x, z }; this.name = name; this.R = null; this.turn = this.next = null; this.left = this.eta = 0; this.set('find'); try { await this.load(); } catch (e) { console.error(e); if (id === this.id) this.fail(); return false; } if (id !== this.id) return false; const r = this.seek(1e9); return r && id === this.id; }
  stop() { this.id = (this.id ?? 0) + 1; this.R = this.job = this.goal = null; this.turn = this.next = null; this.left = this.eta = 0; this.name = ''; this.band.visible = false; this.set('off'); }
  set(s) { this.state = s; this.wait = 0; this.onchange?.(); }
  fail() { this.R = this.job = null; this.band.visible = false; this.wait = 0; this.set('none'); this.say?.('none'); }
  /** Work on the search for so many milliseconds; true when there is a way. */
  seek(ms) {
    const c = this.who(); if (!this.job) { this.from = { yaw: c === this.foot || Math.hypot(c.vx, c.vz) < .5 && !this.R ? c.yaw : Math.hypot(c.vx, c.vz) > 3 ? Math.atan2(c.vx, c.vz) : c.yaw, walk: c === this.foot }; this.job = this.S.find(c.x, c.z, this.from.walk ? null : this.from.yaw, this.goal.x, this.goal.z); }
    const t = performance.now(); let r; do r = this.job.next(); while (!r.done && performance.now() - t < ms); if (!r.done) return false; this.job = null; if (!r.value) { this.fail(); return false; }
    const back = this.state === 'back'; this.R = lay(this.S, r.value, this.from.walk ? null : this.from.yaw); this.s = 0; this.lost = this.wrong = 0; this.said.clear(); this.off0 = Math.max(12, this.gap(c.x, c.z, 0, 40).d); this.lines = null; this.follow(0, true); this.set(this.left < 25 && this.off0 < 30 ? 'done' : 'go'); this.say?.(this.state === 'done' ? 'done' : back ? 'back' : 'go'); return true;
  }
  /** Nearest point of the way between two distances along it */
  gap(x, z, s0, s1) { const P = this.R.P; let d = 1e9, s = clamp(s0, 0, this.R.L), yaw = 0; for (let i = Math.max(0, Math.floor(s0 / STEP)), e = Math.min(P.length - 2, Math.ceil(s1 / STEP)); i <= e; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-6, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1), q = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (q < d) { d = q; s = (i + t) * STEP; yaw = Math.atan2(dx, dz); } } return { d, s, yaw }; }
  at(s) { const P = this.R.P, f = clamp(s / STEP, 0, Math.max(0, P.length - 1.001)), i = Math.floor(f), t = f - i, a = P[i], b = P[i + 1] ?? a, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; }
  get line() { if (!this.R) return []; const i = Math.floor(this.s / STEP); if (this.lines?.i !== i) { this.lines = this.R.P.slice(i); this.lines.i = i; } return this.lines; } // what is left of the way
  follow(dt, first) {
    const c = this.who(), R = this.R, v = Math.hypot(c.vx, c.vz), g = this.gap(c.x, c.z, first ? 0 : this.s - 25, this.s + 40 + v * 1.5); this.s = g.s; this.d = g.d; this.left = Math.max(0, R.L - this.s); const f = clamp(this.s / STEP, 0, R.T.length - 1), i = Math.floor(f); this.eta = R.T.at(-1) - R.T[i] - ((R.T[i + 1] ?? R.T[i]) - R.T[i]) * (f - i);
    if (R.turns[0]?.start && (Math.cos(g.yaw - c.yaw) > .3 && this.s > 4 || this.s > 60)) R.turns.shift(); const l = R.turns.filter(q => q.start || q.k === 'arrive' || q.i * STEP > this.s - 4), show = q => (q ? { k: q.k, d: Math.max(0, q.i * STEP - this.s), street: q.street } : null); this.turn = show(l[0]); this.next = show(l[1]); if (l[0] && !l[0].start && this.turn.d < 28 + v * 2.6 && v > 1 && !this.said.has(l[0])) { this.said.add(l[0]); this.beep?.(l[0].k === 'arrive' ? 990 : 660); }
    this.off0 = Math.max(12, Math.min(this.off0, g.d)); const far = g.d > Math.max(24, this.off0 + 14), away = v > 4 && Math.cos(Math.atan2(c.vx, c.vz) - g.yaw) < -.4 && !R.turns[0]?.start; this.lost = far ? this.lost + dt : 0; this.wrong = away ? this.wrong + dt : Math.max(0, this.wrong - dt * 2); return this.lost > 1.2 || this.wrong > 3.5 || !!R.turns[0]?.start && far && v > 6 && this.lost > .8;
  }
  update(dt) {
    if (this.state === 'off') return; this.wait += dt; this.t += dt; const c = this.who();
    if (this.job) this.seek(4); else if (this.state === 'back' && this.wait > .2 && this.S) this.seek(4);
    else if (this.state === 'go') { if (this.wait > .5 && this.follow(dt)) { this.set('back'); } else if (this.left < 22 && this.d < 25) { this.set('done'); this.say?.('done'); } }
    else if (this.state === 'done') { this.follow(dt); if (this.hold) { if (this.left > 70 || this.d > 60) this.set('back'); } else if (this.wait > 7) { this.stop(); return; } }
    else if (this.state === 'none' && this.wait > 6) { this.stop(); return; }
    if (this.t > .25) { this.t = 0; this.onchange?.(); this.sweep(); } this.ribbon(c);
  }
  sweep() { // in yards and small streets no parked car may stand on the way; looked at again when a district comes back
    const R = this.R; if (!R || !this.clear) return; const D = R.free ??= new Uint8Array(R.P.length); for (let i = 0; i < R.P.length; i++) { if (R.Y[i] < 3) continue; const p = R.P[i], on = this.ready(p[0], p[1]); if (!on) D[i] = 0; else if (!D[i]) { D[i] = 1; this.clear(p[0], p[1], 1.9); } }
  }
  /* ---------- the strip on the road ---------- */
  strip() {
    const g = this.bg = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('way', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); for (let i = 0; i + 1 < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.band = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, vertexShader: 'attribute vec3 way;varying vec3 u;void main(){u=way;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 u;void main(){float x=abs(u.x-.5),c=fract((u.y+x*2.4)/7.);float a=smoothstep(0.,.05,c)*(1.-smoothstep(.2,.26,c));float e=1.-smoothstep(.44,.5,x);vec3 k=mix(vec3(.05,.42,1.),vec3(.75,.9,1.),a*.75);gl_FragColor=vec4(k,(.62+a*.25)*e*u.z);}' }));
    this.band.isLine = true; this.band.frustumCulled = false; this.band.visible = false; this.band.renderOrder = 3; this.scene.add(this.band); // isLine keeps it out of the ambient shadow pass
  }
  ribbon(c) {
    const on = !!this.R && this.state !== 'back' && this.state !== 'find'; this.band.visible = on; if (!on) return; const p = this.bg.attributes.position, u = this.bg.attributes.way, s0 = Math.floor(this.s / AHEAD) * AHEAD, X = Math.round(c.x), Z = Math.round(c.z);
    for (let i = 0; i < N; i++) { const s = Math.min(this.R.L, s0 + i * AHEAD), q = this.at(s), fade = clamp((s - this.s - 1) / 7, 0, 1) * clamp((N - 2 - i) / 22, 0, 1); for (const e of [0, 1]) { const l = e ? 1.35 : -1.35; p.setXYZ(i * 2 + e, q.x - q.dz * l - X, .035, q.z + q.dx * l - Z); u.setXYZ(i * 2 + e, e, s, fade); } } this.band.position.set(X, 0, Z); p.needsUpdate = u.needsUpdate = true;
  }
  sketch(g, car) { // on the round map, in its turned frame: half a pixel to the metre
    if (!this.R || this.state === 'find') return; const P = this.R.P, i0 = Math.max(0, Math.floor(this.s / STEP)), i1 = Math.min(P.length - 1, i0 + 170); g.lineJoin = g.lineCap = 'round'; g.beginPath(); if (this.d > 14 && this.s < 4) g.moveTo(0, 0); else g.moveTo((P[i0][0] - car.x) * .5, (P[i0][1] - car.z) * .5); /* in a yard: from the car to where the way begins */ for (let i = i0; i <= i1; i++) g.lineTo((P[i][0] - car.x) * .5, (P[i][1] - car.z) * .5); for (const [w, c] of [[9, '#0d2a55'], [6, '#3b9dff']]) { g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
    const e = P.at(-1); if (Math.hypot(e[0] - car.x, e[1] - car.z) < 500) { g.fillStyle = '#ff5a36'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc((e[0] - car.x) * .5, (e[1] - car.z) * .5, 6, 0, 7); g.fill(); g.stroke(); }
  }
}
