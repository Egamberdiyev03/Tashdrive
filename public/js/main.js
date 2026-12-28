import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Shell, Bits, Wrecks, Fire, stageOf, zone } from './crash.js';
import { haze } from './look.js';
import { Pace } from './pace.js';
import { tr, put, aria, dist } from './i18n.js';
import { buildWorld, pictures, sharpen, glb, Grid } from './world.js';
import { early, get, opened } from './early.js';
import { CityMap } from './citymap.js';
import { Places } from './places.js';
import { Net } from './net.js';
import { Mates } from './mates.js';
import { Traffic } from './traffic.js';
import { Nav } from './nav.js';
import { Taxi } from './taxi.js';
import { navUI } from './navui.js';
import { Race } from './race.js';
import { Car, CARS } from './car.js';
import { loadModel, loadFar, loadNear, carMaterial, Fleet, Parked, IDS } from './carmodel.js';
import { cabin } from './cabin.js';
import { People, Crowd } from './people.js';
import { Walker } from './walk.js';
import { Lights, Signals } from './lamps.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import * as TX from './textures.js';

const $ = s => document.querySelector(s), V3 = THREE.Vector3, L = THREE.MathUtils, base = new URL('../', import.meta.url).href;
const touch = matchMedia('(pointer:coarse)').matches; document.documentElement.classList.toggle('touch', touch);
const store = { get(k, d) { try { return localStorage.getItem('td-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('td-' + k, v); } catch {} } };
const forced = window.__cfg ?? {};
const level = forced.level ?? store.get('gfx', touch ? 'past' : 'orta');
const PRESET = {
  past: { tex: 512, cars: 20, folk: 14, detail: 0, treeNear: 27, treeMax: 45, shadow: 1536, reach: 58, dpr: 1.25, post: false, load: 520, farLoad: 1800, farTrees: 40, fine: 95, budget: 3.5 },
  orta: { tex: 1024, cars: 30, folk: 26, detail: 1, treeNear: 60, treeMax: 220, shadow: 2048, reach: 70, dpr: 1.5, post: true, load: 640, farLoad: 2400, farTrees: 70, fine: 150, budget: 4 },
  yuqori: { tex: 1024, cars: 44, folk: 42, detail: 2, treeNear: 78, treeMax: 380, shadow: 4096, reach: 105, dpr: 2, post: true, ao: true, load: 860, farLoad: 3000, farTrees: 90, fine: 210, budget: 5 },
};
const Q = { ...PRESET[level] ?? PRESET.orta, small: level === 'past' }; // small: half-size pictures

/* ---------- renderer ---------- */
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
Q.renderer = renderer;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .08, 6000);
let ratio = Math.min(devicePixelRatio || 1, Q.dpr), composer = null, pace = null, frameN = 0;

/* ---------- sky, sun, time of day ---------- */
const TIMES = {
  kun: { name: 'Kun', el: 43, az: 215, turb: 3.2, ray: 1.1, mie: .004, g: .8, sun: 6.2, sunC: '#ffe9cb', hemi: .75, env: .95, exp: .6, fog: '#b9cbd8', dens: .0007, night: 0, cloud: .42, knee: .7, top: 1.9, bloom: [.03, 2.2], glow: ['#ffe2b0', .3] },
  oqshom: { name: 'Oqshom', el: 7.5, az: 262, turb: 5.5, ray: 2.1, mie: .006, g: .82, sun: 4, sunC: '#ffa860', hemi: .4, env: 1.05, exp: .55, fog: '#d5b08e', dens: .00115, night: .45, cloud: .5, knee: .45, top: 1.35, bloom: [.05, 1.6], glow: ['#ff9448', .75] },
  tun: { name: 'Tun', el: -9, az: 262, turb: 2, ray: .6, mie: .003, g: .8, sun: .32, sunC: '#9db8ff', hemi: .12, env: .5, exp: .85, fog: '#10151f', dens: .0013, night: 1, cloud: .3, knee: 1, top: 2, bloom: [.16, 1.2], glow: ['#33415c', 0] },
};
const sun = new THREE.DirectionalLight('#fff', 4); sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow);
{ const c = sun.shadow.camera; c.left = c.bottom = -Q.reach; c.right = c.top = Q.reach; c.near = 1; c.far = 700; c.updateProjectionMatrix(); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; }
const hemi = new THREE.HemisphereLight('#cfe0f2', '#8b8570', .3); scene.add(sun, sun.target, hemi);
// photographed skies: the upper half of an HDR panorama, gamma coded, turned so that its sun stands where the light comes from
const SKY = { kun: ['sky/day.webp', .595, 1.55], oqshom: ['sky/eve.webp', .5996, 1.1] }, skyU = { map: { value: null }, turn: { value: 0 }, k: { value: 1 } };
const skyM = own => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, toneMapped: !own,
  vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.999999,p.w);}',
  fragmentShader: `varying vec3 d;uniform sampler2D map;uniform float turn,k;
    void main(){vec3 n=normalize(d);float a=atan(n.z,n.x)/6.2831853+.5+turn,b=fract(a),e=.5-asin(clamp(n.y,-1.,1.))/3.14159265;vec2 g=vec2(dFdx(a),dFdy(a));g-=floor(g+.5);
    float v=clamp(1.-e*2.*.9696,.002,.999);vec3 c=textureGrad(map,vec2(b,v),vec2(g.x,dFdx(v)),vec2(g.y,dFdy(v))).rgb;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
    gl_FragColor=vec4(pow(max(c,0.),vec3(2.2))*4.*k,1.);${own ? '' : '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>'}}` });
const skyG = new THREE.SphereGeometry(10, 48, 32), skyMesh = new THREE.Mesh(skyG, skyM(false)); skyMesh.frustumCulled = false; skyMesh.renderOrder = 4; skyMesh.visible = false; scene.add(skyMesh);
async function loadSky(k) { const S = SKY[k]; if (!S || S.t) return; const t = await new THREE.TextureLoader().loadAsync(base + S[0]); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; S.t ??= t; }
let asked = ''; async function hour(k) { asked = k; try { await loadSky(k); } catch { return; } if (asked === k) { setTime(k); syncTime(); } } // the sky of another hour may still have to come
function dome(k, dir) { const S = SKY[k]; if (!S) return new THREE.Group(); if (skyU.map.value !== S.t) skyU.map.value?.dispose(); skyU.map.value = S.t; skyU.turn.value = S[1] - Math.atan2(dir.z, dir.x) / (Math.PI * 2) - .5; skyU.k.value = S[2]; const m = new THREE.Mesh(skyG, skyM(true)); m.frustumCulled = false; return m; }
const pm = new THREE.PMREMGenerator(renderer), sunDir = new V3();
let W, time = 'kun', envRT, bgRT;
function setTime(k) {
  time = k; const T = TIMES[k], dir = new V3().setFromSphericalCoords(1, L.degToRad(90 - T.el), L.degToRad(180 - T.az));
  sunDir.copy(k === 'tun' ? new V3(.45, .7, .35).normalize() : dir);
  const sc = new THREE.Scene(); sc.add(dome(k, dir));
  if (k === 'tun') { // star field over a dim blue dome
    const night = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float h=max(normalize(d).y,0.);gl_FragColor=vec4(mix(vec3(.075,.062,.055),vec3(.006,.011,.026),pow(h,.42)),1.);}' })); sc.add(night);
    const p = []; for (let i = 0; i < 900; i++) { const a = Math.random() * 6.283, y = Math.random() ** .8, r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 3500, y * 3500, Math.sin(a) * r * 3500); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sc.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfdcff', size: 1.3, sizeAttenuation: false, transparent: true, opacity: .55 })));
  }
  const rt = new THREE.WebGLCubeRenderTarget(touch ? 512 : 1024, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(1, 9000, rt), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, sc);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(4000, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#6e6a5f').multiplyScalar(k === 'tun' ? .06 : k === 'kun' ? .55 : .3) })); gnd.position.y = -40; sc.add(gnd);
  const e = pm.fromScene(sc, 0, 1, 9000); renderer.toneMapping = tm;
  bgRT?.dispose(); envRT?.dispose(); bgRT = rt; envRT = e; skyMesh.visible = k !== 'tun';
  scene.background = k === 'tun' ? rt.texture : null; scene.environment = e.texture; scene.environmentIntensity = T.env; scene.fog = new THREE.FogExp2(T.fog, T.dens); haze(dir, T.glow[0], T.glow[1]); renderer.shadowMap.needsUpdate = true;
  sun.color.set(T.sunC); sun.intensity = T.sun; hemi.intensity = T.hemi; renderer.toneMappingExposure = T.exp;
  W?.setNight(T.night); if (W?.peaks) { W.peaks.color.set({ kun: '#9fb4c9', oqshom: '#c99a86', tun: '#0c121c' }[k]); W.peaks.opacity = { kun: .92, oqshom: .85, tun: .9 }[k]; } fleet?.light(T.night); spots?.light(T.night); if (W) W.leafGlow.value = { kun: .62, oqshom: .2, tun: .012 }[k]; if (bloom) { [bloom.strength, bloom.threshold] = T.bloom; } lights.beam(T.night > 0 ? lights.mode || 1 : 0); applyLights(); lampLights.forEach(l => { l.visible = T.night > .2; }); carEnv?.(); put($('#time'), T.name); store.set('time', k);
}

