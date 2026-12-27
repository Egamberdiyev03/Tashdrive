// Synthesised engine, tyres, wind, horn and impacts (no samples)
export class Sound {
  kind(S) { this.S = S; this.mul = { 3: [.5, 1, 1.5, 3, 4.5, 6], 4: [.5, 1, 2, 4, 6, 8], 6: [.5, 1, 1.5, 3, 4.5, 6] }[S.cyl ?? 4]; }
  start() {
    if (this.c) { this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.c = new A(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.out = g(.55, c.destination);
    const comp = c.createDynamicsCompressor(); comp.connect(this.out);
    // engine: harmonics of the crank fed through a soft clipper and a throttle-driven low-pass
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .8; this.eng = g(0, comp); this.lp.connect(this.eng);
    const sh = c.createWaveShaper(); sh.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.4)); sh.connect(this.lp);
    this.osc = [[.5, .32, 'sawtooth'], [1, .25, 'triangle'], [1.5, .42, 'sawtooth'], [3, .3, 'sawtooth'], [4.5, .1, 'square'], [6, .08, 'sawtooth']].map(([m, v, t]) => { const o = c.createOscillator(); o.type = t; o.detune.value = Math.random() * 14 - 7; o.connect(g(v, sh)); o.start(); return [o, m]; });
    // electric drive: inverter whine that climbs with road speed
    this.ev = g(0, comp); this.wh = [[1, .5, 'sine'], [2.02, .22, 'triangle'], [5.1, .12, 'sine']].map(([m, v, t]) => { const o = c.createOscillator(); o.type = t; o.connect(g(v, this.ev)); o.start(); return [o, m]; });
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
    const noise = (type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), n = g(0, comp); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(n); s.start(); return [n, fl]; };
    this.sq = noise('bandpass', 950, 5); this.sq2 = noise('bandpass', 1650, 9); this.wind = noise('lowpass', 500, .5); this.road = noise('bandpass', 170, .8);
    const lf = c.createOscillator(), lg = g(26, this.osc[2][0].detune); lf.frequency.value = 13; lf.connect(lg); lf.start();
  }
  update(car, inside, on) {
    const c = this.c; if (!c) return; const t = c.currentTime, set = (p, v, k = .04) => p.setTargetAtTime(v, t, k), v = Math.abs(car.speed), m = on ? 1 : 0;
    const ev = this.S?.ev, M = this.mul; this.osc.forEach(([o, k], i) => set(o.frequency, Math.max(8, car.rpm) / 60 * (M?.[i] ?? k), .025)); for (const [o, k] of this.wh) set(o.frequency, (70 + v * 24) * k, .05); set(this.ev.gain, ev ? m * Math.min(.1, v / 90 + .001) * (.35 + car.thr * .9) * (inside ? .7 : 1) : 0);
    set(this.lp.frequency, (260 + car.thr * 1700 + car.rpm * .22) * (inside ? .55 : 1)); set(this.eng.gain, ev ? 0 : m * (.11 + car.thr * .2 + car.rpm / 42000) * (car.shift > 0 ? .55 : 1));
    const s = Math.min(1, Math.max(...car.wheels.map(w => w.road ? w.slip : 0)) * .9);
    set(this.sq[0].gain, m * s * .5); set(this.sq2[0].gain, m * s * .28); set(this.sq[1].frequency, 780 + v * 9); set(this.wind[0].gain, m * Math.min(.5, v * v / 5200)); set(this.wind[1].frequency, 300 + v * 14);
    set(this.road[0].gain, m * Math.min(.5, v / 60 + (car.wheels.some(w => !w.road) ? v / 25 : 0)));
  }
  beep(hz, loud = .09) { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'square'; o.frequency.value = hz; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.001, t + (hz > 700 ? .7 : .22)); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .75); }
  tick(up) { const c = this.c; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = up ? 2100 : 1500; b.Q.value = 7; g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .035); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, .2, .05); } // the relay of the turn signal
  hit(v) {
    const c = this.c; if (!c || v < .8) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), a = Math.min(1, v / 12); s.buffer = this.nb; f.type = 'lowpass'; f.frequency.value = 350 + a * 1800;
    g.gain.setValueAtTime(a, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .16 + a * .3); s.connect(f); f.connect(g); g.connect(this.out); s.start(0, Math.random(), .6);
  }
  step(run) { // a shoe on the pavement: a dull thud and a little grit
    const c = this.c; if (!c) return; const t = c.currentTime; for (const [f, a, l] of [[150 + Math.random() * 40, .3 + run * .3, .07], [2300 + Math.random() * 900, .035 + run * .04, .05]]) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.1; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random(), l + .03); }
  }
  crash(v) { // sheet metal, then glass
    const c = this.c; if (!c || v < 4) return; const t = c.currentTime, a = Math.min(1, v / 18), hit = (at, f, q, g0, len) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(g0, at); g.gain.exponentialRampToValueAtTime(.001, at + len); s.connect(b); b.connect(g); g.connect(this.out); s.start(at, Math.random(), len + .05); };
    hit(t, 130, .8, a * 1.6, .35); for (let i = 0; i < 4; i++) hit(t + i * .035 + Math.random() * .03, 420 + Math.random() * 900, 3, a * .9, .12 + Math.random() * .2); if (v > 7) for (let i = 0; i < 9; i++) hit(t + .06 + Math.random() * .5, 3200 + Math.random() * 5200, 14, a * .5, .05 + Math.random() * .12);
  }
  boom(d = 0) { // a sharp crack, a long low roll and falling pieces; d: metres away
    const c = this.c; if (!c) return; const t = c.currentTime + d / 340, k = 1 / (1 + d / 28), n = (at, type, f, f1, g0, len) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(g0 * k, at); g.gain.exponentialRampToValueAtTime(.001, at + len); s.connect(b); b.connect(g); g.connect(this.out); s.start(at, Math.random()); s.stop(at + len + .05); };
    n(t, 'lowpass', 5200, 300, 2, .3); n(t, 'lowpass', 420, 45, 3, 2.3); const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(26, t + .9); g.gain.setValueAtTime(1.5 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.1); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 1.2); for (let i = 0; i < 8; i++) n(t + .5 + Math.random() * 1.5, 'bandpass', 900 + Math.random() * 3000, 700, .25, .1);
  }
  crackle() { const c = this.c; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), l = .03 + Math.random() * .12; s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = 500 + Math.random() * 2600; g.gain.setValueAtTime(.05 + Math.random() * .16, t); g.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random(), l + .02); }
  horn(on) {
    const c = this.c; if (!c) return; if (on && !this.h) { const g = c.createGain(); g.gain.value = .16; g.connect(this.out); this.h = [g, ...[415, 520].map(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(g); o.start(); return o; })]; }
    else if (!on && this.h) { this.h[0].gain.setTargetAtTime(0, c.currentTime, .02); this.h.slice(1).forEach(o => o.stop(c.currentTime + .15)); this.h = null; }
  }
}
