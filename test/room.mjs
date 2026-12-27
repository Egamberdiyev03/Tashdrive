// Checks the friends' server in a real worker runtime: npm test
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { WebSocket } from 'undici';

const PORT = 8799, host = `127.0.0.1:${PORT}`, open = [];
const dev = spawn('node_modules/.bin/wrangler', ['dev', '--port', PORT, '--ip', '127.0.0.1', '--log-level', 'error'], { detached: true, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
for (let i = 0; ; i++) { try { await fetch(`http://${host}/xona/no`, { signal: AbortSignal.timeout(2000) }); break; } catch { if (i > 40) { process.kill(-dev.pid); throw new Error("server did not start"); } await new Promise(r => setTimeout(r, 500)); } }
const join = (code, origin = `http://${host}`) => new Promise((ok, no) => {
  const ws = new WebSocket(`ws://${host}/xona/${code}`, { headers: { Origin: origin } }), p = { ws, got: [], closed: null }; open.push(ws);
  ws.onmessage = e => { p.got.push(JSON.parse(e.data)); if (p.got.length === 1) ok(p); }; ws.onclose = e => { p.closed = e.code; ok(p); }; ws.onerror = () => no(new Error('refused'));
});
const until = async (f, what) => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise(r => setTimeout(r, 30)); } assert.fail(what); };
try {
  const page = await fetch(`http://${host}/`); assert.equal(page.status, 200); assert.match(await page.text(), /TashDrive/);
  assert.equal((await fetch(`http://${host}/xona/abcdefgh`)).status, 426);
  assert.equal((await fetch(`http://${host}/xona/no`)).status, 404);
  await assert.rejects(join('abcdefgh', 'https://example.com'), 'another site must not get in');

  const a = await join('abcdefgh'), b = await join('abcdefgh'), c = await join('hgfedcba'), A = a.got[0].you, B = b.got[0].you;
  assert.deepEqual(b.got[0].here, [A]); await until(() => a.got.some(m => m.in === B), 'a hears b arrive');
  b.ws.send(JSON.stringify({ hi: 1 })); await until(() => a.got.some(m => m.from === B && m.d.hi === 1), 'a hears b');
  assert.equal(b.got.length, 1, 'no echo'); assert.equal(c.got.length, 1, 'rooms are separate');
  b.ws.close(); await until(() => a.got.some(m => m.out === B), 'a hears b leave');

  const d = await join('abcdefgh'); d.ws.send('x'.repeat(9000)); await until(() => d.closed === 4002, 'too long a message');
  const f = await join('abcdefgh'); for (let i = 0; i < 200; i++) f.ws.send('{}'); await until(() => f.closed === 4002, 'too many messages');
  const crowd = []; for (let i = 0; i < 9; i++) crowd.push(await join('crowdedd')); const last = await join('crowdedd'); await until(() => last.closed === 4001, 'a full room');
  const men = (id, origin = `http://${host}`) => fetch(`http://${host}/hisob/men`, { method: 'POST', body: id, headers: { Origin: origin } }).then(r => r.status);
  assert.equal(await men('a'.repeat(16)), 204); assert.equal(await men('a'.repeat(16), 'https://example.com'), 403); assert.equal(await men('../x'), 400);
  for (const kalit of ['', 'xato']) assert.equal((await fetch(`http://${host}/hisob/soni`, { headers: { 'X-Kalit': kalit } })).status, 403, 'the numbers are for the owner only');
  console.log('Hammasi o‘tdi');
} finally { open.forEach(s => s.close()); try { process.kill(-dev.pid); } catch {} }
process.exit(0);
