// The Christmas Mole — shared game logic, storage and per-viewer redaction.
// Used by every /api/mole/* endpoint. The server is the only place that knows
// who the Naughty Lister is, which pieces belong to whom, and the answers.

import { createClient } from '@supabase/supabase-js';
import { pickStory, ending as storyEnding, storyFor, STORY_LIST, DEFAULT_STORY } from './_story.js';
import crypto from 'crypto';
import {
  TASK_PLAN, TASK_META, CAROLS, MAX_CAROL_NOTES, NOTES_PER_PLAYER, FART, SABOTAGE_SOUNDS, REINDEER,
  TELEPHONE_PROMPTS, TELEPHONE_DRAW_SECONDS, TELEPHONE_TEXT_SECONDS, SUSPECT_ATTRS, ADJECTIVES
} from './_content.js';
import { BOT_NAMES, planTaskBots, planBotClueReading, planBotVotes, runBots } from './_bots.js';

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
const TITLE_STOP = new Set(['the', 'a', 'an', 'o', 'oh', 'ye', 'all', 'to', 'and', 'of', 'you', 'we', 'is', 'in', 'on']);
function titleWords(t) { return stripLead(normalize(t)).split(/\s+/).filter(w => w.length >= 3 && !TITLE_STOP.has(w)); }
const wordClose = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && levenshtein(a, b) <= 1) || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));
// How well a guess fits one carol: a point for each real word of the title it mentions, two for a
// word no other carol in the book uses (jingle, herald, noel, wenceslas, halls...).
function titleScore(gw, carol, others) {
  const mine = new Set([carol.title, ...(carol.aliases || [])].flatMap(titleWords));
  const elsewhere = new Set(others.flatMap(c => [c.title, ...(c.aliases || [])]).flatMap(titleWords));
  let score = 0;
  for (const w of mine) if (gw.some(x => wordClose(x, w))) score += elsewhere.has(w) ? 1 : 2;
  return score;
}
// Close counts. The exact title or a near-miss of it, or any guess that fits this carol better than
// every other carol in the book: one distinctive word is enough ("herald", "noel", "jingle"), and
// "merry christmas" is We Wish You a Merry Christmas, but "christmas" alone fits two carols and fails.
export function titleMatches(guess, carol) {
  const g = stripLead(normalize(guess));
  if (!g || g.length < 3) return false;
  const cands = [carol.title, ...(carol.aliases || [])].map(t => stripLead(normalize(t)));
  for (const c of cands) {
    if (c === g) return true;
    const d = levenshtein(g, c);
    if (Math.max(g.length, c.length) >= 5 && d / Math.max(g.length, c.length) <= 0.3) return true;
  }
  const gw = g.split(/\s+/).filter(Boolean);
  const others = CAROLS.filter(c => c.title !== carol.title);
  const mine = titleScore(gw, carol, others);
  if (mine < 1) return false;
  const best = Math.max(0, ...others.map(o => titleScore(gw, o, CAROLS.filter(c => c.title !== o.title))));
  return mine > best;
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
// table talk feed, draw and describe in Telephone, and vote. A bot can be the Naughty Lister.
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
// 'random' (default), 'host' (the host is the Naughty Lister), 'bot' (a bot is the Naughty Lister).
export function startGame(game, moleMode, storyId) {
  if (game.status !== 'lobby') throw new Error('Already started');
  if (game.players.length < MIN_PLAYERS) throw new Error(`Need at least ${MIN_PLAYERS} players`);
  let pool = game.players;
  if (moleMode === 'host') pool = game.players.filter(p => p.id === game.host);
  else if (moleMode === 'bot' && game.players.some(p => p.bot)) pool = game.players.filter(p => p.bot);
  game.mole = pick(pool).id;
  game.players.forEach((p, i) => { p.seat = i + 1; }); // join order; shown next to every name
  game.tells = [];
  game.story = pickStory(Math.random, storyId); // which story, which town, which offence: the ending is written when the vote closes
  game.status = 'playing';
  game.state = { phase: 'role' };
  pushLog(game, `Game started with ${game.players.length} players. Someone is the Naughty Lister.`);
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
    penalty: 0,   // unlimited guesses on every task; each wrong one costs WRONG_GUESS_PENALTY seconds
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
    ensureDecoys(game);
  }
  pushLog(game, `${t.title} begun. ${Math.round(t.duration / 60)} minutes on the clock.`);
  planTaskBots(game);
  return game;
}

function finishTask(game, solved, solution) {
  const t = game.task;
  // A point a second: every second used (penalties included) goes to the Naughty Lister,
  // every second left on the clock goes to the Elves. A fail gives the Naughty Lister the whole clock.
  const seconds = clamp(Math.round(((t.pausedAt || Date.now()) - t.startedAt) / 1000), 0, t.duration);
  const teamPts = solved ? t.duration - seconds : 0;
  const molePts = t.duration - teamPts;
  game.pots.team += teamPts;
  game.pots.mole += molePts;
  t.status = 'result';
  t.result = { solved, seconds: Math.round(seconds), teamPts, molePts, solution };
  recordTell(game, t);
  game.history.push({ idx: game.taskIdx, type: t.type, title: t.title, solved, seconds: Math.round(seconds), teamPts, molePts });
  pushLog(game, solved
    ? `${t.title} solved in ${Math.round(seconds)}s. Elves +${teamPts}, Naughty Lister +${molePts}.`
    : `${t.title} failed. Naughty Lister +${molePts}.`);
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
    pushLog(game, 'All tasks done. Who is the Naughty Lister?');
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
  if (!t || t.status !== 'active' || t.pausedAt) return false;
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
  if (t.type === 'carol') {
    const tiles = t.secret.tiles || {};
    return {
      title: t.secret.title,
      melody: t.secret.notes.map(n => n[0]),
      beats: t.secret.notes.map(n => n[1]),
      submitted: (t.board && t.board.slots || []).map(l => (l && tiles[l]) ? tiles[l].midi : null),
      submittedBeats: (t.board && t.board.slots || []).map(l => (l && tiles[l]) ? tiles[l].beats : 1),
      tampered: t.secret.sabotaged.length,
      // The final board against the true order, so the result can show which tiles stood right.
      order: [...(t.secret.trueSlots || [])],
      placed: [...((t.board && t.board.slots) || [])],
      tileBeats: Object.fromEntries(Object.entries(tiles).map(([l, x]) => [l, x.beats]))
    };
  }
  if (t.type === 'reindeer') return { order: t.secret.order };
  if (t.type === 'suspect') return { culprit: t.secret.culprit };
  if (t.type === 'telephone') return { prompt: t.secret.prompt, round: t.pub.round, chain: t.secret.chain.map(st => ({ kind: st.kind, content: st.content, skipped: !!st.skipped, name: st.name || '?' })) };
  return {};
}

// ============ Task: Name That Carol ============
// Two-thirds of the tiles in their true slots, plus the right name, solves the carol.
export const CAROL_RIGHT_SHARE = 2 / 3;
// Nobody at the table has headphones, so nobody can hear their own notes. The
// puzzle is the clue list: every note comes with a clue to where it goes, the
// clues only appear once every note is in, and the melody can only be heard
// from the shared screen, a few times. A sabotaged note carries a wrong pitch
// AND a clue that claims another tile's slot.
const MOLE_NOTE_OPTIONS = [
  { id: 'true', label: 'True note' },
  { id: 'fart', label: 'Fart' },
  { id: 'moo', label: 'Cow' },
  { id: 'baa', label: 'Sheep' }
];

