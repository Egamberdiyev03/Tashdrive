// Full-screen plan of Tashkent: pan, zoom, tap to start there.
export class CityMap {
  constructor(el, city, go) {
    this.el = el; this.city = city; this.go = go; this.c = el.querySelector('canvas'); this.g = this.c.getContext('2d'); this.k = 0; this.x = 0; this.y = 0; this.me = null; this.pt = new Map(); this.T = city.t; this.has = new Set(Object.keys(city.far));
    const b = el.querySelector('#places'); for (const [n, x, y] of city.places) { const q = document.createElement('button'); q.textContent = n; q.onclick = () => this.pick(x, y, n); b.append(q); }
    el.querySelector('#shut').onclick = () => this.close(); addEventListener('keydown', e => { if (e.key === 'Escape') this.close(); }); addEventListener('resize', () => { if (!el.hidden) this.draw(); });
    const path = l => { const p = new Path2D(); for (const r of l) { for (let i = 0; i < r.length; i += 2) p[i ? 'lineTo' : 'moveTo'](r[i], -r[i + 1]); p.closePath(); } return p; };
    this.P = { edge: path(city.edge), water: path(city.water), park: path(city.park), road: [0, 1, 2].map(k => { const p = new Path2D(); for (const r of city.roads) if (r[0] === k) for (let i = 1; i < r.length; i += 2) p[i > 1 ? 'lineTo' : 'moveTo'](r[i] / 2, -r[i + 1] / 2); return p; }) };
    const c = this.c; c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); this.pt.set(e.pointerId, [e.clientX, e.clientY]); if (this.pt.size === 1) { this.d0 = [e.clientX, e.clientY]; this.moved = false; } else this.moved = true; });
    c.addEventListener('pointermove', e => {
      const p = this.pt.get(e.pointerId); if (!p) return; const n = [e.clientX, e.clientY], o = [...this.pt].find(([i]) => i !== e.pointerId)?.[1];
      if (o) { const a = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, b = Math.hypot(n[0] - o[0], n[1] - o[1]); this.zoom(b / a, (n[0] + o[0]) / 2, (n[1] + o[1]) / 2); this.x -= (n[0] - p[0]) / 2 / this.k; this.y -= (n[1] - p[1]) / 2 / this.k; }
      else { if (Math.hypot(n[0] - this.d0[0], n[1] - this.d0[1]) > 9) this.moved = true; if (this.moved) { this.x -= (n[0] - p[0]) / this.k; this.y -= (n[1] - p[1]) / this.k; } }
      this.pt.set(e.pointerId, n); this.later();
    });
    const up = e => { if (!this.pt.delete(e.pointerId) || e.type !== 'pointerup' || this.pt.size || this.moved) return; const r = c.getBoundingClientRect(); this.pick(this.x + (e.clientX - r.left - r.width / 2) / this.k, -(this.y + (e.clientY - r.top - r.height / 2) / this.k)); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), e.clientX, e.clientY); this.later(); }, { passive: false });
  }
  zoom(f, px, py) { const k = Math.min(.6, Math.max(.012, this.k * f)), w = innerWidth / 2, h = innerHeight / 2; this.x += (px - w) * (1 / this.k - 1 / k); this.y += (py - h) * (1 / this.k - 1 / k); this.k = k; }
  pick(x, y, n) { if (!this.has.has(Math.floor(x / this.T) + '_' + Math.floor(y / this.T))) { this.note = [x, y]; this.draw(); return; } this.close(); this.go(x, -y, n); }
  open(car) { this.me = car; this.note = null; this.el.hidden = false; if (!this.k) { this.k = Math.min(innerWidth, innerHeight * 1.2) / 24000; } this.x = car.x; this.y = car.z; this.draw(); }
  close() { this.el.hidden = true; this.pt.clear(); }
  later() { if (!this.q) this.q = requestAnimationFrame(() => { this.q = 0; this.draw(); }); }
  draw() {
    const d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, c = this.c, g = this.g, k = this.k; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16252e'; g.fillRect(0, 0, c.width, c.height); g.setTransform(d * k, 0, 0, d * k, d * (w / 2 - this.x * k), d * (h / 2 - this.y * k)); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = '#22353f'; g.fill(this.P.edge); g.fillStyle = '#2c4a3a'; g.fill(this.P.park); g.fillStyle = '#2f6b86'; g.fill(this.P.water);
    [['#7e919c', 1, 9], ['#c3ced4', 1.6, 12], ['#ffd27a', 2.4, 16]].forEach(([col, px, m], i) => { if (!i && k < .022) return; g.strokeStyle = col; g.lineWidth = Math.max(px / k, m); g.stroke(this.P.road[2 - i]); });
    g.strokeStyle = '#ffffff70'; g.lineWidth = 2 / k; g.stroke(this.P.edge); g.setTransform(d, 0, 0, d, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; const at = (x, y) => [w / 2 + (x - this.x) * k, h / 2 + (-y - this.y) * k], text = (t, x, y, f, col) => { g.font = f; g.lineWidth = 4; g.strokeStyle = '#16252ecc'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
    for (const [n, x, y] of this.city.dist) text(n, ...at(x, y), '700 16px Overpass, Arial', '#ffffffb8');
    for (const [n, x, y] of this.city.places) { const [a, b] = at(x, y); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); g.fillStyle = '#0b4ea2'; g.beginPath(); g.arc(a, b, 4, 0, 7); g.fill(); if (k > .05) text(n, a, b - 15, '600 14px Overpass, Arial', '#fff'); }
    for (const f of this.friends?.() ?? []) { const [a, b] = at(f.x, -f.z); g.fillStyle = '#ffd23e'; g.strokeStyle = '#0d1a22'; g.lineWidth = 2.5; g.beginPath(); g.arc(a, b, 9, 0, 7); g.fill(); g.stroke(); text(f.name, a, b - 20, '700 16px Overpass, Arial', '#ffd23e'); }
    if (this.me) { const [a, b] = at(this.me.x, -this.me.z); g.save(); g.translate(a, b); g.rotate(Math.PI - this.me.yaw); g.fillStyle = '#ff5a36'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    if (this.note) { const [a, b] = at(this.note[0], this.note[1]); text('Bu yer shahar chegarasidan tashqarida', a, b, '700 16px Overpass, Arial', '#ffb39f'); }
  }
}
