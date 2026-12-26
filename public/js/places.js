// Named places: lettering on the buildings nearby and the name of whatever the player is next to.
import * as THREE from 'three';
export const KINDS = { madaniyat: ['Madaniyat', '#c9762b', 'M'], davlat: ['Davlat idoralari', '#8c6a1f', 'D'], talim: ['Ta’lim', '#2467d6', 'O'], it: ['IT va korxonalar', '#0c9a8d', 'K'], hotel: ['Mehmonxonalar', '#8a46c9', 'H'], savdo: ['Savdo', '#d63a77', 'S'], bogi: ['Bog‘ va sport', '#2f9a43', 'B'], transport: ['Transport', '#3c566b', 'T'], shifo: ['Shifoxonalar', '#d43c3c', '+'] };
const PLATE = { madaniyat: ['#3a2416', '#f3d9a4'], davlat: ['#23262b', '#e8c877'], talim: ['#0f2f66', '#ffffff'], it: ['#0b2b30', '#7ff3e2'], hotel: ['#1d1426', '#f7e7c4'], savdo: ['#a3154c', '#ffffff'], bogi: ['#175a27', '#ffffff'], transport: ['#0b4ea2', '#ffffff'], shifo: ['#ffffff', '#c22525'] };
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const OWN = new Set(['Toshkent sirki', 'Navoiy teatri', 'Hazrati Imom majmuasi', 'Minor masjidi', 'Islom sivilizatsiyasi markazi', 'Ko‘kaldosh madrasasi', 'Anjumanlar saroyi', 'Humo Arena', 'Temuriylar tarixi muzeyi', 'Milliy stadion (Bunyodkor)', 'Paxtakor stadioni', 'Olimpiya stadioni', 'Yangi Toshkent stadioni', 'IT Park Uzbekistan', 'Raqamli texnologiyalar vazirligi', 'Hilton Tashkent City', 'Hotel Uzbekistan', 'Magic City', 'Magic Castle', 'Anhor yulduzi charxpalagi', 'Teleminora', 'Congress Hall']); // these carry their own lettering
export class Places {
  constructor(scene, W, data, detail) {
    this.W = W; this.s = scene; this.d = data; this.on = new Map(); this.R = detail ? 260 : 170; this.max = detail ? 26 : 13; this.t = 0; this.cell = new Map();
    for (const p of data.p) { const k = Math.floor(p[2] / 200) + '_' + Math.floor(-p[3] / 200); (this.cell.get(k) ?? this.cell.set(k, []).get(k)).push(p); }
  }
  *around(x, z, R) { const a = Math.ceil(R / 200), i0 = Math.floor(x / 200), j0 = Math.floor(z / 200); for (let i = -a; i <= a; i++) for (let j = -a; j <= a; j++) for (const p of this.cell.get((i0 + i) + '_' + (j0 + j)) ?? []) { const d = Math.hypot(p[2] - x, -p[3] - z); if (d < R) yield [d, p]; } }
  near(x, z, foot) { let b = 1e9, o = null; for (const [d, p] of this.around(x, z, 130)) { if (!foot && !p[4]) continue; const q = p[5], e = q ? Math.min(d, Math.hypot(q[0] - x, -q[1] - z)) : d, s = e - p[4] * 14; if (e < (foot ? 55 : 80) && s < b) { b = s; o = p; } } return o; }
  height(p) { const [, , , , x, y] = p[5], t = this.W.tiles.get(Math.floor(x / 500) + '_' + Math.floor(y / 500)); if (!t?.done) return null; for (const b of t.bld) if (inside(b.rings[0], x, -y)) return b.top; return 0; }
  plate(p, x, y, z, yaw, w, bare) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), F = '700 76px Overpass, Arial, sans-serif', T = bare ? p[0].toUpperCase() : p[0]; g.font = F; const tw = g.measureText(T).width, W0 = Math.ceil(Math.min(1400, tw + 90)), k = Math.min(1, 1024 / W0); c.width = Math.ceil(W0 * k); c.height = Math.ceil(128 * k); g.scale(k, k);
    const [bg, fg] = PLATE[p[1]]; if (!bare) { g.fillStyle = bg; g.fillRect(0, 0, W0, 128); g.strokeStyle = fg; g.globalAlpha = .55; g.lineWidth = 4; g.strokeRect(8, 8, W0 - 16, 112); g.globalAlpha = 1; } g.font = F; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = bare ? KINDS[p[1]][1] : fg; if (bare) { g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeText(T, W0 / 2, 68, W0 - 50); } g.fillText(T, W0 / 2, 68, W0 - 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const n = this.W.night.value, m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .06 + n * (bare ? 1.4 : .8), roughness: .45, ...(bare ? { alphaTest: .35, metalness: .1 } : {}) }), h = Math.min(w * 128 / W0, bare ? 4 : p[4] ? 2.3 : 1.35), q = new THREE.Group(), a = new THREE.Mesh(new THREE.PlaneGeometry(h * W0 / 128, h), m);
    a.receiveShadow = true; q.add(a); if (!bare) { const b = new THREE.Mesh(new THREE.BoxGeometry(h * W0 / 128 + .06, h + .06, .16), this.back ??= new THREE.MeshStandardMaterial({ color: '#33383d', roughness: .5 })); b.position.z = -.09; b.castShadow = true; q.add(b); } q.position.set(x, y, z); q.rotation.y = yaw; return q;
  }
  make(p) {
    const s = p[5], h = this.height(p); if (h === null) return null; const g = new THREE.Group(), yaw = Math.PI / 2 + s[2], nx = Math.cos(s[2]), nz = -Math.sin(s[2]), x = s[0] + nx * .22, z = -s[1] + nz * .22, w = Math.min(s[3] * .82, p[4] ? 24 : 12), low = h && h < 6.5, y = (low ? h + .75 : Math.min(4.7, h ? h - 1 : 4.7)) + s[6] * -1.7;
    g.add(this.plate(p, x, y, z, yaw, w)); if (p[4] && h > 13 && !s[6]) g.add(this.plate(p, s[0] - nx * .5, h + 2, -s[1] - nz * .5, yaw, Math.min(s[3] * .9, 34), true)); return g;
  }
  update(dt, x, z) {
    this.t -= dt; if (this.t > 0) return; this.t = .35; const l = [...this.around(x, z, this.R)].filter(e => e[1][5] && !OWN.has(e[1][0])).sort((a, b) => a[0] - b[0]).slice(0, this.max), keep = new Set(l.map(e => e[1])); let n = 0;
    for (const [p, g] of this.on) if (!keep.has(p)) { this.s.remove(g); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== this.back) { o.material.map.dispose(); o.material.dispose(); } } }); this.on.delete(p); }
    for (const [, p] of l) { if (this.on.has(p)) continue; const g = this.make(p); if (!g) continue; this.s.add(g); this.on.set(p, g); if (++n > 2) { this.t = .05; break; } } // a few at a time
  }
  light(n) { for (const g of this.on.values()) g.children.forEach((q, i) => { q.children[0].material.emissiveIntensity = .06 + n * (i ? 1.4 : .8); }); }
}