function buildCarol(game, task) {
  const carol = pick(CAROLS);
  const n = game.players.length;
  let notes = carol.notes;
  if (carol.repeats && notes.length < NOTES_PER_PLAYER * n) notes = notes.concat(notes);
  notes = notes.slice(0, Math.min(MAX_CAROL_NOTES, Math.max(NOTES_PER_PLAYER * n, 12)));
  const N = notes.length;
  // The deal goes round the table in seat order: slot 1 to seat #1, slot 2 to seat #2, and round
  // again. That is the round's quiet tell: a sabotaged tile's slot number, counted round the table,
  // lands on the seat that held it. Nobody is told.
  const bySeat = [...game.players].sort((a, b) => (a.seat || 0) - (b.seat || 0));
  const dealt = {}; game.players.forEach(p => { dealt[p.id] = []; });
  for (let pos = 0; pos < N; pos++) dealt[bySeat[pos % n].id].push(pos);
  // About a fifth of the tiles start on the board, locked in their true slots. They come out of the
  // fullest hands, so nobody is left with fewer than two notes where that can be helped.
  const wantFixed = Math.max(2, Math.round(N * 0.2));
  const fixed = [];
  for (let k = 0; k < wantFixed; k++) {
    const donors = bySeat.filter(p => dealt[p.id].length >= 3);
    const pool = donors.length ? donors : bySeat.filter(p => dealt[p.id].length >= 2);
    if (!pool.length) break;
    const donor = pick(pool);
    const pos = pick(dealt[donor.id]);
    dealt[donor.id] = dealt[donor.id].filter(x => x !== pos);
    fixed.push(pos);
  }
  fixed.sort((a, b) => a - b);

  task.secret = { title: carol.title, aliases: carol.aliases, notes, beats: notes.map(x => x[1]), deal: {}, tiles: null, trueSlots: null, sabotaged: [], fixedSlots: fixed };
  // Slot lengths stay secret: the strip gives away nothing about which note goes where.
  task.pub = {
    total: N - fixed.length,
    slots: N,
    fixedSlots: [...fixed],
    submittedCount: 0,
    cluesOpen: false,
    tray: [],
    plays: 0,
    lastPlay: null
  };
  task.board = { slots: new Array(N).fill(null), locked: [], fixed: [] };
  game.players.forEach(p => {
    const mine = dealt[p.id].sort((a, b) => a - b);
    task.secret.deal[p.id] = mine.map((pos, i) => ({ n: i + 1, pos, midi: notes[pos][0], beats: notes[pos][1], choice: null }));
    task.perPlayer[p.id] = {
      notes: mine.map((pos, i) => ({ n: i + 1, beats: notes[pos][1], submitted: false })),
      options: p.id === game.mole ? MOLE_NOTE_OPTIONS : null
    };
  });
}

export function submitNote(game, playerId, n, choice) {
  const t = requireActive(game, 'carol');
  const sec = t.secret.deal[playerId];
  const s = sec && sec.find(x => x.n === Number(n));
  if (!s) throw new Error('That note is not yours');
  if (s.choice) throw new Error('Already submitted');
  let c = 'true';
  if (isMole(game, playerId) && choice in SABOTAGE_SOUNDS) c = choice;
  s.choice = c;
  t.perPlayer[playerId].notes.find(x => x.n === s.n).submitted = true;
  t.pub.submittedCount += 1;
  if (t.pub.submittedCount >= t.pub.total) openClues(game, t);
  return { ok: true };
}

// One tap submits all of a player's notes. choices: { "1": "true"|"fart"|"moo"|"baa", ... } (Naughty Lister only; ignored for others)
export function submitNotes(game, playerId, choices) {
  const t = requireActive(game, 'carol');
  const sec = t.secret.deal[playerId] || [];
  for (const s of sec) if (!s.choice) submitNote(game, playerId, s.n, choices && choices[s.n]);
  return { ok: true };
}

