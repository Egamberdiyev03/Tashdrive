// Lamps that say something to others: the player's light switch, turn signals and hazard lights, and their glow on every car.
import * as THREE from 'three';
const CAP = 220, SIDES = ['left', 'right'];

/** Amber lights at the corners of cars. Every frame: begin(), add(...) for each car that signals, end(). */
export class Signals {
  constructor(scene, height) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [k, v] of [[0, 'rgba(255,226,150,1)'], [.13, 'rgba(255,176,52,1)'], [.24, 'rgba(255,128,10,.72)'], [.5, 'rgba(255,104,0,.2)'], [1, 'rgba(255,96,0,0)']]) r.addColorStop(k, v); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; this.p = new Float32Array(CAP * 3); this.k = new Float32Array(CAP); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); b.setAttribute('k', new THREE.BufferAttribute(this.k, 1));
    this.u = { map: { value: map }, h: { value: height } }; // the glow is drawn a little nearer than it is, so that the car's own corner does not cut it
    this.m = new THREE.Points(b, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute float k;uniform float h;varying float a;void main(){a=k;vec4 p=modelViewMatrix*vec4(position,1.);float d=-p.z;p.xyz*=1.-min(.4,d*.3)/max(d,.01);gl_Position=projectionMatrix*p;gl_PointSize=clamp(h*projectionMatrix[1][1]*.5*.85/max(d,.3),5.,h*.2);}',
      fragmentShader: 'uniform sampler2D map;varying float a;void main(){vec4 c=texture2D(map,gl_PointCoord);gl_FragColor=vec4(c.rgb,c.a*a);\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); this.n = 0;
  }
  begin() { this.n = 0; }
  /** x, z: middle of the car's length F (ahead) to B (behind, negative); bits: 1 left, 2 right */
  add(x, y, z, yaw, W, F, B, bits) {
    const s = Math.sin(yaw), c = Math.cos(yaw); for (let i = 0; i < 6; i++) { const left = i < 3; if (!(bits & (left ? 1 : 2)) || this.n >= CAP) continue;
      const j = i % 3, w = (left ? 1 : -1) * W * (j === 1 ? 1 : j ? .86 : .76), l = j === 0 ? F - .24 : j === 1 ? F * .42 : B + .12, o = this.n++ * 3; this.p[o] = x + c * w + s * l; this.p[o + 1] = y + (j === 0 ? .66 : j === 1 ? .82 : .84); this.p[o + 2] = z - s * w + c * l; this.k[o / 3] = j === 1 ? .4 : 1; }
  }
  end() { const g = this.m.geometry; g.setDrawRange(0, this.n); this.m.visible = this.n > 0; if (this.n) g.attributes.position.needsUpdate = g.attributes.k.needsUpdate = true; }
}

/** The player's switches. mode: 0 off, 1 low beam, 2 high beam. sig: 0 none, 1 left, 2 right, 3 hazard. */
export class Lights {
  constructor(tick) { this.mode = 0; this.arrow = 0; this.hazard = false; this.t = 0; this.turned = 0; this.lit = false; this.tick = tick; this.b = {}; for (const k of ['low', 'high', 'hazard', ...SIDES]) this.b[k] = [...document.querySelectorAll(`[data-act=${k}]`)]; this.show(); }
  get sig() { return this.hazard ? 3 : this.arrow; }
  beam(m) { this.mode = m; this.show(); }
  turn(s) { this.arrow = this.arrow === s ? 0 : s; this.turned = 0; if (!this.hazard) this.t = 0; this.show(); }
  warn() { this.hazard = !this.hazard; this.t = 0; this.show(); }
  show() { const on = { low: this.mode === 1, high: this.mode === 2, hazard: this.hazard, left: this.arrow === 1, right: this.arrow === 2 }; for (const k in on) for (const b of this.b[k]) b.setAttribute('aria-pressed', on[k]); this.blink(true); }
  blink(force) {
    const lit = this.sig > 0 && this.t % .72 < .38; if (lit === this.lit && !force) return; const was = this.lit; this.lit = lit; const s = this.sig;
    for (const [k, v] of [['left', s & 1], ['right', s & 2], ['hazard', this.hazard]]) for (const b of this.b[k]) b.classList.toggle('lit', lit && !!v); if (s && was !== lit) this.tick(lit);
  }
  update(dt, car) { // an arrow goes out by itself once the bend is behind and the wheel is straight again
    this.t += dt; if (this.arrow) { this.turned += car.r * dt * (this.arrow === 1 ? 1 : -1); if (this.turned > .55 && Math.abs(car.steer) < .07 && Math.abs(car.r) < .12) { this.arrow = 0; this.show(); } } this.blink();
  }
}
