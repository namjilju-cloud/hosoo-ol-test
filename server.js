// Хос олох — тестийн сервер. Нэмэлт багц шаардахгүй (Node 18+).
// Ажиллуулах: node server.js   → http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PAGE = path.join(__dirname, 'index.html');
const MAX_PRESENCE = 4096;
const MAX_PEERS = 40;

const peers = new Map(); // id -> { presence, res }

function snapshot() {
  return JSON.stringify([...peers].map(([peer, p]) => ({ peer, presence: p.presence })));
}
let pending = null;
function broadcast() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = null;
    const data = `data: ${snapshot()}\n\n`;
    for (const p of peers.values()) if (p.res) p.res.write(data);
  }, 30);
}
function validId(id) { return typeof id === 'string' && /^[a-z0-9]{8,32}$/.test(id); }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const id = url.searchParams.get('id');

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    fs.readFile(PAGE, (err, buf) => {
      if (err) { res.writeHead(500); return res.end('index.html олдсонгүй'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
    return;
  }

  // live stream of everyone in the room
  if (req.method === 'GET' && url.pathname === '/s') {
    if (!validId(id)) { res.writeHead(400); return res.end(); }
    if (!peers.has(id) && peers.size >= MAX_PEERS) { res.writeHead(503); return res.end('full'); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 1500\n\n');
    const prev = peers.get(id);
    if (prev && prev.res) prev.res.end();
    peers.set(id, { presence: prev ? prev.presence : {}, res });
    res.write(`data: ${snapshot()}\n\n`);
    broadcast();
    const ka = setInterval(() => res.write(': ka\n\n'), 20000);
    req.on('close', () => {
      clearInterval(ka);
      const p = peers.get(id);
      if (p && p.res === res) { peers.delete(id); broadcast(); }
    });
    return;
  }

  // update my presence (merge, null removes a field)
  if (req.method === 'POST' && url.pathname === '/p') {
    if (!validId(id)) { res.writeHead(400); return res.end(); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > MAX_PRESENCE * 2) req.destroy(); });
    req.on('end', () => {
      let patch;
      try { patch = JSON.parse(body); } catch { res.writeHead(400); return res.end(); }
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) { res.writeHead(400); return res.end(); }
      const p = peers.get(id);
      if (!p) { res.writeHead(409); return res.end(); }
      const next = { ...p.presence };
      for (const [k, v] of Object.entries(patch)) { if (v === null) delete next[k]; else next[k] = v; }
      if (JSON.stringify(next).length > MAX_PRESENCE) { res.writeHead(413); return res.end(); }
      p.presence = next;
      broadcast();
      res.writeHead(204); res.end();
    });
    return;
  }

  if (url.pathname === '/health') { res.writeHead(200); return res.end('ok ' + peers.size); }
  res.writeHead(404); res.end();
});

server.listen(PORT, () => console.log(`Хос олох тест сервер: http://localhost:${PORT}`));
