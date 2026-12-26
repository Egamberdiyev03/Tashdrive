// Driving together: everyone who has the game open shares a room. Each page sends its own car about 15 times a second and
// draws the others from what arrives. Nothing received is trusted: numbers are range-checked, names are plain text.
import * as THREE from 'three';
import { CARS } from './car.js';
import { Room, newRoom, roomCode } from './room.js';
import { tr } from './i18n.js';
import { People } from './people.js';

const LIM = 3e4, NEAR = 200, FAR = 270, MAX = 8, fin = (v, m) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m;
const clean = s => (typeof s === 'string' ? s.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 14) : '');
const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;

const BURNT = [.012, .011, .01];
export class Net {
  /** hooks: joined(f), left(f), changed() */
  constructor(paints, hooks) { this.P = paints.map(c => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; }); this.h = hooks; this.f = new Map(); this.list = []; this.state = 'wait'; this.id = ''; this.t = 0; this.idle = 0; this.last = ''; this.lead = null; }
  async start() {
    let room = null; this.pub = !window.claude; // outside Claude: a room of our own, joined by link
    if (this.pub) { const code = roomCode(); if (code) room = new Room(code); else { this.state = 'solo'; this.h.changed(); return; } }
    else try { room = await window.claude.use?.('room'); } catch {}
    if (!room) { this.state = 'off'; this.h.changed(); return; }
    this.room = room; const dead = () => { this.state = 'off'; for (const p of [...this.f.keys()]) this.drop(p); this.h.changed(); };
    room.onPeers(c => { for (const p of c.left) this.drop(p.peer); for (const p of c.joined) this.hear(p); for (const p of c.updated) this.hear(p); }, dead);
    room.onConnection(ok => { this.state = ok ? 'on' : 'wait'; if (ok) this.last = ''; this.h.changed(); }, dead);
  }
  /** Outside Claude: make a room if there is none yet, so that its link can be sent to a friend. */
  async invite() { if (this.pub && !roomCode()) { newRoom(); this.state = 'wait'; await this.start(); } }
  drop(id) { const f = this.f.get(id); if (!f) return; this.f.delete(id); this.sync(); this.h.left(f); }
  sync() { this.list = [...this.f.values()]; this.list.forEach((f, i) => { f.slot = i; }); this.h.changed(); }
  hear(p) {
    if (p.sameTab) { this.id = p.peer; return; } if (p.kind !== 'viewer') return;
    const d = p.presence, c = d?.c; if (!Array.isArray(c) || c.length < 7 || !fin(c[0], LIM) || !fin(c[1], LIM) || !fin(c[2], 1e4) || !fin(c[3], 120) || !fin(c[4], 120) || !fin(c[5], 9) || !fin(c[6], 1) || !fin(d.t, 1e13) || !Object.hasOwn(CARS, d.m)) return;
    const now = performance.now(); let f = this.f.get(p.peer), fresh = false;
    if (!f) { if (this.f.size >= MAX) return; f = { peer: p.peer, x: c[0], z: c[1], y: 0, yaw: c[2], vx: 0, vz: 0, v: 0, rot: 0, st: 0, br: 0, on: true, friend: true, off: 1e18, T: -1 }; fresh = true; }
    if (d.t === f.T) return; const lag = now - d.t; f.off = d.t < f.T ? lag : Math.min(f.off + .3, lag); f.T = d.t; f.at = d.t + f.off - 100; // steadiest arrival so far sets the clock difference; a tenth of a second is the usual way across
    f.s = c; f.fl = d.f | 0; f.name = clean(d.n) || tr('Do‘st'); f.mine = !!p.isMe; f.paint = Math.min(this.P.length - 1, Math.max(0, d.p | 0)); f.c = this.P[f.paint]; f.day = typeof d.d === 'string' ? d.d : ''; f.clock = fin(d.k, 1e9) ? d.k : null; f.q = Array.isArray(d.q) && d.q.length <= 300 && d.q.every(v => fin(v, 1e5)) ? d.q : null;
    if (f.id !== d.m) { const S = CARS[f.id = d.m]; f.S = S; f.J = { W: S.W, F: S.F - S.a + S.wb / 2, B: -S.B - S.a + S.wb / 2, r: S.R, wb: S.wb, H: S.H }; f.F0 = S.F; f.hw = S.W - .02; f.hl = (S.F + S.B) / 2; f.mass = S.m; f.H = S.H; }
    { const w = d.w; if (Array.isArray(w) && w.length === 5 && fin(w[0], LIM) && fin(w[1], LIM) && fin(w[2], 1e4) && fin(w[3], 12) && fin(w[4], 5) && Math.hypot(w[0] - c[0], w[1] - c[1]) < 2e3) f.wt = w; else f.wt = null; } // out of the car and walking
    { const h = d.h; if (Array.isArray(h) && h.length === 6 && h.every(v => Number.isInteger(v) && v >= 0 && v <= 100)) { f.harm = h[0] / 100; f.dead = !!(h[1] & 1); f.dent = h[2] + h[3] + h[4] + h[5] ? h.slice(2).map(v => Math.min(1, v / 9)) : null; f.told = true; } else if (f.told) { f.harm = 0; f.dead = f.told = false; f.dent = null; } if (f.dead) f.c = BURNT; } // how badly their car is damaged
    { const r = d.r; f.r = Array.isArray(r) && r.length === 7 && r.every(Number.isInteger) && r[0] > 0 && r[1] >= 0 && r[1] < 20 && r[3] >= 0 && r[3] < 1e13 && r[5] >= 0 && r[5] < 1e5 && r[6] >= -1 && r[6] < 1e8 ? r : null; } // racing: [race, route, host, start on the host's clock, who, metres driven, finish in ms or -1]
    if (fresh) { f.was = f.dead; this.f.set(p.peer, f); this.sync(); this.h.joined(f); }
  }
  /** Move the friends' cars, pick whose traffic is shown. Returns the clock to follow, or null. */
  update(dt, car, W) {
    const now = performance.now(); let lead = null;
    for (const f of this.list) {
      const age = Math.max(0, (now - f.at) / 1000), live = age < 1.2, a = Math.min(age, .6), [x, z, yaw, vx, vz, r, st] = f.s, h = r * a / 2, cs = Math.cos(h), sn = Math.sin(h), tx = x + (vx * cs + vz * sn) * a, tz = z + (vz * cs - vx * sn) * a, ty = yaw + r * a;
      f.vx = live ? vx : 0; f.vz = live ? vz : 0; f.x += f.vx * dt; f.z += f.vz * dt; if (Math.hypot(tx - f.x, tz - f.z) > 12) { f.x = tx; f.z = tz; f.yaw = ty; }
      const k = 1 - Math.exp(-dt * 9); f.x += (tx - f.x) * k; f.z += (tz - f.z) * k; f.yaw += (live ? r * dt : 0) + turn(ty, f.yaw) * k; f.st += (st - f.st) * k;
      f.v = f.vx * Math.sin(f.yaw) + f.vz * Math.cos(f.yaw); f.rot += f.v * dt / f.J.r; f.br = f.fl & 1; f.lights = !!(f.fl & 2); f.high = !!(f.fl & 16); f.sig = f.fl >> 5 & 3; // bits 32 left, 64 right
      f.playing = !!(f.fl & 8); f.dist = Math.hypot(f.x - car.x, f.z - car.z); f.y += ((f.dist < 400 ? W.height(f.x, f.z) : 0) - f.y) * Math.min(1, dt * 14);
      if (f.wt) { // the friend on foot: [x, z, heading, speed, which person]
        const g = f.wt, u = live ? g[3] * a : 0, wx = g[0] + Math.sin(g[2]) * u, wz = g[1] + Math.cos(g[2]) * u, w = f.w ??= { x: wx, z: wz, y: 0, yaw: g[2], ph: 0, me: 1, tint: [1, 1, 1] }; if (Math.hypot(wx - w.x, wz - w.z) > 8) { w.x = wx; w.z = wz; } w.k = Math.max(0, g[4] | 0); w.x += (wx - w.x) * k; w.z += (wz - w.z) * k; w.yaw += turn(g[2], w.yaw) * k; w.y = W.height(w.x, w.z); const v = live ? g[3] : 0, kind = v < .25 ? 'idle' : v < 3 ? 'walk' : 'run'; w.ph += kind === 'idle' ? dt / 7 : v * dt / (kind === 'walk' ? 1.42 : 2.6); w.rows = People.rows(kind, w.ph); w.dist = Math.hypot(w.x - car.x, w.z - car.z);
      } else f.w = null;
      if (live && f.q && f.clock !== null && f.peer < this.id && f.dist < (this.lead === f.peer ? FAR : NEAR) && (!lead || f.peer < lead.peer)) lead = f;
    }
    this.lead = lead?.peer ?? null; this.leader = lead; return lead ? lead.clock + (now - lead.at) / 1000 : null;
  }
  /** me: {car, model, paint, brake, lights, high, sig, horn, playing, name, day, clock, traffic} */
  send(dt, me) {
    if (!this.room || this.state === 'off') return; this.t += dt; this.idle += dt; if (this.t < 1 / 15) return; this.t = 0;
    const { car } = me, S = car.S, o = S.a - S.wb / 2, sn = Math.sin(car.yaw), cs = Math.cos(car.yaw), still = Math.hypot(car.vx, car.vz) < .05;
    const p = { c: [r2(car.x + sn * o), r2(car.z + cs * o), r3(car.yaw % (Math.PI * 2)), still ? 0 : r2(car.vx + car.r * cs * o), still ? 0 : r2(car.vz - car.r * sn * o), still ? 0 : r3(car.r), r3(car.steer)], m: me.model, p: me.paint, f: (me.brake ? 1 : 0) | (me.lights ? 2 : 0) | (me.high ? 16 : 0) | me.sig << 5 | (me.horn ? 4 : 0) | (me.playing ? 8 : 0), n: me.name, d: me.day, h: me.harm, r: me.race, w: me.walk ? [r2(me.walk.x), r2(me.walk.z), r3(me.walk.yaw % (Math.PI * 2)), r2(me.walk.v), me.walk.k] : null };
    const need = this.list.some(f => f.peer > this.id && f.dist < FAR + 20); // someone near may be showing our traffic
    const key = JSON.stringify(p); if (!need && key === this.last && this.idle < 2) return; this.last = key; this.idle = 0;
    this.room.presence({ ...p, t: Math.round(performance.now()), k: r2(me.clock), q: need ? me.traffic(p.c[0], p.c[1]) : null }).catch(() => {});
  }
}