function openClues(game, t) {
  const N = t.secret.notes.length;
  const free = shuffle('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
  const tiles = {};
  const trueSlots = new Array(N).fill(null);
  for (const p of game.players) {
    for (const s of t.secret.deal[p.id]) {
      const sab = s.choice !== 'true';
      const label = free.pop();
      const midi = sab ? SABOTAGE_SOUNDS[s.choice] : s.midi;
      tiles[label] = { slot: s.pos, midi, beats: s.beats, pid: p.id, sab };
      trueSlots[s.pos] = label;
      if (sab) t.secret.sabotaged.push(label);
    }
  }
  // Fixed tiles: nobody holds them; they start on the board, locked, in their true slots.
  const fixedLabels = [];
  for (const pos of t.secret.fixedSlots || []) {
    const label = free.pop();
    tiles[label] = { slot: pos, midi: t.secret.notes[pos][0], beats: t.secret.notes[pos][1], pid: null, sab: false, fixed: true };
    trueSlots[pos] = label;
    fixedLabels.push(label);
  }
  t.secret.tiles = tiles;
  t.secret.trueSlots = trueSlots;
  const slots = new Array(N).fill(null); fixedLabels.forEach(l => { slots[tiles[l].slot] = l; });
  t.board = { slots, locked: [...fixedLabels], fixed: [...fixedLabels], bench: {} };
  const structured = carolClues(trueSlots, fixedLabels);
  const clues = {}; for (const [l, c] of Object.entries(structured)) clues[l] = carolClueText(l, c);
  t.secret.clues = clues;
  t.secret.clueDefs = structured;
  t.pub.tray = shuffle(Object.keys(tiles)).map(l => ({ label: l, beats: tiles[l].beats, midi: tiles[l].midi }));
  t.pub.cluesOpen = true;
  // Each player's clues stay on their own phone, to be read aloud. Every clue is true; the Naughty Lister
  // alone gets a menu per clue: the full line plus two padded ones that are true but say less.
  for (const p of game.players) {
    const mine = t.perPlayer[p.id];
    mine.clues = t.secret.deal[p.id].map(s => {
      const label = trueSlots[s.pos];
      const c = { tile: label, text: clues[label] };
      if (p.id === game.mole) {
        const softs = softCarolClues(label, structured[label], trueSlots, 2);
        c.options = shuffle([{ text: clues[label], kind: 'full' }, ...softs.map(text => ({ text, kind: 'soft' }))]);
        c.read = null;
      }
      return c;
    });
    mine.notes.forEach(n => { const s = t.secret.deal[p.id].find(x => x.n === n.n); n.tile = trueSlots[s.pos]; });
  }
  pushLog(game, 'Every note is in. Read your clues aloud.');
  planBotClueReading(game, t);
}

function slotWord(i) { return `slot ${i + 1}`; }
function offsetText(l, ref, d) {
  if (d === 1) return `Tile ${l} comes right after tile ${ref}: ${ref} then ${l}, side by side.`;
  if (d === -1) return `Tile ${l} comes right before tile ${ref}: ${l} then ${ref}, side by side.`;
  if (d > 1) return `Tile ${l} is exactly ${d} slots after tile ${ref}. (If ${ref} sits at 4, ${l} sits at ${4 + d}.)`;
  return `Tile ${l} is exactly ${-d} slots before tile ${ref}. (If ${ref} sits at 9, ${l} sits at ${9 + d}.)`;
}
// A clue is {kind:'first'|'last'|'slot'|'offset', slot?, ref?, d?}; these turn one into words and into the slot it implies.
export function carolClueText(l, c) {
  if (c.kind === 'first') return `Tile ${l} is the very first note: slot 1.`;
  if (c.kind === 'last') return `Tile ${l} is the last note: the final slot.`;
  if (c.kind === 'slot') return `Tile ${l} goes in ${slotWord(c.slot)}.`;
  return offsetText(l, c.ref, c.d);
}
export function carolClueSlot(c, slotOf, N) {
  if (c.kind === 'first') return 0;
  if (c.kind === 'last') return N - 1;
  if (c.kind === 'slot') return c.slot;
  return slotOf[c.ref] + c.d;
}
// Padded versions of a true clue: still true, implied by the full clue, but saying less. They can
// never contradict another clue. Each uses a word no dealt clue ever uses (somewhere, within,
// half): that wording is the round's quiet tell.
export function softCarolClues(label, c, trueSlots, want = 2) {
  const N = trueSlots.length;
  const slotOf = {}; trueSlots.forEach((l, i) => { slotOf[l] = i; });
  const mine = slotOf[label];
  const out = [];
  if (c.kind === 'offset') {
    out.push(`Tile ${label} comes somewhere ${c.d > 0 ? 'after' : 'before'} tile ${c.ref}.`);
    out.push(`Tile ${label} is within ${Math.abs(c.d) + 1} slots of tile ${c.ref}.`);
  } else {
    if (mine < Math.floor(N / 2)) out.push(`Tile ${label} is somewhere in the first half.`);
    else if (mine >= Math.ceil(N / 2)) out.push(`Tile ${label} is somewhere in the second half.`);
    const later = trueSlots.slice(mine + 2), earlier = trueSlots.slice(0, Math.max(0, mine - 1));
    out.push(...shuffle([
      ...later.map(r => `Tile ${label} comes somewhere before tile ${r}.`),
      ...earlier.map(r => `Tile ${label} comes somewhere after tile ${r}.`)
    ]).slice(0, 2));
  }
  return shuffle(out).slice(0, want);
}

// One clue per tile. A few anchors name a slot outright; every other tile is
// placed relative to a tile that can already be placed, so the honest set
// always resolves, one link at a time.
function carolClues(trueSlots, fixedLabels = []) {
  const N = trueSlots.length;
  const slotOf = {}; trueSlots.forEach((l, i) => { slotOf[l] = i; });
  const first = trueSlots[0], last = trueSlots[N - 1];
  const fixedSet = new Set(fixedLabels);
  const middle = shuffle(trueSlots.slice(1, N - 1).filter(l => !fixedSet.has(l)));
  // Fixed tiles are anchors too (they are already on the board), so dealt clues can hang off them.
  const anchors = [...new Set([first, last, ...fixedLabels, ...middle.slice(0, Math.max(1, Math.round(N / 8)))])];
  const clues = {};
  const resolved = [];
  for (const a of anchors) {
    clues[a] = a === first ? { kind: 'first' } : a === last ? { kind: 'last' } : { kind: 'slot', slot: slotOf[a] };
    resolved.push(a);
  }
  // At most two clues hang off any one non-anchor tile, so a single sabotaged
  // tile cannot drag half the song with it.
  // At most two clues hang off any one non-anchor tile, and no chain runs more than
  // three links from an anchor, so a single sabotaged tile cannot drag half the song with it.
  const refCount = {}, depth = {};
  anchors.forEach(a => { depth[a] = 0; });
  const usable = (r) => anchors.includes(r) || ((refCount[r] || 0) < 2 && depth[r] < 3);
  for (const l of shuffle(trueSlots.filter(x => !anchors.includes(x)))) {
    const s = slotOf[l];
    const ok = resolved.filter(usable);
    const near = ok.filter(r => Math.abs(slotOf[r] - s) <= 3);
    const ref = pick(near.length ? near : (ok.length ? ok : resolved));
    refCount[ref] = (refCount[ref] || 0) + 1;
    depth[l] = depth[ref] + 1;
    clues[l] = { kind: 'offset', ref, d: s - slotOf[ref] };
    resolved.push(l);
  }
  for (const f of fixedLabels) delete clues[f]; // nobody holds a fixed tile, so nobody reads a clue for it
  return clues;
}

// Host plays what is on the board from the shared screen. Limited plays.
export function playBoard(game) {
  const t = requireActive(game, 'carol');
  if (!t.pub.cluesOpen) throw new Error('Wait until every note is in');
  t.pub.plays += 1;
  const melody = (t.board.slots || []).map(l => (l && t.secret.tiles[l]) ? t.secret.tiles[l].midi : null);
  const beats = (t.board.slots || []).map(l => (l && t.secret.tiles[l]) ? t.secret.tiles[l].beats : 1);
  t.pub.lastPlay = { id: Date.now(), melody, beats, n: t.pub.plays };
  return { ok: true, plays: t.pub.plays };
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
    case 'half': return c.front ? pos[c.a] <= 4 : pos[c.a] >= 6;
    case 'notfront': return pos[c.a] !== 1;
    case 'notnext': return Math.abs(pos[c.a] - pos[c.b]) >= 2;
    case 'within2': return Math.abs(pos[c.a] - pos[c.b]) <= 2;
    default: return false;
  }
}

// Every fact has two or three phrasings and the choice (c.w) is made when the fact is dealt.
// The phrasings share one vocabulary (behind, spot, apart, half, not...), so no word gives
// away whether a line was dealt in full or padded by the Naughty Lister.
const WORDINGS = {
  slot: [c => `${c.a} is in position ${c.k}.`, c => `${c.a} is in spot ${c.k}.`],
  front: [c => `${c.a} is at the very front, leading the sleigh.`, c => `${c.a} is in spot 1.`, c => `${c.a} is leading the sleigh.`],
  back: [c => `${c.a} is at the very back, in position 9.`, c => `${c.a} is last in line, in spot 9.`],
  dahead: [c => `${c.a} is directly in front of ${c.b}.`, c => `${c.b} is directly behind ${c.a}.`, c => `${c.a} and ${c.b} are side by side, ${c.a} in front.`],
  ahead: [c => `${c.a} is somewhere ahead of ${c.b}.`, c => `${c.b} is somewhere behind ${c.a}.`, c => `${c.a} is closer to the front than ${c.b}.`],
  between: [c => `Exactly ${c.k} reindeer stand between ${c.a} and ${c.b}.`, c => `${c.a} and ${c.b} are ${c.k + 1} apart.`],
  parity: [c => `${c.a} is in an ${c.even ? 'even' : 'odd'}-numbered position.`, c => `${c.a} is not in an ${c.even ? 'odd' : 'even'}-numbered spot.`],
  next: [c => `${c.a} and ${c.b} are right next to each other.`, c => `${c.a} and ${c.b} are 1 apart.`, c => `Nobody stands between ${c.a} and ${c.b}.`],
  half: [c => `${c.a} is somewhere in the ${c.front ? 'front' : 'back'} half, spot${c.front ? 's 1 to 4' : 's 6 to 9'}.`, c => `${c.a} is in one of the ${c.front ? 'first' : 'last'} four spots.`],
  notfront: [c => `${c.a} is not leading the sleigh.`, c => `${c.a} is not in spot 1.`, c => `Somebody is ahead of ${c.a}.`],
  notnext: [c => `${c.a} and ${c.b} are not next to each other.`, c => `At least one reindeer stands between ${c.a} and ${c.b}.`],
  within2: [c => `${c.a} and ${c.b} are at most two apart.`, c => `No more than one reindeer stands between ${c.a} and ${c.b}.`]
};
function clueText(c) {
  const list = WORDINGS[c.t];
  if (!list) return '';
  return list[(c.w || 0) % list.length](c);
}
function worded(c) { return Object.assign({}, c, { w: Math.floor(Math.random() * (WORDINGS[c.t] || [0]).length) }); }

function clueKey(c) { return [c.t, c.a, c.b || '', c.k || '', c.even == null ? '' : c.even, c.front == null ? '' : c.front].join('|'); }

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

export { evalClue };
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
      if (gap >= 1 && a < b) pool.push({ t: 'notnext', a, b });
      if (gap <= 1 && a < b) pool.push({ t: 'within2', a, b });
    }
    if (pos[a] <= 4) pool.push({ t: 'half', a, front: true });
    if (pos[a] >= 6) pool.push({ t: 'half', a, front: false });
    if (pos[a] !== 1) pool.push({ t: 'notfront', a });
  }
  const caps = { slot: 2, ahead: 3, parity: 3, half: 2, notnext: 2, within2: 1, notfront: 1 };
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


