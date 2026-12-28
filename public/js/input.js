// Keyboard, gamepad and touch merged into one {steer, gas, brake, hand, direct}
export class Input {
  constructor(root, on) {
    this.k = {}; this.out = { steer: 0, gas: 0, brake: 0, hand: false, direct: false };
    this.t = { gas: 0, brake: 0, hand: false, wheel: 0, held: false, arrow: 0 };
    const map = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'h', ShiftLeft: 'run', ShiftRight: 'run' }, act = { KeyC: 'camera', KeyR: 'reset', KeyL: 'lights', KeyG: 'high', KeyQ: 'left', KeyX: 'right', KeyZ: 'hazard', KeyH: 'horn', KeyM: 'map', KeyO: 'mute', KeyT: 'time', KeyF: 'mate', KeyE: 'walk' }, typing = e => /^(INPUT|TEXTAREA)$/.test(e.target?.tagName) || e.code === 'Space' && e.target?.closest?.('button,summary') && !document.body.classList.contains('play');
    addEventListener('keydown', e => { if (typing(e)) return; const a = map[e.code]; if (a) { this.k[a] = 1; e.preventDefault(); } else if (act[e.code] && !e.repeat && !e.ctrlKey && !e.metaKey) on(act[e.code]); });
    addEventListener('keyup', e => { const a = map[e.code]; if (a) this.k[a] = 0; if (e.code === 'KeyH') on('hornOff'); });
    addEventListener('blur', () => { this.k = {}; this.t.gas = this.t.brake = 0; this.t.hand = false; });
    // pedals: pressing higher on the pedal presses harder; even the lowest touch of the brake is a firm one
    for (const [id, key] of [['gas', 'gas'], ['brake', 'brake'], ['hand', 'hand']]) {
      const el = root.querySelector('#' + id), set = e => { const b = el.getBoundingClientRect(), q = 1 - (e.clientY - b.top) / b.height; this.t[key] = key === 'hand' ? true : key === 'brake' ? Math.min(1, .7 + .6 * q) : Math.min(1, .45 + .75 * q); el.classList.add('on'); };
      el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} set(e); }); el.addEventListener('pointermove', e => { if (this.t[key]) set(e); });
      for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(v, () => { this.t[key] = key === 'hand' ? false : 0; el.classList.remove('on'); });
    }
    // steering wheel: rotate with a finger, springs back
    const w = this.el = root.querySelector('#wheel'); let last = 0;
    const ang = e => { const b = w.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2); };
    w.addEventListener('pointerdown', e => { e.preventDefault(); try { w.setPointerCapture(e.pointerId); } catch {} this.t.held = true; last = ang(e); });
    w.addEventListener('pointermove', e => { if (!this.t.held) return; const a = ang(e); let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; last = a; this.t.wheel = Math.max(-2.1, Math.min(2.1, this.t.wheel + d)); });
    for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) w.addEventListener(v, () => { this.t.held = false; });
    // or two buttons: the half of the field under the finger steers, just as the arrow keys do. The choice is remembered
    const ar = root.querySelector('#arrows'), [al, arr] = ar.children, KEEP = 'td-steer', html = document.documentElement; let id = null; const press = v => { this.t.arrow = v; al.classList.toggle('on', v > 0); arr.classList.toggle('on', v < 0); };
    const half = e => { const b = ar.getBoundingClientRect(); press(e.clientX < b.left + b.width / 2 ? 1 : -1); }; ar.addEventListener('pointerdown', e => { e.preventDefault(); try { ar.setPointerCapture(e.pointerId); } catch {} id = e.pointerId; half(e); }); ar.addEventListener('pointermove', e => { if (e.pointerId === id) half(e); });
    for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) ar.addEventListener(v, e => { if (e.pointerId === id) { id = null; press(0); } }); addEventListener('blur', () => { id = null; press(0); });
    const kinds = root.querySelectorAll('#steer button'), steer = v => { html.classList.toggle('btns', v === 'tugma'); kinds.forEach(b => b.setAttribute('aria-pressed', b.dataset.w === v)); press(0); this.t.wheel = 0; this.t.held = false; };
    let kept; try { kept = localStorage.getItem(KEEP); } catch {} steer(kept === 'tugma' ? kept : 'rul'); kinds.forEach(b => { b.onclick = () => { steer(b.dataset.w); try { localStorage.setItem(KEEP, b.dataset.w); } catch {} }; });
    // on foot: a stick under the left thumb, dragging anywhere else looks around
    const st = this.stick = root.querySelector('#stick'), kn = st.firstElementChild, F = this.f = { x: 0, y: 0, lx: 0, ly: 0, jump: false }; let sid = null, lid = null, lx = 0, ly = 0;
    const mv = e => { const b = st.getBoundingClientRect(), R = b.width * .36, x = (e.clientX - b.left - b.width / 2) / R, y = (e.clientY - b.top - b.height / 2) / R, l = Math.max(1, Math.hypot(x, y)); F.x = x / l; F.y = -y / l; F.far = l > 1.12; kn.style.transform = `translate(${F.x * R}px,${-F.y * R}px)`; st.classList.toggle('on', F.far); };
    st.addEventListener('pointerdown', e => { e.preventDefault(); try { st.setPointerCapture(e.pointerId); } catch {} sid = e.pointerId; mv(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === sid) mv(e); });
    for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(v, e => { if (e.pointerId !== sid) return; sid = null; F.x = F.y = 0; F.far = false; kn.style.transform = ''; st.classList.remove('on'); });
    const cv = root.querySelector('#view'); cv.addEventListener('pointerdown', e => { if (lid !== null) return; lid = e.pointerId; lx = e.clientX; ly = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch {} });
    cv.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; const q = e.pointerType === 'mouse' ? .0042 : .0075; F.lx += (e.clientX - lx) * q; F.ly += (e.clientY - ly) * q * .8; lx = e.clientX; ly = e.clientY; }); for (const v of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(v, e => { if (e.pointerId === lid) lid = null; });
    root.querySelector('#jump').addEventListener('pointerdown', e => { e.preventDefault(); F.jump = true; });
    root.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { on(b.dataset.act); b.blur(); }));
    this.on = on; this.pad = {};
  }
  walk(dt) { // the same keys, read as steps instead of pedals
    const k = this.k, F = this.f, o = { x: F.x + (k.r ? 1 : 0) - (k.l ? 1 : 0), y: F.y + (k.u ? 1 : 0) - (k.d ? 1 : 0), run: !!k.run || !!F.far, jump: F.jump || !!k.h, lx: F.lx, ly: F.ly }; F.lx = F.ly = 0; F.jump = false;
    let p; try { p = [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected); } catch {}
    if (p) { const d = v => (Math.abs(v ?? 0) < .12 ? 0 : v); o.x += d(p.axes[0]); o.y -= d(p.axes[1]); o.lx += d(p.axes[2]) * dt * 2.6; o.ly += d(p.axes[3]) * dt * 1.8; o.run ||= !!p.buttons[7]?.pressed; o.jump ||= !!p.buttons[0]?.pressed; for (const [i, n] of [[3, 'camera'], [2, 'walk']]) { const q = !!p.buttons[i]?.pressed; if (q && !this.pad[i]) this.on(n); this.pad[i] = q; } } return o;
  }
  read(dt) {
    this.f.lx = this.f.ly = 0; this.f.jump = false;
    const o = this.out, k = this.k, t = this.t;
    if (!t.held) t.wheel *= Math.exp(-dt * 7);
    this.el.firstElementChild.style.transform = `rotate(${t.wheel}rad)`;
    o.gas = Math.max(k.u ? 1 : 0, t.gas); o.brake = Math.max(k.d ? 1 : 0, t.brake); o.hand = !!(k.h || t.hand);
    const key = Math.sign((k.l ? 1 : 0) - (k.r ? 1 : 0) + t.arrow); o.direct = false; o.steer = key;
    if (!key && Math.abs(t.wheel) > .01) { const v = Math.min(1, Math.abs(t.wheel) / 2.1 * 1.35); o.steer = -Math.sign(t.wheel) * v * (.7 + .3 * v); o.direct = true; }
    let p; try { p = [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected); } catch {}
    if (p) {
      const x = p.axes[0], a = Math.abs(x) < .08 ? 0 : (Math.abs(x) - .08) / .92; if (a) { o.steer = -Math.sign(x) * a ** 1.6; o.direct = true; }
      o.gas = Math.max(o.gas, p.buttons[7]?.value ?? 0); o.brake = Math.max(o.brake, p.buttons[6]?.value ?? 0); o.hand ||= !!p.buttons[0]?.pressed;
      for (const [i, n] of [[3, 'camera'], [1, 'reset'], [2, 'walk']]) { const d = !!p.buttons[i]?.pressed; if (d && !this.pad[i]) this.on(n); this.pad[i] = d; }
    }
    return o;
  }
}
