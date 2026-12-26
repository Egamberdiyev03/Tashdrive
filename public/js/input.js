// Keyboard, gamepad and touch merged into one {steer, gas, brake, hand, direct}
export class Input {
  constructor(root, on) {
    this.k = {}; this.out = { steer: 0, gas: 0, brake: 0, hand: false, direct: false };
    this.t = { gas: 0, brake: 0, hand: false, wheel: 0, held: false };
    const map = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'h' }, act = { KeyC: 'camera', KeyR: 'reset', KeyL: 'lights', KeyH: 'horn', KeyM: 'map', KeyO: 'mute', KeyT: 'time', KeyN: 'tags', KeyF: 'mate' }, typing = e => /^(INPUT|TEXTAREA)$/.test(e.target?.tagName);
    addEventListener('keydown', e => { if (typing(e)) return; const a = map[e.code]; if (a) { this.k[a] = 1; e.preventDefault(); } else if (act[e.code] && !e.repeat && !e.ctrlKey && !e.metaKey) on(act[e.code]); });
    addEventListener('keyup', e => { const a = map[e.code]; if (a) this.k[a] = 0; if (e.code === 'KeyH') on('hornOff'); });
    addEventListener('blur', () => { this.k = {}; this.t.gas = this.t.brake = 0; this.t.hand = false; });
    // pedals: pressing lower on the pedal presses harder
    for (const [id, key] of [['gas', 'gas'], ['brake', 'brake'], ['hand', 'hand']]) {
      const el = root.querySelector('#' + id), set = e => { const b = el.getBoundingClientRect(); this.t[key] = key === 'hand' ? true : Math.min(1, .45 + .75 * (1 - (e.clientY - b.top) / b.height)); el.classList.add('on'); };
      el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} set(e); }); el.addEventListener('pointermove', e => { if (this.t[key]) set(e); });
      for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(v, () => { this.t[key] = key === 'hand' ? false : 0; el.classList.remove('on'); });
    }
    // steering wheel: rotate with a finger, springs back
    const w = this.el = root.querySelector('#wheel'); let last = 0;
    const ang = e => { const b = w.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2); };
    w.addEventListener('pointerdown', e => { e.preventDefault(); try { w.setPointerCapture(e.pointerId); } catch {} this.t.held = true; last = ang(e); });
    w.addEventListener('pointermove', e => { if (!this.t.held) return; const a = ang(e); let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; last = a; this.t.wheel = Math.max(-2.1, Math.min(2.1, this.t.wheel + d)); });
    for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) w.addEventListener(v, () => { this.t.held = false; });
    root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { on(b.dataset.act); b.blur(); }));
    this.on = on; this.pad = {};
  }
  read(dt) {
    const o = this.out, k = this.k, t = this.t;
    if (!t.held) t.wheel *= Math.exp(-dt * 7);
    this.el.firstElementChild.style.transform = `rotate(${t.wheel}rad)`;
    o.gas = Math.max(k.u ? 1 : 0, t.gas); o.brake = Math.max(k.d ? 1 : 0, t.brake); o.hand = !!(k.h || t.hand);
    const key = (k.l ? 1 : 0) - (k.r ? 1 : 0); o.direct = false; o.steer = key;
    if (!key && Math.abs(t.wheel) > .01) { const v = -t.wheel / 2.1; o.steer = Math.sign(v) * Math.min(1, Math.abs(v) * 1.35); o.direct = true; }
    let p; try { p = [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected); } catch {}
    if (p) {
      const x = p.axes[0], a = Math.abs(x) < .08 ? 0 : (Math.abs(x) - .08) / .92; if (a) { o.steer = -Math.sign(x) * a ** 1.6; o.direct = true; }
      o.gas = Math.max(o.gas, p.buttons[7]?.value ?? 0); o.brake = Math.max(o.brake, p.buttons[6]?.value ?? 0); o.hand ||= !!p.buttons[0]?.pressed;
      for (const [i, n] of [[3, 'camera'], [1, 'reset']]) { const d = !!p.buttons[i]?.pressed; if (d && !this.pad[i]) this.on(n); this.pad[i] = d; }
    }
    return o;
  }
}
