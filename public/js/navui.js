// The navigator and the taxi on the screen: what to do next, the passenger's strip, and the bill at the end.
// nav.js and taxi.js know the way and the passengers; this file only shows their state and passes the buttons on.
import { tr, dist, onLang } from './i18n.js';
const $ = s => document.querySelector(s);
const HEAD = { // arrow for each manoeuvre, in a 24 by 24 box
  straight: 'M12 21V4M6 10l6-6.500 6 6.500', left: 'M18 21v-8a3 3 0 0 0-3-3H4M10 4 4 10l6 6', right: 'M6 21v-8a3 3 0 0 1 3-3h11M14 4l6 6-6 6',
  sleft: 'M15 21v-7L6 5M6 12.500V5h7.500', sright: 'M9 21v-7l9-9M18 12.500V5h-7.500', uturn: 'M18 21V9.500a5.500 5.500 0 0 0-11 0V17M2.500 12.500 7 17l4.500-4.500',
  arrive: 'M6 21.500V3.500h12l-3 4.200 3 4.300H6', wait: 'M12 3.500a8.500 8.500 0 1 0 8.500 8.500', none: 'M6 6l12 12M18 6 6 18',
};
const SAY = { straight: 'To‘g‘ri yuring', left: 'Chapga buriling', right: 'O‘ngga buriling', sleft: 'Chaproqqa yuring', sright: 'O‘ngroqqa yuring', uturn: 'Orqaga qayriling', arrive: 'Manzil' };
export const sum = n => tr('{n} so‘m', { n: String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0') });
export const mins = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? tr('{n} daq', { n: m }) : tr('{h} soat {n} daq', { h: Math.floor(m / 60), n: m % 60 }); };
// a stretch to the next turn: fine steps close by, so that the number does not flicker
const near = m => dist(m < 100 ? m : m < 995 ? Math.round(m / 50) * 50 : m);

export function navUI({ nav, taxi }) {
  let said = '', since = 0, shut = ''; const seen = new Map(), B = document.body.classList;
  const set = (el, k, v) => { let o = seen.get(el); if (!o) seen.set(el, o = {}); if (o[k] === v) return; o[k] = v; if (k === 'text') el.textContent = v; else if (k === 'hidden') el.hidden = v; else el.setAttribute(k, v); }; // four times a second, so only what has changed
  const G = $('#guide'), arrow = $('#gturn path'), then = $('#gthen'), T = $('#trip'), R = $('#tres'), C = $('#tcard');
  const work = () => taxi && taxi.state !== 'off';
  const drawNav = () => {
    const s = nav.state, on = s !== 'off'; B.toggle('guiding', on); set(G, 'hidden', !on); if (!on) return;
    const t = nav.turn, go = s === 'go' && t, k = go ? (HEAD[t.k] ? t.k : 'straight') : s === 'done' ? 'arrive' : s === 'none' ? 'none' : s === 'go' ? 'straight' : 'wait';
    set(G, 'data-s', s); set(arrow, 'd', HEAD[k]);
    set($('#gdist'), 'text', go ? (t.d < 8 && k !== 'arrive' ? tr(SAY[k]) : near(t.d)) : tr({ find: 'Yo‘l qidirilmoqda', back: 'Yangi yo‘l qidirilmoqda', done: 'Yetib keldingiz', none: 'Bu yerga yo‘l topilmadi' }[s] ?? 'To‘g‘ri yuring'));
    set($('#gstreet'), 'text', s === 'done' && nav.walk && !work() ? tr('Yana {km} piyoda', { km: dist(nav.walk) }) : go ? (t.k === 'arrive' ? nav.name || tr('Manzil') : t.street || tr(SAY[k])) : nav.name || '');
    set($('#gturn'), 'aria-label', go ? tr(SAY[k]) : '');
    const n = nav.next, soon = go && n && t.k !== 'arrive' && n.k !== 'straight' && HEAD[n.k] && n.d - t.d < 120; set(then, 'hidden', !soon); if (soon) set(then.querySelector('path'), 'd', HEAD[n.k]);
    set($('#gleft'), 'hidden', !go || t.d < 8 && k !== 'arrive'); if (go) { set($('#geta'), 'text', mins(nav.eta)); set($('#gkm'), 'text', dist(nav.left)); }
    set($('#gstop'), 'hidden', work());
  };
  const drawTaxi = () => {
    const s = taxi.state, on = s !== 'off', paid = s === 'paid'; B.toggle('taxi', on); set(T, 'hidden', !on || paid); set(R, 'hidden', !paid); if (!on || paid) set(C, 'hidden', true); if (!on) { said = shut = ''; return; }
    if (paid) {
      const n = Math.round(taxi.stars); set($('#tres h2'), 'text', sum(taxi.fare + (taxi.tip || 0))); set($('#tstars'), 'text', '★'.repeat(n) + '☆'.repeat(5 - n)); set($('#tstars'), 'aria-label', tr('Baho: {n}', { n }));
      set($('#tres p'), 'text', taxi.note || `${taxi.name}: ${taxi.dest}`);
      const rows = [['Yo‘l haqi', sum(taxi.fare)], ['Choychaqa', taxi.tip ? sum(taxi.tip) : ''], ['Yo‘lda', taxi.time ? mins(taxi.time) : ''], ['Jami safarlar', String(taxi.trips ?? '')], ['Jami topildi', taxi.total ? sum(taxi.total) : '']];
      rows.forEach(([k, v], i) => { const r = $('#tbill').children[i]; set(r, 'hidden', !v); set(r.firstChild, 'text', tr(k)); set(r.lastChild, 'text', v); }); return;
    }
    // the words stand beside the button for a few seconds; the cross takes them away for the rest of this stage and leaves the work going
    const name = taxi.name, who = s === 'find' ? tr('Yo‘lovchi qidirilmoqda') : tr({ pick: '{name} sizni kutyapti', board: '{name} o‘tiryapti', ride: '{name} mashinada', leave: '{name} tushyapti' }[s] ?? '{name}', { name }), id = s + name, say = taxi.note || who, now = performance.now();
    if (shut !== id) shut = ''; if (id + say !== said) { said = id + say; since = now; } const show = !shut && now - since < 5000; set($('#tsay'), 'hidden', !show); set($('#thide'), 'hidden', !show); if (show) set($('#tsay'), 'text', say);
    if (C.hidden) return; set($('#tcard h2'), 'text', who); set($('#tcard p'), 'text', taxi.note === who ? '' : taxi.note || '');
    [taxi.dest && (s === 'ride' || s === 'leave') ? taxi.dest : '', taxi.fare && s !== 'find' ? sum(taxi.fare) : '', taxi.km && s !== 'find' ? dist(taxi.km * 1000) : ''].forEach((v, i) => { const r = $('#tcard dl').children[i]; set(r, 'hidden', !v); set(r.lastElementChild, 'text', v); }); set($('#tcard .yes'), 'hidden', s !== 'pick');
  };
  $('#gstop').onclick = () => nav.stop();
  if (taxi) { $('#taxi').onclick = () => taxi.start(); const card = v => { set(C, 'hidden', !v); drawTaxi(); };
    $('#tcab').onclick = () => card(C.hidden); $('#tcard .shut').onclick = () => card(false); $('#thide').onclick = () => { shut = taxi.state + taxi.name; drawTaxi(); };
    $('#tres .no').onclick = () => taxi.stop(); $('#tres .yes').onclick = () => taxi.skip(); $('#tcard .no').onclick = () => { card(false); taxi.stop(); }; $('#tcard .yes').onclick = () => { card(false); taxi.skip(); };
  }
  else $('#taxi').hidden = true; // no passengers could be loaded
  for (let i = 0; i < 5; i++) { const d = document.createElement('div'); d.append(document.createElement('dt'), document.createElement('dd')); $('#tbill').append(d); }
  const draw = () => { drawNav(); if (taxi) drawTaxi(); };
  nav.onchange = draw; if (taxi) taxi.onchange = draw; onLang(draw); draw();
}
