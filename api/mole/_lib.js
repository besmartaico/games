// The Christmas Mole — shared game logic, storage and per-viewer redaction.
// Used by every /api/mole/* endpoint. The server is the only place that knows
// who the Mole is, which pieces belong to whom, and the answers.

import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import {
  TASK_PLAN, TASK_META, CAROLS, MAX_CAROL_NOTES, FART, REINDEER,
  TELEPHONE_PROMPTS, TELEPHONE_DRAW_SECONDS, TELEPHONE_TEXT_SECONDS, SUSPECT_ATTRS
} from './_content.js';
import { BOT_NAMES, planTaskBots, planBotVotes, runBots } from './_bots.js';

// ============ Storage ============
// MOLE_MEMORY_STORE=1 swaps Supabase for an in-process Map (local dev and tests only).
const MEM = new Map();
const useMemory = () => process.env.MOLE_MEMORY_STORE === '1';
let _sb = null;
function getSupabase() {
  if (_sb) return _sb;
  _sb = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
  return _sb;
}

export async function getGame(code) {
  if (useMemory()) {
    const g = MEM.get(code);
    return g ? JSON.parse(JSON.stringify(g)) : null;
  }
  const sb = getSupabase();
  const { data, error } = await sb
    .from('games')
    .select('state, expires_at')
    .eq('code', code)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return data ? data.state : null;
}

// Cheapest possible touch of the database (daily keepalive cron): one row, one column.
export async function touchDatabase() {
  if (useMemory()) return;
  const { error } = await getSupabase().from('games').select('code').limit(1);
  if (error) throw error;
}

export async function saveGame(game) {
  game.updatedAt = Date.now();
  if (useMemory()) { MEM.set(game.code, JSON.parse(JSON.stringify(game))); return; }
  const sb = getSupabase();
  const { error } = await sb
    .from('games')
    .upsert({
      code: game.code,
      state: game,
      expires_at: new Date(Date.now() + 86400 * 1000).toISOString(),
      updated_at: new Date().toISOString()
    });
  if (error) throw error;
}

// ============ IDs ============
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function newGameCode() {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}
export function newPlayerId() { return 'p_' + crypto.randomBytes(8).toString('hex'); }
export function newToken() { return crypto.randomBytes(16).toString('hex'); }

// ============ Helpers ============
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function playerById(game, id) { return game.players.find(p => p.id === id); }
export function isMole(game, id) { return game.mole === id; }

export function pushLog(game, msg) {
  game.log = game.log || [];
  game.log.push({ ts: Date.now(), msg });
  if (game.log.length > 60) game.log = game.log.slice(-60);
}

// Table talk: what a player (so far only bots) says out loud to the room.
export function say(game, playerId, text) {
  const p = playerById(game, playerId);
  if (!p) return;
  game.chat = game.chat || [];
  game.chat.push({ ts: Date.now(), name: p.name, text: String(text).substring(0, 200) });
  if (game.chat.length > 40) game.chat = game.chat.slice(-40);
}