function buildReindeer(game, task) {
  // No menu this round: every fact is dealt in full to everyone, the Naughty Lister included.
  // Whatever they do with it, they do out loud. Two reindeer start the round already in place.
  const puzzle = generateReindeerPuzzle(game.players.length);
  const clues = puzzle.clues.map(worded);
  const order = shuffle(game.players.map(p => p.id));
  const fixedPos = shuffle([...Array(9).keys()]).slice(0, REINDEER_FIXED).sort((a, b) => a - b);
  const slots = new Array(9).fill(null);
  fixedPos.forEach(i => { slots[i] = puzzle.order[i]; });
  const fixedNames = fixedPos.map(i => puzzle.order[i]);
  task.secret = { order: puzzle.order, defsByText: {} };
  task.pub = { names: [...REINDEER], fixed: fixedPos.map(i => ({ pos: i, name: puzzle.order[i] })) };
  task.board = { slots, locked: [...fixedNames], fixed: [...fixedNames], bench: {} };
  game.players.forEach(p => { task.perPlayer[p.id] = { clues: [] }; });
  // A fact that only restates a fixed reindeer's spot is dropped: the board already says it.
  const kept = clues.filter(c => !(['slot', 'front', 'back'].includes(c.t) && fixedNames.includes(c.a)));
  kept.forEach((c, i) => {
    const pid = order[i % order.length];
    const clue = { text: clueText(c) };
    task.secret.defsByText[clue.text] = c;
    task.perPlayer[pid].clues.push(clue);
  });
}
export const REINDEER_FIXED = 2;

