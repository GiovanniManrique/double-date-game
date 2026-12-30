// The link between the TV and the phones. It passes messages between devices that hold the same room code and stores nothing.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const rooms = new Map(), MAX_PEERS = 16, MAX_ROOMS = 500, INSTANCE = Math.random().toString(36).slice(2, 8);
const server = http.createServer((req, res) => { res.writeHead(426, { 'content-type': 'text/plain' }); res.end('This address is only for the live link.'); });
const sameSite = req => { try { return new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch { return false; } };
const wss = new WebSocketServer({ server, maxPayload: 600_000, verifyClient: ({ req }) => sameSite(req) });
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const newest = peer => peer.socks[peer.socks.length - 1];

wss.on('connection', (ws, req) => {
  const u = new URL(req.url, 'http://x').searchParams, code = u.get('r') || '', id = u.get('id') || '';
  if (!/^[A-Z0-9]{5}$/.test(code) || !/^[a-z0-9]{8,24}$/.test(id)) return ws.close(4000, 'bad address');
  let room = rooms.get(code);
  if (!room) { if (rooms.size >= MAX_ROOMS) return ws.close(4001, 'busy'); rooms.set(code, room = new Map()); }
  let me = room.get(id);
  if (!me) { if (room.size >= MAX_PEERS) return ws.close(4001, 'full'); room.set(id, me = { v: 0, p: null, socks: [] }); }
  me.socks.push(ws); while (me.socks.length > 6) me.socks.shift().close(4002, 'replaced');
  let alive = Date.now(), budget = 400, gone = false;
  const everyone = () => ['w', INSTANCE, [...room].filter(([k, x]) => k !== id && x.p).map(([k, x]) => [k, x.v, x.p])];
  send(ws, everyone());

  ws.on('message', raw => {
    alive = Date.now(); if (raw.length === 1) return send(ws, '.'); if (--budget < 0) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!Array.isArray(m)) return;
    if (m[0] === 'p' && Number.isFinite(m[1]) && m[2] && typeof m[2] === 'object' && raw.length < 9000) {
      if (me.p && m[1] <= me.v) return; me.v = m[1]; me.p = m[2];
      const out = JSON.stringify(['p', id, me.v, me.p]); for (const [k, x] of room) if (k !== id) send(newest(x), out);
    } else if (m[0] === 'm' && typeof m[1] === 'string') { const to = room.get(m[1]); if (to) send(newest(to), ['m', id, m[2], m[3]]); }
  });
  const leave = () => {
    if (gone) return; gone = true; clearInterval(tick); const was = newest(me) === ws; me.socks = me.socks.filter(s => s !== ws);
    if (me.socks.length) { if (was) send(newest(me), everyone()); return; }
    if (room.get(id) === me) { room.delete(id); for (const x of room.values()) send(newest(x), ['x', id]); }
    if (!room.size && rooms.get(code) === room) rooms.delete(code);
  };
  // quiet for 13 seconds means a locked phone or lost wifi; nothing stays open past the platform's 5 minutes
  const born = Date.now(), tick = setInterval(() => { budget = 400; const n = Date.now(); if (n - alive > 13000) { ws.terminate(); leave(); } else if (n - born > 285000) ws.close(4003, 'time'); }, 2000);
  ws.on('close', leave); ws.on('error', leave);
});

export default server;
