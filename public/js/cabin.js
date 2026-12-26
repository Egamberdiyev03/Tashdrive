// Driver's view: dashboard, live gauges, screen, steering wheel, pillars and doors sized from the model's own windscreen.
import { tr } from './i18n.js';
import * as THREE from 'three';
const V = THREE.Vector3;
const STYLE = {
  cobalt: { dash: '#232527', low: '#3a3a38', trim: '#8f9496', lcd: 0, screen: [.2, .12, 0], head: '#bdb9ae' },
  malibu: { dash: '#17181a', low: '#5a3d2a', trim: '#a9a196', lcd: 0, screen: [.24, .15, 0], head: '#b9b5ab' },
  k5: { dash: '#151618', low: '#1d1e21', trim: '#b9bec2', lcd: 1, screen: [.3, .125, .02], wide: 1, head: '#8e8f90' },
  han: { dash: '#1a1614', low: '#6e2f1f', trim: '#6b4a2f', lcd: 1, screen: [.37, .215, .07], head: '#c9c2b4' },
  song: { dash: '#1b1c1f', low: '#2c3440', trim: '#8f989e', lcd: 1, screen: [.33, .19, .07], head: '#b4b3ae' },
  gentra: { dash: '#2a2a2a', low: '#5a5650', trim: '#8f9496', lcd: 0, screen: [.2, .12, 0], head: '#bdb9ae' },
  seal: { dash: '#17181b', low: '#39424c', trim: '#9aa3a8', lcd: 1, screen: [.35, .2, .07], head: '#a9abab' },
  damas: { dash: '#4a4b4b', low: '#5a5a58', trim: '#3c3d3d', lcd: 0, plain: 1, head: '#c9c7be' },
};
export function cabin(J, S, mapCanvas) {
  const st = STYLE[J.id], G = new THREE.Group(), [zb, zt] = J.cab.ws, [hb, ht] = J.cab.we, [yb, yt] = J.cab.y, W = J.W, side = J.cab.sh;
  const mat = (c, r = .78, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o }), M = { dash: mat(st.dash), low: mat(st.low, .6), trim: new THREE.MeshStandardMaterial({ color: st.trim, roughness: .32, metalness: .65 }), head: mat(st.head, .95, { side: 2 }), black: new THREE.MeshStandardMaterial({ color: '#08090a', roughness: .16 }), rim: mat('#131415', .55) };
  const add = (g, m, p = [0, 0, 0], r = [0, 0, 0], to = G) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.receiveShadow = true; to.add(o); return o; };
  const bar = (a, b, w, d, m) => { const A = new V(...a), B = new V(...b), g = new THREE.BoxGeometry(w, A.distanceTo(B), d), o = add(g, m); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(new V(0, 1, 0), B.clone().sub(A).normalize()); return o; };
  const ex = Math.min(.37, W * .42), eye = new V(ex, yt - (J.id === 'damas' ? .3 : .19), zt - (J.id === 'damas' ? .36 : .43)), zd = Math.min(zb - .28, eye.z + .66), top = yb - .055;
  // dashboard: profile in (z, y) pulled across the car
  const prof = (pts, w, m, x = 0) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3); return add(g, m, [x, 0, 0]); };
  const dw = W * 1.86; prof([[zb + .1, yb - .1], [zb - .06, top + .012], [zd + .1, top], [zd + .03, top - .018], [zd, top - .055], [zd + .015, top - .11], [zb + .1, top - .11]], dw, M.dash);
  prof([[zd + .012, top - .11], [zd - .004, top - .118], [zd - .004, top - .15], [zd + .012, top - .158], [zb, top - .158], [zb, top - .11]], dw, M.trim); prof([[zd + .012, top - .158], [zd + .05, top - .3], [zd + .1, top - .6], [zb, top - .6], [zb, top - .158]], dw, M.low);
  for (const x of st.plain ? [-W * .78, W * .78] : [-W * .8, -.1, .1, W * .8]) { const w = st.plain ? .12 : .15; add(new THREE.BoxGeometry(w, .06, .02), M.black, [x, top - .075, zd + .002]); for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(w * .95, .003, .012), M.trim, [x, top - .096 + k * .014, zd - .008]); }
  if (!st.plain) { add(new THREE.BoxGeometry(.26, .5, .5), M.dash, [0, top - .58, zd - .2], [.12, 0, 0]); add(new THREE.CylinderGeometry(.022, .03, .1, 16), M.trim, [0, top - .29, zd - .2]); }
  // gauges
  const c = document.createElement('canvas'); c.width = 768; c.height = 288; const g = c.getContext('2d'), ct = new THREE.CanvasTexture(c); ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = 4;
  const scr = t => new THREE.MeshStandardMaterial({ color: '#050607', roughness: .25, emissive: '#fff', emissiveMap: t, emissiveIntensity: 1 }), gm = scr(ct), gw = st.lcd ? .3 : .29, gy = top + (st.lcd ? .06 : .022), gz = zd + .055;
  if (st.lcd) { add(new THREE.BoxGeometry(gw + .02, .125, .018), M.black, [ex, gy, gz + .012], [.16, 0, 0]); } else { // binnacle hood over round dials
    const s = new THREE.Shape(); s.absellipse(0, 0, gw * .58, .1, 0, Math.PI, false, 0); s.lineTo(-gw * .54, -.06); s.absellipse(0, 0, gw * .54, .086, Math.PI, 0, true, 0); s.lineTo(gw * .58, -.06); s.lineTo(gw * .58, 0); add(new THREE.ExtrudeGeometry(s, { depth: .13, bevelEnabled: false, curveSegments: 20 }), M.dash, [ex, gy - .012, gz - .05]); add(new THREE.BoxGeometry(gw * 1.1, .13, .01), M.black, [ex, gy - .015, gz + .012]);
  }
  add(new THREE.PlaneGeometry(gw, gw * .375), gm, [ex, gy, gz], [0, Math.PI, 0]).rotation.set(.16, Math.PI, 0, 'YXZ');
  let mt, sm; if (st.screen) { const [w, h, up] = st.screen, x = st.wide ? ex - .33 : 0, y = st.wide ? gy : top - .02 + up; mt = new THREE.CanvasTexture(mapCanvas); mt.colorSpace = THREE.SRGBColorSpace; mt.repeat.set(1, h / w); mt.offset.set(0, (1 - h / w) / 2); add(new THREE.BoxGeometry(w + .018, h + .018, .014), M.black, [x, y, zd + .03], [.12, 0, 0]); sm = scr(mt); add(new THREE.PlaneGeometry(w, h), sm, [x, y, zd + .021], [0, 0, 0]).rotation.set(.12, Math.PI, 0, 'YXZ'); mt.userData = 1; }
  // steering wheel
  const col = new THREE.Group(), sw = new THREE.Group(); col.position.set(ex, top - (J.id === 'damas' ? .1 : .155), zd - .15); col.rotation.x = J.id === 'damas' ? .75 : .4; col.add(sw); G.add(col); const R = .178;
  add(new THREE.TorusGeometry(R, .0155, 14, 56), M.rim, [0, 0, 0], [0, 0, 0], sw); for (const a of [0, Math.PI]) add(new THREE.TorusGeometry(R, .0162, 10, 8, .5), M.trim, [0, 0, 0], [0, 0, a - .25], sw);
  { const s = new THREE.Shape(); s.moveTo(-.07, .045); s.quadraticCurveTo(0, .065, .07, .045); s.quadraticCurveTo(.085, 0, .05, -.055); s.quadraticCurveTo(0, -.075, -.05, -.055); s.quadraticCurveTo(-.085, 0, -.07, .045); add(new THREE.ExtrudeGeometry(s, { depth: .03, bevelSize: .006, bevelThickness: .008, bevelSegments: 3, curveSegments: 10 }), M.rim, [0, 0, -.012], [0, 0, 0], sw); }
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.11, .034, .014), M.rim, [s * .12, .004, .004], [0, 0, 0], sw); add(new THREE.BoxGeometry(.05, .022, .006), M.black, [s * .1, .004, -.006], [0, 0, 0], sw); } add(new THREE.BoxGeometry(.05, .12, .012), M.rim, [0, -.115, .004], [0, 0, 0], sw); add(new THREE.CylinderGeometry(.035, .04, .3, 12).rotateX(Math.PI / 2), M.dash, [0, 0, .16], [0, 0, 0], col);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.007, .009, .15, 8).rotateZ(Math.PI / 2), M.dash, [s * .11, .02, .06], [0, 0, s * .15], col);
  // pillars, header, roof lining, doors, mirror
  for (const s of [-1, 1]) {
    bar([s * (hb + .05), yb - .05, zb - .02], [s * (ht + .005), yt - .035, zt], .06, .075, M.head); bar([s * (ht + .005), yt - .035, zt], [s * (ht + .01), yt - .02, zt - 1], .06, .06, M.head);
    add(new THREE.BoxGeometry(.09, .5, zb - eye.z + .9), M.low, [s * (W * .93), side - .27, (zb + eye.z - .9) / 2]); add(new THREE.BoxGeometry(.1, .035, zb - eye.z + .9), M.dash, [s * (W * .925), side - .01, (zb + eye.z - .9) / 2]);
    bar([s * W * .9, side, eye.z - .32], [s * (ht + .01), yt - .02, eye.z - .4], .06, .13, M.head);
  }
  add(new THREE.BoxGeometry(ht * 2, .045, .1), M.head, [0, yt - .02, zt - .03]); add(new THREE.PlaneGeometry(ht * 2 + .06, 1.3).rotateX(Math.PI / 2), M.head, [0, yt + .012, zt - .66]);
  add(new THREE.CylinderGeometry(.008, .008, .07, 6), M.black, [0, yt - .06, zt + .02]); add(new THREE.BoxGeometry(.225, .062, .022), M.black, [0, yt - .105, zt], [-.12, -.25, 0]); add(new THREE.PlaneGeometry(.208, .048), new THREE.MeshStandardMaterial({ color: '#dfe6ea', metalness: 1, roughness: .03 }), [0, yt - .105, zt], [0, 0, 0]).position.add(new V(.003, 0, -.013)); G.children.at(-1).rotation.set(-.12, Math.PI - .25, 0, 'YXZ');
  G.traverse(o => { o.frustumCulled = false; });
  let tick = 0; const ev = S.ev, vmaxDial = Math.ceil((S.vmax ? 220 : J.id === 'damas' ? 140 : 240) / 20) * 20;
  const dial = (x, v, max, step, unit, red) => { const r = 118, A = q => Math.PI * (.8 + 1.4 * q); g.lineWidth = 3; g.strokeStyle = '#59636a'; g.beginPath(); g.arc(x, 146, r, A(0), A(1)); g.stroke(); g.font = '600 21px Overpass, Arial'; for (let i = 0; i <= max; i += step) { const a = A(i / max), hot = red && i >= red; g.strokeStyle = g.fillStyle = hot ? '#ff4a30' : '#f2f5f6'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + Math.cos(a) * r, 146 + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r - 14), 146 + Math.sin(a) * (r - 14)); g.stroke(); if (!unit.skip || !(i / step % 2)) g.fillText(unit.f ? unit.f(i) : i, x + Math.cos(a) * (r - 34), 148 + Math.sin(a) * (r - 34)); } g.fillStyle = '#9fb0b8'; g.font = '600 19px Overpass, Arial'; g.fillText(unit.t, x, 214); const a = A(Math.min(1, v / max)); g.strokeStyle = '#ff5a36'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.cos(a) * 16, 146 - Math.sin(a) * 16); g.lineTo(x + Math.cos(a) * (r - 20), 146 + Math.sin(a) * (r - 20)); g.stroke(); g.fillStyle = '#20272b'; g.beginPath(); g.arc(x, 146, 15, 0, 7); g.fill(); g.lineCap = 'butt'; };
  return {
    group: G, eye, hood: new V(0, yb + .16, zb - .1),
    update(car, night, gear) {
      sw.rotation.z = -car.steer * 8; gm.emissiveIntensity = night > .2 ? .75 : 2.6; if (sm) sm.emissiveIntensity = night > .2 ? .4 : 1.6; if (tick++ % 4) return; if (mt) mt.needsUpdate = true;
      const v = Math.abs(car.speed) * 3.6; g.fillStyle = '#06080a'; g.fillRect(0, 0, 768, 288); g.textAlign = 'center'; g.textBaseline = 'middle';
      if (st.lcd) {
        const q = ev ? Math.min(1, car.thr) : Math.min(1, car.rpm / 7000); g.fillStyle = '#fff'; g.font = '700 132px Overpass, Arial'; g.fillText(Math.round(v), 384, 138); g.font = '600 26px Overpass, Arial'; g.fillStyle = '#9fb7c4'; g.fillText(tr('km/soat'), 384, 222);
        for (const [x, d, p, t] of [[150, 1, q, tr(ev ? 'QUVVAT' : 'AYL/DAQ')], [618, -1, ev ? .78 : .62, tr(ev ? 'BATAREYA' : 'YOQILG‘I')]]) { g.lineWidth = 16; g.strokeStyle = '#1d2a31'; g.beginPath(); g.arc(x, 146, 96, Math.PI * .75, Math.PI * 2.25); g.stroke(); g.strokeStyle = d > 0 ? '#39b6ff' : '#4fd08a'; g.beginPath(); g.arc(x, 146, 96, Math.PI * .75, Math.PI * (.75 + 1.5 * p)); g.stroke(); g.fillStyle = '#9fb7c4'; g.font = '600 20px Overpass, Arial'; g.fillText(t, x, 236); g.fillStyle = '#fff'; g.font = '700 40px Overpass, Arial'; g.fillText(d > 0 ? gear : Math.round(p * 100) + '%', x, 148); }
      } else { if (st.plain) { dial(384, v, vmaxDial, 20, { t: tr('km/soat') }); } else { dial(200, car.rpm, 8000, 1000, { t: 'x1000', f: i => i / 1000 }, 6500); dial(568, v, vmaxDial, 20, { t: tr('km/soat'), skip: 1 }); } g.fillStyle = '#fff'; g.font = '700 38px Overpass, Arial'; g.fillText(gear, st.plain ? 620 : 384, 250); }
      ct.needsUpdate = true;
    },
    dispose() { G.traverse(o => { o.geometry?.dispose(); }); ct.dispose(); mt?.dispose(); },
  };
}
