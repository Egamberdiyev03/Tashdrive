// Procedural surface textures. Every function returns {map, normalMap, roughnessMap, ...}.
import * as THREE from 'three';

let seed = 1;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const reseed = s => { seed = s; };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// tileable value noise, n cells across, returned as Float32Array size*size
function noise(size, n, oct = 4) {
  const out = new Float32Array(size * size);
  let amp = 0.5;
  for (let o = 0; o < oct; o++, n *= 2, amp /= 2) {
    const g = new Float32Array(n * n).map(rnd);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n;
        const a = g[y0 * n + x0], b = g[y0 * n + x1], c = g[y1 + x0], d = g[y1 + x1];
        out[y * size + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
  }
  return out;
}

function tex(c, srgb, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function fill(size, f) { // f(i,x,y) -> [r,g,b]
  const c = canvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const v = f(i, x, y);
    d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

function normalFrom(h, w, hgt, k) {
  const c = canvas(w, hgt), g = c.getContext('2d'), im = g.createImageData(w, hgt), d = im.data;
  for (let y = 0, i = 0; y < hgt; y++) for (let x = 0; x < w; x++, i++) {
    const l = h[y * w + ((x + w - 1) % w)], r = h[y * w + ((x + 1) % w)];
    const u = h[((y + hgt - 1) % hgt) * w + x], b = h[((y + 1) % hgt) * w + x];
    const nx = (l - r) * k, ny = (b - u) * k, q = 1 / Math.hypot(nx, ny, 1);
    d[i * 4] = (nx * q * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny * q * 0.5 + 0.5) * 255; d[i * 4 + 2] = (q * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

export function asphalt(S) {
  reseed(11);
  const big = noise(S, 4, 5), mid = noise(S, 32, 3), h = new Float32Array(S * S);
  const stone = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) stone[i] = rnd();
  // hairline cracks
  const cr = canvas(S, S), g = cr.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    let x = S * (0.2 + 0.6 * rnd()), y = S * (0.2 + 0.6 * rnd()), a = rnd() * 6.3;
    g.lineWidth = S / 700 * (1 + rnd()); g.globalAlpha = 0.3 + rnd() * 0.3; g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 26; j++) {
      a += (rnd() - 0.5) * 1.3; x += Math.cos(a) * S / 75; y += Math.sin(a) * S / 75;
      if (x < 9 || y < 9 || x > S - 9 || y > S - 9) break;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const cd = g.getImageData(0, 0, S, S).data;
  for (let i = 0; i < S * S; i++) h[i] = stone[i] * 0.55 + mid[i] * 0.5 - cd[i * 4] / 255 * 1.5;
  const map = fill(S, i => {
    const s = stone[i], v = 74 + (big[i] - 0.5) * 34 + (mid[i] - 0.5) * 16 + (s > 0.93 ? 42 * rnd() : (s - 0.5) * 24) - cd[i * 4] / 255 * 24;
    return [v * 1.0, v * 0.99, v * 0.965];
  });
  const rough = fill(S, i => { const v = 205 + (big[i] - 0.5) * 70 + (stone[i] - 0.5) * 40; return [0, v, 0]; });
  return { map: tex(map, true, 16), normalMap: tex(normalFrom(h, S, S, 1.1)), roughnessMap: tex(rough) };
}

export function paving(S) { // 2 m tile: 8x8 square slabs in staggered courses
  reseed(23);
  const n = noise(S, 8, 4), h = new Float32Array(S * S), N = 8, tone = Array.from({ length: N * N }, () => rnd()), q = S / N, j = S / 170;
  const cell = (x, y) => { const r = y / q | 0, xx = (x + (r % 2) * q / 2) % S; return [xx / q | 0, r, xx % q, y % q]; };
  const map = fill(S, (i, x, y) => {
    const [cx, cy, lx, ly] = cell(x, y), e = Math.min(lx, ly, q - lx, q - ly), gap = e < j;
    h[i] = gap ? 0 : Math.min(1, 0.7 + (e - j) / 6) + n[i] * 0.12;
    const t = tone[cy * N + cx], v = (gap ? 92 : 150 + t * 26 + (n[i] - 0.5) * 44 + (rnd() - 0.5) * 12);
    return [v, v * 0.965, v * 0.905];
  });
  return { map: tex(map, true, 16), normalMap: tex(normalFrom(h, S, S, 2)) };
}

export function yard(S) { // trodden earth, gravel and thin grass
  reseed(31);
  const a = noise(S, 5, 5), b = noise(S, 40, 3), h = new Float32Array(S * S);
  const map = fill(S, i => {
    const s = rnd(), gr = THREE.MathUtils.smoothstep(a[i] + (b[i] - 0.5) * 0.5, 0.42, 0.56), v = 0.8 + s * 0.4;
    h[i] = b[i] + s * 0.4;
    return [(136 * (1 - gr) + 84 * gr) * v, (121 * (1 - gr) + 98 * gr) * v, (98 * (1 - gr) + 52 * gr) * v];
  });
  return { map: tex(map, true, 8), normalMap: tex(normalFrom(h, S, S, 1.2)) };
}

export function plain(S, base, spread, k = 1.2, cells = 24) {
  reseed(47);
  const n = noise(S, cells, 4), m = noise(S, 4, 3);
  const map = fill(S, i => { const v = 1 + (n[i] - 0.5) * spread + (m[i] - 0.5) * spread + (rnd() - 0.5) * spread * 0.4; return base.map(c => c * v); });
  return { map: tex(map, true), normalMap: tex(normalFrom(n, S, S, k * 3)) };
}

/* Facades. One texture holds BAYS x FLOORS window modules so neighbouring windows differ.
   Three layers are painted together: colour, height (-> normal map), and orm (g roughness, b metalness) plus emissive for night. */
export const BAYS = 6, FLOORS = 4;
const HEX = ['#dfe3e4', '#cfc6b4', '#b9b0a0', '#e8dfcc', '#8d9aa2', '#c9b7a0'];

function layers(W, H) {
  const mk = f => { const c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = f; g.fillRect(0, 0, W, H); return g; };
  return { col: mk('#fff'), hgt: mk('#808080'), orm: mk('rgb(0,225,0)'), emi: mk('#000'), W, H };
}
const rect = (L, x, y, w, h, col, hgt, orm) => {
  if (col) { L.col.fillStyle = col; L.col.fillRect(x, y, w, h); }
  if (hgt != null) { L.hgt.fillStyle = `rgb(${hgt},${hgt},${hgt})`; L.hgt.fillRect(x, y, w, h); }
  if (orm) { L.orm.fillStyle = orm; L.orm.fillRect(x, y, w, h); }
};
const GLASS = 'rgb(0,14,190)', MATT = 'rgb(0,225,0)', FRAME = 'rgb(0,110,0)';

function glass(L, x, y, w, h, tint, lit = 0.3) {
  rect(L, x, y, w, h, null, 40, GLASS);
  const g = L.col.createLinearGradient(x, y, x + w * 0.3, y + h);
  g.addColorStop(0, tint[0]); g.addColorStop(1, tint[1]); L.col.fillStyle = g; L.col.fillRect(x, y, w, h);
  const on = rnd() < lit, r = rnd();
  if (r < 0.5) { // curtains / blinds behind the glass
    const c = HEX[rnd() * 6 | 0]; L.col.globalAlpha = 0.5; L.col.fillStyle = c;
    if (r < 0.2) L.col.fillRect(x, y, w, h * (0.25 + rnd() * 0.5));
    else { const k = w * (0.12 + rnd() * 0.25); L.col.fillRect(x, y, k, h); L.col.fillRect(x + w - k, y, k, h); }
    L.col.globalAlpha = 1;
  }
  if (on) {
    const warm = rnd() < 0.7 ? [255, 190, 110] : [215, 228, 255], g2 = L.emi.createRadialGradient(x + w / 2, y + h * 0.2, 1, x + w / 2, y + h * 0.4, Math.max(w, h) * 0.8), k = 0.5 + rnd() * 0.5;
    g2.addColorStop(0, `rgb(${warm.map(v => v * k | 0)})`); g2.addColorStop(1, `rgb(${warm.map(v => v * k * 0.35 | 0)})`);
    L.emi.fillStyle = g2; L.emi.fillRect(x, y, w, h);
  }
  // shadow cast on the glass by the reveal
  const s = L.col.createLinearGradient(0, y, 0, y + h * 0.28); s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)');
  L.col.fillStyle = s; L.col.fillRect(x, y, w, h * 0.28);
}
function grime(L, a = 0.16) { // rain streaks and blotches
  const { W, H, col } = L;
  for (let i = 0; i < 240; i++) {
    const x = rnd() * W, y = rnd() * H, l = H * (0.03 + rnd() * 0.18), g = col.createLinearGradient(0, y, 0, y + l), d = rnd() < 0.6 ? '60,50,38' : '255,250,240';
    g.addColorStop(0, `rgba(${d},${a * rnd()})`); g.addColorStop(1, `rgba(${d},0)`); col.fillStyle = g; col.fillRect(x, y, 1 + rnd() * W / 160, l);
  }
}
function finish(L, k = 2.2) {
  const { W, H } = L, d = L.hgt.getImageData(0, 0, W, H).data, h = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) h[i] = d[i * 4] / 255;
  const orm = tex(L.orm.canvas);
  return { map: tex(L.col.canvas, true), normalMap: tex(normalFrom(h, W, H, k)), roughnessMap: orm, metalnessMap: orm, emissiveMap: tex(L.emi.canvas, true) };
}
function speckle(L, amt) {
  const im = L.col.getImageData(0, 0, L.W, L.H), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const v = (rnd() - 0.5) * amt; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  L.col.putImageData(im, 0, 0);
}

export function facade(kind, S) {
  reseed(100 + kind * 17);
  const W = S, H = S * 0.75 | 0, L = layers(W, H), bw = W / BAYS, fh = H / FLOORS;
  const base = { 0: '#e9e0cf', 1: '#dcd6ca', 2: '#e3d9c6', 3: '#7e8c94', 6: '#e8e6e0', 7: '#c79a74', 8: '#dedcd6', 9: '#e2c793' }[kind];
  rect(L, 0, 0, W, H, base, 150, MATT); speckle(L, 16);
  if (kind !== 3) grime(L);
  for (let f = 0; f < FLOORS; f++) for (let b = 0; b < BAYS; b++) {
    const x = b * bw, y = f * fh, u = bw / 100, v = fh / 100;
    const win = (x0, y0, w, h, mull, frame = '#f2f2ee', tint = ['#2b3a44', '#55656c']) => {
      const X = x + x0 * u, Y = y + y0 * v, WW = w * u, HH = h * v, t = Math.max(2, 3 * u);
      rect(L, X - t, Y - t, WW + 2 * t, HH + 2 * t, frame, 110, FRAME);
      for (let m = 0; m < mull; m++) glass(L, X + m * WW / mull + t / 3, Y, WW / mull - t * 0.7, HH, tint, 0.28);
      rect(L, X - 2 * t, Y + HH + t, WW + 4 * t, t * 1.3, '#c9c4b8', 215, MATT);
      L.col.fillStyle = 'rgba(0,0,0,.28)'; L.col.fillRect(X - 2 * t, Y + HH + t * 2.3, WW + 4 * t, t);
    };
    if (kind === 0) win(28, 26, 44, 42, 2);
    if (kind === 1) { // prefabricated panels with relief ornament, as on Tashkent apartment blocks
      rect(L, x, y, bw, Math.max(1, v), '#a8a294', 60); rect(L, x, y, Math.max(1, u), fh, '#a8a294', 60);
      if (b % 3 === 1) { // glazed loggia
        rect(L, x + 7 * u, y + 8 * v, 86 * u, 86 * v, '#b8b3a6', 90);
        for (let m = 0; m < 4; m++) glass(L, x + (10 + m * 20.5) * u, y + 12 * v, 18.5 * u, 40 * v, ['#33424a', '#6b7a7e'], 0.3);
        rect(L, x + 7 * u, y + 56 * v, 86 * u, 36 * v, ['#d8d2c2', '#b9c5c6', '#d5c3a2'][rnd() * 3 | 0], 190, MATT);
        for (let m = 0; m < 9; m++) rect(L, x + (9 + m * 9.4) * u, y + 58 * v, 1.2 * u, 32 * v, 'rgba(70,60,50,.35)', 150);
      } else {
        win(24, 20, 52, 48, 3 - (b % 2));
        L.col.strokeStyle = 'rgba(120,98,70,.38)'; L.hgt.strokeStyle = '#d2d2d2'; // girih band
        for (const g of [L.col, L.hgt]) { g.lineWidth = 1.6 * u; for (let k = 0; k < 6; k++) { const cx = x + (10 + k * 16) * u, cy = y + 87 * v, r = 6.6 * u; g.beginPath(); for (let s = 0; s < 8; s++) { const a = s * Math.PI * 3 / 4; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8); } g.closePath(); g.stroke(); } }
      }
    }
    if (kind === 2) { // stone office with pilasters
      for (let k = 0; k < 4; k++) rect(L, x, y + k * 25 * v, bw, Math.max(1, 0.8 * v), 'rgba(120,105,85,.45)', 110);
      rect(L, x - 9 * u, y, 18 * u, fh, '#efe7d6', 205); rect(L, x + 9 * u, y, 1.6 * u, fh, 'rgba(80,65,45,.35)');
      win(24, 14, 52, 66, 2, '#5a5148', ['#25333c', '#4f6068']);
    }
    if (kind === 3) { // curtain wall
      glass(L, x, y + 10 * v, bw, 90 * v, ['#35525f', '#5f8291'], 0.34);
      rect(L, x, y, bw, 12 * v, '#3f5a66', 60, 'rgb(0,60,120)');
      rect(L, x, y + 11 * v, bw, 1.6 * v, '#aab4b8', 170, 'rgb(0,90,200)');
      for (const m of [0, 50]) rect(L, x + m * u, y, 2.2 * u, fh, '#aab4b8', 190, 'rgb(0,90,200)');
    }
    if (kind === 7) { // brick apartment block with white window surrounds
      L.col.fillStyle = 'rgba(95,60,38,.34)'; L.hgt.fillStyle = '#7c7c7c'; const bh = 4 * v; for (let r = 0; r < 25; r++) { L.col.fillRect(x, y + r * bh, bw, Math.max(1, .7 * v)); L.hgt.fillRect(x, y + r * bh, bw, Math.max(1, .7 * v)); for (let c = 0; c < 9; c++) if (rnd() < .5) { L.col.fillStyle = `rgba(${rnd() < .5 ? '80,45,28' : '235,200,165'},${rnd() * .22})`; L.col.fillRect(x + (c + (r % 2) / 2) * bw / 9, y + r * bh, bw / 9, bh); L.col.fillStyle = 'rgba(95,60,38,.34)'; } }
      rect(L, x, y + 92 * v, bw, 8 * v, '#ddd6c8', 200, MATT);
      if (b % 3 === 1) { rect(L, x + 6 * u, y + 6 * v, 88 * u, 86 * v, '#efece4', 95); for (let m = 0; m < 5; m++) glass(L, x + (9 + m * 16.6) * u, y + 10 * v, 15 * u, 44 * v, ['#2d3b43', '#66767c'], .32); rect(L, x + 6 * u, y + 57 * v, 88 * u, 35 * v, ['#b98660', '#e6e0d2', '#8fa7a6'][rnd() * 3 | 0], 195, MATT); rect(L, x + 6 * u, y + 56 * v, 88 * u, 2.4 * v, '#f4f2ec', 230); }
      else { rect(L, x + 19 * u, y + 13 * v, 62 * u, 62 * v, '#ece7db', 185, MATT); win(25, 18, 50, 50, 2 + b % 2, '#fbfbf8'); }
    }
    if (kind === 8) { // new-build: pale panels, bronze fins, floor-high glass
      const wide = b % 2; rect(L, x, y, bw, 9 * v, '#c9c5bb', 190, MATT); rect(L, x, y + 9 * v, bw, 1.4 * v, '#4a4038', 90);
      if (wide) { rect(L, x + 4 * u, y + 11 * v, 92 * u, 88 * v, '#2c2622', 60, FRAME); for (let m = 0; m < 3; m++) glass(L, x + (6 + m * 30) * u, y + 13 * v, 28 * u, 84 * v, ['#27414f', '#6c8c9a'], .36); L.col.fillStyle = 'rgba(200,220,228,.28)'; L.col.fillRect(x + 4 * u, y + 64 * v, 92 * u, 34 * v); rect(L, x + 3 * u, y + 62 * v, 94 * u, 2 * v, '#8a6a48', 230, 'rgb(0,90,170)'); }
      else { rect(L, x + 30 * u, y + 11 * v, 40 * u, 88 * v, '#2c2622', 60, FRAME); glass(L, x + 32 * u, y + 13 * v, 36 * u, 84 * v, ['#27414f', '#6c8c9a'], .36); for (const m of [6, 14, 22, 76, 84, 92]) rect(L, x + m * u, y + 11 * v, 3 * u, 88 * v, '#8a6a48', 235, 'rgb(0,100,140)'); }
    }
    if (kind === 9) { // mid-century plaster facade with arched surrounds
      rect(L, x, y + 90 * v, bw, 3 * v, '#f5ecd8', 215, MATT); rect(L, x, y + 96 * v, bw, 4 * v, '#f5ecd8', 235, MATT); rect(L, x - 6 * u, y, 12 * u, 90 * v, '#efdfbd', 195); for (let k = 0; k < 5; k++) rect(L, x - 6 * u, y + k * 18 * v, 12 * u, 1.2 * v, 'rgba(120,90,50,.35)', 150);
      for (const g of [L.col, L.hgt]) { g.fillStyle = g === L.col ? '#f7f0df' : '#dcdcdc'; g.beginPath(); g.moveTo(x + 22 * u, y + 82 * v); g.lineTo(x + 22 * u, y + 26 * v); g.quadraticCurveTo(x + 50 * u, y + 2 * v, x + 78 * u, y + 26 * v); g.lineTo(x + 78 * u, y + 82 * v); g.fill(); } win(29, 26, 42, 52, 2, '#fdfaf2', ['#27343b', '#58686e']); rect(L, x + 46 * u, y + 9 * v, 8 * u, 11 * v, '#e9dcc0', 245);
    }
    if (kind === 6) { // Hotel Uzbekistan: sun-screen lattice in front of dark glazing
      rect(L, x, y, bw, fh, '#3a4348', 20, 'rgb(0,90,40)'); if (rnd() < 0.45) { L.emi.fillStyle = 'rgb(200,150,90)'; L.emi.fillRect(x + 6 * u, y + 10 * v, bw * 0.85, fh * 0.7); }
      rect(L, x, y, bw, 11 * v, '#efede6', 200, MATT);
      for (const g of [L.col, L.hgt, L.orm, L.emi]) {
        g.strokeStyle = g === L.col ? '#f1efe8' : g === L.hgt ? '#f0f0f0' : g === L.orm ? MATT : '#000';
        for (let k = 0; k < 2; k++) {
          const cx = x + (25 + k * 50) * u;
          g.lineWidth = 7 * u; g.strokeRect(cx - 22 * u, y + 11 * v, 44 * u, 88 * v);
          g.lineWidth = 5 * u; g.beginPath(); g.moveTo(cx, y + 11 * v); g.quadraticCurveTo(cx + 30 * u, y + 55 * v, cx, y + 99 * v); g.quadraticCurveTo(cx - 30 * u, y + 55 * v, cx, y + 11 * v); g.stroke();
        }
      }
    }
  }
  return finish(L, kind === 6 ? 4 : 2.4);
}

const SIGNS = ['DORIXONA', 'KAFE', 'NON', 'MARKET', 'BANK', 'SARTAROSHXONA', 'GULLAR', 'KITOBLAR', 'OSHXONA', 'CHOYXONA', 'POYABZAL', 'OPTIKA'];
export function shops(S) { // street-level band, 12 bays x 1 floor
  reseed(777);
  const N = 12, W = S * 2, H = S / 4 | 0, L = layers(W, H), bw = W / N, u = bw / 100, v = H / 100;
  rect(L, 0, 0, W, H, '#cfc5b3', 150, MATT); speckle(L, 14);
  const cols = ['#14532d', '#7f1d1d', '#1e3a8a', '#f3efe6', '#b45309', '#1f2937', '#0f766e', '#9a3412', '#f3efe6', '#312e81', '#374151', '#166534'];
  for (let b = 0; b < N; b++) {
    const x = b * bw, c = cols[b];
    rect(L, x, 0, 5 * u, H, '#b9ad98', 210); rect(L, x + 95 * u, 0, 5 * u, H, '#b9ad98', 210);
    rect(L, x + 5 * u, 24 * v, 90 * u, 70 * v, '#2a2a2a', 70, FRAME);
    const door = b % 3 === 1;
    for (let m = 0; m < 3; m++) glass(L, x + (7 + m * 29.4) * u, (door && m === 1 ? 27 : 27) * v, 27.4 * u, (door && m === 1 ? 72 : 60) * v, ['#2c3a40', '#6d7a7c'], 0.85);
    rect(L, x + 5 * u, 5 * v, 90 * u, 19 * v, c, 225, 'rgb(0,90,0)');
    for (const g of [L.col, L.emi]) {
      g.fillStyle = c === '#f3efe6' ? '#a11d1d' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${11 * v}px "Overpass", Arial, sans-serif`; g.fillText(SIGNS[b], x + bw / 2, 15 * v, 82 * u);
    }
    rect(L, x, 94 * v, bw, 6 * v, '#8d8577', 190);
  }
  return finish(L, 2);
}

export function plate() { // Uzbek-format number plate
  const c = canvas(512, 112), g = c.getContext('2d');
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 512, 112); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(5, 5, 502, 102);
  g.fillStyle = '#111'; g.font = '700 78px "Overpass", Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillText('01', 58, 62); g.fillRect(104, 6, 4, 100); g.fillText('T 001 SH', 278, 62, 290);
  [['#0099b5', 26], ['#fff', 40], ['#1eb53a', 54]].forEach(([f, y]) => { g.fillStyle = f; g.fillRect(446, y, 48, 14); });
  g.fillStyle = '#0b7285'; g.font = '700 24px Arial'; g.fillText('UZ', 470, 86);
  return tex(c, true);
}

export function glow() {
  const c = canvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
