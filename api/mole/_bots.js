// The Christmas Mole — bot players, so one person can play the whole game
// through alone. Bots live on the server and act from tickGame(), which runs
// on every state poll, so they need no client. Their moves are planned when a
// task's clock starts (or the vote opens) and executed as their times come due.
//
// What they do, by task:
//   Carol      submit each of their notes over the first ~45 s, then say so.
//   Reindeer   read their facts aloud in the table talk feed, one every few seconds.
//   Suspect    same, with their feature clues.
//   Telephone  take their turn when it comes: draw (an SVG doodle with the words
//              scrawled on it, so the chain still carries information) or describe.
//   Vote       vote 8-40 s after the vote opens, saying who they picked.
// A Mole bot sabotages: wrong notes (sometimes the fart), false facts, decoy
// descriptions, and a vote for an innocent.
import {
  pick, say, submitNote, markRead, shareFact, castVote, telephoneAdvance, telephoneInputFor, playerById
} from './_lib.js';

export const BOT_NAMES = ['Elfie', 'Nutmeg', 'Tinsel', 'Frosty', 'Jingle', 'Cocoa', 'Holly', 'Figgy', 'Sprout', 'Ginger', 'Blitz'];

const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
const chance = (p) => Math.random() < p;
const bots = (game) => game.players.filter(p => p.bot);
const botById = (game, id) => { const p = playerById(game, id); return p && p.bot ? p : null; };

const NOTE_DONE = ['My notes are in.', 'Sent mine.', 'Done on my end.', 'All of my notes are submitted.', 'Mine are in. No comment on how they sound.'];
const SHARED_SAY = ['Mine are on the screen.', 'Shared mine.', 'All of mine are up.', 'Okay, mine are posted.', 'Done, take a look.'];
const CLUE_LEAD = ['', '', '', 'Mine says: ', 'I have got: ', 'Okay, here is mine. ', 'Reading mine out: '];
const VOTE_SAY = ['My money is on {n}.', 'I am voting {n}.', 'It has to be {n}.', 'Something about {n} is off. Voting them.', 'Going with {n}.'];

// ---- Planning ----
export function planTaskBots(game) {
  const t = game.task;
  if (!t || t.status !== 'active') return;
  const list = bots(game);
  if (!list.length) return;
  const q = [];
  const start = t.startedAt;
  list.forEach((b, bi) => {
    const mole = b.id === game.mole;
    const mine = t.perPlayer[b.id] || {};
    if (t.type === 'carol') {
      // Bots submit all their notes at once, somewhere in the first 40 s. A Mole bot
      // sabotages each note with a 35% chance (one in four of those is the fart).
      const choices = {};
      (mine.notes || []).forEach(n => {
        choices[n.n] = (mole && chance(0.35)) ? (chance(0.25) ? 'fart' : 'off') : 'true';
      });
      const at = start + rnd(5000, 40000);
      q.push({ at, bot: b.id, kind: 'notes', choices });
      q.push({ at: at + rnd(1500, 5000), bot: b.id, kind: 'say', text: pick(NOTE_DONE) });
    } else if (t.type === 'reindeer') {
      // Bots share their facts one by one; a Mole bot keeps each one back with a 35% chance.
      let kept = 0;
      (mine.clues || []).forEach((c, i) => {
        if (mole && chance(0.35)) { kept++; return; }
        q.push({ at: start + 4000 + bi * 2000 + i * 7000 + rnd(0, 4000), bot: b.id, kind: 'share', clueIdx: i });
      });
      q.push({ at: start + 6000 + bi * 2000 + (mine.clues || []).length * 7000 + rnd(0, 3000), bot: b.id, kind: 'say', text: pick(SHARED_SAY) });
    } else if (t.type === 'suspect') {
      (mine.clues || []).forEach((c, i) => {
        let text = c.text, optIdx = null;
        if (c.options) {
          const lie = mole && chance(0.4);
          const pool = c.options.map((o, k) => ({ o, k })).filter(x => x.o.isTrue !== lie);
          const chosen = pool.length ? pick(pool) : { o: c.options[0], k: 0 };
          text = chosen.o.text; optIdx = chosen.k;
        }
        q.push({ at: start + 5000 + bi * 2500 + i * 9000 + rnd(0, 5000), bot: b.id, kind: 'say', text: pick(CLUE_LEAD) + text, clueIdx: i, optIdx });
      });
    }
  });
  q.sort((a, b) => a.at - b.at);
  t.secret.botQueue = q;
  t.secret.botStep = -1;
}

