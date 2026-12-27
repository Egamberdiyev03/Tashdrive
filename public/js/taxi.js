// Taxi work: somebody waits at a kerb, gets in, names a place, the navigator leads there and the driver is paid.
//   state: off | find | pick | board | ride | leave | paid        onchange(): called when something new is to be shown
import * as THREE from 'three';
import { People, free, squeeze } from './people.js';
import { tr } from './i18n.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), R = a => a[Math.random() * a.length | 0], round = v => Math.round(v / 500) * 500;
const NAMES = [['Jasur', 'Sardor', 'Bekzod', 'Otabek', 'Aziz', 'Rustam', 'Timur', 'Sherzod'], ['Malika', 'Dilnoza', 'Nigora', 'Kamola', 'Zilola', 'Sevara', 'Madina', 'Gulnora']], TINT = [[1, 1, 1], [.7, .74, .8], [.95, .84, .72], [.62, .72, .66]];

export class Taxi {
  /** o: { scene, W, nav, people, spots: places.json, body: group of the car, store, car(), foot(), box(): the car's outline, clear(x, z, r), play(), say(text), snd } */
  constructor(o) {
    Object.assign(this, o); this.state = 'off'; this.name = this.dest = ''; this.fare = this.tip = this.stars = this.time = this.km = 0; this.words = null; [this.total, this.trips] = String(o.store.get('taxi', '0,0')).split(',').map(v => +v || 0); this.t = this.wait = 0; this.old = [];
    this.D = [...this.spots.p.map(p => { const q = p[5]; return { n: p[0], x: q ? q[0] + Math.cos(q[2]) * 9 : p[2], z: -(q ? q[1] + Math.sin(q[2]) * 9 : p[3]), k: [.25, .6, 1][p[4]] ?? .3 }; }), ...this.spots.m.flatMap(m => m.s.map(s => ({ n: s[0], x: s[1], z: -s[2], k: .7, metro: true })))]; this.mark();
  }
  get on() { return this.state !== 'off'; }
  get note() { return this.words ? tr(this.words[0], this.words[1]) : ''; }
  tell(k, v) { this.words = [k, v]; this.quiet = 5; this.onchange?.(); }
  set(s) { this.state = s; this.wait = 0; this.onchange?.(); }
  async start() { if (this.on) return; this.play(); this.nav.hold = true; this.nav.stop(); this.sign(); this.set('find'); try { await this.nav.load(); } catch (e) { console.error(e); this.say(tr('Xarita yuklanmadi. Internetni tekshiring')); this.stop(); } }
  stop() { if (!this.on) return; this.drop(); this.nav.hold = false; this.nav.stop(); this.plate && (this.plate.visible = false); this.G.visible = false; this.name = this.dest = ''; this.words = null; this.set('off'); }
  skip() { if (!this.on || this.state === 'board' || this.state === 'leave') return; if (this.state === 'ride') { this.out(); } else this.drop(); this.again(); }
  again() { this.nav.stop(); this.G.visible = false; this.name = this.dest = ''; this.words = null; this.set('find'); }
  drop() { if (this.p) { this.old.push(this.p); this.p.away = 1; this.p = null; } }
  lose(k) { this.say(tr(k)); if (this.state === 'ride' || this.state === 'board') this.out(); else this.drop(); this.again(); }