/* ---------- the player's car ---------- */
const root = new THREE.Group(), body = new THREE.Group(); root.add(body); scene.add(root);
const PAINT = ['#b9b9b5', '#101216', '#8d0a0a', '#8f9396', '#0c2f6b', '#0d4a34', '#5b6268'];
const ORDER = ['malibu', 'gentra', 'cobalt', 'k5', 'han', 'seal', 'song', 'damas', 'sport']; let model = store.get('car', 'malibu'); if (forced.car) model = forced.car; if (!CARS[model]) model = 'malibu';
let rig = null, fleet, parked, lightsOn = false, carEnv, busy = 0; const glowT = TX.glow();
const beam = new THREE.SpotLight('#fff3dc', 0, 120, .55, .8, .9); beam.position.set(0, .7, 2); beam.target.position.set(0, -.6, 22); body.add(beam, beam.target);
const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowT, color: '#000', transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 })); shade.renderOrder = 1; root.add(shade); // soft contact shadow
const hubs = S => [0, 1, 2, 3].map(i => { const st = new THREE.Group(), sp = new THREE.Group(), side = new THREE.Group(); side.add(sp); if (i % 2) side.rotation.y = Math.PI; st.add(side); st.position.set(0, 0, i < 2 ? S.a : -S.b); return { st, sp, side, flip: i % 2 ? -1 : 1 }; });

const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // casts a shadow without being seen
async function roadRig(id, fine = true) { // baked Chevrolet, Kia and BYD models
  const J = await loadModel(base, id, Q.detail ? 2048 : 1024, undefined, fine), S = CARS[id], m = carMaterial(J.tex), g = new THREE.Group(), B = new THREE.Mesh(J.body, m), cab = cabin(J, S, $('#map')); B.castShadow = B.receiveShadow = true; g.position.z = S.a - S.wb / 2; g.add(B, cab.group); cab.group.visible = false;
  let H, glass; if (J.hi) { // finer shell with a cabin behind clear glass; from the driver's seat the plain shell is enough
    H = new THREE.Mesh(J.hi, m); H.castShadow = false; H.receiveShadow = true; glass = new THREE.Mesh(J.glass, new THREE.MeshStandardMaterial({ color: '#0d1416', transparent: true, opacity: .38, roughness: .12, metalness: 0, depthWrite: false, side: 2 })); glass.renderOrder = 5; g.add(H, glass);
  }
  let front; if (H) { // what the driver sees of the car itself: bonnet, wings and mirrors
    const src = J.hi, p = src.attributes.position, x = src.index, k = []; for (let i = 0; i < x.count; i += 3) { const v = [x.getX(i), x.getX(i + 1), x.getX(i + 2)], z = (p.getZ(v[0]) + p.getZ(v[1]) + p.getZ(v[2])) / 3, q = v.reduce((a, j) => a + Math.abs(p.getX(j)), 0) / 3, y = v.reduce((a, j) => a + p.getY(j), 0) / 3; if (z > J.cab.ws[0] + .05 && y < J.cab.y[0] + .03 || q > J.W * (id === 'damas' && z > 1.1 && y > 1 ? .915 : .985) && z > .2) k.push(...v); }
    const f = new THREE.BufferGeometry(); for (const a in src.attributes) f.setAttribute(a, src.attributes[a]); f.setIndex(k); front = new THREE.Mesh(f, m); front.visible = false; g.add(front);
  }
  const outside = on => { if (H) { H.visible = glass.visible = on; front.visible = !on; B.material = ghost; } };
  const wheels = hubs(S); wheels.forEach((w, i) => { const o = new THREE.Mesh(J.hwheel ?? J.wheel, m); o.castShadow = o.receiveShadow = true; w.sp.add(o); w.st.position.x = (i % 2 ? -1 : 1) * (J.W - J.tw / 2 - .03); });
  const shell = new Shell([J.body, J.hi, J.glass], g.position.z, glass?.material);
  return {
    fine: !!H, burn: on => { m.color.set('#0b0a0a'); m.userData.out = on; if (glass) glass.material.opacity = on ? .12 : .38; }, shell, g, wheels, eye: cab.eye.clone().setZ(cab.eye.z + g.position.z), hood: cab.hood.clone().setZ(cab.hood.z + g.position.z), pitch: -.06,
    paint: c => m.color.set(c), view: i => { cab.group.visible = i === 1; outside(i !== 1); }, env: (t, k) => root.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { const inn = cab.group.getObjectById(o.id); o.material.envMap = t; o.material.envMapIntensity = k * (inn ? .45 : 1); o.material.needsUpdate = true; } }),
    update(gear) { if (m.userData.out) m.userData.lamp.value.set(0, 0); else m.userData.lamp.value.set([.6, 7, 14][lights.mode], (car.brk > .05 ? 5 : 0) + (lightsOn ? .8 : .4)); m.userData.sig.value.set(lights.lit && lights.sig & 1 ? 1 : 0, lights.lit && lights.sig & 2 ? 1 : 0); if (cam === 1) cab.update(car, W.night.value, gear); },
    dispose() { cab.dispose(); for (const k of ['body', 'wheel', 'bodyLo', 'wheelLo', 'far', 'hi', 'hwheel', 'glass']) J[k]?.dispose(); glass?.material.dispose(); front?.geometry.dispose(); Object.values(J.tex).forEach(t => t.dispose()); m.dispose(); },
  };
}
async function sportRig(who = () => ({ steer: car.steer, brake: car.brk > .05, lights: lightsOn })) {
  const S = CARS.sport, CM = {}, gl = new GLTFLoader(); gl.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'plain-textures' }; });
  const src = (await gl.parseAsync(await glb(base + 'car.json'), '')).scene, get = n => src.getObjectByName(n), dz = S.a - 1.4857, g = new THREE.Group();
  src.traverse(o => { if (o.isMesh) { o.castShadow = !!Q.detail || /Paint|Tire|Panel/.test(o.material.name); o.receiveShadow = true; CM[o.material.name] = o.material; } });
  const glassM = CM.Glass; glassM.transparent = true; glassM.opacity = .42; glassM.color.set('#0b1114'); glassM.metalness = 0; glassM.roughness = .02; glassM.depthWrite = false;
  const b = get('body'); b.position.z += dz; g.add(b); const sw = get('steer'); sw.position.z += dz; const q0 = sw.quaternion.clone(); g.add(sw);
  b.traverse(o => { if (o.isMesh && o.material === glassM) { o.castShadow = false; o.renderOrder = 5; } });
  const w = get('wRL'), hub = get('wRLhub'), off = hub.position.clone().sub(w.position), wheels = hubs(S); w.position.set(0, 0, 0); hub.position.copy(off);
  wheels.forEach((o, i) => { o.sp.add(w.clone()); const h = new THREE.Group(); h.add(hub.clone()); o.side.add(h); o.st.position.x = (i % 2 ? -1 : 1) * .975; });
  b.updateMatrixWorld(true); b.traverse(o => { // our own number plate over the model's blank one
    if (!o.isMesh || o.material !== CM.License) return; const x = new THREE.Box3().setFromObject(o), s = x.getSize(new V3()), pl = new THREE.Mesh(new THREE.PlaneGeometry(s.x * .96, s.y * .9), new THREE.MeshStandardMaterial({ map: TX.plate(), roughness: .5 })); pl.position.set((x.min.x + x.max.x) / 2, (x.min.y + x.max.y) / 2, x.min.z - .006); pl.rotation.y = Math.PI; g.add(pl);
  });
  const p = CM['Paint 1 Carmine']; p.metalness = .55; p.roughness = .32; p.clearcoat = .8; p.clearcoatRoughness = .24; p.roughness = .4; const ax = new V3(0, .42, -.907).normalize(), tq = new THREE.Quaternion();
  return {
    g, wheels, eye: new V3(0, .93, .3), hood: new V3(0, .98, 1.05), pitch: -.0153, paint: c => p.color.set(c), view: i => { glassM.opacity = i === 1 ? .1 : .42; },
    env: (t, k) => root.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = t; o.material.envMapIntensity = (o.material === glassM ? 1.5 : 1) * k; o.material.needsUpdate = true; } }),
    update() { const u = who(); sw.quaternion.copy(tq.setFromAxisAngle(ax, -u.steer * 5)).multiply(q0); if (CM.Brakelight) CM.Brakelight.emissiveIntensity = u.brake ? 4.5 : u.lights ? 1.4 : .5; if (CM.Headlight) CM.Headlight.emissiveIntensity = u.lights ? 5 : 1.5; },
    dispose() { src.traverse(o => { o.geometry?.dispose(); }); g.traverse(o => o.geometry?.dispose()); Object.values(CM).forEach(m => { for (const k in m) m[k]?.isTexture && m[k].dispose(); m.dispose(); }); },
  };
}
async function setCar(id, fine = true) {
  const n = ++busy; model = id; store.set('car', id); showCar(true); let r; try { r = await (id === 'sport' ? sportRig() : roadRig(id, fine)); } catch (e) { console.error(e); if (n === busy) { put($('#carinfo'), 'Bu mashina yuklanmadi. Internetni tekshirib, qayta tanlang.'); if (!rig) throw e; } return; }
  if (n !== busy) { r.dispose(); return; } // a newer choice is on its way
  mount(r); car.use(id); fuse = 0; const S = car.S, L0 = S.F + S.B; shade.scale.set(S.W * 2 + 1.1, 1, L0 + 1); shade.position.z = (S.F - S.B) / 2 + S.a - S.wb / 2; beam.position.set(0, S.R * 2, S.F - .1);
  skid.last = []; snd.kind(S); showCar();
}
function mount(r) {
  if (rig) { body.remove(rig.g); rig.wheels.forEach(w => root.remove(w.st)); rig.dispose(); }
  rig = r; body.add(r.g); r.wheels.forEach(w => root.add(w.st)); if (pace) carShadow(); r.view(cam); setPaint(+store.get('paint2', 0)); if (carEnv?.rt) r.env(carEnv.rt.texture, TIMES[time].env * 1.5);
}
function showCar(wait) { const S = CARS[model]; put($('#carname'), S.name); const n = parseInt(S.info); if (wait) put($('#carinfo'), 'Yuklanmoqda'); else put($('#carinfo'), S.info.replace(n, '{n}'), { n }); }
carEnv = () => { // reflections that contain the real skyline around the start point
  if (!W) return; const rt = (renderer.shadowMap.needsUpdate = true, new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), cc = new THREE.CubeCamera(.5, 3000, rt); cc.position.set(car.x, 1.4, car.z); const off = [...root.children, ...body.children].filter(o => o.visible && o !== body && o !== beam && o !== beam.target), lit = beam.intensity; off.forEach(o => { o.visible = false; }); beam.intensity = 0; // the car hides, its lamp stays: another number of lights would rebuild every shader
  W.view = null; W.dyn.forEach(f => f(cc.position, 0)); W.camPos.value.copy(cc.position); const tm = renderer.toneMapping; renderer.toneMapping = 0; scene.add(cc); cc.update(renderer, scene); scene.remove(cc); renderer.toneMapping = tm;
  const e = pm.fromCubemap(rt.texture), k = TIMES[time].env * 1.5; rt.dispose(); off.forEach(o => { o.visible = true; }); beam.intensity = lit; carEnv.rt?.dispose(); carEnv.rt = e; rig?.env(e.texture, k); fleet?.envMap(e.texture, k);
};
function setPaint(i) { store.set('paint2', i); rig?.paint(PAINT[i]); document.querySelectorAll('#paint button').forEach((b, j) => b.setAttribute('aria-pressed', j === i)); }
const lights = new Lights(up => { if (cam === 1 && playing && !muted) snd.tick(up); }), signals = new Signals(scene, innerHeight);
const BEAM = [null, [330, 70, .6, .95, 1.15, 14], [620, 260, .36, .85, .7, 70]]; // low beam: wide, near, dipped to the road; high beam: narrower, far, level
function applyLights() { const b = BEAM[lights.mode]; lightsOn = !!b; beam.intensity = b ? b[0] : 0; beam.visible = TIMES[time].night > 0; if (b) { [, beam.distance, beam.angle, beam.penumbra, beam.decay] = b; beam.target.position.set(0, lights.mode === 1 ? -.35 : .1, b[5]); } }

