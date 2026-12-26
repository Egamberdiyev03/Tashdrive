// The game itself is static files. This worker only carries messages between friends: /xona/<code> opens a WebSocket
// to that room. Nothing is stored; a room exists while someone is connected to it.
import { DurableObject } from 'cloudflare:workers';

const CODE = /^\/xona\/([a-z0-9]{8})$/, MAX_PLAYERS = 9, MAX_BYTES = 8192, RATE = 25, BURST = 60;
const FULL = 4001, ABUSE = 4002;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), m = CODE.exec(url.pathname);
    if (!m) return new Response('Topilmadi', { status: 404 });
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket kerak', { status: 426 });
    let from = ''; try { from = new URL(req.headers.get('Origin')).host; } catch {}
    if (from !== url.host) return new Response('Ruxsat yo‘q', { status: 403 }); // only the game's own page may use the rooms
    return env.XONA.get(env.XONA.idFromName(m[1])).fetch(req);
  },
};

export class Xona extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); }

  others(ws) { return this.ctx.getWebSockets().filter(s => s !== ws && s.readyState === WebSocket.OPEN); }
  tell(list, text) { for (const s of list) try { s.send(text); } catch {} }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair(), here = this.others(null);
    this.ctx.acceptWebSocket(server); // hibernation: a quiet room costs nothing
    if (here.length >= MAX_PLAYERS) server.close(FULL, 'full');
    else {
      const id = crypto.randomUUID(); server.serializeAttachment(id);
      server.send(JSON.stringify({ you: id, here: here.map(s => s.deserializeAttachment()).filter(Boolean) }));
      this.tell(here, JSON.stringify({ in: id }));
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, text) {
    const id = ws.deserializeAttachment(); if (!id) return;
    const now = Date.now(), r = this.rate.get(id) ?? { left: BURST, at: now };
    r.left = Math.min(BURST, r.left + (now - r.at) / 1000 * RATE) - 1; r.at = now; this.rate.set(id, r);
    if (typeof text !== 'string' || text.length > MAX_BYTES || r.left < 0) { this.gone(ws); ws.close(ABUSE, 'limit'); return; }
    let d; try { d = JSON.parse(text); } catch { return; }
    this.tell(this.others(ws), JSON.stringify({ from: id, d }));
  }

  webSocketClose(ws) { this.gone(ws); try { ws.close(); } catch {} }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const id = ws.deserializeAttachment(); if (!id) return;
    ws.serializeAttachment(null); this.rate.delete(id); this.tell(this.others(ws), JSON.stringify({ out: id }));
  }
}
