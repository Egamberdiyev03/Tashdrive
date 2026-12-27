// Full-screen plan of Tashkent: metro lines, named places, search; pan, zoom, tap to start there.
import { KINDS } from './places.js';
import { tr, put, dist, onLang } from './i18n.js';
// one spelling for search: Latin letters, no apostrophes, Cyrillic turned into Latin, h and x alike
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' };
const plain = t => t.toLowerCase().normalize('NFC').replace(/[а-яёўқғҳ]/g, c => CYR[c]).replace(/[‘’'`ʻʼ]/g, '').replace(/x/g, 'h').replace(/[^a-z0-9 ]/g, ' ');
// looser key, so Russian and English spellings meet the Uzbek one: Чиланзар, Chilonzor; Ташкент Сити, Tashkent City
const loose = t => t.replace(/c(?=[iey])/g, 's').replace(/c(?!h)/g, 'k').replace(/q/g, 'k').replace(/o/g, 'a').replace(/y/g, 'i').replace(/i+/g, 'i');
// common words of the other two languages, in the spelling that plain() gives them
const WORDS = [['railway station|train station', 'vokzal'], ['airport', 'aeroport'], ['bus station', 'avtovokzal'], ['independence|nezavisimosti', 'mustaqillik'], ['square|ploshad', 'maydoni'], ['market|bazaar|rinok|bazar', 'bozori'], ['museum|muzey', 'muzeyi'], ['theatre|theater', 'teatr'], ['hospital|bolnisa', 'shifohona'], ['university', 'universitet'], ['stadium', 'stadion'], ['park', 'bogi'], ['tv tower|telebashnya', 'teleminora'], ['circus|sirk', 'sirki'], ['mosque|mechet', 'masjid'], ['hotel|gostinisa', 'mehmonhona']].map(([a, b]) => [new RegExp(`\\b(${a})\\b`, 'g'), b]);
const native = q => WORDS.reduce((s, [a, b]) => s.replace(a, b), q);
export class CityMap {
  constructor(el, city, go, data = { p: [], m: [] }) {
    this.D = data; this.f = 'top'; this.q0 = ''; this.el = el; this.city = city; this.go = go; this.c = el.querySelector('canvas'); this.g = this.c.getContext('2d'); this.k = 0; this.x = 0; this.y = 0; this.me = null; this.pt = new Map(); this.T = city.t; this.has = new Set(Object.keys(city.far));
    const box = el.querySelector('#places'), find = box.querySelector('input'), chips = box.querySelector('nav'), list = box.querySelector('div'); this.K = [['top', 'Mashhur joylar'], ['metro', 'Metro'], ...Object.entries(KINDS).map(([k, v]) => [k, v[0]])];
    this.st = data.m.flatMap(m => m.s.map(([n, x, y]) => [n, 'metro', x, y, 2, , m])); const all = [...data.p, ...this.st]; for (const p of all) { p.k = plain(p[0]); p.l = loose(p.k); }
    const fill = () => {
      const q = plain(this.q0).trim(), l = loose(q), l2 = loose(native(q)), at = p => { const i = p.k.indexOf(q), j = p.l.indexOf(l); return i >= 0 ? i : j >= 0 ? 99 + j : 199 + p.l.indexOf(l2); }; this.vis = q ? all.filter(p => p.l.includes(l) || p.l.includes(l2)).sort((a, c) => at(a) - at(c) || c[4] - a[4]) : this.f === 'top' ? data.p.filter(p => p[4] > 1) : this.f === 'metro' ? this.st : data.p.filter(p => p[1] === this.f); list.textContent = ''; let line = null;
      if (!q && this.f === 'top') for (const [n, x, y] of city.places) list.append(this.row(n, null, () => this.pick(x, y, n, 1)));
      for (const p of this.vis.slice(0, 160)) { if (p[6] && p[6] !== line && !q) { line = p[6]; const h = document.createElement('h3'); h.textContent = line.n; h.style.color = line.c; list.append(h); } if (!q && this.f === 'top' && city.places.some(c => plain(c[0]) === p.k)) continue; list.append(this.row(p[0], p[6]?.c ?? KINDS[p[1]][1], () => this.pick(...this.door(p), p[0], 1))); }
      if (!list.children.length) { const e = document.createElement('p'); list.append(e); put(e, 'Bunday joy topilmadi'); } list.scrollTop = list.scrollLeft = 0; [...chips.children].forEach((c, i) => c.setAttribute('aria-pressed', !q && this.K[i][0] === this.f)); if (!el.hidden) this.later();
    };
    for (const [k, n] of this.K) { const c = document.createElement('button'); put(c, n); c.onclick = () => { this.f = k; this.q0 = find.value = ''; fill(); if (k === 'metro') { this.k = Math.min(innerWidth, innerHeight * 1.5) / 24000; this.x = -1500; this.y = 2200; this.later(); } }; chips.append(c); } onLang(() => { if (!el.hidden) { this.label(); this.draw(); } });
    find.oninput = () => { this.q0 = find.value; fill(); }; fill();
    this.card = el.querySelector('#spot'); this.card.querySelector('.shut').onclick = () => { this.drop(); this.draw(); }; for (const [c, f] of [['.yes', 'guide'], ['.no', 'go']]) this.card.querySelector(c).onclick = () => { const s = this.spot; this.close(); this[f]?.(s.x, -s.y, s.n); };
    el.querySelector('#shut').onclick = () => this.close(); addEventListener('keydown', e => { if (e.key !== 'Escape' || el.hidden) return; if (this.spot) { this.drop(); this.draw(); } else this.close(); }); addEventListener('resize', () => { if (!el.hidden) this.draw(); });
    const path = l => { const p = new Path2D(); for (const r of l) { for (let i = 0; i < r.length; i += 2) p[i ? 'lineTo' : 'moveTo'](r[i], -r[i + 1]); p.closePath(); } return p; };
    this.ml = data.m.map(m => { const p = new Path2D(); for (let i = 0; i < m.p.length; i += 2) p[i ? 'lineTo' : 'moveTo'](m.p[i], -m.p[i + 1]); return [p, m.c]; });
    this.P = { edge: path(city.edge), water: path(city.water), park: path(city.park), road: [0, 1, 2].map(k => { const p = new Path2D(); for (const r of city.roads) if (r[0] === k) for (let i = 1; i < r.length; i += 2) p[i > 1 ? 'lineTo' : 'moveTo'](r[i] / 2, -r[i + 1] / 2); return p; }) };
    const c = this.c; c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); this.pt.set(e.pointerId, [e.clientX, e.clientY]); if (this.pt.size === 1) { this.d0 = [e.clientX, e.clientY]; this.moved = false; } else this.moved = true; });
    c.addEventListener('pointermove', e => {
      const p = this.pt.get(e.pointerId); if (!p) return; const n = [e.clientX, e.clientY], o = [...this.pt].find(([i]) => i !== e.pointerId)?.[1];
      if (o) { const a = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, b = Math.hypot(n[0] - o[0], n[1] - o[1]); this.zoom(b / a, (n[0] + o[0]) / 2, (n[1] + o[1]) / 2); this.x -= (n[0] - p[0]) / 2 / this.k; this.y -= (n[1] - p[1]) / 2 / this.k; }
      else { if (Math.hypot(n[0] - this.d0[0], n[1] - this.d0[1]) > 9) this.moved = true; if (this.moved) { this.x -= (n[0] - p[0]) / this.k; this.y -= (n[1] - p[1]) / this.k; } }
      this.pt.set(e.pointerId, n); this.later();
    });
    const up = e => { if (!this.pt.delete(e.pointerId) || e.type !== 'pointerup' || this.pt.size || this.moved) return; const r = c.getBoundingClientRect(), x = this.x + (e.clientX - r.left - r.width / 2) / this.k, y = -(this.y + (e.clientY - r.top - r.height / 2) / this.k); let b = 20 / this.k, o = null; for (const p of this.seen ?? []) { const d = Math.hypot(p[2] - x, p[3] - y); if (d < b) { b = d; o = p; } } if (o) this.pick(...this.door(o), o[0]); else this.pick(x, y); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), e.clientX, e.clientY); this.later(); }, { passive: false });
  }
  row(n, col, go) { const q = document.createElement('button'), i = document.createElement('i'); i.style.background = col ?? '#fff'; q.append(i, n); q.onclick = go; return q; }
  door(p) { return p[5] ? [p[5][0] + Math.cos(p[5][2]) * 9, p[5][1] + Math.sin(p[5][2]) * 9] : [p[2], p[3]]; } // in front of the entrance
  zoom(f, px, py) { const k = Math.min(1.2, Math.max(.012, this.k * f)), w = innerWidth / 2, h = innerHeight / 2; this.x += (px - w) * (1 / this.k - 1 / k); this.y += (py - h) * (1 / this.k - 1 / k); this.k = k; }
  /** A place has been chosen: show its card. this.guide(x, z, name) leads there, this.go(x, z, name) moves the car there. */
  pick(x, y, n, far) {
    this.el.querySelector('#places input').blur(); if (!this.has.has(Math.floor(x / this.T) + '_' + Math.floor(y / this.T))) { this.drop(); this.note = [x, y]; this.draw(); return; }
    this.note = null; this.spot = { x, y, n }; if (far) { this.k = Math.max(this.k, .06); this.x = x - (innerWidth > innerHeight ? 140 / this.k : 0); this.y = -y + 40 / this.k; } this.label(); this.card.hidden = false; this.draw();
  }
  label() { const s = this.spot; if (!s) return; this.card.querySelector('b').textContent = s.n || tr('Tanlangan joy'); this.card.querySelector('i').textContent = this.me ? tr('Sizdan {km} uzoqda', { km: dist(Math.hypot(s.x - this.me.x, -s.y - this.me.z)) }) : ''; }
  drop() { this.spot = null; this.card.hidden = true; }
  open(car) { this.me = car; this.note = null; this.drop(); this.el.hidden = false; if (!this.k) { this.k = Math.min(innerWidth, innerHeight * 1.2) / 24000; } this.x = car.x; this.y = car.z; this.draw(); clearInterval(this.iv); this.iv = setInterval(() => { if (this.el.hidden) clearInterval(this.iv); else if (this.friends?.().length || this.nav?.line?.length) this.draw(); }, 500); }
  close() { this.el.hidden = true; this.pt.clear(); }
  later() { if (!this.q) this.q = requestAnimationFrame(() => { this.q = 0; this.draw(); }); }
  draw() {
    const d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, c = this.c, g = this.g, k = this.k; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16252e'; g.fillRect(0, 0, c.width, c.height); g.setTransform(d * k, 0, 0, d * k, d * (w / 2 - this.x * k), d * (h / 2 - this.y * k)); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = '#22353f'; g.fill(this.P.edge); g.fillStyle = '#2c4a3a'; g.fill(this.P.park); g.fillStyle = '#2f6b86'; g.fill(this.P.water);
    [['#7e919c', 1, 9], ['#c3ced4', 1.6, 12], ['#ffd27a', 2.4, 16]].forEach(([col, px, m], i) => { if (!i && k < .022) return; g.strokeStyle = col; g.lineWidth = Math.max(px / k, m); g.stroke(this.P.road[2 - i]); });
    g.strokeStyle = '#ffffff70'; g.lineWidth = 2 / k; g.stroke(this.P.edge); g.setTransform(d, 0, 0, d, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; const at = (x, y) => [w / 2 + (x - this.x) * k, h / 2 + (-y - this.y) * k], text = (t, x, y, f, col) => { g.font = f; g.lineWidth = 4; g.strokeStyle = '#16252ecc'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
    const metro = this.f === 'metro' && !this.q0; g.setTransform(d * k, 0, 0, d * k, d * (w / 2 - this.x * k), d * (h / 2 - this.y * k)); if (metro) { g.fillStyle = '#16252e99'; g.fill(this.P.edge); } for (const [p, c] of this.ml) { g.strokeStyle = '#0d1a22'; g.lineWidth = (metro ? 9 : 5) / k; g.stroke(p); g.strokeStyle = c; g.lineWidth = (metro ? 6 : 2.6) / k; g.stroke(p); } g.setTransform(d, 0, 0, d, 0, 0);
    if (!metro) for (const [n, x, y] of this.city.dist) text(n, ...at(x, y), '700 16px Overpass, Arial', '#ffffff8c');
    const used = [], free = (x0, y0, x1, y1) => { for (const u of used) if (x0 < u[2] && x1 > u[0] && y0 < u[3] && y1 > u[1]) return false; used.push([x0, y0, x1, y1]); return true; }, S = this.seen = [], deep = this.q0 ? 0 : k > .16 ? 0 : k > .055 ? 1 : 2;
    const pool = this.q0 ? this.vis : this.f === 'top' ? [...this.vis, ...this.st, ...(deep < 2 ? this.D.p.filter(p => p[4] < 2 && p[4] >= deep) : [])] : [...this.vis, ...(k > .05 ? this.st : [])];
    for (const p of pool) { // the famous ones come first and keep their room
      const [a, b] = at(p[2], p[3]); if (a < -20 || b < -20 || a > w + 20 || b > h + 20) continue; const m = p[6], own = p[1] === this.f || this.q0, r = m ? (metro ? 7 : 5) : own || p[4] > 1 ? 9 : 6.5; if (!(metro && m) && !free(a - r, b - r, a + r, b + r)) continue; S.push(p);
      if (m) { g.fillStyle = '#fff'; g.strokeStyle = m.c; g.lineWidth = metro ? 3.5 : 2.5; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); g.stroke(); } else { const K = KINDS[p[1]]; g.fillStyle = K[1]; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); g.stroke(); if (r > 8) { g.font = '700 11px Overpass, Arial'; g.fillStyle = '#fff'; g.fillText(K[2], a, b + 1); } }
      if (k < (metro ? .03 : p[4] > 1 || own ? .034 : .075)) continue; const f = '600 13px Overpass, Arial'; g.font = f; const tw = g.measureText(p[0]).width / 2, right = [a + r + 5, b - 8, a + r + 7 + tw * 2, b + 8], top = [a - tw - 2, b - r - 18, a + tw + 2, b - r - 2]; if (free(...right)) text(p[0], a + r + 6 + tw, b + 1, f, m ? '#fff' : '#eaf2ff'); else if (free(...top)) text(p[0], a, b - r - 9, f, '#eaf2ff');
    }
    const way = this.nav?.line, pin = (x, y, col) => { const [a, b] = at(x, y); g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(a, b - 22, 11, Math.PI * .82, Math.PI * 2.18); g.lineTo(a, b); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b - 22, 4, 0, 7); g.fill(); };
    if (way?.length > 1) { for (const [col, lw] of [['#fff', 9], ['#2f9bff', 6]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.beginPath(); way.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p[0], -p[1]))); g.stroke(); } const e = way.at(-1); pin(e[0], -e[1], '#2f9bff'); } // the rest of the way that is being driven
    if (this.spot) pin(this.spot.x, this.spot.y, '#ff5a36');
    for (const f of this.friends?.() ?? []) { const p = f.w ?? f, [a0, b0] = at(p.x, -p.z), a = Math.max(w > h && w > 600 ? 312 : 30, Math.min(w - 30, a0)), b = Math.max(w > h ? 118 : 250, Math.min(h - 50, b0)), out = a !== a0 || b !== b0; // a friend outside the picture waits at its edge, with an arrow and the distance
      g.fillStyle = '#ffd23e'; g.strokeStyle = '#0d1a22'; g.lineWidth = 2.5; g.beginPath(); if (out) { const q = Math.atan2(b0 - b, a0 - a); for (const [r, t] of [[17, 0], [11, 2.3], [11, -2.3]]) g.lineTo(a + Math.cos(q + t) * r, b + Math.sin(q + t) * r); g.closePath(); } else g.arc(a, b, 9, 0, 7); g.fill(); g.stroke();
      const T = out && this.me ? `${f.name}, ${dist(Math.hypot(p.x - this.me.x, p.z - this.me.z))}` : f.name; g.font = '700 16px Overpass, Arial'; const tw = g.measureText(T).width / 2 + 9, c = Math.min(w - tw - 8, Math.max(tw + 8, a)); g.beginPath(); g.roundRect(c - tw, b - 40, tw * 2, 24, 7); g.fill(); g.stroke(); g.fillStyle = '#0d1a22'; g.fillText(T, c, b - 27); }
    if (this.me) { const [a, b] = at(this.me.x, -this.me.z); g.save(); g.translate(a, b); g.rotate(Math.PI - this.me.yaw); g.fillStyle = '#ff5a36'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    if (this.note) { const [a, b] = at(this.note[0], this.note[1]); text(tr('Bu yer shahar chegarasidan tashqarida'), a, b, '700 16px Overpass, Arial', '#ffb39f'); }
  }
}
