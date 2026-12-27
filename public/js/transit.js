// Traffic lights at the city's junctions, and Shota Rustaveli's busway: its platforms and buses.
import * as THREE from 'three';
import { get } from './early.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KERB } from './mesh.js';
import { T } from './tiles.js';

const CYCLE = 44, V3 = THREE.Vector3;
/** One light at time t. kind 0 and 1: the two streets of a junction, 2: a crossing on its own. Returns [2 green / 1 yellow / 0 red, seconds left]. */
export function lamp(kind, off, t) {
  const c = (((t + off + (kind === 1 ? 22 : 0)) % CYCLE) + CYCLE) % CYCLE, g = kind === 2 ? 30 : 18;
  return c < g ? [2, g - c] : c < g + 3 ? [1, g + 3 - c] : [0, CYCLE - c];
}
const LAMP = `float c=mod(uT+vO+(vK>.5&&vK<1.5?22.:0.),44.),g=vK>1.5?30.:18.;float s=c<g?2.:c<g+3.?1.:0.,left=c<g?g-c:44.-c;float blink=c<g&&c>g-3.?step(.5,fract(c*1.25)):1.;
  vec3 R=vec3(1.,.045,.02),Y=vec3(1.,.46,0.),G=vec3(.02,1.,.28);vec3 now=s>1.5?G*blink:s>.5?Y:R;float hot=s<.5&&c>42.4?1.:0.;vec3 q;
  if(vS<2.5){vec3 k=vS<.5?R:vS<1.5?Y:G;float on=(vS<.5&&s<.5)||(vS>.5&&vS<1.5&&(s>.5&&s<1.5||hot>.5))||(vS>1.5&&s>1.5)?1.:0.;if(vS>1.5)on*=blink;q=k*mix(.03,1.9,on);}
  else if(vS<3.5)q=now*1.5;
  else{vec2 p=vec2(fract(vMapUv.x*2.)*1.3-.15,vMapUv.y*1.16-.08);float n=floor(min(99.,left)+.999),d=vMapUv.x<.5?floor(n/10.):mod(n,10.);
    float a=0.;vec2 h=vec2(.5,0.);
    #define SEG(on,x0,y0,x1,y1) if(on){vec2 A=vec2(x0,y0),B=vec2(x1,y1),D=B-A;float z=clamp(dot(p-A,D)/dot(D,D),0.,1.);a=max(a,1.-smoothstep(.055,.085,length((p-A-D*z)*vec2(1.,1.4))));}
    SEG(d!=1.&&d!=4.,.25,.9,.75,.9)SEG(d!=0.&&d!=1.&&d!=7.,.25,.5,.75,.5)SEG(d!=1.&&d!=4.&&d!=7.,.25,.1,.75,.1)
    SEG(d!=5.&&d!=6.,.8,.55,.8,.85)SEG(d!=2.,.8,.15,.8,.45)SEG(d==0.||d==4.||d==5.||d==6.||d==8.||d==9.,.2,.55,.2,.85)SEG(d==0.||d==2.||d==6.||d==8.,.2,.15,.2,.45)
    if(n<10.&&vMapUv.x<.5)a=0.;if(s>.5&&s<1.5)a=0.;q=mix(vec3(.01),now*2.4,a);}
  diffuseColor.rgb=q;`;

