// Map tiles: 500 m squares packed as deflated varints, four to a file. Decoding gives world metres (x east, z south).
import { inflateSync } from 'three/addons/libs/fflate.module.js';
import { fromB64 } from './mesh.js';
export const T = 500, G = .05;
const STRIDE = [2, 1, 1, 1, 1, 1, 1, 1, 4, 4, 2, 2, 5, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 1, 2, 1, 2, 1, 2, 1, 2, 7, 2];

const CY = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '’', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o‘', қ: 'q', ғ: 'g‘', ҳ: 'h' };
const roman = s => s.replace(/[а-яёўқғҳ]/gi, c => { const l = c.toLowerCase(), q = CY[l] ?? c; return l === c ? q : q.charAt(0).toUpperCase() + q.slice(1); }); // some streets are mapped in Cyrillic
const KIND = [[/^(ulits?[aiy]|ulis[aiy]|street|st\.?)$/i, 'ko‘chasi'], [/^(proezd|proyezd)$/i, 'o‘tish'], [/^tupik$/i, 'berk'], [/^(pereulok|proulok)$/i, 'tor'], [/^(prospekt|avenue)$/i, 'shoh ko‘chasi'], [/^(shosse|road)$/i, 'yo‘li']];
/** A street name in Uzbek spelling and order, whatever language it was mapped in: улица Навои, Tomaris Street, 2-й проезд Мустакиллик */
export function latin(s) {
  s = roman(s).replace(/\u200b/g, '').replace(/(\d)-(proezd|tupik)\b/gi, '$1 $2').replace(/\bstreet-(\d+)/i, '$1-ko‘chasi').replace(/\bko[`'´ʻʼ‘’]?cha/gi, m => m[0] + 'o‘cha').replace(/(\S*ko‘chasi)(?=[A-Z]).*$/, '$1').trim(); const w = s.split(/\s+/), i = w.findIndex(q => KIND.some(([r]) => r.test(q))); if (i < 0) return s;
  const k = KIND.find(([r]) => r.test(w[i]))[1]; w.splice(i, 1); if (!w.length) return s; if (k.includes('ko‘cha') || k === 'yo‘li') return w.some(q => /^ko‘cha/i.test(q)) ? w.join(' ') : w.join(' ') + ' ' + k;
  const n = w.findIndex(q => /^\d+(-(y|ya|chi|i))?$/i.test(q)), d = n < 0 ? '' : parseInt(w.splice(n, 1)[0]) + '-'; return (w.join(' ') + ' ' + d + k).trim();
}

export function decode(b64, ix, iy) {
  const b = inflateSync(fromB64(b64)); let p = 0;
  const vi = () => { let r = 0, s = 0, c; do { c = b[p++]; r |= (c & 127) << s; s += 7; } while (c > 127); return r; };
  const A = STRIDE.map(st => { const n = vi(); vi(); const o = new Int32Array(n), l = new Int32Array(st); for (let i = 0; i < n; i++) { const z = vi(), k = i % st; o[i] = l[k] += z & 1 ? -((z + 1) >> 1) : z >> 1; } return o; });
  const nl = vi(), names = JSON.parse(new TextDecoder().decode(b.subarray(p, p + nl)));
  const ox = ix * T, oz = -iy * T, X = v => ox + v * G, Z = v => oz - v * G, TAU = Math.PI / 128;
  const pts = (a, turn) => { const o = []; for (let i = 0; i < a.length; i += 3) o.push([X(a[i]), 0, Z(a[i + 1]), a[i + 2] * TAU + turn]); return o; };
  const poly = (h, v, st) => { const o = []; let k = 0; for (let i = 0; i < h.length; i += st) { const q = []; for (let j = 0; j < h[i]; j++, k += 2) q.push([X(v[k]), Z(v[k + 1])]); q.e = h.subarray(i + 1, i + st); o.push(q); } return o; };
  const bld = []; { const [h, l, v] = [A[12], A[13], A[14]]; let k = 0, r = 0; for (let i = 0; i < h.length; i += 5) { const rings = []; for (let q = 0; q < h[i]; q++) { const o = []; for (let j = 0; j < l[r]; j++, k += 2) o.push([ox + v[k] / 10, oz - v[k + 1] / 10]); r++; rings.push(o); } bld.push({ rings, top: h[i + 1] / 10, bot: h[i + 2] / 10, st: h[i + 3], shop: h[i + 4] & 1, roof: h[i + 4] >> 1 }); } }
  const trees = []; for (let i = 0; i < A[15].length; i += 2) trees.push([ox + A[15][i] / 4, oz - A[15][i + 1] / 4]);
  const four = a => { const o = []; for (let i = 0; i < a.length; i += 4) o.push([X(a[i]), Z(a[i + 1]), a[i + 2] * TAU, a[i + 3]]); return o; };
  const H = Math.PI / 2;
  return {
    ix, iy, ox, oz, key: ix + '_' + iy, V: A[0], layers: { road: A[1], pave: A[2], grass: A[3], yard: A[4], water: A[5] }, edgeN: A[6], edgeI: A[7],
    zebra: four(A[8]), bars: four(A[9]), lanes: poly(A[10], A[11], 2), bld, trees,
    lamps: pts(A[16], H), signals: pts(A[17], -H), stops: pts(A[18], H), signs: pts(A[19], -H), bench: pts(A[20], H), bins: pts(A[21], 0), fount: pts(A[22], 0), parked: pts(A[23], H),
    hedge: poly(A[24], A[25], 1), fence: poly(A[26], A[27], 1), wall: poly(A[28], A[29], 1), rail: poly(A[30], A[31], 1),
    roads: poly(A[32], A[33], 7).map(q => ({ p: q, a: q.e[0], b: q.e[1], c: 'petrulks'[q.e[2]], o: q.e[3] & 1, live: q.e[3] >> 1, w: q.e[4] / 10, n: q.e[5] ? latin(names[q.e[5] - 1]) : '' })),
  };
}