/* ---------- in the car or on foot ---------- */
let spots = null, people, crowd, foot = null, blend = 0; const own = { player: 1 }, from = { p: new V3(), q: new THREE.Quaternion() };
const who = () => (foot?.on ? foot : car);
function asBox() { const S = car.S, o = (S.F - S.B) / 2 + S.a - S.wb / 2, s = Math.sin(car.yaw), c = Math.cos(car.yaw); return Object.assign(own, { x: car.x + s * o, z: car.z + c * o, yaw: car.yaw, vx: car.vx, vz: car.vz, hw: S.W, hl: (S.F + S.B) / 2, on: true }); }
function ease() { from.p.copy(camera.position); from.q.copy(camera.quaternion); blend = 1; }
function stepOut() { if (!foot || car.tum) return; ease(); if (cam) rig.view(0); foot.out(car); foot.k = +store.get('who', 0) % people.p.length; document.body.classList.add('foot'); traffic.also = [asBox()]; input.k = {}; snd.hit(1.2); nearN = -1; }
function stepIn() { if (car.dead) { callCar(); if (reach() > 4) return; } ease(); foot.on = false; document.body.classList.remove('foot'); traffic.also = []; camYaw = car.yaw; input.k = {}; if (cam) rig.view(cam); snd.hit(1.2); nearN = -1; }
const reach = () => { const b = asBox(), dx = foot.x - b.x, dz = foot.z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw); return Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - b.hl), Math.max(0, Math.abs(dx * c - dz * s) - b.hw)); };
function callCar() { // it pulls up at the kerb next to the player
  const { x, z } = foot; respawn(x, z, foot.look); let done = false;
  for (let r = 1.9; r < 18 && !done; r += .7) for (let i = 0; i < 20 && !done; i++) {
    const X = x + Math.sin(i / 20 * 6.283) * r, Z = z + Math.cos(i / 20 * 6.283) * r; if (!W.onRoad(X, Z)) continue; const n = nearest(X, Z, r => r.w > 4); if (!n) continue; const s = Math.sin(n.yaw), c = Math.cos(n.yaw);
    if (![[1.1, 2.3], [-1.1, 2.3], [1.1, -2.3], [-1.1, -2.3]].every(([l, f]) => W.onRoad(X + c * l + s * f, Z - s * l + c * f))) continue; const l = (X - n.x) * c - (Z - n.z) * s; car.place(X, Z, l > 0 ? n.yaw + Math.PI : n.yaw); parked?.clear(X, Z, 5.5); camYaw = car.yaw; done = true;
  }
  const b = asBox(); if (Math.hypot(b.x - x, b.z - z) < b.hl + .5 && reach() < .3) foot.out(car); traffic.cars.forEach(q => { if (q.on && Math.hypot(q.x - car.x, q.z - car.z) < 5.5) { q.on = false; q.z = 1e5; } });
}
let wLabel = ''; function walkButton() { const b = $('#walk'), far = foot?.on && (car.dead || reach() > 2.4), t = tr(!foot?.on ? 'Tushish' : far ? 'Mashinani chaqirish' : 'Mashinaga minish'), hide = !foot?.on && (!!race?.on || !!car.tum || Math.abs(car.speed) > 2.5 || !people); if (b.hidden !== hide) b.hidden = hide; if (t !== wLabel) { b.textContent = wLabel = t; b.classList.toggle('far', !!far); } }

/* ---------- skid marks and tyre smoke ---------- */
const SK = 1400, skid = { p: new Float32Array(SK * 12), a: new Float32Array(SK * 4), i: 0, last: [] };
{ const g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < SK; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setAttribute('position', new THREE.BufferAttribute(skid.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(skid.a, 1)); g.setIndex(ix);
  skid.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(.015,.015,.017,v);}' })); skid.m.frustumCulled = false; scene.add(skid.m); }
const SM = 70, smoke = { d: Array.from({ length: SM }, () => ({ l: 0, x: 0, y: -9, z: 0, vx: 0, vz: 0 })), i: 0 };
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SM * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(SM * 2), 2)); smoke.u = { m: { value: TX.glow() }, c: { value: new THREE.Color('#d9d9d9') }, h: { value: 800 } };
  smoke.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: smoke.u, vertexShader: 'attribute vec2 s;varying float a;uniform float h;void main(){a=s.y;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(420.,s.x*h/-q.z);}', fragmentShader: 'uniform sampler2D m;uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c,texture2D(m,gl_PointCoord).a*a);}' })); smoke.m.frustumCulled = false; scene.add(smoke.m); }
function tyreFx(dt) {
  const sn = Math.sin(car.yaw), cs = Math.cos(car.yaw);
  car.wheels.forEach((w, i) => {
    const x = car.x + w.x * cs + w.z * sn, z = car.z - w.x * sn + w.z * cs, s = w.road && w.load > 600 ? Math.min(.62, w.slip * .8) : 0, l = skid.last[i];
    if (s > .05) {
      const vx = -cs * .11, vz = sn * .11, y = w.g + .017;
      if (l && Math.hypot(x - l.x, z - l.z) < .16) return;
      if (l) { const k = skid.i++ % SK; skid.p.set([l.x + l.vx, l.y, l.z + l.vz, l.x - l.vx, l.y, l.z - l.vz, x + vx, y, z + vz, x - vx, y, z - vz], k * 12); skid.a.set([l.s, l.s, s, s], k * 4); skid.m.geometry.attributes.position.needsUpdate = skid.m.geometry.attributes.a.needsUpdate = true; }
      skid.last[i] = { x, y, z, vx, vz, s };
      if (s > .3 && Math.random() < .5) Object.assign(smoke.d[smoke.i++ % SM], { l: 1, x, y: .2, z, vx: car.vx * .15 + Math.random() - .5, vz: car.vz * .15 + Math.random() - .5, s });
    } else skid.last[i] = null;
  });
  const P = smoke.m.geometry.attributes.position, S = smoke.m.geometry.attributes.s;
  smoke.d.forEach((p, i) => { if (p.l > 0) { p.l -= dt * .75; p.x += p.vx * dt; p.z += p.vz * dt; p.y += dt * .8; } P.setXYZ(i, p.x, p.l > 0 ? p.y : -9, p.z); S.setXY(i, .8 + (1 - p.l) * 3.2, Math.max(0, p.l) * .3); }); P.needsUpdate = S.needsUpdate = true;
}