export async function transit({ scene, W, Q, base, std, put, post, wall }) {
  const json = f => get(base + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }), [sig, bus, div] = await Promise.all([json('signals.json'), json('bus.json'), json('divide.json')]); W.divide = div;
  const rows = key => { const a = sig[key] ?? [], o = []; for (let i = 0; i < a.length; i += 6) { const h = a[i + 2] * Math.PI / 128, x = a[i] / 10, z = a[i + 1] / 10; o.push({ x, z, h, hx: Math.cos(h), hz: -Math.sin(h), arm: a[i + 3] / 10, k: a[i + 4], o: a[i + 5] }); } return o; };
  W.stopLines = key => rows(key).map(e => [e.x + e.hz * e.arm, e.z - e.hx * e.arm, e.h, Math.min(16, Math.max(3, Math.abs(e.arm) * 2 - 2))]); // middle of the lanes the light rules

  /* ---- lights ---- */
  const metal = std({ color: '#5a6163', roughness: .5, metalness: .55, vertexColors: true }), glass = new THREE.MeshBasicMaterial({ map: new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1) }); glass.map.needsUpdate = true;
  glass.onBeforeCompile = s => {
    s.uniforms.uT = W.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 sig;varying float vS,vK,vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=sig.x;vK=sig.y;vO=sig.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;varying float vS,vK,vO;').replace('#include <map_fragment>', LAMP);
  };
  const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(c); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const box = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), cyl = (a, b, h, x, y, z, c) => tint(new THREE.CylinderGeometry(a, b, h, 7, 1, true).translate(x, y, z), c);
  const slot = (g, s, e) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = s; a[i * 3 + 1] = e.k; a[i * 3 + 2] = e.o; } g.setAttribute('sig', new THREE.BufferAttribute(a, 3)); return g; };
  const HI = 5.75;
  function* signals(t) {
    const L = rows(t.key); t.sig = L; if (!L.length) return; const M = [], N = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), one = new V3(1, 1, 1);
    for (const e of L) {
      const y0 = W.onRoad(e.x, e.z) ? 0 : KERB; post(e.x, e.z, .13); m4.compose(new V3(e.x - t.ox, y0, e.z - t.oz), q.setFromAxisAngle(up, e.h - Math.PI / 2), one); // local +z looks at the drivers, +x is to the right of their way
      const over = Math.abs(e.arm) > 2.7, H = over ? 6.1 : 3.5, reach = Math.min(Math.abs(e.arm), 7.5) * Math.sign(e.arm), g = [cyl(.07, .11, H, 0, H / 2, 0, 1), cyl(.17, .2, .5, 0, .25, 0, .8), box(.48, 1.4, .24, 0, 2.95, .14, .12)], l = [];
      const head = (x, y, z) => { for (let i = 0; i < 3; i++) l.push(slot(new THREE.CircleGeometry(.175, 14).translate(x, y + .43 - i * .43, z), i, e)); };
      for (let i = 0; i < 3; i++) g.push(box(.38, .03, .16, 0, 3.57 - i * .43, .33, .12)); head(0, 2.95, .265); l.push(slot(new THREE.PlaneGeometry(.055, 1.7).translate(0, 1.4, .125), 3, e));
      if (over) {
        g.push(box(Math.abs(reach) + .2, .11, .11, -reach / 2, HI + .22, 0, 1), box(.62, 1.72, .26, -reach, HI - .1, .1, .12), box(.86, .68, .16, -reach + Math.sign(reach) * .8, HI + .1, .1, .12)); for (let i = 0; i < 3; i++) g.push(box(.48, .03, .2, -reach, HI + .67 - i * .53, .32, .12));
        for (let i = 0; i < 3; i++) l.push(slot(new THREE.CircleGeometry(.225, 16).translate(-reach, HI + .43 - i * .53, .235), i, e));
        l.push(slot(new THREE.PlaneGeometry(.74, .57).translate(-reach + Math.sign(reach) * .8, HI + .1, .185), 4, e), slot(new THREE.PlaneGeometry(Math.abs(reach) - 1.3, .06).translate(-reach / 2 + Math.sign(reach) * .45, HI + .22, .06), 3, e));
      }
      M.push(mergeGeometries(g).applyMatrix4(m4)); N.push(mergeGeometries(l).applyMatrix4(m4)); g.forEach(o => o.dispose()); l.forEach(o => o.dispose()); if (M.length % 6 === 0) yield;
    }
    const a = mergeGeometries(M), b = mergeGeometries(N); a.computeBoundingSphere(); b.computeBoundingSphere(); put(t, new THREE.Mesh(a, metal), { far: 520, shadow: true }); put(t, new THREE.Mesh(b, glass), { far: 700, receive: false }); yield;
  }

  /* ---- the busway ---- */
  const q = []; for (let i = 0; i < bus.l.length; i += 2) q.push([bus.l[i] / 10, bus.l[i + 1] / 10]);
  const way = (p, dir) => { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { q: p, d, L: d.at(-1), off: 1.75, c: 'b', dir, w: 7.2, o: 1, m: p[p.length >> 1] }; };
  const A = way(q, 1), B = way([...q].reverse(), -1); A.stops = bus.s.filter(e => e[1] > 0).map(e => e[0]).sort((a, b) => a - b); B.stops = bus.s.filter(e => e[1] < 0).map(e => B.L - e[0]).sort((a, b) => a - b); W.busway = [A, B];
  const at = (e, s, o) => { let i = 1; while (i < e.d.length - 1 && e.d[i] < s) i++; const a = e.q[i - 1], b = e.q[i], l = e.d[i] - e.d[i - 1] || 1, t = (s - e.d[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [a[0] + dx * l * t - dz * o, a[1] + dz * l * t + dx * o, dx, dz]; };
  const plats = [A, B].flatMap(e => e.stops.map(s => { const p = at(e, s, 4.65); return { x: p[0], z: p[1], a: Math.atan2(-p[3], p[2]) }; })); // local x runs along the platform, +z faces the cars, -z the bus
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const name = canvas(512, 64, g => { g.fillStyle = '#0c5f56'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#fff'; g.font = '700 34px Overpass, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SHOTA RUSTAVELI  38 · 57 · 58', 256, 35); }), nameM = std({ map: name, roughness: .4 });
  const platM = std({ vertexColors: true, roughness: .55, metalness: .15 }), pane = new THREE.MeshPhysicalMaterial({ color: '#a7c2c4', transparent: true, opacity: .3, roughness: .05, depthWrite: false });
  const col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }, bx = (w, h, d, x, y, z, c) => col(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const platG = mergeGeometries([bx(34, .16, 1.62, 0, .02, 0, '#8e8f8c'), bx(34, .012, .14, 0, .105, -.6, '#e8b512'), ...[-10.5, -3.5, 3.5, 10.5].flatMap(x => [bx(.12, 2.7, .12, x, 1.4, .45, '#2d3639'), bx(6.6, .09, .1, x, 2.62, .1, '#2d3639')]), bx(26, .1, 1.75, 0, 2.78, -.05, '#eceeed'), bx(26, .18, .06, 0, 2.74, -.93, '#0c8f7e'), ...[-7, 0, 7].flatMap(x => [bx(3.2, .07, .4, x, .55, .3, '#8a5a34'), bx(.08, .42, .34, x - 1.3, .3, .3, '#2d3639'), bx(.08, .42, .34, x + 1.3, .3, .3, '#2d3639')]), bx(34, .09, .05, 0, 1.05, .74, '#a9b0b2'), ...Array.from({ length: 18 }, (_, i) => bx(.05, 1.0, .05, -17 + i * 2, .55, .74, '#a9b0b2'))]);
  const paneG = mergeGeometries([-7, 0, 7].map(x => new THREE.BoxGeometry(6.4, 1.5, .03).translate(x, 1.75, .47))), signG = new THREE.PlaneGeometry(5, .5).rotateY(Math.PI).translate(0, 2.42, -.4);
  function* platforms(t) {
    for (const p of plats) {
      if (Math.floor(p.x / T) !== t.ix || Math.floor(-p.z / T) !== t.iy) continue; const m = new THREE.Matrix4().makeRotationY(p.a).setPosition(p.x - t.ox, KERB, p.z - t.oz), c = Math.cos(p.a), s = Math.sin(p.a), w = (u, v) => [p.x + c * u + s * v, p.z - s * u + c * v];
      const add = (g, M, o) => { const h = g.clone().applyMatrix4(m); h.computeBoundingSphere(); put(t, new THREE.Mesh(h, M), o); }; add(platG, platM, { far: 420, shadow: true }); add(paneG, pane, { far: 160, receive: false }); add(signG, nameM, { far: 300, receive: false }); wall(...w(-17, .78), ...w(17, .78)); wall(...w(-17, -.85), ...w(17, -.85)); for (const u of [-10.5, -3.5, 3.5, 10.5]) post(...w(u, .45), .08); yield;
    }
  }
  return { signals, platforms };
}
