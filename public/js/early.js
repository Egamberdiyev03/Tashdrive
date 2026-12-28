// Files asked for ahead of time. The first screen needs some twenty files one after another; they are all requested at once and wait here until their turn.
const M = new Map();
export const early = (...list) => { for (const u of list) if (!M.has(u)) { const p = fetch(u); p.catch(() => {}); M.set(u, p); } };
/** fetch, but takes the answer that is already on its way; when that one failed, asks again. */
export const get = u => { const p = M.get(u); M.delete(u); return p ? p.catch(() => fetch(u)) : fetch(u); };
let go; const ready = new Promise(r => { go = r; });
/** The first screen is up: main.js says so once. */
export const opened = () => go();
/** For things a player may not see for a while: at once when they were asked for ahead of time, otherwise only after the first screen is up. */
export const soon = u => (M.has(u) ? get(u) : ready.then(() => get(u)));