// A padded fact is implied by the full one, so it is always true, and it is worded from the
// same phrasings every dealt fact uses. The only trace it leaves is which reindeer it is about.
export function softenClue(c) {
  switch (c.t) {
    case 'dahead': return { t: 'ahead', a: c.a, b: c.b };
    case 'ahead': return { t: 'notfront', a: c.b };
    case 'slot': return c.k <= 4 ? { t: 'half', a: c.a, front: true } : c.k >= 6 ? { t: 'half', a: c.a, front: false } : { t: 'parity', a: c.a, even: false };
    case 'front': return { t: 'half', a: c.a, front: true };
    case 'back': return { t: 'half', a: c.a, front: false };
    case 'between': return { t: 'notnext', a: c.a, b: c.b };
    case 'next': return { t: 'within2', a: c.a, b: c.b };
    case 'parity': return c.even ? { t: 'notfront', a: c.a } : null;
    default: return null; // the weak kinds have nothing softer worth saying
  }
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

const LINEUP_SIZE = 10;
const NONE_LIKE = new Set(['none', 'clean']);
const ATTR_NOUN = { hat: 'hat', scarf: 'scarf', glasses: 'glasses', face: 'facial hair', nose: 'nose', mouth: 'expression', item: 'thing in their hands' };

// A clue is a predicate over the faces in the line. Each kind is true of the culprit by
// construction; "elim" is the set of line positions it rules out.
//   not    {a, v}     the suspect does not have value v for attribute a
//   same   {a, k}     the suspect shares attribute a with suspect #k
//   diff   {a, k}     the suspect does not share attribute a with suspect #k
//   count  {a, n}     exactly n others in the line share the suspect's value for a
//   either {a, v1,v2} the suspect has v1 or v2 for a
//   next   {a, v}     someone standing right next to the suspect has value v for a
//   notnext{a, v}     nobody standing next to the suspect has value v for a
//   direct {a, v}     the suspect has value v for a (only when many share it)
export function evalSuspectClue(d, i, lineup) {
  const f = lineup[i];
  const nb = [lineup[i - 1], lineup[i + 1]].filter(Boolean);
  switch (d.kind) {
    case 'not': return f[d.a] !== d.v;
    case 'same': return f[d.a] === lineup[d.k][d.a];
    case 'diff': return f[d.a] !== lineup[d.k][d.a];
    case 'count': return lineup.filter((o, j) => j !== i && o[d.a] === f[d.a]).length === d.n;
    case 'either': return f[d.a] === d.v1 || f[d.a] === d.v2;
    case 'next': return nb.some(o => o[d.a] === d.v);
    case 'notnext': return !nb.some(o => o[d.a] === d.v);
    case 'direct': return f[d.a] === d.v;
    default: return false;
  }
}
export function suspectClueText(d) {
  const noun = ATTR_NOUN[d.a];
  switch (d.kind) {
    case 'not': return `The suspect ${valueOf(d.a, d.v).neg}.`;
    case 'same': return `The suspect has the same ${noun} as suspect #${d.k + 1}.`;
    case 'diff': return `The suspect does not have the same ${noun} as suspect #${d.k + 1}.`;
    case 'count': return d.n === 0 ? `No one else in the line has the same ${noun} as the suspect.` : `Exactly ${d.n} other${d.n === 1 ? '' : 's'} in the line ${d.n === 1 ? 'has' : 'have'} the same ${noun} as the suspect.`;
    case 'either': return `The suspect ${valueOf(d.a, d.v1).text} or ${valueOf(d.a, d.v2).text}.`;
    case 'next': return `The suspect is standing right next to someone who ${valueOf(d.a, d.v).text}.`;
    case 'notnext': return `No one standing next to the suspect ${valueOf(d.a, d.v).text}.`;
    case 'direct': return `The suspect ${valueOf(d.a, d.v).text}.`;
    default: return '';
  }
}
function suspectElim(d, lineup) {
  const out = [];
  for (let i = 0; i < lineup.length; i++) if (!evalSuspectClue(d, i, lineup)) out.push(i);
  return out;
}
// Every clue that is true of the culprit and rules out between one and six faces.
function suspectCandidates(lineup, culprit) {
  const c = lineup[culprit];
  const defs = [];
  const nb = [lineup[culprit - 1], lineup[culprit + 1]].filter(Boolean);
  for (const attr of SUSPECT_ATTRS) {
    const a = attr.key;
    const shared = lineup.filter((o, j) => j !== culprit && o[a] === c[a]).length;
    for (const v of attr.values) {
      if (v.id !== c[a]) {
        defs.push({ kind: 'not', a, v: v.id });
        if (!NONE_LIKE.has(c[a]) && !NONE_LIKE.has(v.id)) defs.push({ kind: 'either', a, v1: c[a], v2: v.id });
        if (!NONE_LIKE.has(v.id) && !nb.some(o => o[a] === v.id)) defs.push({ kind: 'notnext', a, v: v.id });
      }
      if (nb.some(o => o[a] === v.id) && !NONE_LIKE.has(v.id)) defs.push({ kind: 'next', a, v: v.id });
    }
    lineup.forEach((o, k) => {
      if (k === culprit) return;
      if (o[a] === c[a] && !NONE_LIKE.has(c[a])) defs.push({ kind: 'same', a, k });
      if (o[a] !== c[a] && !NONE_LIKE.has(o[a])) defs.push({ kind: 'diff', a, k });
    });
    if (!NONE_LIKE.has(c[a])) defs.push({ kind: 'count', a, n: shared });
    if (shared >= 3) defs.push({ kind: 'direct', a, v: c[a] });
  }
  const seen = new Set();
  const out = [];
  for (const d of defs) {
    const text = suspectClueText(d);
    if (seen.has(text)) continue;
    const elim = suspectElim(d, lineup);
    if (elim.includes(culprit) || elim.length < 1 || elim.length > 6) continue;
    seen.add(text);
    out.push({ d, text, elim });
  }
  return out;
}

function buildSuspect(game, task) {
  const n = game.players.length;
  const seat = (playerById(game, game.mole) || {}).seat || 1;
  const tellIdx = (seat - 1) % LINEUP_SIZE; // the line number the Naughty Lister's padded clues lean on
  for (let attempt = 0; attempt < 60; attempt++) {
    // The line: the culprit, a twin that differs in exactly one feature, and eight more faces,
    // all distinct, each sharing at least two features with the culprit so no clue clears the room.
    const c = randomSuspect();
    const twinAttr = pick(SUSPECT_ATTRS);
    const twin = Object.assign({}, c, { [twinAttr.key]: pick(twinAttr.values.filter(v => v.id !== c[twinAttr.key])).id });
    const faces = [c, twin];
    const keys = new Set([suspectKey(c), suspectKey(twin)]);
    let guard = 0;
    while (faces.length < LINEUP_SIZE && guard++ < 2000) {
      const s = randomSuspect();
      const k = suspectKey(s);
      if (keys.has(k)) continue;
      const sharedWithC = SUSPECT_ATTRS.filter(a => s[a.key] === c[a.key]).length;
      if (sharedWithC < 2 || sharedWithC > 5) continue;
      keys.add(k); faces.push(s);
    }
    if (faces.length < LINEUP_SIZE) continue;
    const slots = shuffle([...Array(LINEUP_SIZE).keys()].filter(i => i !== tellIdx));
    const lineup = new Array(LINEUP_SIZE);
    const culprit = slots[0];
    lineup[culprit] = c;
    const rest = shuffle(faces.slice(1));
    const open = [...Array(LINEUP_SIZE).keys()].filter(i => i !== culprit);
    rest.forEach((f, j) => { lineup[open[j]] = f; });

    const cands = suspectCandidates(lineup, culprit);
    // Core set: each clue clears one or two new faces (never more than three) until one face is left.
    let remaining = new Set(lineup.map((_, i) => i).filter(i => i !== culprit));
    const core = [];
    const used = new Set();
    while (remaining.size > 0 && core.length < 12) {
      const scored = cands.filter(x => !used.has(x.text)).map(x => ({ x, fresh: x.elim.filter(i => remaining.has(i)).length })).filter(y => y.fresh >= 1);
      if (!scored.length) break;
      const gentle = scored.filter(y => y.fresh <= 2);
      const y = pick(gentle.length ? gentle : scored.filter(z => z.fresh <= 3).length ? scored.filter(z => z.fresh <= 3) : scored);
      core.push(y.x); used.add(y.x.text);
      y.x.elim.forEach(i => remaining.delete(i));
    }
    if (remaining.size > 0) continue;
    // Filler: clues that rule out one or two faces (already cleared), up to the dealt total.
    const total = Math.min(cands.length, Math.max(10, 2 * n));
    const filler = shuffle(cands.filter(x => !used.has(x.text) && x.elim.length <= 2));
    const dealt = [...core];
    for (const x of filler) { if (dealt.length >= total) break; dealt.push(x); used.add(x.text); }
    if (dealt.length < n) continue;

    // Padded lines for the Naughty Lister: true clues that rule out strictly fewer faces than the full line
    // (a strict subset, so nothing the padded line says is ever at odds with the full one), preferring
    // ones that name suspect #tell.
    // Same feature first, so the padded line reads as a weaker version of the same statement;
    // never a line someone else was dealt.
    const padCache = new Map();
    const paddedFor = (x) => {
      if (padCache.has(x.text)) return padCache.get(x.text);
      const subs = cands.filter(o => o.text !== x.text && !used.has(o.text) && o.elim.length < x.elim.length && o.elim.every(i => x.elim.includes(i)));
      const rank = (o) => (o.d.k === tellIdx ? 0 : 2) + (o.d.a === x.d.a ? 0 : 1);
      const out = shuffle(subs).sort((p, q) => rank(p) - rank(q)).slice(0, 2);
      padCache.set(x.text, out);
      return out;
    };
    const withPad = dealt.filter(x => paddedFor(x).length > 0);
    if (!withPad.length) continue;
    const withNamed = withPad.filter(x => paddedFor(x).some(o => o.d.k === tellIdx));

    task.secret = { culprit, tellIdx, defsByText: {}, elimByText: {} };
    cands.forEach(x => { task.secret.defsByText[x.text] = x.d; task.secret.elimByText[x.text] = x.elim; });
    task.pub = { lineup };
    task.board = { crossed: [] };

    // Deal: the Naughty Lister first gets a clue that has a padded form, core clues spread across the table, then the rest.
    const order = shuffle(game.players.map(p => p.id));
    game.players.forEach(p => { task.perPlayer[p.id] = { clues: [] }; });
    const moleFirst = pick(withNamed.length ? withNamed : withPad);
    const queue = [moleFirst, ...shuffle(core.filter(x => x !== moleFirst)), ...shuffle(dealt.filter(x => !core.includes(x) && x !== moleFirst))];
    const seatsInOrder = [game.mole, ...order.filter(id => id !== game.mole)];
    queue.forEach((x, i) => {
      const pid = seatsInOrder[i % seatsInOrder.length];
      const clue = { text: x.text };
      if (pid === game.mole) {
        const soft = paddedFor(x);
        if (soft.length) { clue.options = shuffle([{ text: x.text, kind: 'full' }, ...soft.map(o => ({ text: o.text, kind: 'soft', names: o.d.k === tellIdx }))]); clue.read = null; }
      }
      task.perPlayer[pid].clues.push(clue);
    });
    return;
  }
  throw new Error('Could not build a suspect lineup');
}

// The Naughty Lister taps the line they actually read aloud, so the finale can show it.
export function markRead(game, playerId, clueIdx, optIdx) {
  const t = game.task;
  if (!t || t.status !== 'active' || !['carol', 'reindeer', 'suspect'].includes(t.type)) throw new Error('Nothing to mark');
  if (!isMole(game, playerId)) throw new Error('Only the Naughty Lister marks lines');
  const clue = (t.perPlayer[playerId].clues || [])[Number(clueIdx)];
  if (!clue || !clue.options || !clue.options[Number(optIdx)]) throw new Error('No such line');
  clue.read = Number(optIdx);
  return { ok: true };
}

// ============ Task: Telephone ============
function stepSeconds(kind) { return kind === 'draw' ? TELEPHONE_DRAW_SECONDS : TELEPHONE_TEXT_SECONDS; }

const TELEPHONE_SECONDS = 720;
// Chains start with the next seat each time: chain 1 with seat 1, chain 2 with seat 2, and so on.
function telephoneOrder(game, round) {
  const seats = [...game.players].sort((a, b) => a.seat - b.seat).map(p => p.id);
  const k = (round - 1) % seats.length;
  return [...seats.slice(k), ...seats.slice(0, k)];
}
function startTelephoneRound(game, task, round) {
  const used = task.secret.used || [];
  const pool = TELEPHONE_PROMPTS.filter(p => !used.includes(p));
  const prompt = pick(pool.length ? pool : TELEPHONE_PROMPTS);
  const order = telephoneOrder(game, round);
  Object.assign(task.secret, { prompt, order, chain: [], decoys: null, botStep: -1, used: [...used, prompt] });
  Object.assign(task.pub, {
    round, stepIdx: 0, stepsTotal: order.length, stepKind: 'draw',
    stepDeadline: task.status === 'active' ? Date.now() + stepSeconds('draw') * 1000 : null,
    final: null, guessing: false, judging: false, guess: null, scene: null,
    starter: (playerById(game, order[0]) || {}).name || ''
  });
  game.players.forEach(p => { task.perPlayer[p.id] = { done: false }; });
}
function buildTelephone(game, task) {
  task.duration = TELEPHONE_SECONDS;
  task.secret = { used: [], past: [] };
  task.pub = { reveals: [] };
  startTelephoneRound(game, task, 1);
}

// The host types the table's guess; the prompt comes out beside it and the host rules.
export function telephoneGuess(game, text) {
  const t = requireActive(game, 'telephone');
  if (!t.pub.guessing) throw new Error('The chain is not finished yet');
  if (t.pub.judging) throw new Error('Already waiting on the host');
  const g = (text || '').toString().trim().substring(0, 140);
  if (!g) throw new Error("Type the table's guess first");
  t.pub.guess = g; t.pub.judging = true; t.pub.scene = t.secret.prompt;
  pushLog(game, `The table guesses "${g}". The host rules.`);
  return { ok: true };
}
export function telephoneJudge(game, correct) {
  const t = requireActive(game, 'telephone');
  if (!t.pub.judging) throw new Error('Nothing to rule on');
  if (correct) { finishTask(game, true, solutionFor(t)); return { ok: true, solved: true }; }
  // A miss: the whole chain comes out with names, the clock loses 15 seconds, and a new scene
  // goes down the line from the next seat. Only the latest missed chain keeps its drawings
  // in the shared state; older ones keep their words, so polling stays light.
  const steps = t.secret.chain.map(st => ({ name: st.name || '?', kind: st.kind, content: st.content, skipped: !!st.skipped }));
  t.pub.reveals.forEach(r => r.steps.forEach(st => { if (st.kind === 'draw' && st.content) { st.content = null; st.stripped = true; } }));
  t.pub.reveals.push({ round: t.pub.round, scene: t.secret.prompt, guess: t.pub.guess, steps });
  t.secret.past.push({ prompt: t.secret.prompt, order: t.secret.order, chain: t.secret.chain });
  t.lastWrong = Date.now();
  t.startedAt -= WRONG_GUESS_PENALTY * 1000;
  t.penalty = (t.penalty || 0) + WRONG_GUESS_PENALTY;
  pushLog(game, `Not it. ${WRONG_GUESS_PENALTY} seconds off the clock. A new scene goes down the line.`);
  if (Date.now() > t.startedAt + t.duration * 1000) {
    finishTask(game, false, solutionFor(t));
    return { ok: true, solved: false, failed: true, penalty: WRONG_GUESS_PENALTY };
  }
  startTelephoneRound(game, t, t.pub.round + 1);
  ensureDecoys(game);
  return { ok: true, solved: false, penalty: WRONG_GUESS_PENALTY, round: t.pub.round };
}

// When it is the Naughty Lister's turn to describe, offer three ready-made wrong descriptions.
// Each starts with a word that begins with the Naughty Lister's initial: the round's tell.
export function ensureDecoys(game) {
  const t = game.task;
  if (!t || t.type !== 'telephone' || t.pub.guessing || t.pub.stepKind !== 'text') return;
  const cur = t.secret.order[t.pub.stepIdx];
  if (cur !== game.mole) return;
  if (t.secret.decoys && t.secret.decoys.stepIdx === t.pub.stepIdx) return;
  const moleP = playerById(game, game.mole);
  const initial = ((moleP && moleP.name.toUpperCase().match(/[A-Z]/)) || ['S'])[0];
  const adjs = shuffle(ADJECTIVES[initial] || ADJECTIVES.S);
  const scenes = shuffle(TELEPHONE_PROMPTS.filter(o => o !== t.secret.prompt)).slice(0, 3);
  const list = scenes.map((sc, i) => {
    const adj = adjs[i % adjs.length];
    const body = sc.replace(/^(an?|the|mrs\.|mr\.)\s+/i, m => '').replace(/^./, ch => ch.toLowerCase());
    return `${adj.charAt(0).toUpperCase() + adj.slice(1)} ${body}`;
  });
  t.secret.decoys = { stepIdx: t.pub.stepIdx, list, adjectives: adjs };
}

export function telephoneSubmit(game, playerId, payload) {
  const t = requireActive(game, 'telephone');
  if (t.pub.guessing) throw new Error('The chain is finished');
  const current = t.secret.order[t.pub.stepIdx];
  if (current !== playerId) throw new Error('It is not your turn');
  const kind = t.pub.stepKind;
  let content = null;
  let decoy = false;
  if (kind === 'draw') {
    const img = payload && payload.image;
    if (typeof img !== 'string' || !img.startsWith('data:image/png;base64,')) throw new Error('Drawing missing');
    if (img.length > 120000) throw new Error('Drawing too large');
    content = img;
  } else {
    const text = (payload && payload.text || '').toString().trim().substring(0, 140);
    if (!text) throw new Error('Write something first');
    content = text;
    const d = t.secret.decoys;
    if (isMole(game, playerId) && d && d.stepIdx === t.pub.stepIdx) {
      decoy = d.list.some(x => text.toLowerCase().startsWith(x.toLowerCase().split(' ')[0]));
    }
  }
  telephoneAdvance(game, { kind, content, byMole: playerId === game.mole, decoy });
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
  step.name = (playerById(game, pid) || {}).name || '?';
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
    ensureDecoys(game);
  }
}

