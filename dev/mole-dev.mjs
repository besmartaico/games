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
const lib = await import(pathToFileURL(path.join(ROOT, 'api', 'mole', '_lib.js')).href);
const bots = await import(pathToFileURL(path.join(ROOT, 'api', 'mole', '_bots.js')).href);

// Dev-only shortcut: GET /dev/solve?code=XXXX puts the current carol board in its true order,
// so a local tester can get past the carol without the clues. Never served on Vercel.
async function devSolve(code) {
  const game = await lib.getGame(code);
  if (!game || !game.task || game.task.status !== 'active') return { ok: false };
  const t = game.task;
  if (t.type === 'carol' && t.secret.trueSlots) {
    t.board = Object.assign({}, t.board || {}, { slots: [...t.secret.trueSlots], bench: {} });
    await lib.saveGame(game);
    return { ok: true, title: t.secret.title };
  }
  if (t.type === 'reindeer') {
    const r = lib.submitAnswer(game, { order: [...t.secret.order] });
    await lib.saveGame(game);
    return { ok: true, solved: r.solved };
  }
  if (t.type === 'suspect') return { ok: true, culprit: t.secret.culprit + 1, tell: t.secret.tellIdx + 1 };
  return { ok: false };
}

// Dev-only: GET /dev/accuse?code=XXXX skips straight to the final vote with made-up pots,
// so the endings can be looked at without playing four rounds.
async function devAccuse(code) {
  const game = await lib.getGame(code);
  if (!game || game.status !== 'playing') return { ok: false };
  game.task = null; game.taskIdx = game.taskPlan.length;
  game.pots = { team: 1234, mole: 987 };
  game.state = { phase: 'accuse' }; game.votes = {};
  bots.planBotVotes(game);
  await lib.saveGame(game);
  return { ok: true, mole: game.players.find(p => p.id === game.mole).name };
}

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
  if (url.pathname === '/dev/accuse') {
    const r = await devAccuse((url.searchParams.get('code') || '').toUpperCase());
    res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(r));
  }
  if (url.pathname === '/dev/solve') {
    const r = await devSolve((url.searchParams.get('code') || '').toUpperCase());
    res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(r));
  }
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
