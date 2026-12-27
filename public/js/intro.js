// The first screen while the city is loading: the language, how far it is, and what there is to do. It comes with i18n.js alone, long before the game itself.
import { put } from './i18n.js';
const $ = s => document.querySelector(s), B = document.body.classList, bar = $('#bar i'), tip = $('#tip'), pct = $('#pct');
const TIPS = ['Butun Toshkent: istalgan ko‘chadan boshlang', 'Taksi: yo‘lovchini oling va manziliga olib boring', 'Navigator: xaritadan joy tanlang, u yo‘l ko‘rsatadi', 'Poyga: botlar yoki do‘stlaringiz bilan', 'Do‘stingizni chaqiring va shaharda birga haydang', 'Rul sizga qulay bo‘lsin: menyuda chambarak yoki tugmalarni tanlang'];
let n = 0, top = 0; put(tip, TIPS[0]);
const next = setInterval(() => { tip.style.opacity = 0; setTimeout(() => { put(tip, TIPS[++n % TIPS.length]); tip.style.opacity = 1; }, 350); }, 5200);
// How far: half from the steps of the game, half from what has come down the line, so that it also moves during one long download. ALL is a first visit on a phone.
const ALL = 5.2e6, line = $('#bar b'), show = () => {
  const m = Math.min(100, parseFloat(bar.style.width) || 0), b = performance.getEntriesByType('resource').reduce((s, r) => s + r.encodedBodySize, 0) / ALL * 100, v = m >= 97 || !b ? m : Math.min(96, (m + b) / 2);
  if (v > top) top = v; pct.textContent = Math.floor(top) + '%'; line.style.transform = `scaleX(${top / 100})`;
}, beat = setInterval(show, 400);
const seen = new MutationObserver(show); seen.observe(bar, { attributes: true, attributeFilter: ['style'] }); show();
const done = new MutationObserver(() => { if (!B.contains('ready')) return; clearInterval(next); clearInterval(beat); seen.disconnect(); done.disconnect(); setTimeout(() => $('#intro').remove(), 1000); }); done.observe(document.body, { attributes: true, attributeFilter: ['class'] }); // nothing of it stays behind to draw during the drive