/* ---------- map: street names, reset points, minimap ---------- */
let nav = null, taxi = null, city, plan, mini = null, near = [], nearN = -1, nearX = 1e9, nearZ = 1e9;
function roads() { const car = who(); // road pieces around the car, refreshed as tiles come and go
  if (nearN === W.stamp && Math.hypot(car.x - nearX, car.z - nearZ) < 120) return; nearN = W.stamp; nearX = car.x; nearZ = car.z; near = [];
  for (const t of W.tiles.values()) if (t.done) for (const r of t.roads) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; if (Math.abs(a[0] - nearX) < 480 && Math.abs(a[1] - nearZ) < 480) near.push([a[0], a[1], b[0], b[1], r]); }
}
function sketch() { const car = who(); // north-up drawing of the streets around the car, redrawn only after some distance
  if (mini && mini.n === W.stamp && Math.hypot(car.x - mini.x, car.z - mini.z) < 70) return; const N = 640, c = mini?.c ?? document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N; mini = { c, x: Math.round(car.x), z: Math.round(car.z), n: W.stamp, K: .5, N };
  g.fillStyle = '#20303a'; g.fillRect(0, 0, N, N); g.setTransform(.5, 0, 0, .5, N / 2 - mini.x / 2, N / 2 - mini.z / 2); g.lineCap = g.lineJoin = 'round'; g.fillStyle = '#33454f'; g.beginPath(); const R = 330;
  for (const t of W.tiles.values()) if (t.done) for (const b of t.bld) { const r = b.rings[0]; if (Math.abs(r[0][0] - mini.x) > R || Math.abs(r[0][1] - mini.z) > R) continue; r.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); } g.fill();
  for (const [pass, col] of [['s', '#51646f'], ['lrutk', '#a9b7bf'], ['ep', '#f1f4f5']]) { g.strokeStyle = col; for (const q of near) { if (!pass.includes(q[4].c)) continue; g.lineWidth = Math.max(3, q[4].w); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke(); } }
}
function nearest(x, z, f = () => true) {
  roads(); let best = 1e9, o = null;
  for (const s of near) { if (!f(s[4])) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = L.clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = s[0] + dx * t, pz = s[1] + dz * t, d = Math.hypot(x - px, z - pz) - (s[4].c === 's' ? 0 : 3); if (d < best) { best = d; o = { x: px, z: pz, yaw: Math.atan2(dx, dz), r: s[4], d }; } }
  return o;
}
function respawn(x, z, yaw) {
  mend(); const sp = race?.spot(); if (sp) { car.place(sp.x, sp.z, sp.yaw); parked?.clear(car.x, car.z, 5.5); camYaw = sp.yaw; skid.last = []; return; } let n = nearest(x, z, r => 'petur'.includes(r.c) && r.w > 6) ?? nearest(x, z); { const q = nearest(x, z); if (n && q && n.d > q.d + 60) n = q; } if (!n) { car.place(x, z, yaw ?? 0); return; } let a = n.yaw; if (!n.r.o && yaw != null && Math.cos(a - yaw) < 0) a += Math.PI;
  const ln = Math.max(1, Math.round((n.r.w - .8) / 3.6)), o = n.r.o ? (ln % 2 ? 0 : (n.r.w - .8) / ln / 2) : n.r.w / 4; car.place(n.x - Math.cos(a) * o, n.z + Math.sin(a) * o, a); parked?.clear(car.x, car.z, 5.5); camYaw = a; skid.last = [];
}
/* ---------- accidents ---------- */
let bits, wrecks, fire, stage = 0, fuse = 0, gone = 0, dents = [0, 0, 0, 0], slow = 0, was = null; const CQ = new THREE.Quaternion(), CV = new V3(), paintRGB = new THREE.Color();
function crashFx(dt) {
  const T = car.tum, sh = rig?.shell; sh?.step(); paintRGB.set(PAINT[+store.get('paint2', 0)] ?? '#888'); const col = [paintRGB.r, paintRGB.g, paintRGB.b];
  if (car.bumps.length) {
    const l = [...car.bumps].sort((a, b) => b.rel - a.rel), top = l[0]; if (top.rel > 2.2) { car.hurt(top.rel); zone(dents, top.n[0], top.n[2], Math.min(.5, (top.rel - 1.5) * .04)); sh?.hit(top.l, top.n, top.rel, top.post ? .62 : top.m ? 1.05 : 1.5); const o = l.find(q => Math.hypot(q.l[0] - top.l[0], q.l[2] - top.l[2]) > .9 && q.rel > 3); if (o) sh?.hit(o.l, o.n, o.rel, o.post ? .62 : 1.05); }
    if (top.rel > 4) { bits.burst(top.px, .6, top.pz, top.nx, top.nz, top.rel, col); snd.crash(top.rel); if (Math.abs(top.n[0]) > .6 && top.rel > 6 && rig) { const i = (top.l[0] < 0 ? 1 : 0) + (top.l[2] < 0 ? 2 : 0); rig.wheels[i].bend = Math.max(-.24, Math.min(.24, (rig.wheels[i].bend ?? 0) + (top.l[0] > 0 ? 1 : -1) * .1)); } }
    if (top.dv > 12 && T) slow = .9;
  }
  if (T) {
    CQ.copy(T.q).invert(); for (const h of T.hits) { if (h[4] < 2.2) continue; CV.set(h[1], h[2], h[3]).applyQuaternion(CQ); car.hurt(h[4], .7); zone(dents, CV.x, CV.z, Math.min(.4, h[4] * .03)); sh?.hit([h[0][0], h[0][1] + car.S.h, h[0][2]], [CV.x, CV.y, CV.z], h[4], h[5] || .95); CV.set(h[0][0], h[0][1], h[0][2]).applyQuaternion(T.q).add(T.p); if (h[4] > 3.2) { bits.burst(CV.x, Math.max(.1, CV.y), CV.z, h[1], h[3], h[4], col); snd.crash(h[4] * 1.3); } }
    const v = Math.hypot(T.v.x, T.v.z); if (T.up < .5 && T.p.y < 1.1 && v > 2.5 && Math.random() < .7) bits.spark(T.p.x - T.v.x * .06, .06, T.p.z - T.v.z * .06, T.v.x * .4, T.v.z * .4, 3);
  }
  if (T && !was) { if (cam) rig.view(0); skid.last = []; } else if (!T && was) { if (cam && !car.dead) rig.view(cam); camYaw = car.yaw; } was = T;
  if (T?.done === 'down' && car.down > 0 && car.down - dt <= 0) mates.say(tr('Mashina ag‘darildi. Hozir g‘ildiragiga turadi'));
}
/* ---------- smoke, fire, explosion ---------- */
function harmFx(dt) {
  const s = stageOf(car.harm, car.dead); if (s > stage && s < 4) mates.say(tr(['', 'Motor tutayapti. Mashina sekinlashdi', 'Mashina qattiq shikastlandi. «Yo‘lga» tugmasi uni tuzatadi', foot?.on ? 'Mashina yonyapti, uzoqroq turing' : 'Mashina yonyapti! Hozir portlaydi'][s])); if (s === 3 && !fuse) fuse = 4.5; stage = s;
  if (s) { root.updateMatrixWorld(); CV.set(0, s === 4 ? 1 : .95, s === 4 ? 0 : car.S.F * .72).applyMatrix4(root.matrixWorld); if (s < 4 || gone < 16) fire.car(dt, CV, car.vx, car.vz, s, s === 4 ? 1 : .5); else if (gone < 40) fire.car(dt, CV, 0, 0, 2); if (s > 2 && gone < 16 && !muted && Math.random() < dt * 16) snd.crackle(); }
  if (car.dead) { gone += dt; if (!foot?.on && gone > 5) { respawn(car.x, car.z, car.yaw); mates.say(tr('Yangi mashina tayyor')); } } else if (fuse > 0) { const hard = car.bumps.some(b => b.rel > 9); if ((fuse -= dt) <= 0 || hard && fuse < 4) explode(); }
  for (const f of net.list) { if (f.dead && !f.was) { fire.boom(f.x, f.y, f.z); bits.burst(f.x, .8, f.z, 0, 0, 16, [.04, .04, .04]); if (!muted) snd.boom(f.dist); shock(f.x, f.z, f); f.out = 0; } f.was = f.dead; f.out = (f.out ?? 0) + dt; if (f.dist < 260 && f.harm > .3) { const k = f.dead ? 0 : f.F0 * .72; CV.set(f.x + Math.sin(f.yaw) * k, f.y + 1, f.z + Math.cos(f.yaw) * k); if (!f.dead || f.out < 16) fire.car(dt, CV, f.vx, f.vz, stageOf(f.harm, f.dead), f.dead ? 1 : .5); } }
  fire.day = TIMES[time].night > .2 ? .3 : 1; fire.update(dt);
}
function explode() {
  fuse = 0; gone = 0; car.dead = true; car.harm = 1; if (cam && !foot?.on) { cam = 0; rig.view(0); camYaw = car.yaw; } const S = car.S, y = Math.max(0, car.y) + .4; fire.boom(car.x, y, car.z); if (!muted) snd.boom(foot?.on ? Math.hypot(foot.x - car.x, foot.z - car.z) : 0); shake = 3; slow = .8;
  for (let i = 0; i < 3; i++) bits.burst(car.x, y + .3, car.z, Math.sin(i * 2.1), Math.cos(i * 2.1), 15, [.05, .05, .05]); bits.spark(car.x, y + .4, car.z, 0, 0, 70);
  for (const [p, n] of [[[0, .9, S.F], [0, -.3, -1]], [[S.W, .8, 0], [-1, 0, 0]], [[-S.W, .8, .3], [1, 0, 0]], [[0, .9, -S.B], [0, -.3, 1]], [[0, S.H, 0], [0, -1, 0]]]) rig.shell?.hit(p, n, 15, 1.3); dents = [1, 1, 1, 1]; rig.burn?.(true); rig.wheels.forEach((w, i) => { w.bend = (i % 2 ? -1 : 1) * .2; });
  const r = () => Math.random() - .5, L = { vy: 4.6 + Math.random(), ox: r() * 2.4, oy: r() * 2.5, oz: (r() < 0 ? -1 : 1) * (2 + Math.random() * 1.8) }; if (car.tum) { car.tum.v.y += L.vy; car.tum.o.x += L.ox * 2; car.tum.o.z += L.oz; car.tum.done = null; car.tum.still = car.tum.t = 0; } else car.roll3(L); shock(car.x, car.z, car);
}
function shock(x, z, by) { // the blast shoves cars and people nearby
  const near = new Set(W.movers.filter(m => !m.friend && m.on !== false)); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const m of W.parked?.at(x + i * 7, z + j * 7) ?? []) near.add(m);
  for (const m of near) { if (m.gone || m === by) continue; const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz) || 1; if (d > 9) continue; const k = 1 - d / 10, dv = 9 * k; m.vx = (m.vx || 0) + dx / d * dv; m.vz = (m.vz || 0) + dz / d * dv; m.stun = 6; m.onHit?.(m); W.blow(m, dx / d, dz / d, dv, m.x - dx / d, m.z - dz / d, 11 * k); }
  const fall = p => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (d > 9 || p.down) return false; p.down = .01; p.vx = dx / d * (9 - d) * .9; p.vz = dz / d * (9 - d) * .9; p.fy = Math.atan2(dx, dz); return true; };
  for (const p of crowd?.l ?? []) if (p.on) fall(p); if (foot?.on && fall(foot)) mates.say(tr('Portlash sizni yiqitdi')); if (by !== car && !car.dead) { const dx = car.x - x, dz = car.z - z, d = Math.hypot(dx, dz) || 1; if (d < 9) { const k = 1 - d / 10; car.vx += dx / d * 7 * k; car.vz += dz / d * 7 * k; car.hurt(4 + 12 * k); shake = 3 * k; } }
}
function mend() { car?.mend(); fuse = gone = stage = 0; dents = [0, 0, 0, 0]; if (rig) { rig.burn?.(false); rig.paint(PAINT[+store.get('paint2', 0)] ?? PAINT[0]); } rig?.shell?.repair(); rig?.wheels.forEach(w => { w.bend = 0; }); }
const mc = $('#map').getContext('2d');
let going = false;
async function travel(x, z, name, mate) { // start somewhere else in the city
  if (going) return; if (race?.on && !race.moving) race.quit(); mend(); const afoot = foot?.on; if (afoot) stepIn(); going = true; const box = $('#go2'), tx = $('#go2 b'), bar = $('#go2 i'); box.hidden = false; tx.textContent = name ? tr('{name} tomon', { name }) : tr('Yo‘lga chiqdik'); const was = [car.x, car.z];
  try { await W.goto(x, z, Math.min(Q.load, 300), k => { bar.style.width = Math.round(k * 100) + '%'; }); car.x = x; car.z = z; nearN = -1; mini = null; if (!mate || !besideMate(mate)) respawn(x, z, null); traffic.px = 1e9; traffic.cars.forEach(c => { c.on = false; c.z = 1e5; }); traffic.update(.016, car, true); $('#street').textContent = nearest(car.x, car.z, r => r.n)?.r.n ?? name ?? tr('Toshkent'); store.set('at', [car.x, car.z].map(Math.round).join()); place(); carEnv?.(); if (afoot && !mate) stepOut(); crowd?.update(.016, who(), [], true); pace?.hold(); last = performance.now(); }
  catch (e) { console.error(e); car.x = was[0]; car.z = was[1]; await W.goto(car.x, car.z, 60).catch(() => {}); put($('#street'), 'Bu joy yuklanmadi. Internetni tekshirib, qayta urinib ko‘ring.'); }
  box.hidden = true; going = false;
}
function besideMate(f) { // a car length and a half behind the friend, on the same road
  const d = f.hl + car.S.F + 3.5, x = f.x - Math.sin(f.yaw) * d, z = f.z - Math.cos(f.yaw) * d; if (TIMES[f.day] && f.day !== time) hour(f.day); if (!W.tiles.get(Math.floor(x / 500) + '_' + Math.floor(-z / 500))?.ready || !W.onRoad(x, z) || net.list.some(o => o !== f && Math.hypot(o.x - x, o.z - z) < 5)) return false;
  car.place(x, z, f.yaw); parked?.clear(x, z, 5.5); camYaw = f.yaw; skid.last = []; return true;
}
const drive = () => { if (race?.on) race.quit(); if (foot?.on) stepIn(); plan?.close(); if (!playing) $('#go').click(); }; // from the menu or the map straight to the wheel
const guide = (x, z, name) => { if (race?.on) race.quit(); taxi?.stop(); plan?.close(); if (!playing) $('#go').click(); nav.to(x, z, name ?? ''); }; // lead there from where the player is
const toMate = f => { if (foot?.on) stepIn(); plan?.close(); if (!playing) $('#go').click(); if (f.dist < 25) return; travel(f.x, f.z, f.name, f); };
function drawMap() {
  roads(); sketch(); const me = who(), car = foot?.on ? { x: me.x, z: me.z, yaw: me.look } : me; const s = 132, d = 2; mc.setTransform(d, 0, 0, d, 0, 0); mc.clearRect(0, 0, s, s); mc.save(); mc.beginPath(); mc.arc(s / 2, s / 2, s / 2 - 2, 0, 7); mc.clip(); mc.fillStyle = '#20303a'; mc.fillRect(0, 0, s, s);
  mc.translate(s / 2, s * .62); mc.scale(.92, .92); mc.rotate(car.yaw + Math.PI); mc.drawImage(mini.c, (mini.x - car.x) * .5 - mini.N / 2, (mini.z - car.z) * .5 - mini.N / 2); if (!race?.on) nav?.sketch(mc, car); race?.sketch(mc, car); mc.restore();
  for (const f of net.list) { // friends stay on the rim when they are off the little map
    const p = f.w ?? f, u = (p.x - car.x) * .46, v = (p.z - car.z) * .46, a = car.yaw + Math.PI, c = Math.cos(a), n = Math.sin(a); let x = u * c - v * n, y = u * n + v * c + s * .12; const l = Math.hypot(x, y), m = s / 2 - 9; if (l > m) { x *= m / l; y *= m / l; }
    mc.fillStyle = '#ffd23e'; mc.strokeStyle = '#0d1a22'; mc.lineWidth = 2; mc.beginPath(); mc.arc(s / 2 + x, s / 2 + y, 6, 0, 7); mc.fill(); mc.stroke();
    mc.font = '700 13px Overpass, Arial, sans-serif'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; const ny = y + (y > m - 18 || y < s * .12 && y > 18 - m ? -14 : 15), room = Math.sqrt(Math.max(0, m * m - ny * ny)), w = Math.min(mc.measureText(f.name).width / 2, room), nx = Math.max(w - room, Math.min(room - w, x)); mc.lineWidth = 3.5; mc.lineJoin = 'round'; mc.strokeText(f.name, s / 2 + nx, s / 2 + ny, w * 2 + 1); mc.fillText(f.name, s / 2 + nx, s / 2 + ny, w * 2 + 1);
  }
  mc.save(); mc.translate(s / 2, s * .62); mc.fillStyle = '#ff5a36'; mc.strokeStyle = '#fff'; mc.lineWidth = 1.6; mc.beginPath(); mc.moveTo(0, -9); mc.lineTo(6, 7); mc.lineTo(0, 3.6); mc.lineTo(-6, 7); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
}