export function telephoneInputFor(t) {
  // What the current player should look at: the prompt for step 0, else the previous step's content.
  if (t.pub.stepIdx === 0) return { kind: 'text', content: t.secret.prompt };
  const prev = [...t.secret.chain].reverse().find(s => s.content != null);
  return prev ? { kind: prev.kind, content: prev.content } : { kind: 'text', content: t.secret.prompt };
}

// ============ Tells ============
// Every sabotage leaves a small trace that points at the Naughty Lister. recordTell
// stores what happened in each round; tellLines turns it into the finale
// walkthrough once the Naughty Lister is revealed.
function recordTell(game, t) {
  const mole = playerById(game, game.mole);
  const seat = mole ? mole.seat : 0;
  const rec = { idx: game.taskIdx, type: t.type, title: t.title, strength: 0, detail: {} };
  if (t.type === 'carol') {
    const clues = (t.perPlayer[game.mole] || {}).clues || [];
    const padded = clues.filter(c => c.options && c.read != null && c.options[c.read].kind === 'soft').map(c => c.options[c.read].text);
    rec.strength = t.secret.sabotaged.length + padded.length;
    const slotsOf = t.secret.sabotaged.map(l => (t.secret.tiles[l] || {}).slot + 1);
    rec.detail = { tiles: [...t.secret.sabotaged], slots: slotsOf, players: game.players.length, padded, unmarked: clues.filter(c => c.options && c.read == null).length };
  } else if (t.type === 'reindeer') {
    const clues = (t.perPlayer[game.mole] || {}).clues || [];
    const padded = clues.filter(c => c.options && c.read != null && c.options[c.read].kind === 'soft').map(c => c.options[c.read].text);
    const unmarked = clues.filter(c => c.options && c.read == null).length;
    rec.strength = padded.length;
    const pos = (t.secret.order || []).indexOf(t.secret.tellDeer) + 1;
    rec.detail = { padded, unmarked, dealt: clues.length, seat, tellDeer: t.secret.tellDeer || null, pos, noMenu: !clues.some(c => c.options) };
  } else if (t.type === 'suspect') {
    const clues = (t.perPlayer[game.mole] || {}).clues || [];
    const padded = [], unmarked = [];
    let named = 0;
    clues.forEach(c => {
      if (!c.options) return;
      if (c.read == null) unmarked.push(c.text);
      else if (c.options[c.read].kind === 'soft') { padded.push(c.options[c.read].text); if (c.options[c.read].names) named++; }
    });
    rec.strength = padded.length;
    rec.detail = { padded, named, unmarked: unmarked.length, seat, tellIdx: t.secret.tellIdx };
  } else if (t.type === 'telephone') {
    const mine = [...(t.secret.past || []).flatMap(r => r.chain), ...t.secret.chain].filter(st => st.byMole);
    const used = mine.filter(st => st.decoy);
    rec.strength = used.length;
    rec.detail = { drew: mine.some(st => st.kind === 'draw'), described: mine.some(st => st.kind === 'text'), decoyText: used.length ? used[0].content : null, initial: ((mole && mole.name.toUpperCase().match(/[A-Z]/)) || ['?'])[0] };
  }
  game.tells = game.tells || [];
  game.tells.push(rec);
}

