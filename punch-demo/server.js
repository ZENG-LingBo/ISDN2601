// Punch Pads demo server. No packages needed.
// The phone page POSTs punches and motion samples here; the laptop page listens with
// Server-Sent Events. Both pages are on http://localhost, which browsers treat as secure,
// so the laptop gets the camera and the phone (reached over USB via `adb reverse`) gets motion.
// Run:  node server.js     (laptop: http://localhost:8090   phone: http://localhost:8090/phone.html)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 8090;
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/phone.html': ['phone.html', 'text/html; charset=utf-8'],
  '/laptop.js': ['laptop.js', 'text/javascript; charset=utf-8'],
  '/link.js': ['link.js', 'text/javascript; charset=utf-8'],
};

const listeners = new Set(); // laptop pages
const phones = new Set();    // phone pages (laptop -> phone messages)
function broadcast(obj) {
  const line = `data: ${JSON.stringify(obj)}\n\n`;
  for (const res of listeners) res.write(line);
}

http
  .createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (req.method === 'GET' && url === '/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write('retry: 500\n\n');
      listeners.add(res);
      req.on('close', () => listeners.delete(res));
      return;
    }
    if (req.method === 'GET' && url === '/phone-events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write('retry: 500\n\n');
      phones.add(res);
      req.on('close', () => phones.delete(res));
      return;
    }
    if (req.method === 'POST' && url === '/host') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 1e5) req.destroy(); });
      req.on('end', () => {
        for (const r of phones) r.write(`data: ${body.replace(/\n/g, '')}\n\n`);
        res.writeHead(204).end();
      });
      return;
    }
    if (req.method === 'POST' && url === '/phone') {
      let body = '';
      req.on('data', (c) => {
        body += c;
        if (body.length > 1e5) req.destroy();
      });
      req.on('end', () => {
        try {
          broadcast(JSON.parse(body));
        } catch (e) {}
        res.writeHead(204).end();
      });
      return;
    }
    const f = FILES[url];
    if (req.method === 'GET' && f) {
      res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-store' });
      fs.createReadStream(path.join(__dirname, f[0])).pipe(res);
      return;
    }
    res.writeHead(404).end('not found');
  })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`Punch Pads running.  Laptop: http://localhost:${PORT}   Phone (after adb reverse): http://localhost:${PORT}/phone.html`);
  });

// Keep SSE connections alive.
setInterval(() => {
  for (const res of listeners) res.write(': ping\n\n');
}, 15000);