/* ---------- camera ---------- */
let cam = 0, camYaw = 0, shake = 0, orbit = 0, camD = 5.6; const cp = new V3(), ct = new V3();
function moveCamera(dt, idle) {
  const v = Math.hypot(car.vx, car.vz), sn = Math.sin(car.yaw), cs = Math.cos(car.yaw); shake *= Math.exp(-dt * 6);
  if (forced.look) { const p = forced.look; camera.position.set(p[0], p[1], p[2]); camera.lookAt(p[3], p[4], p[5]); camera.fov = p[6] ?? 50; camera.updateProjectionMatrix(); return; }
  if (idle) { // slow turntable behind the menu
    orbit += dt * .09; const a = car.yaw + 2.45 + Math.sin(orbit) * .55, r = innerWidth < innerHeight ? 8.4 : 6.9; camera.position.set(car.x + Math.sin(a) * r, 1.35, car.z + Math.cos(a) * r); camera.lookAt(car.x, .95, car.z); camera.fov = 46; camera.updateProjectionMatrix(); return;
  }
  if (foot?.on) { foot.view(camera, cam === 1, blocked, dt); if (blend > 0) { blend = Math.max(0, blend - dt / .55); const e = blend * blend * (3 - 2 * blend); camera.position.lerp(from.p, e); camera.quaternion.slerp(from.q, e); } camera.updateProjectionMatrix(); return; }
  if (cam === 0 || car.tum) {
    const mv = car.tum ? (v > 2 ? Math.atan2(car.vx, car.vz) : camYaw) : v > 3 && car.speed > 0 ? Math.atan2(car.vx, car.vz) : car.yaw; let want = car.tum ? mv : car.yaw + Math.atan2(Math.sin(mv - car.yaw), Math.cos(mv - car.yaw)) * .2; if (car.reverse && car.speed < -1.5) want = car.yaw + Math.PI;
    camYaw += Math.atan2(Math.sin(want - camYaw), Math.cos(want - camYaw)) * (1 - Math.exp(-dt * (car.tum ? 1.6 : 6.5 + v * .1)));
    const S = car.S, d = 5.5 + (S.F + S.B - 4.7) * .6 + (S.H - 1.45) * 1.2 + Math.min(v, 60) * .018 + L.clamp(car.ax * .055, -.45, .5) + (car.tum ? 2.2 : 0); camD += (d - camD) * (1 - Math.exp(-dt * 5));
    // keep the lens out of walls
    let D = camD; for (let k = 1.5; k <= camD; k += .5) { const x = car.x - Math.sin(camYaw) * k, z = car.z - Math.cos(camYaw) * k, l = W.walls.at(x, z); if (l && l.some(s => crosses(car.x, car.z, x, z, s))) { D = Math.max(1.6, k - .7); break; } }
    cp.set(car.x - Math.sin(camYaw) * D, Math.max(0, car.y) * (car.tum ? .4 : 1) + 1.72 + (car.tum ? .9 : 0) + (S.H - 1.45) * .7, car.z - Math.cos(camYaw) * D); if (car.tum) ct.set(car.x, Math.max(.7, car.y + .7), car.z); else ct.set(car.x + sn * 1.6, car.y + 1.0 + (S.H - 1.45) * .4, car.z + cs * 1.6);
    camera.position.copy(cp); camera.lookAt(ct); camera.fov = (innerWidth < innerHeight ? 72 : 56) + Math.min(v, 60) * .28;
  } else {
    body.updateWorldMatrix(true, false); const inside = cam === 1, e = inside ? rig.eye : rig.hood; cp.copy(e).applyMatrix4(body.matrixWorld); ct.set(e.x + L.clamp(car.steer * 1.4, -.8, .8) * 4, e.y + rig.pitch * 14, e.z + 14).applyMatrix4(body.matrixWorld);
    camera.position.copy(cp); camera.up.set(0, 1, 0); camera.lookAt(ct); camera.fov = (inside ? 60 : 62) + Math.min(v, 60) * .2;
  }
  if (blend > 0) { blend = Math.max(0, blend - dt / .55); const e = blend * blend * (3 - 2 * blend); camera.position.lerp(from.p, e); camera.quaternion.slerp(from.q, e); }
  const rough = car.wheels.some(w => !w.road) ? Math.min(v, 20) * .0009 : v * .00008, a = shake * .05 + rough; camera.position.x += (Math.random() - .5) * a; camera.position.y += (Math.random() - .5) * a * 1.5; camera.updateProjectionMatrix();
}
const blocked = (ax, az, bx, bz) => { const l = W.walls.at(bx, bz); return !!l && l.some(s => crosses(ax, az, bx, bz, s)); };
const crosses = (ax, az, bx, bz, s) => { const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); return o(ax, az, bx, bz, s[0], s[1]) * o(ax, az, bx, bz, s[2], s[3]) < 0 && o(s[0], s[1], s[2], s[3], ax, az) * o(s[0], s[1], s[2], s[3], bx, bz) < 0; };