function tellLines(game) {
  const mole = playerById(game, game.mole);
  if (!mole) return [];
  const name = mole.name, seat = mole.seat;
  return (game.tells || []).map(r => {
    // Rounds recorded by an older build may lack fields: pad them so the finale never crashes.
    r.detail = Object.assign({ padded: [], tiles: [], letters: [], unmarked: 0 }, r.detail || {});
    if (!Array.isArray(r.detail.padded)) r.detail.padded = [];
    if (Array.isArray(r.detail.lies) && !r.detail.padded.length) r.detail.padded = r.detail.lies;
    if (!Array.isArray(r.detail.tiles)) r.detail.tiles = [];
    if (!Array.isArray(r.detail.letters)) r.detail.letters = [];
    const d = r.detail || {};
    let what = '', how = '';
    if (r.type === 'carol') {
      const nS = (d.tiles || []).length, nL = (d.padded || []).length;
      const parts = [];
      if (nS) parts.push(`sabotaged ${nS} note${nS > 1 ? 's' : ''} (tile${nS > 1 ? 's' : ''} ${d.tiles.join(', ')})`);
      if (nL) parts.push(`read ${nL} padded clue${nL > 1 ? 's' : ''} aloud, true but saying less: ${d.padded.map(x => `"${x}"`).join(' ')}`);
      what = parts.length ? `The Naughty Lister ${parts.join(' and ')}.` : (d.unmarked ? 'The Naughty Lister never marked which clues they read.' : 'The Naughty Lister left every note alone and read every clue in full.');
      const P = d.players || game.players.length;
      const slotLines = (d.slots || []).map(sl => { const st = ((sl - 1) % P) + 1; return `slot ${sl} is seat #${st}${sl > P ? ` (${sl} = ${Math.floor((sl - 1) / P)} × ${P} + ${st})` : ''}`; });
      how = nS
        ? `Notes were dealt round the table in seat order: slot 1 to seat #1, slot 2 to seat #2, and round again. Find a sabotaged tile's true slot and count round a table of ${P}: ${slotLines.join('; ')}. ${name} was seat #${seat}.${nL ? ' A padded clue says "somewhere", "within" or "half"; no dealt clue ever does.' : ''}`
        : d.letters && d.letters.length ? `Recorded by an older build: sabotaged tiles carried the letters ${d.letters.join('-')}.`
        : nL ? 'A padded clue says "somewhere", "within" or "half". No dealt clue ever does. Who read one?' : 'No sabotage, no trace.';
    } else if (r.type === 'reindeer') {
      if (d.noMenu) {
        what = `The Naughty Lister held ${d.dealt} true fact${d.dealt === 1 ? '' : 's'} and no menu. Anything misleading this round was said out loud, in their own words.`;
        how = 'No digital trace in the stable. Think back to who read what, and whose facts turned out not to fit the final lineup.';
      } else {
        what = r.strength ? `The Naughty Lister padded ${r.strength} fact${r.strength > 1 ? 's' : ''}, true but saying less: ${d.padded.map(x => `"${x}"`).join(' ')}` : (d.unmarked ? 'The Naughty Lister never marked which lines they read.' : 'The Naughty Lister read every fact in full.');
        how = r.strength ? (d.tellDeer ? `Every padded fact the Naughty Lister read was about ${d.tellDeer}, who stood in position ${d.pos}. ${name} was seat #${seat}. The words gave nothing away; the reindeer did.` : 'Recorded by an older build: the wording was the trace.') : 'Nothing padded, nothing to find.';
      }
    } else if (r.type === 'suspect') {
      what = r.strength ? `The Naughty Lister read ${r.strength} padded clue${r.strength > 1 ? 's' : ''}, true but ruling out fewer faces: ${d.padded.map(x => `"${x}"`).join(' ')}` : (d.unmarked ? 'The Naughty Lister never marked which lines they read.' : 'The Naughty Lister read every clue in full.');
      how = r.strength ? (d.named ? `${d.named === r.strength ? 'Every one of them' : `${d.named} of them`} leaned on suspect #${(d.tellIdx || 0) + 1}, who was never the culprit. ${name} was seat #${seat}.` : 'They named no one; the only trace is that they ruled out less than the clues around them.') : 'No padding, no pointer.';
    } else if (r.type === 'telephone') {
      what = r.strength ? `The Naughty Lister planted the description "${d.decoyText}".` : d.described ? 'The Naughty Lister wrote their own description.' : 'The Naughty Lister only drew this round.';
      how = r.strength ? `The Naughty Lister's ready-made decoys all begin with a word starting with their initial. ${name} starts with ${d.initial}.` : 'No decoy, no initial.';
    }
    return { title: r.title, strength: r.strength, what, how };
  });
}

// ============ Answers (host) ============
export function requireActive(game, type) {
  const t = game.task;
  if (!t || game.state.phase !== 'task') throw new Error('No task running');
  if (t.type !== type) throw new Error('Wrong task');
  if (t.status !== 'active') throw new Error('Task is not active');
  if (t.pausedAt) throw new Error('The clock is paused');
  return t;
}

// Host pause for rehearsals: the clock, the bots and every deadline stand still.
// Host-only rehearsal control: throw the current task away and deal it again from scratch,
// on a fresh clock. If it had already finished, its points, history line and tell are
// taken back first, so the game carries on as if the round had not happened.
export function restartTask(game) {
  const t = game.task;
  if (!t || !game.state || game.state.phase !== 'task') throw new Error('No task to restart');
  if (t.status === 'result') {
    const h = game.history[game.history.length - 1];
    if (h && h.idx === game.taskIdx) { game.pots.team -= h.teamPts; game.pots.mole -= h.molePts; game.history.pop(); }
    const r = (game.tells || [])[game.tells.length - 1];
    if (r && r.idx === game.taskIdx) game.tells.pop();
  }
  buildTask(game, t.type);
  pushLog(game, `${game.task.title} dealt again from scratch.`);
  return { ok: true };
}

export function pauseTask(game) {
  const t = game.task;
  if (!t || t.status !== 'active') throw new Error('No task running');
  if (t.pausedAt) return { ok: true, paused: true };
  t.pausedAt = Date.now();
  pushLog(game, 'Clock paused by the host.');
  return { ok: true, paused: true };
}

export function resumeTask(game) {
  const t = game.task;
  if (!t || t.status !== 'active' || !t.pausedAt) return { ok: true, paused: false };
  const delta = Date.now() - t.pausedAt;
  t.startedAt += delta;
  if (t.pub && t.pub.stepDeadline) t.pub.stepDeadline += delta;
  for (const item of (t.secret.botQueue || [])) if (!item.done) item.at += delta;
  if (t.secret.botActAt) t.secret.botActAt += delta;
  t.pausedAt = null;
  pushLog(game, `Clock resumed after ${Math.round(delta / 1000)} s.`);
  return { ok: true, paused: false };
}

export const WRONG_GUESS_PENALTY = 15;

