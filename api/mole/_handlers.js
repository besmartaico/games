// The Christmas Mole — request handlers for the single /api/mole/[op] function.
// (The hub's Vercel Hobby plan allows 12 functions per deployment, so every
// game's endpoints must share one function. Files starting with "_" are not
// deployed as functions.)
import {
  newGame, newPlayerId, newToken, saveGame, getGame, addPlayer, addBot, removeBot,
  tickGame, redactState, startGame, beginTasks, beginTask, submitNote, submitNotes, playBoard, pauseTask, restartTask, telephoneGuess, telephoneJudge, resumeTask, markRead, submitAnswer,
  updateBoard, telephoneSubmit, telephoneSkip, nextTask, castVote, closeVote, touchDatabase
} from './_lib.js';

function parseBody(req) {
  const b = req.body;
  if (typeof b === 'string') { try { return JSON.parse(b); } catch (e) { return {}; } }
  return b || {};
}

// POST create — host creates a new room
export async function create(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = parseBody(req);
  const name = (body.name || '').toString().trim().substring(0, 20);
  if (!name) return res.status(400).json({ error: 'Name required' });
  const host = { id: newPlayerId(), token: newToken(), name, joined: Date.now() };
  const game = newGame(host);
  await saveGame(game);
  res.json({ code: game.code, playerId: host.id, token: host.token });
}

// POST join — player joins a room by code
export async function join(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = parseBody(req);
  const code = (body.code || '').toString().trim().toUpperCase();
  const name = (body.name || '').toString();
  if (!code || !name.trim()) return res.status(400).json({ error: 'Code and name required' });
  const game = await getGame(code);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  const player = addPlayer(game, name);
  await saveGame(game);
  res.json({ code: game.code, playerId: player.id, token: player.token });
}

// POST or GET state — polling endpoint, returns the per-viewer redacted state.
// playerId "tv" (no token) gets the public shared-screen view.
export async function state(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'POST or GET only' });
  const params = req.method === 'POST' ? parseBody(req) : (req.query || {});
  const code = (params.code || '').toString().trim().toUpperCase();
  const playerId = (params.playerId || '').toString();
  if (!code || !playerId) return res.status(400).json({ error: 'code and playerId required' });

  const game = await getGame(code);
  if (!game) return res.status(404).json({ error: 'Game not found' });

  // A host console is a shared screen with the host's controls: it proves it holds the host's
  // token, but it is served the public view, so nothing private to the host's own phone shows on it.
  const isConsole = !!params.console && playerId !== 'tv';
  let viewer = null;
  if (playerId !== 'tv') {
    const p = game.players.find(x => x.id === playerId);
    if (!p) return res.status(403).json({ error: 'Not a player' });
    if (params.token && p.token !== params.token) return res.status(403).json({ error: 'Invalid token' });
    if (isConsole && (game.host !== p.id || !params.token)) return res.status(403).json({ error: 'The console needs the host' });
    viewer = p;
  }

  let changed = tickGame(game);
  // Remember that a shared screen is watching (so the host's phone can stay quiet when the TV plays the melody).
  if ((playerId === 'tv' || isConsole) && (!game.tvSeen || Date.now() - game.tvSeen > 10000)) { game.tvSeen = Date.now(); changed = true; }
  if (changed) await saveGame(game);

  res.setHeader('Cache-Control', 'no-store');
  if (isConsole) {
    const view = redactState(game, null);
    view.you = { id: viewer.id, name: viewer.name, isHost: true, console: true };
    return res.json(view);
  }
  res.json(redactState(game, playerId === 'tv' ? null : playerId));
}

// POST action — all game actions.
// Host-only: startGame, beginTasks, beginTask, answer, board, play, telephoneSkip, nextTask, closeVote, addBot, removeBot
// Any player: submitNote, submitNotes, telephoneSubmit, vote, markRead (Mole only, checked in the engine)
const HOST_ONLY = new Set(['startGame', 'beginTasks', 'beginTask', 'answer', 'board', 'play', 'pause', 'resume', 'restartTask', 'telephoneSkip', 'telephoneGuess', 'telephoneJudge', 'nextTask', 'closeVote', 'addBot', 'removeBot']);

export async function action(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = parseBody(req);
  const { playerId, token, action: name, payload } = body;
  const code = (body.code || '').toString().trim().toUpperCase();
  if (!code || !playerId || !name) return res.status(400).json({ error: 'code, playerId, action required' });

  const game = await getGame(code);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  const player = game.players.find(x => x.id === playerId);
  if (!player) return res.status(403).json({ error: 'Not a player' });
  if (token && player.token !== token) return res.status(403).json({ error: 'Invalid token' });
  if (player.bot) return res.status(403).json({ error: 'Bots act on their own' });
  if (HOST_ONLY.has(name) && game.host !== playerId) throw new Error('Only the host can do that');

  // Apply clock expiries (and any due bot moves) first so an action cannot land on a task that already timed out.
  tickGame(game);

  let result = { ok: true };
  try {
  switch (name) {
    case 'addBot': result = addBot(game); break;
    case 'removeBot': result = removeBot(game); break;
    case 'startGame': startGame(game, payload && payload.moleMode, payload && payload.story); break;
    case 'beginTasks': beginTasks(game); break;
    case 'beginTask': beginTask(game); break;
    case 'submitNote': result = submitNote(game, playerId, Number(payload && payload.n), payload && payload.choice); break;
    case 'submitNotes': result = submitNotes(game, playerId, payload && payload.choices); break;
    case 'play': result = playBoard(game); break;
    case 'pause': result = pauseTask(game); break;
    case 'resume': result = resumeTask(game); break;
    case 'restartTask': result = restartTask(game); break;
    case 'telephoneGuess': result = telephoneGuess(game, payload && payload.text); break;
    case 'telephoneJudge': result = telephoneJudge(game, !!(payload && payload.correct)); break;
    case 'markRead': result = markRead(game, playerId, payload && payload.clueIdx, payload && payload.optIdx); break;
    case 'answer': result = submitAnswer(game, payload || {}); break;
    case 'board': result = updateBoard(game, payload && payload.board); break;
    case 'telephoneSubmit': result = telephoneSubmit(game, playerId, payload || {}); break;
    case 'telephoneSkip': result = telephoneSkip(game); break;
    case 'nextTask': nextTask(game); break;
    case 'vote': result = castVote(game, playerId, payload && payload.targetId); break;
    case 'closeVote': result = closeVote(game); break;
    default: throw new Error('Unknown action: ' + name);
  }
  } catch (e) {
    if (e && e.save) await saveGame(game); // a refusal that still changed state (e.g. a carol board check)
    throw e;
  }

  await saveGame(game);
  res.json(result);
}

// GET keepalive — pinged daily by Vercel Cron (see vercel.json "crons").
// A free-tier Supabase project auto-pauses after ~7 days of no activity, which
// breaks every game with "TypeError: fetch failed". A tiny daily read against
// the shared `games` table keeps the project awake so it never idles out.
export async function keepalive(req, res) {
  await touchDatabase();
  res.status(200).json({ ok: true, ts: Date.now() });
}