/* ---------- frame ---------- */
let race = null, net, mates, horning = false, mateT = 0, car, traffic, input, bloom, ao, playing = false, muted = false, clock = 0, last = 0, hudT = 0; const snd = new Sound(), lampLights = [];
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer?.setPixelRatio(ratio); composer?.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); smoke.u.h.value = signals.u.h.value = h * ratio; if (fire) fire.u.h.value = h * ratio; }
const VW = new V3(), carShadow = () => root.traverse(o => { if (o.isMesh) { o.userData.sh ??= o.castShadow; o.castShadow = o.userData.sh && pace.s.sh < 2; } }); // while shadows skip frames, moving cars keep only the soft one below them
function settle(s) { ratio = s.ratio; if (ao) ao.enabled = s.ao !== 0; if (crowd) crowd.far = .45 + .55 * s.near; W.treeNear.value = Q.treeNear * s.near; W.sight(s.near < .6 && Q.fine > 95 ? 95 / Q.fine : 1); if (W.grass) W.grass.visible = s.near > .4; fleet.detail(s.near, s.reach, s.sh < 2); traffic?.buses.detail(s.sh < 2); pace ??= { s }; pace.s = s; carShadow(); renderer.shadowMap.needsUpdate = true; resize(); }
const gearName = () => (car.reverse ? 'R' : Math.abs(car.speed) < .3 && car.thr < .05 ? 'N' : car.S.ev ? 'D' : car.gear);
const TM = new THREE.Matrix4(), TS = new V3();
function place() {
  if (car.tum) { car.tum.matrix(TM).decompose(root.position, root.quaternion, TS); body.position.y = 0; body.rotation.set(0, 0, 0); shade.visible = false; if (rig) { car.wheels.forEach((w, i) => { const g = rig.wheels[i]; g.st.position.y = car.S.R - .04; g.st.rotation.y = i < 2 ? car.steer : 0; g.sp.rotation.x = w.rot * g.flip; }); rig.update(gearName()); } return; }
  shade.visible = true; root.rotation.set(0, 0, 0);
  root.position.set(car.x, 0, car.z); root.rotation.y = car.yaw; root.scale.setScalar(1); body.position.y = car.y; body.rotation.set(car.pitch, 0, car.roll); shade.position.y = Math.min(...car.wheels.map(w => w.g)) + .02; if (!rig) return;
  car.wheels.forEach((w, i) => { const g = rig.wheels[i]; g.st.position.y = w.g + car.S.R; g.st.rotation.y = i < 2 ? car.steer : 0; g.st.rotation.z = g.bend ?? 0; g.sp.rotation.x = w.rot * g.flip; });
  rig.update(gearName());
}
function sunFollow() { // snap the shadow box to whole texels so edges do not crawl
  const f = new V3(); camera.getWorldDirection(f); f.y = 0; f.normalize(); const t = Q.reach * 2 / Q.shadow, P = who(), c = new V3(P.x, 0, P.z).addScaledVector(f, Q.reach * .62), r = new V3().crossVectors(new V3(0, 1, 0), sunDir).normalize(), u = new V3().crossVectors(sunDir, r);
  const a = Math.round(c.dot(r) / t) * t, b = Math.round(c.dot(u) / t) * t, d = c.dot(sunDir); c.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(sunDir, d); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 330);
}
let told = 0; // once in a visit, on the first three visits
export function tick(dt, draw = true) {
  if (slow > 0 && !net.list.length) { slow -= dt; dt *= .42; }
  clock += dt; W.time.value = clock; if (going) return; const P = who(), F = foot?.on; W.update(P.x, P.z, P.vx, P.vz); if (!W.tiles.get(Math.floor(P.x / 500) + '_' + Math.floor(-P.z / 500))?.ready) { car.vx = car.vz = 0; dt = 1e-4; $('#street').textContent = tr(W.offline ? 'Internet uzildi, yo‘l kutilmoqda' : 'Yo‘l yuklanmoqda'); } // wait for the ground
  const inp = playing && !F ? input.read(dt) : { steer: 0, gas: 0, brake: 0, hand: true, direct: false }; inp.sens = SENS[sens]; if (race?.hold) { inp.gas = 0; inp.hand = true; inp.brake = 0; }
  car.update(dt, forced.drive?.(clock, car) ?? inp); if (car.hit > .8) { snd.hit(car.hit); shake = Math.min(3, car.hit * .4); } crashFx(dt); harmFx(dt); wrecks.update(dt); bits.update(dt); spots?.update(dt, P.x, P.z);
  if (!F && car.held > 1.2 && !told && playing) { told = 1; const n = +store.get('back', 0); if (n < 3) { store.set('back', n + 1); mates.say(tr('Orqaga yurish uchun tormozni qo‘yib yuborib, yana bosing')); } }
  if (F) { traffic.also[0] = asBox(); foot.update(dt, forced.steps?.(clock, foot) ?? (playing ? input.walk(dt) : { x: 0, y: 0, lx: 0, ly: 0 }), [...W.movers, own]); }
  if (parked && (mateT -= dt) < 0) { mateT = .25; for (const f of net.list) if (f.dist < 90) for (const o of [-1.6, 0, 1.6]) parked.clear(f.x + Math.sin(f.yaw) * o, f.z + Math.cos(f.yaw) * o, 1.5); } // no parked car may stand where a friend is
  const lt = net.update(dt, P, W); if (lt !== null && Math.abs(lt - clock) > .2) clock = lt; traffic.lead = net.leader; traffic.update(dt, P, clock < .5); crowd?.update(dt, P, [...W.movers, asBox()], clock < .5); race?.update(dt); if (race?.on && nav?.on) { taxi?.stop(); nav.stop(); } nav?.update(dt); taxi?.update(dt); net.send(dt, me); parked.update(dt); place(); tyreFx(dt); moveCamera(dt, !playing); W.camPos.value.copy(camera.position); { const f = camera.getWorldDirection(VW), l = Math.hypot(f.x, f.z) || 1; W.view = sunDir.y > .5 ? [f.x / l, f.z / l, Math.cos(Math.min(3, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + .42))] : null; } W.dyn.forEach(f => f(camera.position, clock)); if (draw && frameN++ % (pace?.s.sh ?? 1) === 0) { sunFollow(); renderer.shadowMap.needsUpdate = true; } lights.update(dt, car); fleet.begin(camera); traffic.draw(clock); if (lights.lit && cam !== 1 && !car.tum && rig) { const S = car.S; signals.add(car.x, Math.max(0, car.y), car.z, car.yaw, S.W, S.F, -S.B, lights.sig); } signals.end(); parked.draw(fleet); fleet.end(); mates.draw(dt, camera, F ? { x: foot.x, z: foot.z, yaw: foot.look } : car); if (people) { people.begin(camera.position); if (F && cam !== 1) people.add(foot); for (const f of net.list) if (f.w && f.w.dist < 150) people.add({ ...f.w, k: f.w.k % people.p.length }); crowd.eye = playing && (F ? cam !== 1 : cam === 0) ? P : null; crowd.draw(); taxi?.draw(people, camera.position); people.end(); }
  if (lampLights.length) { const p = []; if (TIMES[time].night > .2) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of W.lampGrid.at(P.x + i * 40, P.z + j * 40) ?? []) p.push([Math.hypot(q[0] - P.x - Math.sin(P.yaw) * 14, q[1] - P.z - Math.cos(P.yaw) * 14), q]); p.sort((a, b) => a[0] - b[0]); lampLights.forEach((l, i) => { l.visible = TIMES[time].night > .2; if (!p[i]) { l.intensity = 0; return; } l.position.set(p[i][1][0], 8.8, p[i][1][1]); l.intensity = 210 * TIMES[time].night; }); }
  snd.update(car, cam === 1, playing && !F && !muted && !document.hidden);
  hudT -= dt; if (hudT < 0 && playing) { hudT = .05; $('#kmh').textContent = Math.round(Math.abs(car.speed) * 3.6); $('#gear').textContent = gearName(); $('#rpm').style.transform = `scaleX(${Math.min(1, car.S.ev ? car.thr : car.rpm / car.S.red)})`; { const h = $('#hp'), k = car.harm > .004; if (h.hidden === k) h.hidden = !k; if (k) { h.firstChild.style.width = Math.round((1 - car.harm) * 100) + '%'; h.className = 'bar ' + (car.harm > .6 ? 'bad' : car.harm > .3 ? 'mid' : ''); } } $('#rpm').classList.toggle('red', !car.S.ev && car.rpm > car.S.red * .93); walkButton(); drawMap(); if ((tick.n = (tick.n | 0) + 1) % 8 === 0) { const n = nearest(P.x, P.z, r => r.n); if (n && n.d < (F ? 30 : 14)) $('#street').textContent = n.r.n; const sp = spots?.near(P.x, P.z, F)?.[0] ?? ''; if ($('#near').textContent !== sp) $('#near').textContent = sp; if (tick.n % 80 === 0) store.set('at', [P.x, P.z].map(Math.round).join()); } }
  if (draw) composer && pace?.s.post !== 0 ? composer.render(dt) : renderer.render(scene, camera); // on the low steps straight to the screen, smoothed by the canvas itself
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (document.hidden || !(raw > 0)) return; const dt = Math.min(raw, .05); tick(dt);
  Q.budget = pace.frame(raw);
}
const me = { get car() { return car; }, get model() { return model; }, get paint() { return +store.get('paint2', 0) || 0; }, get brake() { return car.brk > .05; }, get lights() { return lightsOn; }, get high() { return lights.mode === 2; }, get sig() { return lights.sig; }, get horn() { return horning; }, get playing() { return playing; }, get name() { return mates.name; }, get day() { return time; }, get clock() { return clock; }, traffic: (x, z) => traffic.pack(x, z), get harm() { return car.harm > .004 ? [Math.round(car.harm * 100), car.dead ? 1 : 0, ...dents.map(v => Math.round(v * 9))] : null; }, get race() { return race?.pack ?? null; }, get walk() { return foot?.on ? foot : null; } };
const actions = {
  mate() { const f = [...net.list].sort((a, b) => a.dist - b.dist)[0]; if (f) toMate(f); }, walk() { if (going) return; if (!people) { mates.say(tr('Odamlar yuklanmoqda')); return; } if (race?.on && race.state !== 'end') { mates.say(tr('Poyga paytida mashinadan tushib bo‘lmaydi')); return; } if (!foot.on) { if (Math.abs(car.speed) > 2.5 || car.tum) { mates.say(tr('Avval mashinani to‘xtating')); return; } stepOut(); } else if (!car.dead && reach() < 2.4) stepIn(); else callCar(); }, camera() { if (foot?.on) { cam = cam === 1 ? 0 : 1; return; } cam = (cam + 1) % 3; rig.view(cam); camYaw = car.yaw; }, reset() { if (foot?.on) callCar(); else respawn(car.x, car.z, car.yaw); }, lights() { lights.beam((lights.mode + 1) % 3); applyLights(); }, low() { lights.beam(lights.mode === 1 ? 0 : 1); applyLights(); }, high() { lights.beam(lights.mode === 2 ? 1 : 2); applyLights(); }, left() { lights.turn(1); }, right() { lights.turn(2); }, hazard() { lights.warn(); }, mute() { muted = !muted; $('#mute').setAttribute('aria-pressed', muted); },
  horn() { horning = true; snd.horn(true); if (touch) setTimeout(() => actions.hornOff(), 450); }, hornOff() { horning = false; snd.horn(false); }, time() { const k = Object.keys(TIMES); hour(k[(k.indexOf(time) + 1) % 3]); },
  map() { nav?.load().catch(() => {}); if (!going) plan.open(foot?.on ? { x: foot.x, z: foot.z, yaw: foot.look } : car); },
  menu() { playing = false; if (race?.on) race.quit(); taxi?.stop(); nav?.stop(); if (foot?.on) stepIn(); if (cam) { cam = 0; rig.view(0); } document.body.classList.remove('play'); },
};
const SENS = { yumshoq: .7, orta: 1, otkir: 1.4 }; let sens = store.get('sens', 'orta'); if (!SENS[sens]) sens = 'orta';
const syncTime = () => document.querySelectorAll('#times button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === time));

/* ---------- boot ---------- */
async function boot() {
  const bar = $('#bar i'), msg = $('#msg'); let done = 0; const step = async t => { done++; bar.style.width = Math.min(97, 4 + done * 4) + '%'; if (t) put(msg, t); await new Promise(r => setTimeout(r)); };
  const at0 = forced.at ?? (store.get('at', '') || '').split(',').map(Number), [ax, az] = at0.length === 2 && at0.every(q => Math.abs(q) < 3e4) ? at0 : [150, 95], near = new Set(), R0 = Math.min(Q.load, 300), t1 = forced.time ?? store.get('time', 'kun'), t0 = TIMES[t1] ? t1 : 'kun';
  for (const x of [ax - R0, ax, ax + R0]) for (const z of [az - R0, az, az + R0]) near.add(`city/${Math.floor(x / 2000)}_${Math.floor(-z / 2000)}.json?v=793d99b7`);
  early(...['city.json', 'cars/far.json', model === 'sport' ? 'car.json' : `cars/${model}.json`, 'landmarks.json', ...(Math.hypot(ax, az) < 700 ? ['statue.json'] : []), 'signals.json', 'bus.json', 'divide.json', 'places.json', 'races.json', 'tex/tree_a.json', 'tex/tree_b.json', 'tex/tree_c.json', ...near].map(f => base + f)); pictures(base, Q); // everything the first screen needs, asked for at once
  const skies = loadSky(t0), font = Promise.race([document.fonts.load('700 20px Overpass'), new Promise(r => setTimeout(r, 2000))]).catch(() => {}); skies.catch(() => {});
  const res = await get(base + 'city.json'); if (!res.ok) throw new Error('xarita ' + res.status); city = await res.json(); await font;
  W = await buildWorld(scene, city, Q, base, step); put(msg, 'Mashinalar'); await step();
  const models = await loadFar(base, 1024, Q.detail ? 1024 : 512); fleet = new Fleet(scene, models, Q, glowT); parked = new Parked(W, Grid, models); traffic = new Traffic(scene, W, forced.cars ?? Q.cars, fleet, glowT); traffic.sig = signals; W.onTile.push(t => { parked.add(t); traffic.add(t); }); W.offTile.push(t => traffic.remove(t));
  fire = new Fire(scene, Q.detail ? 230 : 120); bits = new Bits(scene, W); wrecks = new Wrecks(W, bits); W.blow = (...a) => wrecks.blow(...a); W.guest = () => !!net?.lead;
  try { const r = await get(base + 'places.json'); if (!r.ok) throw new Error('places ' + r.status); spots = new Places(scene, W, await r.json(), Q.detail); } catch (e) { console.error(e); }
  net = new Net(PAINT, { joined: f => { traffic.guests(net.list); mates.joined(f); }, left: f => { traffic.guests(net.list); mates.left(f); }, changed: () => { traffic.guests(net.list); mates.status(); } });
  mates = new Mates({ net, scene, store, go: toMate, honk: () => { if (!horning && playing && !muted) { snd.horn(true); setTimeout(() => { if (!horning) snd.horn(false); }, 380); } }, sport: q => sportRig(() => ({ steer: q.st, brake: q.br, lights: q.lights })), dz: S => S.a - S.wb / 2 });
  try { const r = await get(base + 'races.json'); if (!r.ok) throw new Error('races ' + r.status); race = new Race({ scene, W, fleet, traffic, net, mates, store, car: () => car, top: () => car.S.vmax ?? 47, drive: (x, z, n) => travel(x, z, n), place: (x, z, yaw) => { mend(); car.place(x, z, yaw); parked?.clear(x, z, 6); camYaw = yaw; skid.last = []; place(); }, say: t => mates.say(t), play: () => { if (foot?.on) stepIn(); plan?.close(); if (!playing) $('#go').click(); }, beep: hz => { if (!muted) snd.beep(hz); }, ids: IDS, paints: PAINT.map(c => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; }) }, await r.json()); } catch (e) { console.error(e); $('#race').hidden = true; }
  nav = new Nav({ base, scene, who, foot, ready: (x, z) => !!W.tiles.get(Math.floor(x / 500) + '_' + Math.floor(-z / 500))?.ready, clear: (x, z, r) => parked?.sweep(x, z, r), say: k => { if (k === 'none') mates.say(tr('Bu joyga yo‘l topilmadi')); else if (k === 'done' && !taxi?.on) mates.say(nav.walk ? tr('Mashina yo‘li shu yerda tugaydi. {name}: yana {km} piyoda', { name: nav.name || tr('Tanlangan joy'), km: dist(nav.walk) }) : tr('Manzilga yetib keldingiz')); }, beep: hz => { if (!muted) snd.beep(hz, .035); } });
  if (spots) taxi = new Taxi({ scene, W, nav, people: null, spots: spots.d, body, store, car: () => car, foot: () => !!foot?.on, box: asBox, clear: (x, z, r) => parked?.clear(x, z, r), play: drive, say: t => mates.say(t), snd: { hit: v => { if (!muted) snd.hit(v); }, beep: hz => { if (!muted) snd.beep(hz, .05); } } });
  const saved = (store.get('at', '') || '').split(',').map(Number), spot = forced.at ?? (saved.length === 2 && saved.every(Number.isFinite) && W.index.has(Math.floor(saved[0] / 500) + '_' + Math.floor(-saved[1] / 500)) ? saved : [150, 95]);
  car = new Car({ ...W, height: () => 0, walls: null }, model); car.w = W; car.x = spot[0]; car.z = spot[1]; await step('Ko‘chalar yuklanmoqda'); await W.goto(...spot, Math.min(Q.load, 300), k => { bar.style.width = 55 + k * 42 + '%'; }); await step(); await setCar(model, false);
  respawn(...spot, 0); traffic.update(.016, car, true); if (forced.yaw != null) { car.place(forced.at[0], forced.at[1], forced.yaw); camYaw = forced.yaw; }
  if (Q.post) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
    if (Q.ao) { ao = new GTAOPass(scene, camera, 4, 4); ao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 }); ao.blendIntensity = .9; composer.addPass(ao); }
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .03, .35, 2.2); composer.addPass(bloom); composer.addPass(new OutputPass());
  }
  for (let i = 0; i < (touch ? 1 : 3); i++) { const l = new THREE.PointLight('#ffb878', 0, 34, 1.7); l.visible = false; scene.add(l); lampLights.push(l); }
  await skies; await step('Yorug‘lik'); place(); pace = new Pace({ base: Math.min(devicePixelRatio || 1, Q.dpr), cap: Math.min(devicePixelRatio || 1, Q.dpr * 1.6), min: .5, apply: settle, store: { get: (k, d) => forced.pace ?? store.get(k + '-' + level, d), set: (k, v) => store.set(k + '-' + level, v) } }); resize(); addEventListener('resize', resize); setTime(t0); syncTime();
  plan = new CityMap($('#city'), city, (x, z, n) => travel(x, z, n), spots?.d); plan.friends = () => net.list; plan.nav = nav; plan.guide = guide; navUI({ nav, taxi }); $('#where').onclick = () => plan.open(car); net.start();
  input = new Input(document, a => playing && actions[a]?.());
  $('#paint').innerHTML = PAINT.map((c, i) => `<button style="background:${c}" aria-pressed="false"></button>`).join(''); document.querySelectorAll('#paint button').forEach((b, i) => { b.onclick = () => setPaint(i); aria(b, 'Rang {n}', { n: i + 1 }); }); setPaint(+store.get('paint2', 0));
  const turn = d => setCar(ORDER[(ORDER.indexOf(model) + d + ORDER.length) % ORDER.length]); $('#prev').onclick = () => turn(-1); $('#next').onclick = () => turn(1);
  const ws = $('#who'), pw = i => { store.set('who', i); [...ws.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i)); }; ws.innerHTML = People.IDS.map(q => `<button style="background-image:url(${base}people/${q}t.webp)"></button>`).join(''); [...ws.children].forEach((b, i) => { b.onclick = () => pw(i); aria(b, 'Odam {n}', { n: i + 1 }); }); pw(+store.get('who', 0) % People.IDS.length);
  document.querySelectorAll('#times button').forEach(b => b.onclick = () => hour(b.dataset.t));
  document.querySelectorAll('#sens button').forEach(b => { const s = () => document.querySelectorAll('#sens button').forEach(q => q.setAttribute('aria-pressed', q.dataset.s === sens)); b.onclick = () => { sens = b.dataset.s; store.set('sens', sens); s(); }; s(); });
  document.querySelectorAll('#gfx button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.g === level); b.onclick = () => { if (b.dataset.g !== level) { store.set('gfx', b.dataset.g); location.reload(); } }; });
  tick(.016, false); // the lamps of this hour are on before the shaders are built, so nothing is built twice
  if (composer) renderer.setRenderTarget(composer.renderTarget1); try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 9000))]); } catch {} renderer.setRenderTarget(null);
  if (spots) for (const bare of [false, true]) W.warm.add(spots.plate(['A', 'talim'], 0, 1, 0, 0, 2, bare)); // street signs and rooftop lettering too
  if (rig?.shell) { rig.shell.hit([0, .6, 2], [0, 0, -1], 14, 1.2); while (rig.shell.todo.length) rig.shell.step(); rig.shell.repair(); } // the denting code has run once, so the first real blow is as quick as the next
  W.warm.visible = true; W.warm.position.set(car.x, .2, car.z); W.warm.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } }); tick(.016); scene.remove(W.warm); // one real frame with every landmark material: textures and shadow shaders are ready before the drive
  bar.style.width = '100%'; document.body.classList.add('ready'); opened(); $('#go').focus();
  const more = later();
  $('#go').onclick = () => { snd.start(); playing = true; document.body.classList.add('play'); camYaw = car.yaw; canvas.focus(); if (touch) { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } };
  if (forced.manual) { window.game = { get race() { return race; }, get nav() { return nav; }, get taxi() { return taxi; }, guide, get rig() { return rig; }, fire, explode, me, bits, wrecks, root, spots, get plan() { return plan; }, get crowd() { return crowd; }, get foot() { return foot; }, get people() { return people; }, later: more, stepOut, stepIn, get pace() { return pace; }, net, mates, toMate, get clock() { return clock; }, tick, car, camera, renderer, scene, setTime, setCar, setPaint, fleet, parked, traffic, step: t => { for (let i = 0; i < t * 60; i++) tick(1 / 60, false); }, actions, W, play() { playing = true; document.body.classList.add('play'); }, travel, setCam(i) { cam = i; rig.view(i); camYaw = car.yaw; }, respawn }; } else { last = performance.now(); requestAnimationFrame(loop); }
}
/** What the first screen can do without, one after another, while the player is still in the menu or already on the way: the finer car, the people, traffic seen from close by, the other sky. */
async function later() {
  const pause = ms => new Promise(r => setTimeout(r, ms)), warm = async o => { if (composer) renderer.setRenderTarget(composer.renderTarget1); const p = renderer.compileAsync(o, camera, scene); renderer.setRenderTarget(null); await Promise.race([p, pause(4000)]); }; // shaders are built before the first frame that needs them
  const job = async f => { for (let i = 0; i < 5; i++) try { await f(); return; } catch (e) { console.error(e); await pause(3000 * (i + 1)); } }; // on a bad line it asks again; without them the game still runs
  await job(finer.bind(null, warm));
  await job(async () => {
    const P = people ?? await People.load(base, scene, Q, glowT); for (const s of P.sets) for (const o of s) await warm(o);
    crowd = new Crowd(P, W, traffic, forced.folk ?? Q.folk); foot = new Walker(P, W, snd); crowd.onKnock = () => snd.hit(4); foot.onDown = () => mates.say(tr('Mashina turtib yubordi. Ehtiyot bo‘ling')); crowd.far = .45 + .55 * pace.s.near; people = P; if (taxi) taxi.people = P;
  });
  for (const id of [...IDS].sort((a, b) => (b === 'gentra') - (a === 'gentra'))) await job(async () => { const im = fleet.make(id, await loadNear(base, id)); await warm(im.body); await warm(im.wheelLo); Object.assign(fleet.m[id].im, im); await pause(120); });
  for (const k in SKY) await job(() => loadSky(k));
  if (Q.small) for (const n of ['road', 'road_n']) await job(() => sharpen(base, n)); // the one picture that is always close to the eye
}
async function finer(warm) { // the detailed version of the car the player starts with takes the place of the plain one
  if (model === 'sport') return; const n = busy, r = await roadRig(model); if (!r.fine) { r.dispose(); throw new Error('hi'); } if (carEnv.rt) r.g.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMap = carEnv.rt.texture; }); await warm(r.g);
  const swap = () => { if (n !== busy) r.dispose(); else if (car.harm > 0 || car.dead || car.tum) setTimeout(swap, 1000); else mount(r); }; swap(); // not while the dents of the plain one can be seen
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('Videokarta to‘xtab qoldi. Sahifani yangilang yoki grafikani «Past» qiling.'); });
function fail(t, v) { put($('#msg'), t, v); document.body.classList.remove('ready', 'play'); document.body.classList.add('bad'); }
boot().catch(e => { console.error(e); fail('O‘yin ochilmadi: {why}', { why: e.message }); });