export function submitAnswer(game, payload) {
  const t = game.task;
  if (t && t.pausedAt) throw new Error('The clock is paused');
  if (!t || t.status !== 'active') throw new Error('Task is not active');
  let solved = false; const extra = {};
  if (t.type === 'carol') {
    // The host's phone sends its live board with the name, so a guess is never judged on a stale sync.
    const trueSlots = t.secret.trueSlots || [];
    const sent = payload && payload.slots;
    if (Array.isArray(sent) && sent.length === trueSlots.length && sent.every(l => l == null || (typeof l === 'string' && l in (t.secret.tiles || {})))) {
      t.board = Object.assign({}, t.board || {}, { slots: sent.map(l => l || null) });
      if (Array.isArray(payload.locked)) t.board.locked = payload.locked.filter(l => typeof l === 'string').slice(0, trueSlots.length);
    }
    // Fixed tiles never move, whatever a client sends.
    if (t.board && t.board.fixed && t.board.fixed.some(f => t.board.slots[(t.secret.tiles[f] || {}).slot] !== f)) throw new Error('The tiles already in place cannot move');
    if (!t.pub.cluesOpen) throw new Error('The tiles are not out yet');
    // No naming the carol until every tile is placed and at least two-thirds stand in their true slot.
    const slots = (t.board && t.board.slots) || [];
    const need = Math.ceil(trueSlots.length * CAROL_RIGHT_SHARE);
    const correct = trueSlots.filter((l, i) => slots[i] === l).length;
    if (!t.pub.cluesOpen || slots.length !== trueSlots.length || slots.some(l => !l) || correct < need) {
      const filled = slots.filter(Boolean).length;
      let err;
      if (filled < trueSlots.length) err = new Error(`Place every tile first (${filled} of ${trueSlots.length} placed)`);
      else {
        // A full board with too many notes wrong: say how many stand right (never which), on every screen.
        t.pub.lastCheck = { correct, total: trueSlots.length, need, n: (t.pub.lastCheck ? t.pub.lastCheck.n : 0) + 1, at: Date.now() };
        err = new Error(`Not enough notes in the right place yet: ${correct} of ${trueSlots.length} are, and you need ${need}.`);
      }
      err.save = true; // the refusal changed state (board, last check): the handler saves before reporting it
      throw err;
    }
    solved = titleMatches(payload && payload.answer, { title: t.secret.title, aliases: t.secret.aliases });
  } else if (t.type === 'reindeer') {
    let order = payload && payload.order;
    if (!Array.isArray(order) || order.length !== 9) throw new Error('Place all nine reindeer first');
    if ((t.pub.fixed || []).some(f => order[f.pos] !== f.name)) throw new Error('The reindeer already in place cannot move');
    if (order.some(n => !n)) throw new Error('Place all nine reindeer first');
    const correct = order.filter((n, i) => n === t.secret.order[i]).length;
    solved = correct === 9;
    if (!solved) { // feedback for the table: how many stand in the right spot (never which)
      t.pub.lastCheck = { correct, n: (t.pub.lastCheck ? t.pub.lastCheck.n : 0) + 1, at: Date.now() };
      extra.correct = correct;
    }
  } else if (t.type === 'suspect') {
    const idx = Number(payload && payload.suspect);
    if (!(idx >= 0 && idx < t.pub.lineup.length)) throw new Error('Pick a suspect');
    solved = idx === t.secret.culprit;
  } else if (t.type === 'telephone') {
    throw new Error('Telephone is judged by the host, not guessed here');
  }
  if (solved) {
    finishTask(game, true, solutionFor(t));
    return { ok: true, solved: true };
  }
  t.lastWrong = Date.now();
  // Unlimited guesses, but each wrong one costs 15 seconds of clock (the clock may run out).
  t.startedAt -= WRONG_GUESS_PENALTY * 1000;
  t.penalty = (t.penalty || 0) + WRONG_GUESS_PENALTY;
  pushLog(game, `Wrong answer on ${t.title}. ${WRONG_GUESS_PENALTY} seconds off the clock.`);
  if (Date.now() > t.startedAt + t.duration * 1000) {
    finishTask(game, false, solutionFor(t));
    return { ok: true, solved: false, failed: true, penalty: WRONG_GUESS_PENALTY, ...extra };
  }
  return { ok: true, solved: false, penalty: WRONG_GUESS_PENALTY, ...extra };
}

export function updateBoard(game, board) {
  const t = game.task;
  if (!t || t.status !== 'active') throw new Error('Task is not active');
  const s = JSON.stringify(board || {});
  if (s.length > 3000) throw new Error('Board too large');
  const fixed = (t.board && t.board.fixed) || [];
  const next = JSON.parse(s);
  if (fixed.length) {
    // Fixed tiles stay where the deal put them, whatever a client sends, and stay locked.
    const slotOfFixed = (l) => t.type === 'carol' ? (t.secret.tiles[l] || {}).slot : (t.pub.fixed.find(f => f.name === l) || {}).pos;
    next.slots = Array.isArray(next.slots) ? next.slots.map(l => fixed.includes(l) ? null : l) : [...(t.board.slots || [])];
    fixed.forEach(l => { const i = slotOfFixed(l); if (i != null) next.slots[i] = l; });
    next.locked = [...new Set([...(Array.isArray(next.locked) ? next.locked : []), ...fixed])];
    next.fixed = [...fixed];
    if (next.bench) fixed.forEach(l => { delete next.bench[l]; });
  }
  t.board = next;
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
  // The name with the most votes is the accused. A tie at the top accuses nobody.
  const top = Math.max(0, ...Object.values(tally));
  const leaders = Object.keys(tally).filter(pid => tally[pid] === top);
  const accused = top > 0 && leaders.length === 1 ? leaders[0] : null;
  let winner, reason;
  if (accused && accused === game.mole) {
    winner = 'team'; reason = `The Elves named the Naughty Lister with ${top} vote${top > 1 ? 's' : ''}.`;
  } else if (accused) {
    winner = 'mole'; reason = `The Elves accused ${playerById(game, accused).name}, who was innocent.`;
  } else {
    const split = top > 0 ? 'The vote was split with no name on top.' : 'Nobody voted.';
    if (game.pots.team > game.pots.mole) { winner = 'team'; reason = `${split} The Elf pot was bigger.`; }
    else { winner = 'mole'; reason = game.pots.team === game.pots.mole ? `${split} The pots were tied, and ties go to the Naughty Lister.` : `${split} The Naughty pot was bigger.`; }
  }
  const moleName = playerById(game, game.mole).name;
  const accusedName = accused && accused !== game.mole ? playerById(game, accused).name : null;
  const sus = (game.history || []).find(h => h.type === 'suspect');
  const story = storyEnding(game.story || pickStory(Math.random), moleName, winner, accusedName, !!accused, { accompliceCaught: sus ? !!sus.solved : null });
  game.outcome = { winner, reason, accused, tally, tells: tellLines(game), story };
  game.state = { phase: 'gameOver' };
  game.status = 'finished';
  pushLog(game, `${winner === 'team' ? 'THE ELVES' : 'THE NAUGHTY LISTER'} WINS. ${reason}`);
}

// ============ Per-viewer redaction ============
export function redactState(game, viewerId) {
  const viewer = playerById(game, viewerId);
  const over = game.state.phase === 'gameOver';
  const t = game.task;
  let task = null;
  if (t) {
    task = {
      type: t.type, title: t.title, brief: t.brief, status: t.status, chapter: storyFor(game.story).chapters[t.type] || null,
      duration: t.duration, startedAt: t.startedAt, pausedAt: t.pausedAt || null, penalty: t.penalty || 0,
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
        if (yourTurn) {
          you.task.input = telephoneInputFor(t);
          const d = t.secret.decoys;
          if (viewer.id === game.mole && t.pub.stepKind === 'text' && d && d.stepIdx === t.pub.stepIdx) you.task.decoys = d.list;
        }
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
    players: game.players.map(p => ({ id: p.id, name: p.name, bot: !!p.bot, seat: p.seat || null })),
    tvLive: !!(game.tvSeen && Date.now() - game.tvSeen < 15000),
    briefing: game.state.phase === 'role' ? storyFor(game.story).briefing : undefined,
    chapter: game.state.phase === 'accuse' ? storyFor(game.story).voteChapter : undefined,
    story: game.story ? { id: game.story.id, name: storyFor(game.story).name } : undefined,
    stories: game.state.phase === 'lobby' ? { list: STORY_LIST, default: DEFAULT_STORY } : undefined,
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
