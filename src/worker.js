// The game itself is static files. This worker only carries messages between friends: /xona/<code> opens a WebSocket
// to that room. Nothing of a room is stored; it exists while someone is connected to it. /hisob/ counts the visitors.
import { DurableObject } from 'cloudflare:workers';

const CODE = /^\/xona\/([a-z0-9]{8})$/, MAX_PLAYERS = 9, MAX_BYTES = 8192, RATE = 25, BURST = 60;
const FULL = 4001, ABUSE = 4002;
const KEY_HASH = '6af118149747c6edd9dc17db1f6127e7e44330fc307ead57d2de8329bae2a642'; // SHA-256 of the owner's random key for the numbers; the key itself is not in this repository
const own = (req, url) => { try { return new URL(req.headers.get('Origin')).host === url.host; } catch { return false; } };
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req, env) {
    const url = new URL(req.url), m = CODE.exec(url.pathname);
    if (url.pathname === '/hisob/men' && req.method === 'POST') {
      if (!own(req, url)) return new Response('Ruxsat yo‘q', { status: 403 });
      const [id, end] = (await req.text()).slice(0, 40).split(' '); if (!/^[a-z0-9]{16}$/.test(id)) return new Response('Xato', { status: 400 });
      await env.HISOB.get(env.HISOB.idFromName('hisob')).seen(id, end === 'ketdi', req.headers.get('CF-Connecting-IP') ?? ''); return new Response(null, { status: 204 });
    }
    if (url.pathname === '/hisob/soni') {
      if (await sha(req.headers.get('X-Kalit') ?? '') !== KEY_HASH) return new Response('Ruxsat yo‘q', { status: 403 });
      return Response.json(await env.HISOB.get(env.HISOB.idFromName('hisob')).numbers(), { headers: { 'Cache-Control': 'no-store' } });
    }
    if (!m) return new Response('Topilmadi', { status: 404 });
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket kerak', { status: 426 });
    if (!own(req, url)) return new Response('Ruxsat yo‘q', { status: 403 }); // only the game's own page may use the rooms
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

const HERE = 150e3, NEW_PER_IP = 60, MAX_DAY = 20000; // a page reports every two minutes; limits against made-up visitors
const today = now => new Date(now + 5 * 3600e3).toISOString().slice(0, 10); // the day in Tashkent

/** How many people open the game. A visitor is a random number made by their browser; no address or name is stored. */
export class Hisob extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.fresh = new Map(); this.day = '';
    this.sql.exec('CREATE TABLE IF NOT EXISTS odam (id TEXT PRIMARY KEY) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS bugun (day TEXT, id TEXT, yangi INTEGER, sek INTEGER, oxirgi INTEGER, bor INTEGER, PRIMARY KEY (day, id)) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS kun (day TEXT PRIMARY KEY, odam INTEGER, yangi INTEGER, sek INTEGER) WITHOUT ROWID');
  }
  /** Finished days are folded into one row each, so that reading the numbers stays cheap. */
  roll(now) {
    const d = today(now); if (d === this.day) return d; this.day = d; this.fresh.clear();
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('INSERT OR REPLACE INTO kun SELECT day, COUNT(*), SUM(yangi), SUM(sek) FROM bugun WHERE day < ? GROUP BY day', d);
      this.sql.exec('DELETE FROM bugun WHERE day < ?', d);
    });
    this.sql.exec('INSERT OR IGNORE INTO kun VALUES (?, 0, 0, 0)', d); this.count = this.sql.exec('SELECT odam FROM kun WHERE day = ?', d).one().odam; return d; // counted there, so that waking up does not read every visitor
  }
  seen(id, end, ip) {
    const now = Date.now(), d = this.roll(now), r = this.sql.exec('SELECT oxirgi, bor FROM bugun WHERE day = ? AND id = ?', d, id).toArray()[0];
    if (r) { const gap = now - r.oxirgi; this.sql.exec('UPDATE bugun SET sek = sek + ?, oxirgi = ?, bor = ? WHERE day = ? AND id = ?', r.bor && gap < HERE ? Math.round(gap / 1000) : 0, now, end ? 0 : 1, d, id); return; }
    const n = (this.fresh.get(ip) ?? 0) + 1; if (end || n > NEW_PER_IP || this.count >= MAX_DAY) return; this.fresh.set(ip, n); this.count++; this.sql.exec('UPDATE kun SET odam = odam + 1 WHERE day = ?', d);
    const known = this.sql.exec('SELECT 1 FROM odam WHERE id = ?', id).toArray().length; if (!known) this.sql.exec('INSERT INTO odam VALUES (?)', id);
    this.sql.exec('INSERT INTO bugun VALUES (?, ?, ?, 0, ?, 1)', d, id, known ? 0 : 1, now);
  }
  numbers() {
    const now = Date.now(), d = this.roll(now), t = this.sql.exec('SELECT COUNT(*) AS odam, COALESCE(SUM(yangi), 0) AS yangi, COALESCE(SUM(sek), 0) AS sek, COALESCE(SUM(bor = 1 AND oxirgi > ?), 0) AS hozir FROM bugun WHERE day = ?', now - HERE, d).one();
    const all = this.sql.exec('SELECT COALESCE(SUM(yangi), 0) AS n FROM kun WHERE day < ?', d).one().n + t.yangi, days = this.sql.exec('SELECT * FROM kun WHERE day < ? ORDER BY day DESC LIMIT 60', d).toArray().reverse();
    return { hozir: t.hozir, jami: all, kunlar: [...days, { day: d, odam: t.odam, yangi: t.yangi, sek: t.sek }] };
  }
}
