// 2D drawing in metres onto the car atlas. Layers: col, orm (R paint mask / clearcoat, G rough, B metal), hgt, aux (R front lamp, G tail lamp, B wheel-arch cut)
import { PX, SZ, SW } from './shape.js';
const mk = f => { const c = document.createElement('canvas'); c.width = c.height = SZ; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = f; g.fillRect(0, 0, SZ, SZ); return g; };
export const K = { // colour, orm, height
  paint: ['#000', 'rgb(255,95,60)', 128], glass: ['#0b1013', 'rgb(0,9,40)', 112], gloss: ['#07080a', 'rgb(0,24,20)', 124], matte: ['#141517', 'rgb(0,165,0)', 116], chrome: ['#dfe2e4', 'rgb(0,28,255)', 146],
  lens: ['#6a747b', 'rgb(0,14,175)', 134], steel: ['#5d6367', 'rgb(0,60,225)', 150], red: ['#8f0b0f', 'rgb(0,14,40)', 136], amber: ['#b8540a', 'rgb(0,14,20)', 136], white: ['#e8e9ea', 'rgb(0,60,0)', 136], gold: ['#c08a1e', 'rgb(0,60,235)', 150], dark: ['#030304', 'rgb(0,230,0)', 100], drl: ['#f4f8fb', 'rgb(0,15,0)', 138], tail: ['#e0201c', 'rgb(0,15,0)', 138],
  stripe: ['#b0601a', 'rgb(0,95,30)', 129], alloy: ['#c3c7ca', 'rgb(0,70,235)', 150], grey: ['#6f7478', 'rgb(0,75,225)', 146], silver: ['#aeb3b6', 'rgb(0,95,150)', 150], smoke: ['#14181b', 'rgb(0,12,60)', 130], amberl: ['#d9720f', 'rgb(0,16,40)', 138], redl: ['#b3090d', 'rgb(0,14,30)', 138], redd: ['#3d0507', 'rgb(0,14,50)', 132],
};
export class Painter {
  constructor() { this.col = mk('#000'); this.orm = mk('rgb(255,95,60)'); this.hgt = mk('rgb(128,128,128)'); this.aux = mk('#000'); this.all = [this.col, this.orm, this.hgt, this.aux]; this.swatches(); }
  swatches() { const m = { paint: 'paint', matte: 'matte', gloss: 'gloss', chrome: 'chrome', alloy: ['#c3c7ca', 'rgb(0,70,235)'], tyre: ['#121213', 'rgb(0,215,0)'], glass: 'glass', dark: 'dark', steel: ['#777a7c', 'rgb(0,105,220)'] }; for (const k in m) { const q = typeof m[k] === 'string' ? K[m[k]] : m[k], x = 1600 + (SW[k] % 4) * 112, y = 768 + (SW[k] / 4 | 0) * 112; this.col.fillStyle = q[0]; this.col.fillRect(x, y, 112, 112); this.orm.fillStyle = q[1]; this.orm.fillRect(x, y, 112, 112); } }
  view(name, fn, raw) { // side: (z,y)  front/rear: (x,y), drawn for x>=0 and mirrored  top: (z,|x|)
    const V = { side: [1024, 768, 0, 0, 2048, 768], front: [400, 1536, 0, 768, 800, 768], rear: [1200, 1536, 800, 768, 800, 768], top: [1024, 1552, 0, 1536, 2048, 512], wheel: [1824, 1264, 1600, 1040, 448, 448] }[name], sx = name === 'wheel' ? 222 : PX;
    for (const m of name === 'front' || name === 'rear' ? [1, -1] : [1]) {
      for (const g of this.all) { g.save(); g.beginPath(); g.rect(V[2], V[3], V[4], V[5]); g.clip(); g.setTransform(sx * m, 0, 0, name === 'top' ? PX : -sx, V[0], V[1]); }
      this.m = m; this.wh = name === 'wheel'; fn(this);
      if (!raw && name !== 'top' && name !== 'wheel') { const y0 = this.sill ?? .2, g = this.orm, q = g.createLinearGradient(0, y0, 0, y0 + .5); q.addColorStop(0, 'rgb(70,255,255)'); q.addColorStop(.5, 'rgb(185,255,255)'); q.addColorStop(1, '#fff'); g.globalCompositeOperation = 'multiply'; g.fillStyle = q; g.fillRect(-3, 0, 6, 1.95); g.globalCompositeOperation = 'source-over'; } // light falls off towards the road
      for (const g of this.all) g.restore();
    }
  }
  // draws fn on the nose (f=1) or tail (f=-1) and carries it round the corner: x keeps growing along the flank
  wrap(f, sm, fn) { this.view(f > 0 ? 'front' : 'rear', () => fn(this), 1); this.view('side', () => { for (const g of this.all) { g.save(); g.transform(-f, 0, 0, 1, sm[1] + f * sm[0], 0); } fn(this); for (const g of this.all) g.restore(); }, 1); }
  // clear lamp unit: dark housing, bright reflector sweep, bezel line. c: 'smoke' or 'lens'
  lamp(p, r = .02, o = {}) { this.ao([...p, p[0]].map(q => [q[0], q[1]]), .04, .35); this.poly(p, o.k ?? 'smoke', r).inside(p, r, () => { if (o.refl) for (const [q, w, c] of o.refl) this.shade(q, w, c ?? 'rgba(205,215,222,.75)', o.blur ?? .18); o.fn?.(this); }); return this.outline(p, o.w ?? .007, o.edge ?? 'dark', r); }
  path(g, p, r = 0) { g.beginPath(); const n = p.length; if (!r) { p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); return; } const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(p[n - 1], p[0]); g.moveTo(...s); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], q = m(a, b), rr = Math.min(a[2] ?? r, Math.hypot(a[0] - p[(i + n - 1) % n][0], a[1] - p[(i + n - 1) % n][1]) * .48, Math.hypot(a[0] - b[0], a[1] - b[1]) * .48); g.arcTo(a[0], a[1], q[0], q[1], rr); g.lineTo(...q); } g.closePath(); }
  poly(p, k, r = .02) { const q = K[k]; this.path(this.col, p, r); this.col.fillStyle = q[0]; this.col.fill(); this.path(this.orm, p, r); this.orm.fillStyle = q[1]; this.orm.fill(); this.path(this.hgt, p, r); this.hgt.fillStyle = `rgb(${q[2]},${q[2]},${q[2]})`; this.hgt.fill(); if (k === 'drl' || k === 'tail') this.glow(p, k === 'drl' ? '#f00' : '#0f0', r); else if (this.wh) this.glow(p, '#000', r); return this; }
  hole(p, r = .03) { this.poly(p, 'dark', r); return this.glow(p, '#00f', r); }
  noHole(p) { this.path(this.aux, p, 0); this.aux.fillStyle = '#000'; this.aux.fill(); return this; }
  shade(p, w, c, blur = .3) { const g = this.col; g.save(); g.filter = `blur(${w * blur * Math.abs(g.getTransform().a)}px)`; this.trace(g, p); g.lineWidth = w; g.lineCap = 'round'; g.strokeStyle = c; g.stroke(); g.restore(); return this; } // soft colour stroke for reflectors and depth
  glow(p, c, r = .01) { this.path(this.aux, p, r); this.aux.fillStyle = c; this.aux.fill(); return this; }
  rect(x, y, w, h, k, r = .01) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], k, r); }
  circ(x, y, r, k, r2) { return this.poly(Array.from({ length: 20 }, (_, i) => [x + Math.cos(i * Math.PI / 10) * r, y + Math.sin(i * Math.PI / 10) * (r2 ?? r)]), k, 0); }
  trace(g, p) { g.beginPath(); g.moveTo(p[0][0], p[0][1]); if (p.length < 3) { p.slice(1).forEach(q => g.lineTo(q[0], q[1])); return; } for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); } }
  stroke(p, w, k) { const q = K[k]; [[this.col, q[0]], [this.orm, q[1]], [this.hgt, `rgb(${q[2]},${q[2]},${q[2]})`]].forEach(([g, c]) => { this.trace(g, p); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(); }); if (k === 'drl' || k === 'tail') { this.trace(this.aux, p); this.aux.lineWidth = w; this.aux.lineCap = 'round'; this.aux.strokeStyle = k === 'drl' ? '#f00' : '#0f0'; this.aux.stroke(); } return this; }
  outline(p, w, k, r = .02) { const q = K[k]; [[this.col, q[0]], [this.orm, q[1]], [this.hgt, `rgb(${q[2]},${q[2]},${q[2]})`]].forEach(([g, c]) => { this.path(g, p, r); g.lineWidth = w; g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(); }); return this; }
  ao(p, w, k) { const g = this.orm, v = 255 * (1 - k) | 0; g.save(); g.filter = `blur(${w * PX * .3}px)`; g.globalCompositeOperation = 'multiply'; this.trace(g, p); g.lineWidth = w; g.lineCap = 'round'; g.strokeStyle = `rgb(${v},255,255)`; g.stroke(); g.restore(); return this; } // baked soft shadow in the paint
  gap(p, w = .0065) { this.ao(p, .045, .34); for (const [g, c, f] of [[this.orm, 'rgba(0,95,60,.4)', 2.4], [this.col, '#030304', 1], [this.orm, 'rgb(0,220,0)', 1], [this.hgt, 'rgb(70,70,70)', 1.5]]) { this.trace(g, p); g.lineWidth = w * f; g.lineCap = 'round'; g.strokeStyle = c; g.stroke(); } return this; }
  crease(p, w = .05, up = 60) { const g = this.hgt; g.save(); g.filter = `blur(${w * PX * .32}px)`; this.trace(g, p); g.lineWidth = w; g.strokeStyle = up > 0 ? `rgba(255,255,255,${up / 255})` : `rgba(0,0,0,${-up / 255})`; g.stroke(); g.restore(); return this; }
  slats(x0, x1, y0, y1, n, k = 'gloss', bg = 'dark') { this.rect(x0, y0, x1 - x0, y1 - y0, bg, .01); for (let i = 0; i < n; i++) this.rect(x0, y0 + (i + .3) * (y1 - y0) / n, x1 - x0, (y1 - y0) / n * .38, k, 0); return this; }
  mesh(p, s, k = 'gloss', r = .02, bg = 'dark') { // clipped diamond grille
    this.poly(p, bg, r); for (const g of this.all) { g.save(); this.path(g, p, r); g.clip(); } const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), H = y1 - y0;
    for (let x = x0 - H; x < x1 + H; x += s) { this.stroke([[x, y0], [x + H, y1]], s * .2, k); this.stroke([[x, y1], [x + H, y0]], s * .2, k); } for (const g of this.all) g.restore(); return this;
  }
  inside(p, r, f) { for (const g of this.all) { g.save(); this.path(g, p, r); g.clip(); } f(this); for (const g of this.all) g.restore(); return this; }
  bulb(x, y, r) { this.circ(x, y, r * 1.22, 'gloss').circ(x, y, r, 'chrome').circ(x, y, r * .78, 'glass'); const g = this.col, q = g.createRadialGradient(x - r * .2, y + r * .3, 0, x, y, r * .78); q.addColorStop(0, '#cfe0ec'); q.addColorStop(.35, '#4b5e6b'); q.addColorStop(1, '#0d1317'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r * .78, 0, 7); g.fill(); this.aux.fillStyle = 'rgb(200,0,0)'; this.aux.beginPath(); this.aux.arc(x, y, r * .6, 0, 7); this.aux.fill(); return this; }
  text(t, x, y, h, k, sp = 0, maxW) { const q = K[k]; [[this.col, q[0]], [this.orm, q[1]], [this.hgt, '#aaa']].forEach(([g, c]) => { g.save(); g.translate(x, y); g.scale(.01 * this.m, -.01); g.font = `700 ${h * 100 / .72}px Arial`; g.letterSpacing = sp * 100 + 'px'; g.textAlign = 'center'; g.fillStyle = c; g.fillText(t, 0, 0, maxW ? maxW * 100 : 9999); g.restore(); }); return this; }
  clip(p, r) { for (const g of this.all) { g.save(); this.path(g, p, r); g.clip(); } }
  unclip() { for (const g of this.all) g.restore(); }
  plate(y, t = '01 T 001 SH') { this.rect(-.262, y - .058, .524, .116, 'white', .008).outline([[-.255, y - .051], [.255, y - .051], [.255, y + .051], [-.255, y + .051]], .004, 'dark', .008); this.text(t, 0, y - .031, .062, 'dark', 0, .44); return this; }
  arches(S) { const g = this.aux; for (const z of [S.wb / 2, -S.wb / 2]) { g.fillStyle = '#00f'; g.beginPath(); g.arc(z, S.r, S.r + S.arch, 0, 7); g.fill(); } }
  finish() { // height -> normal, low sill shading
    const W = SZ, h = this.hgt.getImageData(0, 0, W, W).data, o = mk('rgb(128,128,255)'), im = o.createImageData(W, W), d = im.data, k = 3.2 / 255;
    for (let y = 0, i = 0; y < W; y++) for (let x = 0; x < W; x++, i++) { const l = h[(y * W + Math.max(0, x - 1)) * 4], r = h[(y * W + Math.min(W - 1, x + 1)) * 4], u = h[(Math.max(0, y - 1) * W + x) * 4], b = h[(Math.min(W - 1, y + 1) * W + x) * 4], nx = (l - r) * k, ny = (u - b) * k, q = 1 / Math.hypot(nx, ny, 1); d[i * 4] = (nx * q * .5 + .5) * 255; d[i * 4 + 1] = (ny * q * .5 + .5) * 255; d[i * 4 + 2] = (q * .5 + .5) * 255; d[i * 4 + 3] = 255; }
    o.putImageData(im, 0, 0); return { col: this.col.canvas, orm: this.orm.canvas, nor: o.canvas, aux: this.aux.canvas };
  }
}
