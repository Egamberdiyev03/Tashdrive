// Races on three mapped routes: against bots when alone, against friends when they are in the city.
import * as THREE from 'three';
import { clean } from './crash.js';
import { tr, num, dist, onLang } from './i18n.js';
const $ = s => document.querySelector(s), D = 5, FIRST = 6, OUT = 11, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const timeText = ms => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return m + ':' + num(s - m * 60).padStart(4, '0'); };
const NAMES = ['Jasur', 'Dilnoza', 'Sardor', 'Malika', 'Bekzod'], SKILL = [1.04, .99, .95, .9, .85];

export class Race {
  /** o: scene, W, fleet, traffic, net, mates, store, car(), top(), drive(x, z, name), place(x, z, yaw), say, play(), beep(hz), ids, paints */
  constructor(o, routes) {
    Object.assign(this, o); this.on = false; this.state = 'off'; this.no = new Set(); this.pid = 1 + Math.floor(Math.random() * 1e9); this.t = 0; this.ui = 0; this.bots = []; this.moving = false;
    this.R = routes.map(r => { const P = []; for (let i = 0; i < r.p.length; i += 3) P.push([r.p[i] / 10, r.p[i + 1] / 10, r.p[i + 2] / 10]); return { ...r, P, len: (P.length - 1 - FIRST - OUT) * D }; });
    this.menu(); this.props();
  }
  /* ---------- the route ---------- */
  at(s, lat = 0) { const P = this.r.P, u = clamp(s / D, 0, P.length - 1.001), i = Math.floor(u), f = u - i, a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { x: a[0] + dx * f - dz / l * lat, z: a[1] + dz * f + dx / l * lat, dx: dx / l, dz: dz / l, hw: a[2], yaw: Math.atan2(dx, dz) }; }
  find(x, z, s, back = 3, ahead = 34) { // nearest place on the route, looked for near the last one so that side streets do not count
    const P = this.r.P, i0 = Math.max(0, Math.floor(s / D) - back), i1 = Math.min(P.length - 2, Math.floor(s / D) + ahead); let best = 1e9, q = s, lat = 0;
    for (let i = i0; i <= i1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l / l, 0, 1), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = Math.hypot(ex, ez); if (d < best) { best = d; q = (i + t) * D; lat = (ez * dx - ex * dz) / l; } }
    return { s: q, d: best, lat };
  }
  slot(k) { const p = this.at(FIRST * D - 4 - 7 * Math.floor(k / 2)); const l = Math.min(1.9, p.hw - 1.25) * (k % 2 ? 1 : -1); return { x: p.x - p.dz * l, z: p.z + p.dx * l, yaw: p.yaw, s: FIRST * D - 4 - 7 * Math.floor(k / 2), lat: l }; }
  /* ---------- menu ---------- */
  menu() {
    const box = $('#races div'); this.R.forEach((r, i) => {
      const b = document.createElement('button'), c = document.createElement('canvas'), g = c.getContext('2d'), t = document.createElement('span'); c.width = 220; c.height = 150; const X = r.P.map(p => p[0]), Z = r.P.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), k = Math.min(184 / (x1 - x0), 114 / (z1 - z0)), at = p => [110 + (p[0] - (x0 + x1) / 2) * k, 75 + (p[1] - (z0 + z1) / 2) * k];
      g.lineJoin = g.lineCap = 'round'; for (const [w, col] of [[13, '#ffffff40'], [6, '#ffd23e']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); r.P.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](...at(p))); g.stroke(); } for (const [p, col] of [[r.P[0], '#6fe07a'], [r.P.at(-1), '#fff']]) { g.fillStyle = col; g.strokeStyle = '#0b3d80'; g.lineWidth = 4; g.beginPath(); g.arc(...at(p), 10, 0, 7); g.fill(); g.stroke(); }
      const n = document.createElement('b'); n.textContent = r.a + ' – ' + r.b; r.info = document.createElement('i'); t.append(n, r.info); b.append(c, t); b.onclick = () => this.choose(i); box.append(b);
    });
    $('#race').onclick = () => this.open(); onLang(() => { if (!$('#races').hidden) this.open(); }); $('#races .shut').onclick = () => { $('#races').hidden = true; }; $('#rquit').onclick = () => { this.quit(); this.say(tr('Poygadan chiqdingiz')); }; addEventListener('keydown', e => { if (e.key === 'Escape') $('#races').hidden = true; });
  }
  open() { const l = this.net.list; this.R.forEach((r, i) => { const b = +this.store.get('best' + i, 0); r.info.textContent = b ? tr('{km}, eng yaxshi vaqtingiz {time}', { km: dist(r.len), time: timeText(b) }) : dist(r.len); }); $('#races p').textContent = l.length ? tr('Shaharda: {names}. Yo‘nalishni tanlang, ular poygaga chaqiriladi.', { names: l.map(f => f.name).join(', ') }) : tr('Yolg‘izsiz, beshta bot bilan poyga qilasiz. Do‘stingiz o‘yinga kirsa, u bilan poyga bo‘ladi.'); $('#races').hidden = false; }
  choose(i) { $('#races').hidden = true; if (this.net.list.length) this.enter(i, 1 + Math.floor(Math.random() * 2e9), 1); else this.solo(i); }
  /* ---------- starting ---------- */
  async setup(i) { // everyone drives to the start line first
    if (this.on) this.quit(); this.r = this.R[i]; this.i = i; this.on = true; this.state = 'go'; this.fin = -1; this.s = 0; this.t = 0; this.lost = 0; this.start = 0; this.res = new Map(); document.body.classList.add('race'); $('#rres').hidden = true; this.play(); const g = this.at(FIRST * D), key = this.key = Math.random();
    this.moving = true; await this.drive(g.x, g.z, this.r.a); this.moving = false; if (!this.on || this.key !== key) return false; const c = this.car(); if (Math.hypot(c.x - g.x, c.z - g.z) > 200) { this.quit(); this.say(tr('Start joyi yuklanmadi. Qayta urinib ko‘ring')); return false; }
    this.stand(); this.traffic.thin = 14; return true;
  }
  put(k) { const p = this.slot(k); this.place(p.x, p.z, p.yaw); this.s = p.s; for (const q of this.traffic.cars) if (q.on && !q.bus) { const f = this.find(q.x, q.z, FIRST * D, 9, 26); if (f.d < 9) { q.on = false; q.z = 1e5; } } }
  async solo(i) {
    if (!await this.setup(i)) return; this.solo1 = true; const ids = this.ids.filter(q => q !== 'damas' && this.fleet.m[q]), top = clamp(this.top() * .62, 21, 43);
    this.bots = NAMES.map((name, k) => { const id = ids[(k * 3 + Math.floor(Math.random() * ids.length)) % ids.length], J = this.fleet.m[id].J, q = this.slot(k); return { bot: 1, i: this.traffic.first + k, name, id, J, c: this.paints[(k * 2 + 1) % this.paints.length], mass: this.fleet.mass?.[id] ?? 1400, hw: J.W - .02, hl: (J.F - J.B) / 2, x: q.x, y: 0, z: q.z, yaw: q.yaw, s: q.s, lat: q.lat, want: q.lat, v: 0, vx: 0, vz: 0, stun: 0, on: true, rot: 0, st: 0, top: top * SKILL[k], k: SKILL[k], pull: clamp(top / 29, .75, 1.4), think: k * .03, fin: -1, H: J.H }; });
    this.traffic.racers(this.bots); this.put(5); document.body.classList.add('racing'); this.state = 'count'; this.left = 4.2;
  }
  async enter(i, id, host) { // a race with friends
    this.id = id; this.host = host; this.solo1 = false; if (!await this.setup(i)) return; this.state = 'lobby'; this.id = id; this.host = host; this.put(this.order().indexOf(this.pid)); this.lobby();
  }
  crew() { return this.net.list.filter(f => f.r && f.r[0] === this.id); }
  order() { const l = [[this.host ? 0 : 1, this.pid], ...this.crew().map(f => [f.r[2] ? 0 : 1, f.r[4]])]; return l.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[1]); }
  lobby() {
    const l = this.crew(), t = $('#rbox p'), b = $('#rbox .yes'), n = $('#rbox .no'); $('#rbox').hidden = false; n.textContent = tr('Chiqish'); n.onclick = () => this.quit();
    if (this.host) { t.textContent = l.length ? tr('Startda: siz va {names}', { names: l.map(f => f.name).join(', ') }) : this.net.list.length ? tr('Do‘stlaringizga taklif ketdi: {names}', { names: this.net.list.map(f => f.name).join(', ') }) : tr('Hozir shaharda do‘stingiz yo‘q'); b.hidden = false; b.disabled = !l.length; b.textContent = tr(l.length ? 'Boshlash' : 'Kutilmoqda'); b.onclick = () => { this.start = Math.round(performance.now()) + 6000; this.gun(this.start); }; }
    else { const h = l.find(f => f.r[2]); if (!h) { if ((this.alone = (this.alone ?? 0) + 1) > 12) { this.quit(); this.say(tr('Poyga bekor qilindi')); } return; } this.alone = 0; t.textContent = tr('Startdasiz. {name} poygani boshlashini kuting', h); b.hidden = true; if (h.r[3]) this.gun(h.r[3] + h.off - 80); }
  }
  gun(at) { $('#rbox').hidden = true; this.zero = at; document.body.classList.add('racing'); this.state = 'count'; this.left = (at - performance.now()) / 1000; this.put(this.order().indexOf(this.pid)); this.told = 9; if (this.left < -20) { this.quit(); this.say(tr('Poyga allaqachon boshlangan')); } }
  invites() { // a friend is gathering racers
    const f = this.net.list.find(q => q.r && q.r[2] && !q.r[3] && q.r[5] === 0 && !this.no.has(q.r[0])), box = $('#rbox'); if (this.on) return; if (!f || !this.R[f.r[1]]) { box.hidden = true; return; }
    if (this.shown === f.r[0] && !box.hidden) return; this.shown = f.r[0]; const [id, i] = f.r, r = this.R[i], b = $('#rbox .yes'), n = $('#rbox .no'); $('#rbox p').textContent = tr('{name} poygaga chaqiryapti: {a} – {b}, {km}', { name: f.name, a: r.a, b: r.b, km: dist(r.len) }); b.hidden = false; b.disabled = false; b.textContent = tr('Qo‘shilish'); b.onclick = () => { box.hidden = true; $('#races').hidden = true; this.enter(i, id, 0); }; n.textContent = tr('Yo‘q'); n.onclick = () => { this.no.add(id); box.hidden = true; }; box.hidden = false;
  }
  quit() { for (const b of this.bots) this.mates.untag(b); this.on = false; this.state = 'off'; this.key = 0; this.bots = []; this.traffic.racers([]); this.traffic.thin = 0; this.G.visible = this.band.visible = false; document.body.classList.remove('race', 'racing'); $('#rbox').hidden = $('#rres').hidden = $('#rcount').hidden = true; }
  /* ---------- what main.js asks ---------- */
  get hold() { return this.on && (this.state === 'count' || this.state === 'lobby' || this.state === 'go'); }
  spot() { if (!this.on || this.moving || this.state !== 'run') return null; const p = this.at(this.s + 2); return p; } // where a reset puts the car
  get pack() { return this.on && !this.solo1 ? [this.id, this.i, this.host, this.host ? this.start : 0, this.pid, this.state === 'run' || this.state === 'end' ? Math.max(1, Math.round(this.s)) : 0, this.fin < 0 ? -1 : Math.round(this.fin)] : null; }
  /* ---------- each frame ---------- */
  update(dt) {
    if ((this.ui -= dt) < 0) { this.ui = .25; if (!this.on) this.invites(); else if (this.state === 'lobby') this.lobby(); }
    if (!this.on || this.state === 'go' || this.state === 'lobby') return; const c = this.car(), cnt = $('#rcount');
    if (this.state === 'count') { this.left = this.solo1 ? this.left - dt : (this.zero - performance.now()) / 1000; const n = Math.ceil(this.left); cnt.hidden = n > 3; if (n !== this.told && n <= 3 && n > 0) { this.told = n; cnt.textContent = n; this.beep(440); } if (this.left <= 0) { this.state = 'run'; this.t = -this.left; cnt.textContent = tr('HAYDANG!'); this.beep(880); this.off = 0; } }
    else { if (this.solo1) this.t += dt; else this.t = (performance.now() - this.zero) / 1000; if (this.t > 1.2 && !cnt.hidden) cnt.hidden = true; }
    if (this.state === 'run') {
      const f = this.find(c.x, c.z, this.s); if (f.d < 45) { this.s = Math.max(this.s, f.s); this.lost = 0; } else if ((this.lost += dt) > 3) { this.lost = -9; this.say(tr('Yo‘nalishdan chiqdingiz. «Yo‘lga» tugmasi qaytaradi')); }
      if (this.s >= (this.r.P.length - 1 - OUT) * D) { this.fin = this.t * 1000; this.state = 'end'; this.beep(1040); const k = 'best' + this.i, b = +this.store.get(k, 0); this.best = !b || this.fin < b; if (this.best) this.store.set(k, Math.round(this.fin)); this.board(); }
    }
    if (this.state !== 'count') for (const b of this.bots) this.steer(b, dt); this.ribbon(c); this.drawTags();
    if ((this.hud = (this.hud ?? 0) - dt) < 0) { this.hud = .1; const l = this.table(), n = l.findIndex(q => q.me) + 1, total = this.r.len; $('#rpos').textContent = `${n}/${l.length}`; $('#rtime').textContent = timeText(this.fin >= 0 ? this.fin : this.state === 'count' ? 0 : this.t * 1000); $('#rleft').textContent = this.fin >= 0 ? tr('Marra') : dist(Math.max(0, total - (this.s - FIRST * D))); const bar = $('#rbar'); while (bar.children.length < l.length) bar.append(document.createElement('i')); while (bar.children.length > l.length) bar.lastChild.remove(); [...l].reverse().forEach((q, i) => { const e = bar.children[i]; e.style.left = clamp((q.s - FIRST * D) / total, 0, 1) * 100 + '%'; e.className = q.me ? 'me' : ''; }); if (this.state === 'end' && !$('#rres').hidden) this.board(1); }
  }
  table() { const l = [{ name: this.mates.name || tr('Siz'), me: 1, s: this.s, fin: this.fin }, ...this.bots.map(b => ({ name: b.name, s: b.s, fin: b.fin }))]; if (!this.solo1) { for (const f of this.crew()) this.res.set(f.r[4], { name: f.name, s: f.r[5], fin: f.r[6] }); for (const [k, v] of this.res) if (k !== this.pid) l.push(v); } return l.sort((a, b) => (a.fin >= 0 ? a.fin : 1e12 - a.s) - (b.fin >= 0 ? b.fin : 1e12 - b.s)); }
  board(again) {
    const l = this.table(), n = l.findIndex(q => q.me) + 1; if (!again) { $('#rres h2').textContent = n === 1 ? tr('Birinchi bo‘ldingiz!') : tr('{n}-o‘rin', { n }); $('#rres p').textContent = tr(this.best ? '{a} – {b}: {time}. Bu sizning eng yaxshi vaqtingiz' : '{a} – {b}: {time}', { a: this.r.a, b: this.r.b, time: timeText(this.fin) }); $('#rres').hidden = false; $('#rres .yes').hidden = !this.solo1; $('#rres .yes').onclick = () => this.solo(this.i); $('#rres .no').onclick = () => this.quit(); }
    const o = $('#rres ol'); o.textContent = ''; for (const q of l) { const e = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = q.name; b.textContent = q.fin >= 0 ? timeText(q.fin) : tr('yo‘lda'); if (q.me) e.className = 'me'; e.append(a, b); o.append(e); }
  }
  /* ---------- bots ---------- */
  steer(b, dt) {
    if (b.tum) { b.br = 0; if ((b.out = (b.out ?? 0) + dt) > 5) { clean(b); const p = this.at(b.s, 0); Object.assign(b, { x: p.x, z: p.z, y: 0, yaw: p.yaw, v: 3, vx: 0, vz: 0, spin: 0, stun: 0, out: 0, want: 0 }); } return; } b.out = 0;
    const f = this.find(b.x, b.z, b.s, 4, 14); b.s = f.s; b.lat = f.lat; if (f.d > 25) { const p = this.at(b.s, 0); b.x = p.x; b.z = p.z; b.yaw = p.yaw; }
    if (b.fin < 0 && b.s >= (this.r.P.length - 1 - OUT) * D) b.fin = this.t * 1000; if (b.s > (this.r.P.length - 5) * D) { b.on = false; b.z = 1e5; return; }
    if (b.stun > 0) { b.stun = Math.min(b.stun, 1.1) - dt; this.traffic.slide(b, dt); b.v = Math.hypot(b.vx, b.vz) * .6; return; }
    const here = this.at(b.s), room = Math.max(0, here.hw - 1.15), gap = this.s - b.s; let want = b.top * clamp(1 + gap / 700, .74, 1.16);
    for (let d = 5; d < b.v * b.v / 9 + 14; d += 10) { const p = this.at(b.s + d), q = this.at(b.s + d + 12), a = Math.abs(turn(q.yaw, p.yaw)); if (a > .04) want = Math.min(want, Math.sqrt(6.2 * b.k * 12 / a + 2 * 5.5 * Math.max(0, d - 6))); }
    if ((b.think -= dt) < 0) { // pick the freest line past the cars ahead
      b.think = .16; const R = 12 + b.v * 1.9, sn = here.dx, cs = here.dz, O = []; const c = this.car();
      for (const o of [{ x: c.x, z: c.z, vx: c.vx, vz: c.vz, hw: c.S.W, hl: 2.3 }, ...this.traffic.cars, ...this.bots, ...this.net.list]) { if (o === b || o.on === false) continue; const dx = o.x - b.x, dz = o.z - b.z, a = dx * sn + dz * cs; if (a < -4.5 || a > R) continue; const l = b.lat + dz * sn - dx * cs, v = (o.vx || 0) * sn + (o.vz || 0) * cs; if (Math.abs(l) < here.hw + 3) O.push([a, l, v, o.hw ?? .9, o.hl ?? 2.2]); }
      let bc = 1e9, bl = b.want, bs = 1e9; for (let i = 0; i <= 6; i++) { const l = room * (i / 3 - 1); let cost = Math.abs(l - b.lat) * .5 + Math.abs(l) * .12, sp = 1e9; for (const [a, ol, v, w, h] of O) { const near = Math.abs(ol - l) < w + b.hw + .35, now = Math.abs(ol - b.lat) < w + b.hw + .1; if (near) { const g = a - h - b.hl; if (a < 4.5) { if (!now) cost += 60; } else { cost += Math.max(0, b.v - v + 2) * 26 / (g + 3); sp = Math.min(sp, Math.max(0, v) + Math.max(0, g - 2) * .8); } } if (now && !near && a > 0 && a < h + b.hl + 1.5) cost += 8; } if (cost < bc) { bc = cost; bl = l; bs = sp; } } b.want = bl; b.cap = bs;
    }
    want = Math.min(want, b.cap ?? 1e9); const ahead = 5 + b.v * .62, p = this.at(b.s + ahead, b.want), ty = Math.atan2(p.x - b.x, p.z - b.z), dy = turn(ty, b.yaw), k = clamp(2 * Math.sin(dy) / ahead, -.2, .2), lim = 8 / Math.max(25, b.v * b.v);
    b.v += clamp(want - b.v, -8 * dt, Math.max(.35, (3.9 - b.v * .07) * b.k * b.pull) * dt); b.br = want < b.v - .8; b.yaw += clamp(k, -lim, lim) * b.v * dt; b.vx = Math.sin(b.yaw) * b.v; b.vz = Math.cos(b.yaw) * b.v; b.x += b.vx * dt; b.z += b.vz * dt; b.rot += b.v * dt / b.J.r; b.st += (clamp(k * b.J.wb, -.5, .5) - b.st) * Math.min(1, dt * 8);
    if (b.v < 1) { if ((b.jam = (b.jam ?? 0) + dt) > 6) { const o = this.traffic.cars.find(q => q.on && !q.bus && Math.hypot(q.x - b.x, q.z - b.z) < 9); if (o && Math.hypot(o.x - this.car().x, o.z - this.car().z) > 60) { o.on = false; o.z = 1e5; } b.jam = 3; } } else b.jam = 0;
  }
  drawTags() { for (const b of this.bots) this.mates.tag(b, b.on && !b.tum); }
  /* ---------- things on the road ---------- */
  props() {
    const N = this.N = 44, g = this.bg = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 4), 2)); for (let i = 0; i + 1 < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.band = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float c=fract((u.y+abs(u.x-.5)*3.2)/4.5);float a=smoothstep(0.,.06,c)*(1.-smoothstep(.42,.48,c));float e=1.-smoothstep(.42,.5,abs(u.x-.5));gl_FragColor=vec4(.10,.62,1.,(.16+a*.6)*e);}' })); this.band.isLine = true; /* keeps it out of the ambient shadow pass, which would paint it black */ this.band.frustumCulled = false; this.band.visible = false; this.band.renderOrder = 3; this.scene.add(this.band);
    this.G = new THREE.Group(); this.G.visible = false; this.scene.add(this.G);
  }
  ribbon(c) { // blue chevrons ahead of the car
    const b = this.band, near = this.fin < 0; b.visible = near; if (!near) return; const p = this.bg.attributes.position, u = this.bg.attributes.uv, s0 = Math.max(this.s, FIRST * D - 30);
    for (let i = 0; i < this.N; i++) { const s = Math.floor(s0 / 4) * 4 + 4 + i * 4, q = this.at(s); for (const e of [0, 1]) { const l = e ? .85 : -.85; p.setXYZ(i * 2 + e, q.x - q.dz * l - Math.round(c.x), .035, q.z + q.dx * l - Math.round(c.z)); u.setXY(i * 2 + e, e, s); } } b.position.set(Math.round(c.x), 0, Math.round(c.z)); p.needsUpdate = u.needsUpdate = true;
  }
  stand() { // gantries over the start and the finish
    for (const o of [...this.G.children]) { this.G.remove(o); o.traverse(q => { q.geometry?.dispose(); q.material?.map?.dispose(); q.material?.dispose(); }); }
    [['START', '#12803a', FIRST * D], ['MARRA', '#b3161b', (this.r.P.length - 1 - OUT) * D]].forEach(([t, col, s]) => {
      const p = this.at(s), w = p.hw * 2 + 1.2, h = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const g = cv.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 1024, 160); for (let i = 0; i < 64; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#111'; g.fillRect(i * 16, j * 14, 16, 14); g.fillRect(i * 16, 132 + j * 14, 16, 14); } g.fillStyle = '#fff'; g.font = '900 92px Overpass, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t + ' · TOSHKENT', 512, 86);
      const m = new THREE.CanvasTexture(cv); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; const steel = new THREE.MeshStandardMaterial({ color: '#30383c', roughness: .5, metalness: .5 }), face = new THREE.MeshStandardMaterial({ map: m, emissiveMap: m, emissive: '#fff', emissiveIntensity: .35, roughness: .6 }), add = (q, M, x, y, z) => { const o = new THREE.Mesh(q, M); o.position.set(x, y, z); o.castShadow = true; h.add(o); };
      add(new THREE.BoxGeometry(.4, 7.6, .4), steel, -(w / 2 + .5), 3.8, 0); add(new THREE.BoxGeometry(w + 1, .22, .3), steel, .1, 7.5, 0); add(new THREE.BoxGeometry(w + 1, .22, .3), steel, .1, 5.6, 0); for (const z of [-1, 1]) add(new THREE.PlaneGeometry(w + .6, 1.75).rotateY(z < 0 ? Math.PI : 0), face, .1, 6.55, z * .2); // local +z is the way the cars go, so +x lies to their left
      const cc = document.createElement('canvas'); cc.width = 256; cc.height = 32; const q = cc.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { q.fillStyle = (i + j) % 2 ? '#f2f2f2' : '#141414'; q.fillRect(i * 16, j * 16, 16, 16); } const T = new THREE.CanvasTexture(cc); T.colorSpace = THREE.SRGBColorSpace; const L = new THREE.Mesh(new THREE.PlaneGeometry(p.hw * 2, 1.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: T, roughness: .7, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); L.position.y = .02; L.receiveShadow = true; h.add(L);
      h.position.set(p.x, 0, p.z); h.rotation.y = p.yaw; this.G.add(h);
    }); this.G.visible = true;
  }
  sketch(g, car) { // the route and the bots on the round map, in its own turned frame: half a pixel to the metre
    if (!this.on) return; g.strokeStyle = '#2f9bff'; g.lineWidth = 6; g.lineJoin = g.lineCap = 'round'; g.beginPath(); const P = this.r.P, i0 = Math.max(0, Math.floor(this.s / D) - 30), i1 = Math.min(P.length - 1, i0 + 110); for (let i = i0; i <= i1; i++) g[i > i0 ? 'lineTo' : 'moveTo']((P[i][0] - car.x) * .5, (P[i][1] - car.z) * .5); g.stroke(); g.fillStyle = '#ff9d2e'; g.strokeStyle = '#0d1a22'; g.lineWidth = 2; for (const b of this.bots) if (b.on) { g.beginPath(); g.arc((b.x - car.x) * .5, (b.z - car.z) * .5, 5, 0, 7); g.fill(); g.stroke(); }
  }
}