// Carol: once the clues open, bots read theirs aloud, one every few seconds.
export function planBotClueReading(game, t) {
  const list = bots(game);
  if (!list.length) return;
  const now = Date.now();
  t.secret.botQueue = t.secret.botQueue || [];
  list.forEach((b, bi) => {
    const mine = t.perPlayer[b.id] || {};
    (mine.clues || []).forEach((c, i) => {
      const item = { at: now + 4000 + bi * 2000 + i * 8000 + rnd(0, 4000), bot: b.id, kind: 'say', text: pick(CLUE_LEAD) + c.text };
      if (c.options) { // the Mole bot reads a misleading line 40% of the time, and marks what it read
        const lie = Math.random() < 0.4;
        const idx = c.options.findIndex(o => lie ? !o.isTrue : o.isTrue);
        const optIdx = idx >= 0 ? idx : c.options.findIndex(o => o.isTrue);
        item.text = pick(CLUE_LEAD) + c.options[optIdx].text; item.clueIdx = i; item.optIdx = optIdx;
      }
      t.secret.botQueue.push(item);
    });
  });
}

export function planBotVotes(game) {
  const list = bots(game);
  if (!list.length) { game.botVotes = []; return; }
  const now = Date.now();
  game.botVotes = list.map(b => {
    const mole = b.id === game.mole;
    let target;
    if (mole) target = pick(game.players.filter(p => p.id !== b.id && p.id !== game.mole)).id;
    else if (chance(0.45)) target = game.mole;
    else target = pick(game.players.filter(p => p.id !== b.id)).id;
    return { at: now + rnd(8000, 40000), bot: b.id, target, done: false };
  });
}

// ---- Execution (from tickGame) ----
export function runBots(game) {
  if (!game.players.some(p => p.bot)) return false;
  const now = Date.now();
  let changed = false;

  if (game.status === 'playing' && game.state.phase === 'task' && game.task && game.task.status === 'active' && !game.task.pausedAt) {
    const t = game.task;
    for (const item of (t.secret.botQueue || [])) {
      if (item.done || item.at > now) continue;
      item.done = true; changed = true;
      try {
        if (item.kind === 'notes') { for (const [n, choice] of Object.entries(item.choices)) submitNote(game, item.bot, Number(n), choice); }
        else if (item.kind === 'share') shareFact(game, item.bot, item.clueIdx);
        else if (item.kind === 'say') {
          say(game, item.bot, item.text);
          if (item.optIdx != null) markRead(game, item.bot, item.clueIdx, item.optIdx);
        }
      } catch (e) { /* the task may have ended under us; nothing to do */ }
    }
    if (t.type === 'telephone' && !t.pub.guessing) {
      const cur = t.secret.order[t.pub.stepIdx];
      if (botById(game, cur)) {
        if (t.secret.botStep !== t.pub.stepIdx) {
          t.secret.botStep = t.pub.stepIdx;
          t.secret.botActAt = now + rnd(6000, 16000);
          changed = true;
        } else if (now >= t.secret.botActAt) {
          botTelephoneTurn(game, cur);
          changed = true;
        }
      }
    }
  }

  if (game.status === 'playing' && game.state.phase === 'accuse') {
    for (const v of (game.botVotes || [])) {
      if (v.done || v.at > now) continue;
      v.done = true; changed = true;
      const target = playerById(game, v.target);
      try {
        if (target) say(game, v.bot, pick(VOTE_SAY).replace('{n}', target.name));
        castVote(game, v.bot, v.target);
      } catch (e) { /* vote already closed */ }
      if (game.state.phase !== 'accuse') break;
    }
  }
  return changed;
}