function normalize(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function stripLead(s) {
  return s.replace(/^(the|o|oh|a) /, '').trim();
}
function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const v0 = new Array(b.length + 1), v1 = new Array(b.length + 1);
  for (let i = 0; i <= b.length; i++) v0[i] = i;
  for (let i = 0; i < a.length; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < b.length; j++) {
      const cost = a[i] === b[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    for (let j = 0; j <= b.length; j++) v0[j] = v1[j];
  }
  return v1[b.length];
}
export function titleMatches(guess, carol) {
  const g = stripLead(normalize(guess));
  if (!g || g.length < 3) return false;
  const cands = [carol.title, ...(carol.aliases || [])].map(t => stripLead(normalize(t)));
  for (const c of cands) {
    if (c === g) return true;
    if (g.length >= 5 && c.length >= 5 && (c.includes(g) || g.includes(c))) return true;
    const d = levenshtein(g, c);
    if (Math.max(g.length, c.length) >= 5 && d / Math.max(g.length, c.length) <= 0.25) return true;
  }
  return false;
}

// ============ Game lifecycle ============
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;

export function newGame(host) {
  return {
    code: newGameCode(),
    host: host.id,
    status: 'lobby',
    players: [host],
    mole: null,
    pots: { team: 0, mole: 0 },
    taskPlan: [...TASK_PLAN],
    taskIdx: -1,
    task: null,
    history: [],
    state: { phase: 'lobby' },
    votes: {},
    outcome: null,
    log: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

export function addPlayer(game, name) {
  if (game.status !== 'lobby') throw new Error('Game already started');
  if (game.players.length >= MAX_PLAYERS) throw new Error('Game is full');
  const clean = (name || '').trim().substring(0, 20);
  if (!clean) throw new Error('Name required');
  const player = { id: newPlayerId(), token: newToken(), name: clean, joined: Date.now() };
  game.players.push(player);
  return player;
}

// Bots fill seats so one person can test the whole game. They play on the
// server (see _bots.js): they submit notes, read their clues aloud in the
// table talk feed, draw and describe in Telephone, and vote. A bot can be the Mole.
export function addBot(game) {
  if (game.status !== 'lobby') throw new Error('Game already started');
  if (game.players.length >= MAX_PLAYERS) throw new Error('Game is full');
  const used = new Set(game.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(n)) || ('Bot ' + (game.players.length + 1));
  const bot = { id: newPlayerId(), token: newToken(), name, joined: Date.now(), bot: true };
  game.players.push(bot);
  return { ok: true, botId: bot.id };
}

export function removeBot(game) {
  if (game.status !== 'lobby') throw new Error('Game already started');
  const idx = game.players.map(p => !!p.bot).lastIndexOf(true);
  if (idx < 0) throw new Error('No bots to remove');
  game.players.splice(idx, 1);
  return { ok: true };
}

// moleMode (host's choice in the lobby, only offered when bots are present):
// 'random' (default), 'host' (the host is the Mole), 'bot' (a bot is the Mole).
export function startGame(game, moleMode) {
  if (game.status !== 'lobby') throw new Error('Already started');
  if (game.players.length < MIN_PLAYERS) throw new Error(`Need at least ${MIN_PLAYERS} players`);
  let pool = game.players;
  if (moleMode === 'host') pool = game.players.filter(p => p.id === game.host);
  else if (moleMode === 'bot' && game.players.some(p => p.bot)) pool = game.players.filter(p => p.bot);
  game.mole = pick(pool).id;
  game.status = 'playing';
  game.state = { phase: 'role' };
  pushLog(game, `Game started with ${game.players.length} players. Someone is the Mole.`);
  return game;
}

export function beginTasks(game) {
  if (game.state.phase !== 'role') throw new Error('Not in the role phase');
  game.taskIdx = 0;
  game.state = { phase: 'task' };
  buildTask(game, game.taskPlan[0]);
  return game;
}

function buildTask(game, type) {
  const meta = TASK_META[type];
  const task = {
    type,
    title: meta.title,
    brief: meta.brief,
    status: 'brief',
    duration: meta.duration,
    startedAt: null,
    triesLeft: 2,
    board: null,
    secret: {},
    pub: {},
    perPlayer: {},
    result: null
  };
  game.task = task;
  if (type === 'carol') buildCarol(game, task);
  else if (type === 'reindeer') buildReindeer(game, task);
  else if (type === 'suspect') buildSuspect(game, task);
  else if (type === 'telephone') buildTelephone(game, task);
  else throw new Error('Unknown task type ' + type);
  pushLog(game, `Task ${game.taskIdx + 1}: ${task.title}.`);
}

export function beginTask(game) {
  const t = game.task;
  if (!t || t.status !== 'brief') throw new Error('No task waiting to begin');
  t.status = 'active';
  t.startedAt = Date.now();
  if (t.type === 'telephone') {
    t.pub.stepDeadline = t.startedAt + stepSeconds(t.pub.stepKind) * 1000;
  }
  pushLog(game, `${t.title} begun. ${Math.round(t.duration / 60)} minutes on the clock.`);
  planTaskBots(game);
  return game;
}

function finishTask(game, solved, solution) {
  const t = game.task;
  const seconds = Math.max(0, (Date.now() - t.startedAt) / 1000);
  let teamPts = 0;
  if (solved) teamPts = clamp(Math.round(100 * (1 - seconds / t.duration)), 0, 100);
  const molePts = 100 - teamPts;
  game.pots.team += teamPts;
  game.pots.mole += molePts;
  t.status = 'result';
  t.result = { solved, seconds: Math.round(seconds), teamPts, molePts, solution };
  game.history.push({ idx: game.taskIdx, type: t.type, title: t.title, solved, seconds: Math.round(seconds), teamPts, molePts });
  pushLog(game, solved
    ? `${t.title} solved in ${Math.round(seconds)}s. Team +${teamPts}, Mole +${molePts}.`
    : `${t.title} failed. Mole +100.`);
}

export function nextTask(game) {
  const t = game.task;
  if (!t || t.status !== 'result') throw new Error('Current task is not finished');
  game.taskIdx += 1;
  if (game.taskIdx < game.taskPlan.length) {
    buildTask(game, game.taskPlan[game.taskIdx]);
  } else {
    game.task = null;
    game.state = { phase: 'accuse' };
    game.votes = {};
    pushLog(game, 'All tasks done. Who is the Mole?');
    planBotVotes(game);
  }
  return game;
}

// Called on every state read and before every action: expire clocks, advance
// stuck telephone steps, then let any bots make the moves that are due.
export function tickGame(game) {
  let changed = tickClocks(game);
  if (runBots(game)) changed = true;
  return changed;
}

function tickClocks(game) {
  if (game.status !== 'playing' || game.state.phase !== 'task') return false;
  const t = game.task;
  if (!t || t.status !== 'active') return false;
  const now = Date.now();
  if (now > t.startedAt + t.duration * 1000) {
    finishTask(game, false, solutionFor(t));
    return true;
  }
  if (t.type === 'telephone' && t.pub.stepKind && t.pub.stepDeadline && now > t.pub.stepDeadline + 4000) {
    telephoneAdvance(game, { kind: t.pub.stepKind, content: null, skipped: true });
    return true;
  }
  return false;
}

function solutionFor(t) {
  if (t.type === 'carol') return { title: t.secret.title, melody: t.secret.notes.map(n => n[0]) };
  if (t.type === 'reindeer') return { order: t.secret.order };
  if (t.type === 'suspect') return { culprit: t.secret.culprit };
  if (t.type === 'telephone') return { prompt: t.secret.prompt, chain: t.secret.chain };
  return {};
}

// ============ Task: Name That Carol ============
function buildCarol(game, task) {
  const carol = pick(CAROLS);
  const notes = carol.notes.slice(0, MAX_CAROL_NOTES);
  const order = shuffle(game.players.map(p => p.id));
  task.secret = { title: carol.title, aliases: carol.aliases, notes };
  task.pub = {
    total: notes.length,
    beats: notes.map(n => n[1]),
    melody: notes.map(() => null),
    submittedCount: 0
  };
  game.players.forEach(p => { task.perPlayer[p.id] = { notes: [] }; });
  notes.forEach((n, pos) => {
    const pid = order[pos % order.length];
    const note = { pos, midi: n[0], beats: n[1], submitted: false };
    if (pid === game.mole) note.options = moleNoteOptions(n[0]);
    task.perPlayer[pid].notes.push(note);
  });
}

function moleNoteOptions(midi) {
  const sign = Math.random() < 0.5 ? 1 : -1;
  return [
    { midi, label: 'True note' },
    { midi: midi + sign, label: 'Slightly off' },
    { midi: midi - sign * 3, label: 'Off' },
    { midi: midi + 7, label: 'Way off' },
    { midi: FART, label: 'Fart' }
  ];
}

export function submitNote(game, playerId, pos, midi) {
  const t = requireActive(game, 'carol');
  const mine = t.perPlayer[playerId];
  const note = mine && mine.notes.find(n => n.pos === pos);
  if (!note) throw new Error('That note is not yours');
  if (note.submitted) throw new Error('Already submitted');
  let value = note.midi;
  if (isMole(game, playerId)) {
    const m = Number(midi);
    if (!note.options.some(o => o.midi === m)) throw new Error('Not an allowed note');
    value = m;
  }
  note.submitted = true;
  t.pub.melody[pos] = value;
  t.pub.submittedCount += 1;
  return { ok: true };
}

// ============ Task: Reindeer Lineup ============
const CLUE_TYPES = ['slot', 'front', 'back', 'dahead', 'ahead', 'between', 'parity', 'next'];

function evalClue(c, pos) {
  switch (c.t) {
    case 'slot': return pos[c.a] === c.k;
    case 'front': return pos[c.a] === 1;
    case 'back': return pos[c.a] === 9;
    case 'dahead': return pos[c.a] === pos[c.b] - 1;
    case 'ahead': return pos[c.a] < pos[c.b];
    case 'between': return Math.abs(pos[c.a] - pos[c.b]) === c.k + 1;
    case 'parity': return (pos[c.a] % 2 === 0) === c.even;
    case 'next': return Math.abs(pos[c.a] - pos[c.b]) === 1;
    default: return false;
  }
}

function clueText(c) {
  switch (c.t) {
    case 'slot': return `${c.a} is in position ${c.k}.`;
    case 'front': return `${c.a} is at the very front, leading the sleigh.`;
    case 'back': return `${c.a} is at the very back, in position 9.`;
    case 'dahead': return `${c.a} is directly in front of ${c.b}.`;
    case 'ahead': return `${c.a} is somewhere ahead of ${c.b}.`;
    case 'between': return `Exactly ${c.k} reindeer stand between ${c.a} and ${c.b}.`;
    case 'parity': return `${c.a} is in an ${c.even ? 'even' : 'odd'}-numbered position.`;
    case 'next': return `${c.a} and ${c.b} are right next to each other.`;
    default: return '';
  }
}

function clueKey(c) { return clueText(c); }

function randomClue(type) {
  const a = pick(REINDEER);
  let b = pick(REINDEER);
  while (b === a) b = pick(REINDEER);
  switch (type) {
    case 'slot': return { t: 'slot', a, k: 1 + Math.floor(Math.random() * 9) };
    case 'front': return { t: 'front', a };
    case 'back': return { t: 'back', a };
    case 'dahead': return { t: 'dahead', a, b };
    case 'ahead': return { t: 'ahead', a, b };
    case 'between': return { t: 'between', a, b, k: 1 + Math.floor(Math.random() * 3) };
    case 'parity': return { t: 'parity', a, even: Math.random() < 0.5 };
    case 'next': return { t: 'next', a, b };
    default: return { t: 'front', a };
  }
}

export function countSolutions(clues, limit = 2) {
  const names = REINDEER;
  const pos = {};
  const used = new Array(names.length).fill(false);
  const byName = {};
  names.forEach(n => { byName[n] = []; });
  clues.forEach(c => { byName[c.a].push(c); if (c.b) byName[c.b].push(c); });
  let count = 0;
  const ready = (c) => pos[c.a] != null && (!c.b || pos[c.b] != null);
  function rec(slot) {
    if (count >= limit) return;
    if (slot > names.length) { count++; return; }
    for (let i = 0; i < names.length; i++) {
      if (used[i]) continue;
      const nm = names[i];
      pos[nm] = slot; used[i] = true;
      let good = true;
      for (const c of byName[nm]) { if (ready(c) && !evalClue(c, pos)) { good = false; break; } }
      if (good) rec(slot + 1);
      delete pos[nm]; used[i] = false;
      if (count >= limit) return;
    }
  }
  rec(1);
  return count;
}

export function generateReindeerPuzzle(playerCount) {
  const order = shuffle(REINDEER);
  const pos = {};
  order.forEach((n, i) => { pos[n] = i + 1; });

  // Pool of every true clue of the shapes we use.
  const pool = [];
  for (const a of REINDEER) {
    pool.push({ t: 'slot', a, k: pos[a] });
    if (pos[a] === 1) pool.push({ t: 'front', a });
    if (pos[a] === 9) pool.push({ t: 'back', a });
    pool.push({ t: 'parity', a, even: pos[a] % 2 === 0 });
    for (const b of REINDEER) {
      if (a === b) continue;
      if (pos[a] === pos[b] - 1) pool.push({ t: 'dahead', a, b });
      if (pos[a] < pos[b]) pool.push({ t: 'ahead', a, b });
      const gap = Math.abs(pos[a] - pos[b]) - 1;
      if (gap >= 1 && gap <= 3 && a < b) pool.push({ t: 'between', a, b, k: gap });
      if (gap === 0 && a < b) pool.push({ t: 'next', a, b });
    }
  }
  const caps = { slot: 2, ahead: 3, parity: 3 };
  const counts = {};
  let chosen = [];
  for (const c of shuffle(pool)) {
    if (caps[c.t] != null && (counts[c.t] || 0) >= caps[c.t]) continue;
    chosen.push(c);
    counts[c.t] = (counts[c.t] || 0) + 1;
    if (countSolutions(chosen, 2) === 1) break;
  }
  if (countSolutions(chosen, 2) !== 1) {
    // Fallback: add slot clues until unique (always converges).
    for (const a of shuffle(REINDEER)) {
      chosen.push({ t: 'slot', a, k: pos[a] });
      if (countSolutions(chosen, 2) === 1) break;
    }
  }
  // Minimize: drop any clue that is not needed for uniqueness.
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of shuffle(chosen)) {
      const trial = chosen.filter(x => x !== c);
      if (trial.length && countSolutions(trial, 2) === 1) { chosen = trial; changed = true; break; }
    }
  }
  // Pad with extra true (redundant) clues so everyone gets at least two.
  const want = clamp(playerCount * 2, chosen.length, playerCount * 3);
  const have = new Set(chosen.map(clueKey));
  for (const c of shuffle(pool)) {
    if (chosen.length >= want) break;
    if (have.has(clueKey(c))) continue;
    if (c.t === 'slot') continue; // keep padding from being too strong
    chosen.push(c); have.add(clueKey(c));
  }
  return { order, pos, clues: shuffle(chosen) };
}

function falseClueLike(trueClue, pos, taken) {
  // Same sentence shape as the true clue, but false.
  for (let i = 0; i < 60; i++) {
    const type = i < 40 ? trueClue.t : pick(CLUE_TYPES);
    const c = randomClue(type);
    if (evalClue(c, pos)) continue;
    const key = clueKey(c);
    if (taken.has(key)) continue;
    taken.add(key);
    return c;
  }
  return null;
}

function buildReindeer(game, task) {
  const puzzle = generateReindeerPuzzle(game.players.length);
  task.secret = { order: puzzle.order };
  task.pub = { names: [...REINDEER] };
  task.board = { order: new Array(9).fill(null) };
  const order = shuffle(game.players.map(p => p.id));
  game.players.forEach(p => { task.perPlayer[p.id] = { clues: [] }; });
  const taken = new Set(puzzle.clues.map(clueKey));
  puzzle.clues.forEach((c, i) => {
    const pid = order[i % order.length];
    const clue = { text: clueText(c) };
    if (pid === game.mole) {
      const opts = [{ text: clue.text, isTrue: true }];
      for (let k = 0; k < 2; k++) {
        const f = falseClueLike(c, puzzle.pos, taken);
        if (f) opts.push({ text: clueText(f), isTrue: false });
      }
      clue.options = opts;
    }
    task.perPlayer[pid].clues.push(clue);
  });
}

// ============ Task: Sketch the Suspect ============
function randomSuspect() {
  const s = {};
  for (const attr of SUSPECT_ATTRS) s[attr.key] = pick(attr.values).id;
  return s;
}
function suspectKey(s) { return SUSPECT_ATTRS.map(a => s[a.key]).join('|'); }
function valueOf(attrKey, id) {
  const attr = SUSPECT_ATTRS.find(a => a.key === attrKey);
  return attr.values.find(v => v.id === id);
}

function buildSuspect(game, task) {
  const lineup = [];
  const seen = new Set();
  while (lineup.length < 6) {
    const s = randomSuspect();
    const k = suspectKey(s);
    if (seen.has(k)) continue;
    // Make sure every suspect differs from every other in at least two features.
    const tooClose = lineup.some(o => SUSPECT_ATTRS.filter(a => o[a.key] !== s[a.key]).length < 2);
    if (tooClose) continue;
    seen.add(k);
    lineup.push(s);
  }
  const culprit = Math.floor(Math.random() * 6);
  const c = lineup[culprit];
  task.secret = { culprit };
  task.pub = { lineup };
  task.board = { sketch: {}, revealed: false };

  // Positive clues: one per attribute. Negative clues pad for big groups.
  const clues = SUSPECT_ATTRS.map(a => ({ attr: a.key, value: c[a.key], negative: false }));
  const n = game.players.length;
  if (n > clues.length) {
    const negs = [];
    for (const a of SUSPECT_ATTRS) {
      for (const other of lineup) {
        if (other === c || other[a.key] === c[a.key]) continue;
        negs.push({ attr: a.key, value: other[a.key], negative: true });
      }
    }
    const seenNeg = new Set();
    for (const ng of shuffle(negs)) {
      if (clues.length >= n) break;
      const k = ng.attr + ':' + ng.value;
      if (seenNeg.has(k)) continue;
      seenNeg.add(k);
      clues.push(ng);
    }
  }
  const order = shuffle(game.players.map(p => p.id));
  game.players.forEach(p => { task.perPlayer[p.id] = { clues: [] }; });
  shuffle(clues).forEach((cl, i) => {
    const pid = order[i % order.length];
    const v = valueOf(cl.attr, cl.value);
    const text = `The suspect ${cl.negative ? v.neg : v.text}.`;
    const clue = { text };
    if (pid === game.mole) {
      const opts = [{ text, isTrue: true }];
      if (!cl.negative) {
        // False positives that match other suspects in the lineup.
        const others = shuffle([...new Set(lineup.filter(o => o !== c).map(o => o[cl.attr]).filter(id => id !== cl.value))]);
        for (const id of others.slice(0, 2)) opts.push({ text: `The suspect ${valueOf(cl.attr, id).text}.`, isTrue: false });
        if (opts.length < 3) {
          const attr = SUSPECT_ATTRS.find(a => a.key === cl.attr);
          for (const v2 of shuffle(attr.values)) {
            if (opts.length >= 3) break;
            if (v2.id === cl.value || opts.some(o => o.text.includes(v2.text))) continue;
            opts.push({ text: `The suspect ${v2.text}.`, isTrue: false });
          }
        }
      } else {
        const cv = valueOf(cl.attr, c[cl.attr]);
        opts.push({ text: `The suspect ${cv.neg}.`, isTrue: false });
        opts.push({ text: `The suspect ${v.text}.`, isTrue: false });
      }
      clue.options = opts;
    }
    task.perPlayer[pid].clues.push(clue);
  });
}

// ============ Task: Telephone ============
function stepSeconds(kind) { return kind === 'draw' ? TELEPHONE_DRAW_SECONDS : TELEPHONE_TEXT_SECONDS; }

function buildTelephone(game, task) {
  const prompt = pick(TELEPHONE_PROMPTS);
  const decoys = shuffle(TELEPHONE_PROMPTS.filter(p => p !== prompt)).slice(0, 5);
  const options = shuffle([prompt, ...decoys]);
  const order = shuffle(game.players.map(p => p.id));
  const n = order.length;
  task.duration = clamp(n * 70 + 120, 240, 900);
  task.secret = { prompt, order, chain: [] };
  task.pub = {
    stepIdx: 0,
    stepsTotal: n,
    stepKind: 'draw',
    stepDeadline: null,
    options,
    final: null,
    guessing: false
  };
  game.players.forEach(p => { task.perPlayer[p.id] = { done: false }; });
}

export function telephoneSubmit(game, playerId, payload) {
  const t = requireActive(game, 'telephone');
  if (t.pub.guessing) throw new Error('The chain is finished');
  const current = t.secret.order[t.pub.stepIdx];
  if (current !== playerId) throw new Error('It is not your turn');
  const kind = t.pub.stepKind;
  let content = null;
  if (kind === 'draw') {
    const img = payload && payload.image;
    if (typeof img !== 'string' || !img.startsWith('data:image/png;base64,')) throw new Error('Drawing missing');
    if (img.length > 120000) throw new Error('Drawing too large');
    content = img;
  } else {
    const text = (payload && payload.text || '').toString().trim().substring(0, 140);
    if (!text) throw new Error('Write something first');
    content = text;
  }
  telephoneAdvance(game, { kind, content });
  return { ok: true };
}

export function telephoneSkip(game) {
  const t = requireActive(game, 'telephone');
  if (t.pub.guessing) throw new Error('Nothing to skip');
  telephoneAdvance(game, { kind: t.pub.stepKind, content: null, skipped: true });
  return { ok: true };
}

export function telephoneAdvance(game, step) {
  const t = game.task;
  const pid = t.secret.order[t.pub.stepIdx];
  t.secret.chain.push(step);
  if (t.perPlayer[pid]) t.perPlayer[pid].done = true;
  t.pub.stepIdx += 1;
  if (t.pub.stepIdx >= t.pub.stepsTotal) {
    t.pub.stepKind = null;
    t.pub.stepDeadline = null;
    t.pub.guessing = true;
    // Final artifact: the last non-skipped step, falling back to the prompt itself if everything was skipped.
    const last = [...t.secret.chain].reverse().find(s => s.content != null);
    t.pub.final = last ? { kind: last.kind, content: last.content } : { kind: 'text', content: '(everyone skipped!)' };
  } else {
    t.pub.stepKind = t.pub.stepIdx % 2 === 0 ? 'draw' : 'text';
    t.pub.stepDeadline = Date.now() + stepSeconds(t.pub.stepKind) * 1000;
  }
}

export function telephoneInputFor(t) {
  // What the current player should look at: the prompt for step 0, else the previous step's content.
  if (t.pub.stepIdx === 0) return { kind: 'text', content: t.secret.prompt };
  const prev = [...t.secret.chain].reverse().find(s => s.content != null);
  return prev ? { kind: prev.kind, content: prev.content } : { kind: 'text', content: t.secret.prompt };
}

// ============ Answers (host) ============
export function requireActive(game, type) {
  const t = game.task;
  if (!t || game.state.phase !== 'task') throw new Error('No task running');
  if (t.type !== type) throw new Error('Wrong task');
  if (t.status !== 'active') throw new Error('Task is not active');
  return t;
}

export function submitAnswer(game, payload) {
  const t = game.task;
  if (!t || t.status !== 'active') throw new Error('Task is not active');
  let solved = false;
  if (t.type === 'carol') {
    solved = titleMatches(payload && payload.answer, { title: t.secret.title, aliases: t.secret.aliases });
  } else if (t.type === 'reindeer') {
    const order = payload && payload.order;
    if (!Array.isArray(order) || order.length !== 9) throw new Error('Place all nine reindeer first');
    solved = order.every((n, i) => n === t.secret.order[i]);
  } else if (t.type === 'suspect') {
    const idx = Number(payload && payload.suspect);
    if (!(idx >= 0 && idx < 6)) throw new Error('Pick a suspect');
    solved = idx === t.secret.culprit;
  } else if (t.type === 'telephone') {
    if (!t.pub.guessing) throw new Error('The chain is not finished yet');
    const idx = Number(payload && payload.choice);
    if (!(idx >= 0 && idx < t.pub.options.length)) throw new Error('Pick an option');
    solved = t.pub.options[idx] === t.secret.prompt;
  }
  if (solved) {
    finishTask(game, true, solutionFor(t));
    return { ok: true, solved: true };
  }
  t.triesLeft -= 1;
  t.lastWrong = Date.now();
  if (t.triesLeft <= 0) {
    finishTask(game, false, solutionFor(t));
    return { ok: true, solved: false, failed: true };
  }
  pushLog(game, `Wrong answer on ${t.title}. ${t.triesLeft} try left.`);
  return { ok: true, solved: false, triesLeft: t.triesLeft };
}

export function updateBoard(game, board) {
  const t = game.task;
  if (!t || t.status !== 'active') throw new Error('Task is not active');
  const s = JSON.stringify(board || {});
  if (s.length > 3000) throw new Error('Board too large');
  t.board = JSON.parse(s);
  return { ok: true };
}

// ============ Accusation ============
export function castVote(game, playerId, targetId) {
  if (game.state.phase !== 'accuse') throw new Error('Not voting yet');
  if (!playerById(game, targetId)) throw new Error('Unknown player');
  if (targetId === playerId) throw new Error('You cannot accuse yourself');
  game.votes[playerId] = targetId;
  if (Object.keys(game.votes).length >= game.players.length) resolveVote(game);
  return { ok: true };
}

export function closeVote(game) {
  if (game.state.phase !== 'accuse') throw new Error('Not voting');
  resolveVote(game);
  return { ok: true };
}

function resolveVote(game) {
  const tally = {};
  Object.values(game.votes).forEach(t => { tally[t] = (tally[t] || 0) + 1; });
  const n = game.players.length;
  let accused = null;
  for (const [pid, c] of Object.entries(tally)) if (c > n / 2) accused = pid;
  let winner, reason;
  if (accused && accused === game.mole) {
    winner = 'team'; reason = 'The group correctly named the Mole.';
  } else if (accused) {
    winner = 'mole'; reason = `The group accused ${playerById(game, accused).name}, who was innocent.`;
  } else if (game.pots.team > game.pots.mole) {
    winner = 'team'; reason = 'No majority. The Team pot was bigger.';
  } else {
    winner = 'mole'; reason = game.pots.team === game.pots.mole ? 'No majority and the pots were tied. Ties go to the Mole.' : 'No majority. The Mole pot was bigger.';
  }
  game.outcome = { winner, reason, accused, tally };
  game.state = { phase: 'gameOver' };
  game.status = 'finished';
  pushLog(game, `${winner === 'team' ? 'TEAM' : 'MOLE'} WINS. ${reason}`);
}

// ============ Per-viewer redaction ============
export function redactState(game, viewerId) {
  const viewer = playerById(game, viewerId);
  const over = game.state.phase === 'gameOver';
  const t = game.task;
  let task = null;
  if (t) {
    task = {
      type: t.type, title: t.title, brief: t.brief, status: t.status,
      duration: t.duration, startedAt: t.startedAt, triesLeft: t.triesLeft,
      lastWrong: t.lastWrong || null,
      board: t.board, pub: t.pub, result: t.status === 'result' ? t.result : null
    };
  }
  let you = null;
  if (viewer) {
    you = { id: viewer.id, name: viewer.name, isHost: game.host === viewer.id };
    if (game.status !== 'lobby') you.role = game.mole === viewer.id ? 'mole' : 'detective';
    if (t && t.status !== 'result') {
      const mine = t.perPlayer[viewer.id] || {};
      if (t.type === 'telephone') {
        const yourTurn = t.status === 'active' && !t.pub.guessing && t.secret.order[t.pub.stepIdx] === viewer.id;
        you.task = { yourTurn, done: !!mine.done };
        if (yourTurn) you.task.input = telephoneInputFor(t);
      } else {
        you.task = JSON.parse(JSON.stringify(mine));
      }
    }
    if (game.state.phase === 'accuse') you.vote = game.votes[viewer.id] || null;
  }
  return {
    code: game.code,
    host: game.host,
    status: game.status,
    players: game.players.map(p => ({ id: p.id, name: p.name, bot: !!p.bot })),
    pots: game.pots,
    taskIdx: game.taskIdx,
    taskCount: game.taskPlan.length,
    taskPlan: game.taskPlan,
    task,
    history: game.history,
    state: game.state,
    voted: Object.keys(game.votes),
    votes: over ? game.votes : null,
    mole: over ? game.mole : null,
    outcome: over ? game.outcome : null,
    log: (game.log || []).slice(-12),
    chat: (game.chat || []).slice(-30),
    you,
    serverNow: Date.now(),
    updatedAt: game.updatedAt
  };
}