  /* ---------- the order ---------- */
  look() { // a passenger some streets away and a place for them to go
    const S = this.nav.S, c = this.car(), best = []; if (!S || !this.people) return false; const cx = Math.floor(c.x / 250), cz = Math.floor(c.z / 250);
    const drive = (x, z, yaw, X, Z) => { const g = S.find(x, z, yaw, X, Z); let r; do r = g.next(); while (!r.done); return r.value ? r.value.reduce((s, q) => s + q.to - q.from, 0) : 1e9; };
    for (let q = 0; q < 160 && best.length < 5; q++) {
      const far = q > 90 ? 6 : 3, l = S.cell.get((cx + (Math.random() * (2 * far + 1) | 0) - far) * 4096 + cz + (Math.random() * (2 * far + 1) | 0) - far); if (!l) continue; const e = R(l); if (S.c[e] < (q > 60 ? 0 : 1) || S.c[e] > 3 || S.w[e] < 6.5 || S.L[e] < (q > 90 ? 45 : 80)) continue;
      const s = e * 2 + (!S.ow[e] && Math.random() < .5 ? 1 : 0), m0 = Math.min(34, S.L[e] * .4), at = m0 + Math.random() * (S.L[e] - m0 * 2), P = S.cut(s, at, at + 3), a = P[0], b = P.at(-1), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / d, dz = (b[1] - a[1]) / d, o = S.w[e] / 2 + 1.3, x = a[0] - dz * o, z = a[1] + dx * o, far0 = Math.hypot(x - c.x, z - c.z); if (far0 < 150 || far0 > far * 300) continue;
      if (this.W.index && !this.W.index.has(Math.floor(x / 500) + '_' + Math.floor(-z / 500))) continue; best.push({ x, z, yaw: Math.atan2(dz, -dx), dx, dz, w: S.w[e], L: drive(c.x, c.z, c.yaw, x, z) });
    }
    const k = best.sort((a, b) => a.L - b.L)[0]; if (!k) return false; const D = this.D.filter(p => { const d = Math.hypot(p.x - k.x, p.z - k.z); return d > 1100 && d < 6500 && Math.random() < p.k; }), T = D.length ? R(D) : this.D.filter(p => Math.hypot(p.x - k.x, p.z - k.z) > 800).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0]; if (!T) return false;
    const m = Math.random() * 6 | 0; this.go = T; this.goL = drive(k.x, k.z, null, T.x, T.z); this.km = this.goL / 1000; this.fare = Math.max(8000, round(5000 + 2300 * this.km)); this.tip = this.stars = this.time = 0; this.name = R(NAMES[m < 3 ? 0 : 1]); this.dest = T.metro ? tr('{name} metrosi', { name: T.n }) : T.n;
    this.p = { k: m % this.people.p.length, x: k.x, z: k.z, y: .13, yaw: k.yaw, at: k, tint: R(TINT), size: .95 + Math.random() * .08, ph: Math.random(), kind: Math.random() < .6 ? 'phone' : 'idle', fall: 0, down: 0, vx: 0, vz: 0 }; this.set('pick'); this.tell('Yo‘l chetida kutyapman'); this.nav.to(k.x, k.z, this.name); return true;
  }
  settle() { // the ground is there now: a free spot on the pavement, and room at the kerb
    const p = this.p, k = p.at; p.set = true; for (const s of [0, 3, -3, 6, -6, 10, -10, 15, -15]) for (const o of [0, .8, 1.8, 3, -1]) { const x = k.x + k.dx * s - k.dz * o, z = k.z + k.dz * s + k.dx * o; if (this.W.onRoad(x, z) || !free(this.W, x, z, .5)) continue; p.x = x; p.z = z; p.y = this.W.height(x, z); this.kerb(k, s); if (s && Math.hypot(x - this.car().x, z - this.car().z) > 60) this.nav.to(x, z, this.name); return; } this.kerb(k, 0);
  }
  kerb(k, s) { const x = k.x + k.dx * s + k.dz * 2.6, z = k.z + k.dz * s - k.dx * 2.6; for (const q of [-5, 0, 5]) this.clear(x + k.dx * q, z + k.dz * q, 3); }

  /* ---------- the ride ---------- */
  door(side) { const b = this.box(), l = side * (b.hw + .42), f = -.35, s = Math.sin(b.yaw), c = Math.cos(b.yaw); return [b.x + l * c + f * s, b.z - l * s + f * c]; } // side: 1 left, -1 right
  out() { let g = -1, a = this.door(g); if (!free(this.W, ...a, .3)) { g = 1; a = this.door(1); if (!free(this.W, ...a, .3)) a = this.door(g = -1); } const p = this.p; if (!p) return; Object.assign(p, { in: false, x: a[0], z: a[1], y: this.W.height(...a), yaw: this.car().yaw - g * 1.57 * -1, away: 1, t: 0, dir: this.car().yaw + g * 1.57 }); this.old.push(p); this.p = null; this.snd.hit(1.6); }
  walk(p, dt, x, z, v) { const d = Math.hypot(x - p.x, z - p.z), ty = Math.atan2(x - p.x, z - p.z), dy = Math.atan2(Math.sin(ty - p.yaw), Math.cos(ty - p.yaw)); p.yaw += clamp(dy, -dt * 6, dt * 6); const k = Math.min(v, d / dt) * Math.max(.15, Math.cos(dy)); p.x += Math.sin(p.yaw) * k * dt; p.z += Math.cos(p.yaw) * k * dt; p.kind = 'walk'; p.ph += k * dt / 1.42; squeeze(this.W, p, .27, this.cars()); p.y += (this.W.height(p.x, p.z) - p.y) * Math.min(1, dt * 12); return d; }
  cars() { return [...this.W.movers, this.box()]; }
  knocked(p, dt) { // hit by a car: slides and lies there
    if (!p.down) { const c = squeeze(this.W, p, .3, this.cars()); if (!c || Math.hypot(c.vx, c.vz) < 3.5) return false; p.vx = c.vx * .75; p.vz = c.vz * .75; p.fy = Math.atan2(c.vx, c.vz); p.kind = 'idle'; this.snd.hit(4); } p.down += dt; const k = Math.exp(-dt * 2.6); p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= k; p.vz *= k; p.fall = p.down < .45 ? 1 - (1 - p.down / .45) ** 2 : p.down < 3.4 ? 1 : Math.max(0, 1 - (p.down - 3.4) / 1.1); if (p.down > 4.5) { p.down = p.fall = 0; p.t = 0; } return true;
  }
  update(dt) {
    const c = this.car(), afoot = this.foot(); for (const p of this.old) { p.t = (p.t ?? 0) + dt; if (this.knocked(p, dt)) continue; if (p.dir === undefined) p.dir = p.yaw + 2.4; if (p.t < 14) this.walk(p, dt, p.x + Math.sin(p.dir) * 3, p.z + Math.cos(p.dir) * 3, 1.25); else { p.kind = 'idle'; p.ph += dt / 7; } if (!this.W.onRoad(p.x, p.z) && p.t > 2 && !p.turned) { p.turned = true; p.dir += 1.4; } }
    this.old = this.old.filter(p => p.t < 40 && Math.hypot(p.x - c.x, p.z - c.z) < 90); if (this.state === 'off') return;
    this.wait += dt; this.t += dt; const v = Math.hypot(c.vx, c.vz), p = this.p, jump = this.lx !== undefined && Math.hypot(c.x - this.lx, c.z - this.lz) > 60 + v * dt * 2; this.lx = c.x; this.lz = c.z; if ((this.quiet -= dt) < 0 && this.words && this.state === 'ride') { this.words = null; }
    if (c.dead && 'pick board ride'.includes(this.state)) { if (this.state !== 'pick') this.lose('Mashina ishdan chiqdi. Yo‘lovchi boshqa taksi chaqirdi'); }
    else if (jump && (this.state === 'ride' || this.state === 'board')) this.lose('Boshqa joyga o‘tdingiz. Buyurtma bekor bo‘ldi'); else if (jump && this.state === 'pick') { this.drop(); this.again(); }
    else if (this.state === 'find') { if (this.wait > .9 && !c.dead && !this.look() && this.wait > 3) this.wait = 0; }
    else if (this.state === 'pick') {
      const d = Math.hypot(p.x - c.x, p.z - c.z); if (!p.set && d < 230 && this.W.tiles.get(Math.floor(p.x / 500) + '_' + Math.floor(-p.z / 500))?.ready) this.settle(); p.ph += dt / (p.kind === 'phone' ? 9 : 7); if (d < 45 && p.kind === 'phone') { p.kind = 'idle'; this.tell('Shu yerdaman, yonimda to‘xtang'); } if (d < 45) { const ty = Math.atan2(c.x - p.x, c.z - p.z), dy = Math.atan2(Math.sin(ty - p.yaw), Math.cos(ty - p.yaw)); p.yaw += clamp(dy, -dt * 2, dt * 2); }
      if (d < 30 && this.knocked(p, dt)) { if (!this.bad) { this.bad = true; this.lose('Yo‘lovchini turtib yubordingiz. Buyurtma bekor bo‘ldi'); this.bad = false; } }
      else if (d > 3200) this.lose('Yo‘lovchidan uzoqlashdingiz. Yangi buyurtma qidirilmoqda'); else if (!afoot && !c.tum && v < .8 && (d < 15 || d < 50 && this.nav.state === 'done')) { this.set('board'); this.tell('Assalomu alaykum!'); }
    } else if (this.state === 'board') {
      const l = [1, -1].map(g => this.door(g)).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0]; if (this.knocked(p, dt)) this.lose('Yo‘lovchini turtib yubordingiz. Buyurtma bekor bo‘ldi');
      else if (v > 2 || afoot) { p.kind = 'idle'; if (v > 5) { this.set('pick'); this.tell('Shu yerdaman, yonimda to‘xtang'); if (this.nav.state === 'off') this.nav.to(p.x, p.z, this.name); } } else if (this.walk(p, dt, ...l, Math.hypot(l[0] - p.x, l[1] - p.z) > 9 ? 2.6 : 1.5) < .45 || this.wait > 24) this.ride();
    } else if (this.state === 'ride') this.trip(dt, c, v, afoot);
    else if (this.state === 'leave') { if (this.wait > 1.6) this.pay(); } else if (this.state === 'paid') { if (this.wait > 20 || this.wait > 4 && v > 6) this.again(); }
    if (!this.on) return; for (const q of [this.p, ...this.old]) if (q && !q.in && this.W.onRoad(q.x, q.z)) this.W.folk?.push(q); if (this.t > .25) { this.t = 0; this.onchange?.(); } this.show(dt);
  }
  ride() { const p = this.p; p.in = true; this.snd.hit(1.6); this.calm = 1; this.time = 0; this.pv = 0; this.ease = 1; this.plan = 0; this.warn = 0; this.set('ride'); this.tell('Manzilim: {place}', { place: this.dest }); this.nav.to(this.go.x, this.go.z, this.dest); }
  trip(dt, c, v, afoot) {
    this.time += dt; this.ease -= dt; if (!this.plan && this.nav.state === 'go') this.plan = this.nav.eta; const a = (Math.abs(c.speed) - this.pv) / Math.max(dt, 1e-3); this.pv = Math.abs(c.speed); let hit = 0; for (const b of c.bumps) hit = Math.max(hit, b.rel); if (c.tum) hit = Math.max(hit, 9);
    if (hit > 2.2 && this.ease < 0) { this.calm -= clamp((hit - 1.5) * .035, .04, .4); this.ease = 1; this.tell(hit > 7 ? 'Sekinroq, qo‘rqib ketdim!' : 'Ehtiyot bo‘ling, iltimos!'); } else if (a < -9.3 && v > 7 && this.ease < 0) { this.calm -= .012; this.ease = 6; this.tell('Buncha keskin tormoz bermang'); } else if (v > 33) { this.calm -= dt * .008; if ((this.warn -= dt) < 0) { this.warn = 18; this.tell('Juda tez ketyapsiz'); } } this.calm = clamp(this.calm, 0, 1);
    const n = this.nav, d = Math.hypot(c.x - this.go.x, c.z - this.go.z), near = n.state === 'done' || n.R && n.left < 45 && n.d < 25; if (near && !this.close) { this.close = true; this.tell('Yetib keldik, chetga to‘xtating'); } if (!near) this.close = false; if (n.state === 'off' || n.state === 'none' && n.wait > 5) n.to(this.go.x, this.go.z, this.dest); // led again after a slip
    if ((near || d < 25) && v < .8 && !c.tum && !afoot) { this.out(); this.set('leave'); }
  }
  pay() { const late = this.plan ? Math.max(0, this.time - this.plan * 1.6 - 40) / Math.max(60, this.plan) : 0; this.stars = clamp(Math.round(5 - (1 - this.calm) * 4.5 - Math.min(1.5, late * 1.5)), 1, 5); this.tip = this.stars === 5 ? Math.max(1000, round(this.fare * (.1 + Math.random() * .15))) : this.stars === 4 ? Math.max(500, round(this.fare * .05)) : 0; this.total += this.fare + this.tip; this.trips++; this.store.set('taxi', this.total + ',' + this.trips); this.nav.stop(); this.words = [this.stars > 4 ? 'Rahmat, yaxshi yetib keldik!' : this.stars > 2 ? 'Rahmat, sog‘ bo‘ling' : 'Bir amallab yetib keldik']; this.set('paid'); this.snd.beep(1180); }

  /* ---------- what is seen ---------- */
  mark() { // a ring on the ground and a light column where to stop
    const G = this.G = new THREE.Group(), m = f => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.clock ??= { value: 0 } }, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, vertexShader: 'varying vec2 u;varying float n;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=dot(normalize(p.xyz),normalize(normalMatrix*normal));gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec2 u;varying float n;uniform float t;void main(){${f}}` });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), m('float r=length(u-.5)*2.,p=fract(t*.6),a=smoothstep(.72,.78,r)*(1.-smoothstep(.86,.92,r))+.5*(1.-p)*smoothstep(p*.8-.12,p*.8,r)*(1.-smoothstep(p*.8,p*.8+.03,r));gl_FragColor=vec4(1.,.78,.1,a*.9);')), beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 7, 40, 6, true).translate(0, 3.5, 0), m('gl_FragColor=vec4(1.,.74,.1,.5*pow(max(0.,1.-u.y),1.6)*n*n);')); ring.position.y = .04; for (const q of [ring, beam]) { q.isLine = true; q.frustumCulled = false; q.renderOrder = 3; G.add(q); } G.visible = false; this.scene.add(G);
  }
  show(dt) {
    this.clock.value += dt; const n = this.nav, s = this.state; let q = null; if (s === 'pick' && this.p?.set) { const k = n.R && Math.hypot(n.R.P.at(-1)[0] - this.p.x, n.R.P.at(-1)[1] - this.p.z) < 16 ? n.R.P.at(-1) : null; q = k ? [k[0], k[1]] : null; } else if (s === 'ride' && n.R && n.left < 260) q = n.R.P.at(-1); this.G.visible = !!q; if (q) this.G.position.set(q[0], 0, q[1]);
  }
  sign() { // the lamp on the roof
    if (!this.plate) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 72; const g = cv.getContext('2d'); g.fillStyle = '#ffc400'; g.fillRect(0, 0, 256, 72); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#111' : '#fff'; g.fillRect(i * 16, 60, 16, 12); } g.fillStyle = '#111'; g.font = '900 52px Overpass, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 128, 32); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const f = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .35, roughness: .4 }), y = new THREE.MeshStandardMaterial({ color: '#ffc400', roughness: .4 }), k = new THREE.MeshStandardMaterial({ color: '#17191b', roughness: .7 }); this.plate = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.62, .17, .2), [y, y, y, k, f, f]); b.position.y = .115; b.castShadow = true; const u = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .16), k); u.position.y = .02; this.plate.add(b, u); }
    this.plate.removeFromParent(); this.body.updateWorldMatrix(true, true); const o = new THREE.Vector3(), d = new THREE.Vector3(0, -1, 0).transformDirection(this.body.matrixWorld), ray = new THREE.Raycaster(); let top = null; for (const z of [-.25, -.05, -.45]) { this.body.localToWorld(o.set(0, 4, z)); ray.set(o, d); const h = ray.intersectObject(this.body, true).find(q => q.object.visible && q.object.isMesh); if (h) { top = [4 - h.distance, z]; break; } } this.body.add(this.plate); this.plate.visible = !!top; if (top) this.plate.position.set(0, top[0], top[1]);
  }
  draw(P, eye) { const l = this.p && !this.p.in ? [this.p, ...this.old] : this.old; for (const p of l) if (Math.hypot(p.x - eye.x, p.z - eye.z) < 160) { p.rows = People.rows(p.kind, p.ph); P.add(p); } }
}
