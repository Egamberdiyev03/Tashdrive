// Files asked for ahead of time. The first screen needs some twenty files one after another; they are all requested at once and wait here until their turn.
const M = new Map();
export const early = (...list) => { for (const u of list) if (!M.has(u)) { const p = fetch(u); p.catch(() => {}); M.set(u, p); } };
/** fetch, but takes the answer that is already on its way; when that one failed, asks again. */
export const get = u => { const p = M.get(u); M.delete(u); return p ? p.catch(() => fetch(u)) : fetch(u); };
