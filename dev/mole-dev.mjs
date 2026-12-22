// Local dev server for The Christmas Mole.
// Serves the repo's static files and routes /api/mole/* to the Vercel function, with game state kept in memory instead of Supabase.
//
//   node dev/mole-dev.mjs [port]     (default http://localhost:3014/games/mole/)
//
// Nothing here touches production or needs any environment variables.

process.env.MOLE_MEMORY_STORE = '1';

import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2] || process.env.PORT || 3014);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8'
};

const moleFn = (await import(pathToFileURL(path.join(ROOT, 'api', 'mole', '[op].js')).href)).default;

function makeRes(res) {
  let status = 200;
  const shim = {
    status(c) { status = c; return shim; },
    setHeader(k, v) { res.setHeader(k, v); return shim; },
    json(obj) {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(obj));
    },
    end(body) { res.statusCode = status; res.end(body); }
  };
  return shim;
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', c => { data += c; });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (e) { resolve({}); }
    });
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const m = url.pathname.match(/^\/api\/mole\/([a-z]+)$/) || (url.pathname === '/api/keepalive' ? [null, 'keepalive'] : null);
  if (m) {
    const body = req.method === 'POST' ? await readBody(req) : undefined;
    const query = Object.assign(Object.fromEntries(url.searchParams.entries()), { op: m[1] });
    try {
      await moleFn({ method: req.method, body, query, headers: req.headers }, makeRes(res));
    } catch (e) {
      res.statusCode = 500; res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  // Static files
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      res.statusCode = 302; res.setHeader('Location', url.pathname + '/'); return res.end();
    }
    res.statusCode = 404; return res.end('not found');
  }
  res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => {
  console.log(`Christmas Mole dev server: http://localhost:${PORT}/games/mole/`);
});
