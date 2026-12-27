// Tells the server that someone has the game open, so that its owner can see how many people play. Sends only a random
// number kept in this browser. Test browsers are not counted.
const KEEP = 'td-hisob', NEW = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => (b % 36).toString(36)).join('');
let id = ''; try { id = localStorage.getItem(KEEP) ?? ''; } catch {}
if (!/^[a-z0-9]{16}$/.test(id)) { id = NEW(); try { localStorage.setItem(KEEP, id); } catch {} }
const tell = end => { try { navigator.sendBeacon('/hisob/men', end ? id + ' ketdi' : id); } catch {} };
if (!navigator.webdriver) {
  let here = false; const look = () => { const v = document.visibilityState === 'visible'; if (v !== here) { here = v; tell(!v); } };
  look(); document.addEventListener('visibilitychange', look); setInterval(() => { if (here) tell(); }, 120e3);
  addEventListener('pagehide', () => { if (here) { here = false; tell(true); } }); addEventListener('pageshow', look);
}
