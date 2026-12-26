// What the player sees of friends: name over the car, distance buttons, menu status, the sports car model.
import * as THREE from 'three';
import { roomLink } from './room.js';
const $ = s => document.querySelector(s);
const far = d => (d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km');

export class Mates {
  constructor(o) {
    Object.assign(this, o); this.t = 0; this.name = (this.store.get('nick', '') || '').slice(0, 14);
    const n = $('#nick'); n.value = this.name; n.oninput = () => { this.name = n.value.trim().slice(0, 14); this.store.set('nick', this.name); }; n.onkeydown = e => { if (e.key === 'Enter') n.blur(); };
    // A page cannot send invitations and neither can the Claude phone app, so this explains how to do it in a browser.
    const how = $('#how'), steps = $('#steps'), link = $('#link'), copy = $('#copy'); how.onclick = () => { steps.hidden = !steps.hidden; how.setAttribute('aria-expanded', !steps.hidden); };
    if (!window.claude) { // on the public site a link is enough
      $('#duo').classList.add('pub'); $('#steps p').textContent = 'Shu havolani do‘stingizga yuboring:';
      how.onclick = async () => { await this.net.invite(); link.value = roomLink(); steps.hidden = false; how.setAttribute('aria-expanded', true); if (navigator.share) navigator.share({ title: document.title, text: 'Toshkentda birga haydaymiz', url: link.value }).catch(() => {}); };
    }
    copy.onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(link.value); ok = true; } catch { link.focus(); link.setSelectionRange(0, 999); try { ok = document.execCommand('copy'); } catch {} } copy.textContent = ok ? 'Nusxalandi' : 'Belgilandi'; setTimeout(() => { copy.textContent = 'Nusxalash'; }, 2500); };
    (async () => { const u = await window.claude?.use?.('user'); if (u && (await u.isOwner()) === false) $('#duo').classList.add('guest'); })().catch(() => {}); // only the owner can invite
  }
  say(t) { const b = $('#toast'); b.textContent = t; b.hidden = false; clearTimeout(this.tm); this.tm = setTimeout(() => { b.hidden = true; }, 4200); }
  joined(f) { this.say(f.mine ? 'Ikkinchi qurilmangiz ulandi' : f.name + ' o‘yinga kirdi'); this.status(); }
  left(f) { this.say(f.name + ' chiqib ketdi'); this.clear(f); this.rows(); this.status(); }
  clear(f) { if (f.tag) { this.scene.remove(f.tag); f.tag.material.map.dispose(); f.tag.material.dispose(); f.tag = null; } if (f.rig) { this.scene.remove(f.rig.h); f.rig.r.dispose(); f.rig = null; } f.want = null; f.gone = true; }
  status() {
    const p = $('#duost'), l = this.net.list; p.textContent = '';
    if (this.net.state === 'solo') { p.textContent = 'Birga haydash uchun havolani do‘stingizga yuboring. U ochsa, mashinasi shu yerda ko‘rinadi.'; return; }
    if (this.net.pub && this.net.state === 'off') { p.textContent = this.net.room?.full ? 'Bu xona to‘lgan. Yangi xona uchun o‘yinni havolasiz qayta oching.' : 'Do‘stlar bilan ulanib bo‘lmadi. Sahifani yangilab ko‘ring.'; return; }
    if (this.net.state === 'off') { p.textContent = 'Birga haydash uchun ikkalangiz ham Claude hisobingizga kirgan bo‘lishingiz va do‘stingiz taklif qilingan bo‘lishi kerak.'; return; }
    if (this.net.state === 'wait' && !l.length) { p.textContent = 'Do‘stlar bilan ulanmoqda'; return; }
    if (!l.length) { p.textContent = 'Hozir shaharda yolg‘izsiz. Do‘stingiz o‘yinni ochsa, uning mashinasi shu yerda ko‘rinadi.'; return; }
    for (const f of l) { const b = document.createElement('button'); b.textContent = `${f.name} shaharda. Yoniga borish`; b.onclick = () => this.go(f); p.append(b); }
  }
  rows() {
    const box = $('#mates'), l = this.net.list; while (box.children.length > l.length) box.lastChild.remove(); while (box.children.length < l.length) { const b = document.createElement('button'); b.append(document.createElement('i'), document.createElement('span')); box.append(b); }
    l.forEach((f, i) => { const b = box.children[i], t = `${f.name} ${far(f.dist ?? 0)}`; b.onclick = () => { this.go(f); b.blur(); }; if (b.lastChild.textContent !== t) b.lastChild.textContent = t; b.firstChild.style.transform = `rotate(${this.yaw - Math.atan2(f.x - this.cx, f.z - this.cz)}rad)`; });
    const names = l.map(f => f.name).join(); if (names !== this.names) { this.names = names; this.status(); }
  }
  label(f) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 96; g.font = '700 50px Overpass, Arial, sans-serif'; const w = Math.min(500, g.measureText(f.name).width + 56); g.fillStyle = '#ffd23e'; g.beginPath(); g.roundRect(256 - w / 2, 8, w, 80, 18); g.fill(); g.strokeStyle = '#0d1a22'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#0d1a22'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.name, 256, 52, 460);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (!f.tag) { f.tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false })); f.tag.renderOrder = 11; this.scene.add(f.tag); } else f.tag.material.map?.dispose(); f.tag.material.map = t; f.tag.material.needsUpdate = true; f.tagged = f.name;
  }
  untag(b) { if (b.tag) { this.scene.remove(b.tag); b.tag.material.map.dispose(); b.tag.material.dispose(); b.tag = null; } }
  tag(b, on) { if (b.tagged !== b.name || !b.tag) this.label(b); const cam = this.cam; if (!cam) return; const d = Math.hypot(b.x - cam.position.x, b.z - cam.position.z), z = 150 * 2 * Math.tan(cam.fov * Math.PI / 360) / innerHeight * Math.max(.5, Math.min(1, 18 / d)); b.tag.visible = on && d < 500; b.tag.position.set(b.x, b.H + .5 + d * .012, b.z); b.tag.scale.set(z, z * 96 / 512, 1); } // a bot's name
  async model(f) { // the coupe is not among the traffic models, so a friend's copy is loaded on demand
    f.want = 'sport'; const r = await this.sport(f).catch(() => null); if (!r) return; if (f.gone || f.id !== 'sport') { r.dispose(); f.want = null; return; }
    const h = new THREE.Group(); h.add(r.g); r.wheels.forEach(w => h.add(w.st)); r.paint(new THREE.Color().setRGB(...f.c)); this.scene.add(h); f.rig = { h, r, c: f.c };
  }
  draw(dt, cam, car) {
    this.cam = cam; this.cx = car.x; this.cz = car.z; this.yaw = car.yaw; this.t -= dt; const k = 185 * 2 * Math.tan(cam.fov * Math.PI / 360) / innerHeight;
    for (const f of this.net.list) {
      if (f.tagged !== f.name) this.label(f); const d = Math.hypot(f.x - cam.position.x, f.z - cam.position.z), z = k * Math.max(.6, Math.min(1.05, 20 / d)); f.tag.visible = d < 1500; f.tag.position.set(f.x, f.y + f.H + .5 + d * .012, f.z); f.tag.scale.set(z, z * 96 / 512, 1);
      if (f.id === 'sport' && !f.rig && !f.want && f.dist < 600) this.model(f); if (f.id !== 'sport' && f.rig) { this.scene.remove(f.rig.h); f.rig.r.dispose(); f.rig = null; f.want = null; }
      if (f.rig) { const { h, r } = f.rig, S = f.S, o = this.dz(S); h.visible = d < 700; h.position.set(f.x - Math.sin(f.yaw) * o, f.y, f.z - Math.cos(f.yaw) * o); h.rotation.y = f.yaw; r.wheels.forEach((w, i) => { w.st.position.y = S.R; w.st.rotation.y = i < 2 ? f.st : 0; w.sp.rotation.x = f.rot * w.flip; }); if (f.rig.c !== f.c) { f.rig.c = f.c; r.paint(new THREE.Color().setRGB(...f.c)); } r.update(); }
      const h = !!(f.fl & 4); if (h && !f.honk && f.dist < 160) this.honk(); f.honk = h;
    }
    if (this.t < 0) { this.t = .15; this.rows(); }
  }
}