// ---- Telephone ----
function botTelephoneTurn(game, botId) {
  const t = game.task;
  const mole = botId === game.mole;
  const input = telephoneInputFor(t);
  const lastText = [...t.secret.chain].reverse().find(s => s.kind === 'text' && s.content);
  // What the bot "understands" the scene to be: the text it was handed, else the latest words in the chain.
  let words = input.kind === 'text' ? input.content : (lastText ? lastText.content : t.secret.prompt);
  const decoys = t.pub.options.filter(o => o !== t.secret.prompt);
  let usedDecoy = false;
  if (t.pub.stepKind === 'text' && mole && chance(0.7) && t.secret.decoys && t.secret.decoys.stepIdx === t.pub.stepIdx) {
    words = pick(t.secret.decoys.list); usedDecoy = true;   // the ready-made decoy, initial and all
  } else if (mole && chance(0.7)) words = pick(decoys);
  else if (!mole && chance(0.35)) words = mutate(words, decoys);
  if (t.pub.stepKind === 'draw') telephoneAdvance(game, { kind: 'draw', content: svgDoodle(words), byMole: mole });
  else telephoneAdvance(game, { kind: 'text', content: words.substring(0, 140), byMole: mole, decoy: usedDecoy });
}

function mutate(text, decoys) {
  const w = text.split(/\s+/).filter(Boolean);
  if (w.length < 3) return text;
  const r = Math.random();
  if (r < 0.5) { w.splice(1 + Math.floor(Math.random() * (w.length - 1)), 1); }
  else { const other = pick(decoys).split(/\s+/); w[1 + Math.floor(Math.random() * (w.length - 1))] = pick(other); }
  return w.join(' ');
}

const COLORS = ['#111111', '#d7263d', '#2bb673', '#3a86ff', '#f2c14e', '#8e44ad'];
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

// A 300x300 "drawing": a few wobbly strokes plus the words scrawled across it.
function svgDoodle(words) {
  let paths = '';
  const strokes = 3 + Math.floor(Math.random() * 4);
  for (let i = 0; i < strokes; i++) {
    let x = rnd(30, 270), y = rnd(30, 270);
    let d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
    const segs = 4 + Math.floor(Math.random() * 6);
    for (let k = 0; k < segs; k++) {
      x = Math.max(10, Math.min(290, x + rnd(-70, 70)));
      y = Math.max(10, Math.min(290, y + rnd(-70, 70)));
      d += ` L${x.toFixed(0)} ${y.toFixed(0)}`;
    }
    paths += `<path d="${d}" stroke="${pick(COLORS)}" stroke-width="${rnd(4, 10).toFixed(0)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  if (chance(0.6)) paths += `<circle cx="${rnd(60, 240).toFixed(0)}" cy="${rnd(60, 240).toFixed(0)}" r="${rnd(15, 45).toFixed(0)}" stroke="${pick(COLORS)}" stroke-width="6" fill="none"/>`;
  // Words, wrapped onto up to three lines.
  const w = words.split(/\s+/); const lines = []; let cur = '';
  for (const word of w) { if ((cur + ' ' + word).trim().length > 16 && cur) { lines.push(cur); cur = word; } else cur = (cur + ' ' + word).trim(); }
  if (cur) lines.push(cur);
  const text = lines.slice(0, 3).map((l, i) => `<text x="150" y="${120 + i * 36}" font-size="26" font-family="'Comic Sans MS','Segoe Print',cursive" text-anchor="middle" fill="#222" transform="rotate(${rnd(-6, 6).toFixed(1)} 150 150)">${esc(l)}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300"><rect width="300" height="300" fill="white"/>${paths}${text}</svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
}
