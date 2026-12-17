// Tiny local web server for Deckly (no dependencies). Run: node server.js  -> http://localhost:5179
// /api/ai answers "Create with AI" with the key in DECKLY_AI_KEY (see api/_deckly-ai.mjs), like the online version.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, 'app');
const port = Number(process.env.PORT || 5179);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream', '.ico': 'image/x-icon', '.webp': 'image/webp' };

const aiHandler = import('./api/_deckly-ai.mjs').then((m) => m.handleAi);
const braveHandler = import('./api/_deckly-brave.mjs').then((m) => m.handleBrave);

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/api/brave') {
    (async () => {
      const r = await (await braveHandler)(new Request('http://localhost' + req.url, { headers: { 'x-brave-key': req.headers['x-brave-key'] || '' } }));
      res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Cache-Control': r.headers.get('cache-control') || 'no-store' });
      res.end(Buffer.from(await r.arrayBuffer()));
    })().catch(() => { res.writeHead(500); res.end(); });
    return;
  }
  if (p === '/api/ai') {
    let body = ''; req.on('data', (c) => { body += c; if (body.length > 64e3) req.destroy(); });
    req.on('end', async () => {
      let json = null; try { json = body ? JSON.parse(body) : null; } catch { /* bad JSON */ }
      const { status, body: out } = await (await aiHandler)(req.method, json, req.socket.remoteAddress);
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(out));
    });
    return;
  }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`Deckly is running: http://localhost:${port}`));
