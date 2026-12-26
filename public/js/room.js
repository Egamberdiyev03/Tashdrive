// A room on the game's own server, for when the page is not open inside Claude. It offers the same calls as Claude's live
// room (onPeers, onConnection, presence), so net.js does not care which one it has. The room's code is in the page address.
const KEY = 'xona', CODE = /^[a-z0-9]{8}$/, ABC = 'abcdefghjkmnpqrstuvwxyz23456789';

export const roomCode = () => { const c = new URLSearchParams(location.search).get(KEY); return CODE.test(c ?? '') ? c : ''; };
export function newRoom() {
  const code = [...crypto.getRandomValues(new Uint8Array(8))].map(v => ABC[v % ABC.length]).join(''), u = new URL(location.href);
  u.searchParams.set(KEY, code); history.replaceState(null, '', u); return code;
}
export const roomLink = () => { const u = new URL(location.pathname, location.origin); u.searchParams.set(KEY, roomCode()); return u.href; };

export class Room {
  constructor(code) { this.url = `${location.origin.replace(/^http/, 'ws')}/xona/${code}`; this.ids = new Set(); this.wait = 1000; this.full = false; }
  onPeers(cb) { this.peers = cb; }
  onConnection(cb, dead) { this.conn = cb; this.dead = dead; this.open(); }
  open() {
    const ws = this.ws = new WebSocket(this.url);
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.you) { this.wait = 1000; this.ids = new Set(m.here); this.emit({ joined: [{ peer: m.you, sameTab: true }] }); this.conn(true); this.flush(); }
      else if (m.in) { this.ids.add(m.in); this.flush(); }
      else if (m.out) { this.ids.delete(m.out); this.emit({ left: [{ peer: m.out }] }); }
      else if (m.from && this.ids.has(m.from)) this.emit({ updated: [{ peer: m.from, kind: 'viewer', presence: m.d }] });
    };
    ws.onclose = e => {
      this.emit({ left: [...this.ids].map(peer => ({ peer })) }); this.ids.clear();
      if (e.code === 4001) { this.full = true; this.dead(); return; }
      this.conn(false); setTimeout(() => this.open(), this.wait); this.wait = Math.min(this.wait * 2, 30000);
    };
  }
  emit(c) { this.peers({ joined: [], left: [], updated: [], ...c }); }
  flush() { if (this.last && this.ids.size && this.ws.readyState === 1) this.ws.send(this.last); }
  /** Nothing is sent while nobody else is in the room. */
  async presence(p) { this.last = JSON.stringify(p); if (this.ws.bufferedAmount < 16384) this.flush(); }
}
