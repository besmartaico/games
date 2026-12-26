// Engine test for The Christmas Mole. Runs a whole game in memory through the
// real library functions and checks scoring, redaction and the puzzle generator.
//
//   node dev/mole-engine-test.mjs

process.env.MOLE_MEMORY_STORE = '1';
const lib = await import('../api/mole/_lib.js');
const content = await import('../api/mole/_content.js');

let failures = 0;
function check(cond, msg) {
  if (cond) { console.log('  ok   ' + msg); }
  else { failures++; console.log('  FAIL ' + msg); }
}
function expectThrow(fn, msg) {
  try { fn(); failures++; console.log('  FAIL (no throw) ' + msg); }
  catch (e) { console.log('  ok   ' + msg + ' -> "' + e.message + '"'); }
}
// Field names that must never appear in a redacted view before the result.
const SECRET_WORDS = /"secret"|"aliases"|"culprit"|"prompt"|"chain"|"perPlayer"|"offence"|"mole":"p_|"notes":\[\[/;

// ---------- Reindeer generator ----------
console.log('Reindeer puzzle generator');
{
  const t0 = Date.now();
  let okAll = true, maxClues = 0, minClues = 99;
  for (let i = 0; i < 15; i++) {
    const pz = lib.generateReindeerPuzzle(6);
    const n = lib.countSolutions(pz.clues, 2);
    if (n !== 1) okAll = false;
    maxClues = Math.max(maxClues, pz.clues.length);
    minClues = Math.min(minClues, pz.clues.length);
  }
  check(okAll, '15 generated puzzles each have exactly one solution');
  check(minClues >= 6 && maxClues <= 18, `clue counts between ${minClues} and ${maxClues}`);
  console.log(`  (15 generations in ${Date.now() - t0} ms)`);
}

// ---------- Title matching ----------
console.log('Carol title matching');
{
  const jb = content.CAROLS[0];
  check(lib.titleMatches('Jingle Bells', jb), 'exact');
  check(lib.titleMatches('jingel bells', jb), 'typo');
  check(!lib.titleMatches('Silent Night', jb), 'wrong song rejected');
  const oc = content.CAROLS.find(c => c.title === 'O Christmas Tree');
  check(lib.titleMatches('Oh Christmas Tree', oc), 'Oh vs O');
  const hark = content.CAROLS.find(c => c.title.startsWith('Hark'));
  check(lib.titleMatches('hark the herald angels sing', hark), 'punctuation stripped');
  check(!lib.titleMatches('no', jb), 'tiny guess rejected');
}

// ---------- Full game ----------
console.log('Full game');
const host = { id: lib.newPlayerId(), token: lib.newToken(), name: 'Host', joined: Date.now() };
const game = lib.newGame(host);
const names = ['Ava', 'Ben', 'Cal', 'Dee'];
const players = [host, ...names.map(n => lib.addPlayer(game, n))];
check(game.players.length === 5, 'five players joined');
expectThrow(() => lib.beginTasks(game), 'cannot begin tasks before start');
lib.startGame(game);
check(game.state.phase === 'role' && game.players.some(p => p.id === game.mole), 'mole assigned, role phase');
const mole = game.mole;
const innocent = game.players.find(p => p.id !== mole && p.id !== host.id).id;

// Redaction never leaks the mole or secrets to an innocent player or the TV.
function leakCheck(label) {
  const v1 = lib.redactState(game, innocent);
  const s1 = JSON.stringify(v1);
  const s2 = JSON.stringify(lib.redactState(game, null));
  check(v1.mole == null && v1.you.role === 'detective' && !SECRET_WORDS.test(s1), label + ': innocent view does not name the mole or secrets');
  check(!SECRET_WORDS.test(s2), label + ': tv view has no secret fields');
  if (game.task && game.task.type === 'reindeer' && game.task.status === 'active') {
    const secretOrder = JSON.stringify(game.task.secret.order);
    check(!s1.includes(secretOrder) && !s2.includes(secretOrder), label + ': secret reindeer order not in any view');
  }
  check(!/"token"/.test(s1 + s2), label + ': no tokens in any view');
}
leakCheck('role');
{
  const rv = lib.redactState(game, null);
  check(rv.briefing && rv.briefing.paras.length === 5 && /eggnog/.test(rv.briefing.paras[0]) && rv.story && rv.story.id === 2, 'briefing is sent in the role phase (story 2, The Eggnog Incident, is the default)');
  const { STORIES } = await import('../api/mole/_story.js');
  for (const S of Object.values(STORIES)) check(['carol', 'reindeer', 'suspect', 'telephone'].every(k => S.chapters[k] && S.chapters[k].paras.length >= 2 && S.chapters[k].solved && S.chapters[k].failed) && S.briefing.paras.length === 5 && S.voteChapter.paras.length >= 1, `story ${S.id} (${S.name}) has a briefing, a chapter per task with both aftermaths, and a vote scene`);
  {
    const g1 = lib.newGame({ id: 'h1', token: 't', name: 'H', joined: 0 }); lib.addPlayer(g1, 'A'); lib.addPlayer(g1, 'B');
    check(lib.redactState(g1, 'h1').stories && lib.redactState(g1, 'h1').stories.list.length === 2, 'the lobby lists both stories');
    lib.startGame(g1, 'host', 1);
    check(lib.redactState(g1, null).story.id === 1 && /Workshop Door Four/.test(lib.redactState(g1, null).briefing.paras[0]), 'story 1 can still be chosen');
  }
}

lib.beginTasks(game);
check(game.task && game.task.type === 'carol' && game.task.status === 'brief', 'first task is carol, in brief');
expectThrow(() => lib.submitAnswer(game, { answer: 'x' }), 'no answers during brief');
lib.beginTask(game);
leakCheck('carol');

// Everyone submits their notes. Nobody sees a pitch or a slot; the mole sabotages two
// (one wrong pitch, one fart). Clues stay closed until the last note is in.
const carolTitle = game.task.secret.title;
const N = game.task.pub.slots;
const FIXED = game.task.pub.fixedSlots;
check(N >= 12 && N <= 20 && FIXED.length >= 2 && FIXED.length <= 4 && game.task.pub.total === N - FIXED.length && game.players.every(p => game.task.perPlayer[p.id].notes.length >= 2), `${N} notes for 5 players, ${FIXED.length} pre-placed, at least two dealt to each player`);
check(!('beats' in game.task.pub) && game.task.secret.beats.length === N && game.task.board.slots.length === N, 'board sized to the song; slot lengths never public');
{
  // The deal goes round the table in seat order: the holder of slot i is seat ((i-1) mod players)+1. That is the round's tell.
  const P = game.players.length; let ok = true;
  for (const p of game.players) for (const n of game.task.secret.deal[p.id]) if (((n.pos) % P) + 1 !== p.seat) ok = false;
  check(ok, 'notes are dealt round the table in seat order (slot number mod table size = seat)');
}
for (const p of game.players) {
  const v = lib.redactState(game, p.id).you.task;
  check(v.notes.every(n => n.pos == null && n.midi == null && typeof n.beats === 'number'), `${p.name}: cards show length only`);
  if (p.id === mole) check(v.options && v.options.length === 4 && v.options.every(o => ['true', 'fart', 'moo', 'baa'].includes(o.id)), 'mole sees True / Fart / Cow / Sheep, and no wrong-pitch option');
  else check(!v.options, `${p.name} (innocent) sees no options`);
  if (p.id === host.id) continue; // host submits last (and may be the mole)
  if (p.id === mole) lib.submitNotes(game, p.id, { 1: 'moo', 2: 'fart', 3: 'true' });
  else lib.submitNotes(game, p.id, { 1: 'fart' }); // innocents cannot sabotage; ignored
}
check(!game.task.pub.cluesOpen && game.task.pub.tray.length === 0 && !lib.redactState(game, innocent).you.task.clues, 'tiles and clues held back until every note is in');
check(lib.redactState(game, innocent).task.pub.fixedSlots.length === FIXED.length && !('deal' in lib.redactState(game, innocent).task.pub), 'the shared screen shows which slots are pre-placed and nothing about the deal');
lib.submitNotes(game, host.id, host.id === mole ? { 1: 'moo', 2: 'fart', 3: 'true' } : {});
check(game.task.pub.submittedCount === game.task.pub.total && game.task.pub.cluesOpen, 'last note in opens the clues');
check(FIXED.every(i => game.task.board.slots[i] && game.task.board.fixed.includes(game.task.board.slots[i]) && game.task.board.locked.includes(game.task.board.slots[i])) && game.task.board.slots.filter(Boolean).length === FIXED.length, 'the pre-placed tiles start on the board, in their true slots, locked');
check(game.task.pub.tray.length === N && game.task.pub.tray.every(x => typeof x.midi === 'number'), 'one tile per note (pre-placed included), each with a pitch anyone may tap to hear');
check(game.task.pub.tray.filter(x => x.midi <= 0).length === Math.min(2, game.task.perPlayer[mole].notes.length) && game.task.pub.tray.every(x => x.midi > 0 || [content.FART, content.MOO, content.BAA].includes(x.midi)), 'sabotaged tiles carry a sound, never a wrong pitch');
check(!('clues' in game.task.pub), 'clues are not on the shared screen');
{
  let total = 0, own = true;
  for (const p of game.players) {
    const v = lib.redactState(game, p.id).you.task;
    total += v.clues.length;
    const mine = new Set(v.notes.map(n => n.tile));
    if (!v.clues.every(c => mine.has(c.tile) && c.text.includes('Tile ' + c.tile))) own = false;
    if (p.id === mole) {
      const slotOf = {}; game.task.secret.trueSlots.forEach((l, i) => { slotOf[l] = i; });
      const impliedSlot = (text) => { let m; if (/very first/.test(text)) return 0; if (/the last note/.test(text)) return N - 1; if ((m = text.match(/in slot (\d+)\./))) return Number(m[1]) - 1; if ((m = text.match(/right after tile (\w)/))) return slotOf[m[1]] + 1; if ((m = text.match(/right before tile (\w)/))) return slotOf[m[1]] - 1; if ((m = text.match(/is exactly (\d+) slots after tile (\w)/))) return slotOf[m[2]] + Number(m[1]); if ((m = text.match(/is exactly (\d+) slots before tile (\w)/))) return slotOf[m[2]] - Number(m[1]); return NaN; };
      const padWords = /\b(somewhere|within|half)\b/;
      const paddedTrue = (text) => { let m;
        if ((m = text.match(/^Tile (\w) comes somewhere (after|before) tile (\w)\.$/))) return m[2] === 'after' ? slotOf[m[1]] > slotOf[m[3]] : slotOf[m[1]] < slotOf[m[3]];
        if ((m = text.match(/^Tile (\w) is within (\d+) slots of tile (\w)\.$/))) return Math.abs(slotOf[m[1]] - slotOf[m[3]]) <= Number(m[2]);
        if ((m = text.match(/^Tile (\w) is somewhere in the (first|second) half\.$/))) return m[2] === 'first' ? slotOf[m[1]] < Math.floor(N / 2) : slotOf[m[1]] >= Math.ceil(N / 2);
        return false; };
      check(v.clues.every(c => c.options && c.options.length === 3 && c.options.filter(o => o.kind === 'full').length === 1 && c.options.filter(o => o.kind === 'soft').length === 2 && c.read === null), 'the Mole gets a menu per clue: the full line and two padded ones');
      check(v.clues.every(c => c.options.every(o => o.kind === 'full' ? (o.text === c.text && impliedSlot(o.text) === slotOf[c.tile]) : (padWords.test(o.text) && paddedTrue(o.text)))), 'the full line points at the true slot; every padded line is true and uses a tell word');
      check(v.clues.every(c => c.options.every(o => !/ 0 slots/.test(o.text))), 'no degenerate zero-distance clues');
      check(game.players.every(q => game.task.perPlayer[q.id].clues.every(c => !padWords.test(c.text))), 'no dealt carol clue uses a tell word (somewhere, within, half)');
    } else check(!v.clues.some(c => c.options), `${p.name} (innocent) gets plain true clues, no menu`);
  }
  check(total === N - FIXED.length && own, 'each player privately holds exactly the clues for their own notes; pre-placed tiles have none');
}
lib.submitNotes(game, innocent, {});
check(game.task.pub.submittedCount === game.task.pub.total, 'submitting again changes nothing');
const sab = game.task.secret.sabotaged;
const moleNotes = game.task.perPlayer[mole].notes.length;
check(sab.length === Math.min(2, moleNotes), `mole sabotaged ${sab.length} notes`);
{
  const P = game.players.length, seatM = game.players.find(p => p.id === mole).seat;
  check(sab.every(l => ((game.task.secret.tiles[l].slot) % P) + 1 === seatM), `a sabotaged tile's true slot points at the Mole's seat (slots ${sab.map(l => game.task.secret.tiles[l].slot + 1).join(',')} -> seat #${seatM} at a table of ${P})`);
  const letters = Object.keys(game.task.secret.tiles);
  check(new Set(letters).size === letters.length && !sab.every(l => game.players.find(p => p.id === mole).name.toUpperCase().includes(l)), 'tile letters are random: no name letters on the sabotaged tiles');
}
check(game.task.pub.tray.every(x => !('pid' in x) && !('slot' in x) && !('sab' in x)), 'tray tiles carry no owner, slot or sabotage flag (pitch is audible by design)');
const innocentView = lib.redactState(game, innocent);
check(!JSON.stringify(innocentView).includes(carolTitle), 'carol title hidden before result');
// The honest clue set resolves the true order by chaining from the anchors.
{
  const trueSlots = game.task.secret.trueSlots;
  const labels = Object.keys(game.task.secret.tiles);
  const honest = labels; // every dealt clue is true now; only what the Mole chooses to read can mislead
  const slotOf = {}; let progress = true;
  const textOf = game.task.secret.clues;
  const placed = new Set();
  for (const l of game.task.board.fixed) { slotOf[l] = game.task.secret.tiles[l].slot; placed.add(l); } // pre-placed tiles are on the board already
  while (progress) {
    progress = false;
    for (const l of honest) {
      if (placed.has(l)) continue;
      const c = textOf[l]; let m;
      if (!c) continue;
      if (/very first note/.test(c)) slotOf[l] = 0;
      else if (/the last note/.test(c)) slotOf[l] = N - 1;
      else if ((m = c.match(/in slot (\d+)\./))) slotOf[l] = Number(m[1]) - 1;
      else if ((m = c.match(/right after tile (\w)/)) && placed.has(m[1])) slotOf[l] = slotOf[m[1]] + 1;
      else if ((m = c.match(/right before tile (\w)/)) && placed.has(m[1])) slotOf[l] = slotOf[m[1]] - 1;
      else if ((m = c.match(/is exactly (\d+) slots after tile (\w)/)) && placed.has(m[2])) slotOf[l] = slotOf[m[2]] + Number(m[1]);
      else if ((m = c.match(/is exactly (\d+) slots before tile (\w)/)) && placed.has(m[2])) slotOf[l] = slotOf[m[2]] - Number(m[1]);
      else continue;
      placed.add(l); progress = true;
    }
  }
  const ok = [...placed].every(l => trueSlots[slotOf[l]] === l);
  check(ok && placed.size === N, `the true clues place all ${N} tiles correctly by chaining (${placed.size})`);
  // The Mole reads one padded line and marks it, like the reindeer facts.
  const mc = game.task.perPlayer[mole].clues;
  const lieIdx = mc[0].options.findIndex(o => o.kind === 'soft');
  lib.markRead(game, mole, 0, lieIdx);
  check(lib.redactState(game, mole).you.task.clues[0].read === lieIdx, 'the Mole marks the carol line they read');
  let threw = false; try { lib.markRead(game, innocent, 0, 0); } catch (e) { threw = true; }
  check(threw, 'an innocent has no carol lines to mark');
}
// Host arranges the board and plays it as often as they like.
game.task.board.slots = [...game.task.secret.trueSlots];
for (let i = 0; i < 12; i++) lib.playBoard(game);
check(game.task.pub.plays === 12 && !('playsLeft' in game.task.pub), 'no limit on playing the board');
const lp = game.task.pub.lastPlay;
check(lp && lp.melody.length === N && lp.melody.filter(m => m === content.FART).length === 1 && lp.melody.filter(m => m === content.MOO).length === (sab.length > 1 ? 1 : 0) && lp.beats && lp.beats.length === N, 'played melody has the fart and the cow in the sabotaged slots, with the true lengths');
const trueNotes = game.task.secret.notes.map(n => n[0]);
check(lp.melody.filter((m, i) => m !== trueNotes[i]).length === sab.length, 'exactly the sabotaged tiles sound wrong');

// No naming the carol until every tile is placed and two-thirds stand in their true slots.
{
  const ts = game.task.secret.trueSlots;
  const fixed = game.task.board.fixed;
  const need = Math.ceil(ts.length * 2 / 3);
  const onlyFixed = ts.map(l => fixed.includes(l) ? l : null);
  lib.updateBoard(game, { slots: onlyFixed });
  let msg = ''; try { lib.submitAnswer(game, { answer: carolTitle }); } catch (e) { msg = e.message; }
  check(/Place every tile first/.test(msg) && game.task.status === 'active' && !game.task.penalty, 'a board with only the pre-placed tiles cannot name the carol (no penalty)');
  // Reverse every movable tile: far fewer than two-thirds right.
  const movable = ts.filter(l => !fixed.includes(l)); const rev = [...movable].reverse();
  const wrong = ts.map(l => fixed.includes(l) ? l : rev.shift());
  lib.updateBoard(game, { slots: wrong });
  const wrongRight = ts.filter((l, i) => wrong[i] === l).length;
  check(wrongRight < need, `the reversed board has ${wrongRight} right, under the ${need} needed`);
  msg = ''; try { lib.submitAnswer(game, { answer: carolTitle }); } catch (e) { msg = e.message; }
  check(/Not enough notes/.test(msg) && game.task.status === 'active' && !game.task.penalty, 'a mostly wrong board cannot name the carol (no penalty)');
  check(new RegExp(`${wrongRight} of ${ts.length} are, and you need ${need}`).test(msg) && game.task.pub.lastCheck.correct === wrongRight && game.task.pub.lastCheck.need === need && game.task.pub.lastCheck.n === 1, `the refusal says how many notes stand right and how many are needed (${wrongRight} of ${ts.length}, need ${need})`);
  check(!JSON.stringify(lib.redactState(game, null).task.pub.lastCheck).match(/[A-Z]"/), 'the check never says which notes are right');
  // Two-thirds right is enough: swap the first and last movable tiles and the name goes through.
  const nearly = [...ts]; const a = ts.indexOf(movable[0]), b = ts.indexOf(movable[movable.length - 1]); [nearly[a], nearly[b]] = [nearly[b], nearly[a]];
  lib.updateBoard(game, { slots: nearly });
  msg = ''; let rr; try { rr = lib.submitAnswer(game, { answer: 'zzz' }); } catch (e) { msg = e.message; }
  check(!msg && rr && rr.solved === false && game.task.penalty === 15, 'with two tiles swapped the name is checked (and a wrong name costs 15 s)');
  // The host's phone sends its live board with the name: a stale sync can never refuse a right board.
  lib.updateBoard(game, { slots: wrong });
  msg = ''; try { lib.submitAnswer(game, { answer: 'zzz', slots: [...ts], locked: [ts[0]] }); } catch (e) { msg = e.message; }
  check(!msg && game.task.penalty === 30 && JSON.stringify(game.task.board.slots) === JSON.stringify(ts) && game.task.board.locked.includes(ts[0]), 'a board sent with the name replaces the synced one; the wrong name then costs 15 s again');
  lib.updateBoard(game, { slots: wrong });
  msg = ''; try { lib.submitAnswer(game, { answer: 'zzz', slots: ['NOPE', ...ts.slice(1)] }); } catch (e) { msg = e.message; }
  check(/Not enough notes/.test(msg) && game.task.penalty === 30, 'a board with an unknown label is ignored, and the stored wrong board is refused without penalty');
  // Pre-placed tiles cannot be moved, by sync or with the name.
  const moved = [...ts]; const f0 = ts.indexOf(fixed[0]), m0 = ts.indexOf(movable[0]); [moved[f0], moved[m0]] = [moved[m0], moved[f0]];
  lib.updateBoard(game, { slots: moved, locked: [] });
  check(game.task.board.slots[f0] === fixed[0] && game.task.board.locked.includes(fixed[0]), 'a sync that moves a pre-placed tile is corrected and the tile stays locked');
  msg = ''; try { lib.submitAnswer(game, { answer: carolTitle, slots: moved }); } catch (e) { msg = e.message; }
  check(/already in place/.test(msg) && game.task.status === 'active', 'a name sent with a moved pre-placed tile is refused');
  lib.updateBoard(game, { slots: [...ts] });
  // Close counts: a distinctive word of the title is enough, a word two carols share is not.
  const tmm = (gs, title) => lib.titleMatches(gs, { title, aliases: [] });
  check(tmm('herald angels', 'Hark! The Herald Angels Sing') && tmm('noel', 'The First Noel') && tmm('wenceslaus', 'Good King Wenceslas') && tmm('silent nite', 'Silent Night') && tmm('merry christmas', 'We Wish You a Merry Christmas') && tmm('deck the hall', 'Deck the Halls'), 'fuzzy titles: distinctive words, misspellings and partial titles count');
  check(!tmm('christmas', 'O Christmas Tree') && !tmm('baby shark', 'Jingle Bells') && !tmm('bells', 'Silent Night'), 'fuzzy titles: a word two carols share, or a wrong song, does not count');
}
// Wrong, then right.
let r = lib.submitAnswer(game, { answer: 'Baby Shark' });
check(r.solved === false && r.penalty === 15 && !('triesLeft' in game.task) && game.task.penalty === 45, 'carol: wrong guess costs 15 s, no try limit (45 s with the earlier ones)');
const startBefore = game.task.startedAt;
r = lib.submitAnswer(game, { answer: 'Baby Shark Remix' });
check(r.solved === false && game.task.penalty === 60 && startBefore - game.task.startedAt === 15000, 'the next wrong guess costs another 15 s');
// Pause: nothing moves, nothing can be answered, and the clock picks up where it left off.
{
  const D = game.task.duration;
  check(D === 600, 'carol clock is ten minutes');
  lib.pauseTask(game);
  check(!!game.task.pausedAt && lib.redactState(game, innocent).task.pausedAt, 'host pause is visible to every view');
  let threw = false; try { lib.submitAnswer(game, { answer: carolTitle }); } catch (e) { threw = true; }
  check(threw && game.task.status === 'active', 'no answers while paused');
  threw = false; try { lib.playBoard(game); } catch (e) { threw = true; }
  check(threw, 'no plays while paused');
  const before = game.task.startedAt;
  game.task.startedAt = Date.now() - (D + 100) * 1000; game.task.pausedAt = Date.now() - 50 * 1000;
  check(lib.tickGame(game) === false && game.task.status === 'active', 'a paused clock never expires');
  lib.resumeTask(game);
  const left = game.task.startedAt + D * 1000 - Date.now();
  check(!game.task.pausedAt && left < -49000 && left > -52000, 'resume shifts the start by the paused time');
  game.task.startedAt = before;
}
game.task.startedAt = Date.now() - 60 * 1000; // pretend 60s elapsed (penalties included)
r = lib.submitAnswer(game, { answer: carolTitle });
check(r.solved === true && game.task.status === 'result', 'right answer solves');
check(game.task.result.solution.tampered === sab.length && !JSON.stringify(lib.redactState(game, innocent)).includes('"sabotaged"'), 'result says how many notes were tampered with, not which');
check(game.tells.length === 1 && game.tells[0].type === 'carol' && game.tells[0].strength === sab.length + 1 && game.tells[0].detail.padded.length === 1 && game.tells[0].detail.slots.length === sab.length && game.tells[0].detail.players === game.players.length, 'carol tell records sabotaged slots, the table size and padded clues read');
check(game.task.result.teamPts >= 539 && game.task.result.teamPts <= 540 && game.task.result.molePts === 600 - game.task.result.teamPts, `a point a second, 60 s of 600: team ${game.task.result.teamPts} / mole ${game.task.result.molePts}`);
check(game.pots.team + game.pots.mole === 600, 'pots total the clock (600) after one task');

// Host console: the handler serves the public view with host rights. Exercise the handler directly.
{
  const h = await import('../api/mole/_handlers.js');
  const mk = (params) => ({ method: 'POST', body: params, headers: {}, query: {} });
  const res = () => { const r = { code: 200, body: null, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; }, setHeader() {} }; return r; };
  await lib.saveGame(game);
  let r1 = res(); await h.state(mk({ code: game.code, playerId: host.id, token: host.token, console: true }), r1);
  check(r1.code === 200 && r1.body.you && r1.body.you.console === true && r1.body.you.isHost === true, 'console: host rights');
  check(r1.body.you.role == null && r1.body.you.task == null && r1.body.you.vote == null, 'console: no role, no cards, no vote');
  check(JSON.stringify(r1.body).includes('"tvLive"') && !JSON.stringify(r1.body).includes('"clues"'), 'console: public view, no clues');
  let r2 = res(); await h.state(mk({ code: game.code, playerId: innocent, token: game.players.find(p => p.id === innocent).token, console: true }), r2);
  check(r2.code === 403, 'console: refused for a non-host');
  let r3 = res(); await h.state(mk({ code: game.code, playerId: host.id, console: true }), r3);
  check(r3.code === 403, 'console: refused without the host token');
}

// Reindeer
lib.nextTask(game);
check(game.task.type === 'reindeer', 'second task is reindeer');
lib.beginTask(game);
leakCheck('reindeer');
{
  // No menu this round: everyone, the Mole included, holds plain true facts. Two reindeer start in place.
  const fx = game.task.pub.fixed;
  check(fx.length === 2 && fx.every(f => game.task.secret.order[f.pos] === f.name) && game.task.board.slots.filter(Boolean).length === 2 && fx.every(f => game.task.board.slots[f.pos] === f.name && game.task.board.locked.includes(f.name) && game.task.board.fixed.includes(f.name)), 'two reindeer are pre-placed in their true spots, locked, on every screen');
  let total = 0, plainShape = true;
  for (const p of game.players) {
    const clues = lib.redactState(game, p.id).you.task.clues;
    total += clues.length;
    if (!clues.every(c => typeof c.text === 'string' && !c.options && c.read === undefined)) plainShape = false;
  }
  check(total >= 8, `${total} facts dealt to 5 players`);
  check(plainShape && !('tellDeer' in game.task.secret), 'everyone holds plain true facts with no menu, the Mole included; no trace reindeer');
  check(!JSON.stringify(lib.redactState(game, null).task.pub).includes('fact'), 'nothing about the facts reaches the shared screen');
  {
    const pos = {}; game.task.secret.order.forEach((n, i) => { pos[n] = i + 1; });
    const defs = game.task.secret.defsByText;
    const fulls = game.players.flatMap(p => game.task.perPlayer[p.id].clues.map(c => defs[c.text]));
    check(fulls.every(d => d && lib.evalClue(d, pos)), 'every dealt fact has a definition and is true against the real order');
    const withFixed = [...fulls, ...fx.map(f => ({ t: 'slot', a: f.name, k: f.pos + 1 }))];
    check(lib.countSolutions(withFixed, 2) === 1, 'the facts plus the two pre-placed reindeer leave exactly one lineup');
    check(!JSON.stringify(lib.redactState(game, innocent)).includes('defsByText'), 'fact definitions stay server-side');
  }
  expectThrow(() => lib.markRead(game, innocent, 0, 0), 'innocents cannot mark lines');
  expectThrow(() => lib.markRead(game, mole, 0, 0), 'the Mole has no lines to mark this round');
  const movableIdx = [...Array(9).keys()].filter(i => !fx.some(f => f.pos === i));
  const someFree = game.task.secret.order[movableIdx[0]];
  lib.updateBoard(game, { slots: game.task.board.slots.map((n, i) => i === movableIdx[0] ? someFree : n), locked: [], bench: {} });
  check(lib.redactState(game, null).task.board.slots[movableIdx[0]] === someFree && fx.every(f => lib.redactState(game, null).task.board.slots[f.pos] === f.name), 'board syncs to the tv view; the pre-placed reindeer stay put');
  lib.updateBoard(game, { slots: new Array(9).fill(null), locked: [], bench: {} });
  check(fx.every(f => game.task.board.slots[f.pos] === f.name && game.task.board.locked.includes(f.name)), 'a sync that clears the board cannot clear the pre-placed reindeer');
  const freeNames = game.task.secret.order.filter((n, i) => movableIdx.includes(i)); const revNames = [...freeNames].reverse();
  const wrong = game.task.secret.order.map((n, i) => movableIdx.includes(i) ? revNames.shift() : n);
  r = lib.submitAnswer(game, { order: wrong });
  const expectRight = game.task.secret.order.filter((n, i) => wrong[i] === n).length;
  check(r.solved === false && r.correct === expectRight && expectRight >= 2 && expectRight <= 3 && game.task.penalty === 15, `reversed around the pre-placed pair is wrong: ${expectRight} of 9 right, 15 s off`);
  expectThrow(() => lib.submitAnswer(game, { order: [...game.task.secret.order].reverse() }), 'a lineup that moves a pre-placed reindeer is refused');
  const nearly = [...game.task.secret.order]; [nearly[movableIdx[0]], nearly[movableIdx[1]]] = [nearly[movableIdx[1]], nearly[movableIdx[0]]];
  r = lib.submitAnswer(game, { order: nearly });
  check(r.correct === 7 && game.task.pub.lastCheck.correct === 7 && game.task.pub.lastCheck.n === 2, 'two swapped: 7 of 9 right, and the count is on the shared screen');
  check(!JSON.stringify(lib.redactState(game, null).task.pub.lastCheck).match(/Dasher|Dancer|Prancer|Vixen|Comet|Cupid|Donner|Blitzen|Rudolph/), 'the check never says which reindeer are right');
  game.task.startedAt = Date.now() - 600 * 1000; // 600 s of 900 -> team 300, mole 600
  r = lib.submitAnswer(game, { order: game.task.secret.order });
  check(r.solved === true && game.task.duration === 900 && game.task.result.teamPts <= 300 && game.task.result.molePts >= 600, `slow solve pays the mole more (team ${game.task.result.teamPts} / mole ${game.task.result.molePts})`);
  {
    const tell = game.tells[1];
    check(tell.type === 'reindeer' && tell.strength === 0 && tell.detail.noMenu === true && tell.detail.dealt === game.task.perPlayer[mole].clues.length, 'reindeer tell: no menu, strength 0, records how many true facts the Mole held');
  }
  check(!JSON.stringify(lib.redactState(game, innocent)).includes('"tells"') && !JSON.stringify(lib.redactState(game, null)).includes('"tells"'), 'tells hidden before game over');
}

// Suspect
lib.nextTask(game);
check(game.task.type === 'suspect', 'third task is suspect');
lib.beginTask(game);
leakCheck('suspect');
{
  const pub = lib.redactState(game, null).task.pub;
  check(pub.lineup.length === 10, 'lineup of ten');
  check(game.task.board && Array.isArray(game.task.board.crossed) && !('sketch' in game.task.board), 'suspect board is a cross-off list, no sketch');
  const lineup = game.task.pub.lineup, culprit = game.task.secret.culprit;
  const allClues = game.players.flatMap(p => lib.redactState(game, p.id).you.task.clues);
  check(allClues.length >= game.players.length && allClues.length <= 12, `${allClues.length} witness statements dealt across ${game.players.length} players`);
  const defs = allClues.map(c => game.task.secret.defsByText[c.text]);
  check(defs.filter(d => d.kind === 'direct').every(d => lineup.filter((o, i) => i !== culprit && o[d.a] === d.v).length >= 3), 'a plain feature statement is dealt only when at least three other faces share it');
  check(defs.every(Boolean), 'every dealt statement has a definition');
  const survivors = lineup.map((_, i) => i).filter(i => defs.every(d => lib.evalSuspectClue(d, i, lineup)));
  check(survivors.length === 1 && survivors[0] === culprit, `all statements together leave exactly the culprit (#${culprit + 1})`);
  check(defs.every(d => { const el = lineup.map((_, i) => i).filter(i => !lib.evalSuspectClue(d, i, lineup)); return el.length >= 1 && el.length <= 6 && !el.includes(culprit); }), 'each statement rules out 1 to 6 faces, never the culprit');
  const twin = lineup.some((f, i) => i !== culprit && content.SUSPECT_ATTRS.filter(a => f[a.key] !== lineup[culprit][a.key]).length === 1);
  check(twin, 'the line holds a twin that differs from the culprit in exactly one feature');
  const seat = game.players.find(p => p.id === mole).seat, tellIdx = (seat - 1) % 10;
  check(culprit !== tellIdx && game.task.secret.tellIdx === tellIdx, `tell suspect #${tellIdx + 1} is never the culprit`);
  const moleCl = game.task.perPlayer[mole].clues;
  const menus = moleCl.filter(c => c.options);
  check(menus.length >= 1, `mole has ${menus.length} statement(s) with a padded option`);
  check(menus.every(c => c.options.filter(o => o.kind === 'full').length === 1 && c.options.filter(o => o.kind === 'soft').length >= 1 && c.options.filter(o => o.kind === 'soft').length <= 2), 'each menu: one full line, one or two padded');
  check(menus.every(c => c.options.filter(o => o.kind === 'soft').every(o => {
    const full = game.task.secret.elimByText[c.text], se = game.task.secret.elimByText[o.text];
    return lib.evalSuspectClue(game.task.secret.defsByText[o.text], culprit, lineup) && se.length < full.length && se.every(i => full.includes(i));
  })), 'every padded line is true and rules out a strict subset of what the full line rules out');
  const dealtTexts = new Set(allClues.map(c => c.text));
  check(menus.every(c => c.options.filter(o => o.kind === 'soft').every(o => !dealtTexts.has(o.text))), 'no padded line duplicates a statement someone else was dealt');
  check(menus.every(c => c.options.filter(o => o.names).every(o => o.text.includes(`suspect #${tellIdx + 1}`))), 'a padded line flagged as naming the tell suspect does name it');
  const iv = lib.redactState(game, innocent).you.task.clues;
  check(iv.every(c => !c.options), 'innocents see no menus');
  check(!JSON.stringify(lib.redactState(game, innocent)).includes('"names"') && !JSON.stringify(lib.redactState(game, null)).includes('defsByText'), 'no tell flags or clue tables in innocent or tv views');
  // The Mole reads a padded line; the tell records it. Host crosses faces off for everyone.
  const mi = moleCl.indexOf(menus[0]), oi = menus[0].options.findIndex(o => o.kind === 'soft');
  lib.markRead(game, mole, mi, oi);
  lib.updateBoard(game, { crossed: [tellIdx] });
  check(JSON.stringify(lib.redactState(game, innocent).task.board.crossed) === JSON.stringify([tellIdx]), 'crossed-off faces mirror to every screen');
  // Wrong picks cost 15 s each and never end the task by themselves; running the clock out does.
  const wrongs = [...Array(10).keys()].filter(i => i !== culprit);
  const st = game.task.startedAt;
  r = lib.submitAnswer(game, { suspect: wrongs[0] });
  check(r.solved === false && !r.failed && r.penalty === 15 && st - game.task.startedAt === 15000 && game.task.status === 'active', 'suspect: a wrong pick costs 30 s, task goes on');
  r = lib.submitAnswer(game, { suspect: wrongs[1] });
  check(r.solved === false && !r.failed && game.task.penalty === 30 && game.task.status === 'active', 'suspect: a second wrong pick costs another 15 s, still no limit');
  game.task.startedAt = Date.now() - (game.task.duration - 10) * 1000; // 10 s left
  r = lib.submitAnswer(game, { suspect: wrongs[2] });
  check(r.failed === true && game.task.result.molePts === game.task.duration && game.task.result.teamPts === 0, `a wrong pick with under 30 s left runs the clock out: mole takes the whole clock (${game.task.duration})`);
}

// Redeal: the host throws a finished round away; points, history and tell roll back, the task is dealt afresh.
{
  const potsBefore = JSON.stringify(game.pots), hist = game.history.length, tells = game.tells.length;
  const oldLineup = JSON.stringify(game.task.pub.lineup);
  lib.restartTask(game);
  check(game.task.status === 'brief' && game.task.type === 'suspect' && JSON.stringify(game.task.pub.lineup) !== oldLineup, 'redeal: suspect round dealt again from scratch');
  check(game.history.length === hist - 1 && game.tells.length === tells - 1, 'redeal: the finished round left history and tells');
  const h = JSON.parse(potsBefore);
  check(game.pots.team + game.pots.mole < h.team + h.mole, 'redeal: its points came out of the pots');
  lib.beginTask(game);
  game.task.startedAt = Date.now() - (game.task.duration - 10) * 1000;
  r = lib.submitAnswer(game, { suspect: [...Array(10).keys()].find(i => i !== game.task.secret.culprit) });
  check(r.failed === true && game.history.length === hist && game.tells.length === tells, 'redeal: the redealt round finishes and records once');
}

// Telephone
lib.nextTask(game);
check(game.task.type === 'telephone', 'fourth task is telephone');
check(game.task.duration === 720, 'telephone: twelve minutes whatever the table size');
check(game.task.pub.round === 1 && game.task.secret.order[0] === [...game.players].sort((a, b) => a.seat - b.seat)[0].id, 'chain 1 starts with seat 1');
lib.beginTask(game);
leakCheck('telephone');
{
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  let steps = 0;
  while (!game.task.pub.guessing) {
    const current = game.players.find(p => lib.redactState(game, p.id).you.task.yourTurn);
    check(!!current, `step ${steps + 1}: exactly one player has the turn`);
    const view = lib.redactState(game, current.id).you.task;
    if (steps === 0) check(view.input.kind === 'text' && view.input.content === game.task.secret.prompt, 'first player sees the prompt');
    if (current.id === mole && game.task.pub.stepKind === 'text') {
      const ini = current.name.toUpperCase().match(/[A-Z]/)[0];
      check(Array.isArray(view.decoys) && view.decoys.length === 3 && view.decoys.every(d => d[0] === ini), `mole offered three decoys starting with ${ini}: ${view.decoys[0]}`);
      check(lib.redactState(game, innocent).you.task.decoys == null, 'innocents get no decoys');
    }
    const other = game.players.find(p => p.id !== current.id);
    expectThrow(() => lib.telephoneSubmit(game, other.id, { text: 'hi' }), 'wrong player cannot submit');
    if (view.input && steps > 0) check(view.input.kind === (game.task.pub.stepKind === 'draw' ? 'text' : 'draw'), 'input alternates kinds');
    if (game.task.pub.stepKind === 'draw') lib.telephoneSubmit(game, current.id, { image: png });
    else lib.telephoneSubmit(game, current.id, { text: 'Santa doing something' });
    steps++;
  }
  check(steps === 5, 'five steps for five players');
  const tv = lib.redactState(game, null);
  check(tv.task.pub.final && !tv.task.pub.judging && tv.task.pub.scene == null, 'final artifact on the tv, scene still hidden');
  expectThrow(() => lib.telephoneJudge(game, true), 'cannot rule before a guess is in');
  lib.telephoneGuess(game, 'Santa doing something');
  const tv2 = lib.redactState(game, null);
  check(tv2.task.pub.judging && tv2.task.pub.guess === 'Santa doing something' && tv2.task.pub.scene === game.task.secret.prompt, 'guess locked: prompt and guess shown side by side');
  const firstPrompt = game.task.secret.prompt, pen0 = game.task.penalty || 0;
  r = lib.telephoneJudge(game, false);
  check(r.solved === false && r.round === 2 && game.task.penalty === pen0 + 15 && game.task.status === 'active', 'a miss costs 15 s and starts chain 2');
  check(game.task.pub.round === 2 && game.task.pub.stepIdx === 0 && game.task.pub.stepKind === 'draw' && !game.task.pub.guessing && !game.task.pub.judging, 'chain 2 starts from step 1');
  check(game.task.secret.prompt !== firstPrompt && game.task.secret.order[0] === [...game.players].sort((a, b) => a.seat - b.seat)[1].id, 'chain 2 has a new scene and starts with seat 2');
  const rv = lib.redactState(game, innocent).task.pub.reveals;
  check(rv.length === 1 && rv[0].scene === firstPrompt && rv[0].guess === 'Santa doing something' && rv[0].steps.length === 5 && rv[0].steps.every(st => st.name && st.kind), 'the missed chain is shown to everyone with names');
  check(!JSON.stringify(lib.redactState(game, innocent)).includes('"past"'), 'past chains stay out of the views');
  expectThrow(() => lib.submitAnswer(game, { choice: 0 }), 'telephone no longer takes a picked answer');
  // Play chain 2 through and let the host rule it right.
  while (!game.task.pub.guessing) {
    const current = game.players.find(p => lib.redactState(game, p.id).you.task.yourTurn);
    if (game.task.pub.stepKind === 'draw') lib.telephoneSubmit(game, current.id, { image: png });
    else lib.telephoneSubmit(game, current.id, { text: 'Something else' });
  }
  lib.telephoneGuess(game, 'Still wrong');
  r = lib.telephoneJudge(game, false);
  check(r.round === 3 && game.task.pub.reveals.length === 2, 'a second miss starts chain 3');
  const rvs = lib.redactState(game, innocent).task.pub.reveals;
  check(rvs[0].steps.filter(st => st.kind === 'draw').every(st => st.content == null && st.stripped) && rvs[1].steps.some(st => st.kind === 'draw' && st.content), 'older missed chains drop their drawings from the shared state; the latest keeps them');
  check(game.task.secret.order[0] === [...game.players].sort((a, b) => a.seat - b.seat)[2].id, 'chain 3 starts with seat 3');
  while (!game.task.pub.guessing) {
    const current = game.players.find(p => lib.redactState(game, p.id).you.task.yourTurn);
    if (game.task.pub.stepKind === 'draw') lib.telephoneSubmit(game, current.id, { image: png });
    else lib.telephoneSubmit(game, current.id, { text: 'Third time lucky' });
  }
  lib.telephoneGuess(game, 'Close enough');
  check(!JSON.stringify(tv).includes('"chain"'), 'chain hidden until result');
  r = lib.telephoneJudge(game, true);
  check(r.solved === true, 'the host ruling it right solves');
  const sol = lib.redactState(game, null).task.result.solution;
  check(sol.chain.length === 5 && sol.round === 3 && sol.chain.every(st => st.name), 'result shows chain 3 with names');
}

// Timeout path on a fresh carol: tick after the clock runs out fails the task.
{
  const g2 = lib.newGame({ id: 'h', token: 't', name: 'H', joined: 0 });
  lib.addPlayer(g2, 'A'); lib.addPlayer(g2, 'B');
  lib.startGame(g2); lib.beginTasks(g2); lib.beginTask(g2);
  g2.task.startedAt = Date.now() - 400 * 1000;
  g2.task.startedAt = Date.now() - 700 * 1000;
  check(lib.tickGame(g2) === true && g2.task.status === 'result' && g2.pots.mole === 600 && g2.pots.team === 0, 'clock expiry fails the task: mole takes the whole clock');
  // Telephone step timeout
  g2.task.status = 'result'; lib.nextTask(g2); // reindeer
  g2.task.status = 'result'; lib.nextTask(g2); // suspect
  g2.task.status = 'result'; lib.nextTask(g2); // telephone
  lib.beginTask(g2);
  g2.task.pub.stepDeadline = Date.now() - 10 * 1000;
  check(lib.tickGame(g2) === true && g2.task.pub.stepIdx === 1 && g2.task.secret.chain[0].skipped, 'stuck telephone step is skipped by the server');
}

// Accusation
lib.nextTask(game);
check(game.state.phase === 'accuse', 'after the last task comes the accusation');
expectThrow(() => lib.castVote(game, innocent, innocent), 'cannot vote for yourself');
for (const p of game.players) lib.castVote(game, p.id, p.id === mole ? innocent : mole);
check(game.state.phase === 'gameOver' && game.outcome.winner === 'team' && game.outcome.accused === mole, 'four of five name the mole: team wins');
{
  const st = game.outcome.story, moleName = game.players.find(p => p.id === mole).name;
  check(st && st.headline === 'THE ELVES SAVE CHRISTMAS' && st.paras.length === 4, 'story: elves ending written at game over');
  check(st.paras.every(x => typeof x === 'string' && x.length > 40) && st.paras.join(' ').includes(moleName), 'story: names the Naughty Lister');
  check(/accomplice from (the cocoa line|kitchen duty)/.test(st.paras[2]), 'story: the finale says what became of the accomplice');
  const { TOWNS } = await import('../api/mole/_story.js');
  check(TOWNS.some(t => st.paras[3].includes(t.name.split(',')[0])), 'story: the ending names a real town');
  check(/appealed \d+ times/.test(st.paras[1]) && /on The List every year since/.test(st.paras[1]), 'story: backstory with the appeal count');
  const overView = JSON.stringify(lib.redactState(game, innocent));
  check(overView.includes('THE ELVES SAVE CHRISTMAS') && !overView.includes('"offence"'), 'story: ending is in the finished view, picks are not');
}
const finalTv = lib.redactState(game, null);
check(finalTv.mole === mole && finalTv.outcome && finalTv.votes, 'game over reveals the mole, votes and outcome');
check(finalTv.outcome.tells.length === 4 && finalTv.outcome.tells.every(t => t.what && t.how), 'finale carries a walkthrough line for each round');
console.log('     ' + finalTv.outcome.tells.map(t => `${t.title} [${t.strength}]: ${t.what} ${t.how}`).join('\n     '));
check(finalTv.players.every(p => p.seat >= 1 && p.seat <= 5), 'seats 1-5 in views');

// Wrong-plurality and split-vote outcomes
{
  const g3 = lib.newGame({ id: 'h3', token: 't', name: 'H', joined: 0 });
  const a = lib.addPlayer(g3, 'A'), b = lib.addPlayer(g3, 'B'), c = lib.addPlayer(g3, 'C');
  lib.startGame(g3);
  g3.state = { phase: 'accuse' }; g3.taskIdx = 4; g3.task = null;
  const inn = g3.players.find(p => p.id !== g3.mole);
  const others = g3.players.filter(p => p.id !== inn.id);
  for (const p of others) lib.castVote(g3, p.id, inn.id); // 3 of 4 accuse an innocent
  lib.closeVote(g3); // the innocent never votes; host closes it
  check(g3.outcome.winner === 'mole' && /innocent/.test(g3.outcome.reason), 'most votes on an innocent: mole wins');
  check(g3.outcome.story.headline === 'THE NAUGHTY LISTER GOT AWAY' && /marched .* to (Santa's office|the kitchen)/.test(g3.outcome.story.paras[0]), 'story: wrong accusation ending names who was marched in');

  const g4 = lib.newGame({ id: 'h4', token: 't', name: 'H', joined: 0 });
  lib.addPlayer(g4, 'A'); lib.addPlayer(g4, 'B'); lib.addPlayer(g4, 'C');
  lib.startGame(g4);
  g4.state = { phase: 'accuse' }; g4.pots = { team: 210, mole: 190 };
  const ids = g4.players.map(p => p.id);
  lib.castVote(g4, ids[0], ids[1]); lib.castVote(g4, ids[1], ids[0]);
  lib.castVote(g4, ids[2], ids[3]); lib.castVote(g4, ids[3], ids[2]);
  check(g4.outcome.winner === 'team' && /split/.test(g4.outcome.reason) && /pot/.test(g4.outcome.reason), 'split vote: bigger pot (team) wins');

  // A plurality is enough: 3 of 6 on the Mole beats a bigger Mole pot.
  const g5 = lib.newGame({ id: 'h5', token: 't', name: 'JJ', joined: 0 });
  for (let i = 0; i < 5; i++) lib.addBot(g5);
  lib.startGame(g5, 'bot');
  g5.state = { phase: 'accuse' }; g5.task = null; g5.votes = {}; g5.pots = { team: 685, mole: 1715 }; g5.botVotes = [];
  const inn5 = g5.players.filter(p => p.id !== g5.mole);
  lib.castVote(g5, inn5[0].id, g5.mole); lib.castVote(g5, inn5[1].id, g5.mole); lib.castVote(g5, inn5[2].id, g5.mole);
  lib.castVote(g5, inn5[3].id, inn5[4].id); lib.castVote(g5, inn5[4].id, inn5[3].id); lib.castVote(g5, g5.mole, inn5[0].id);
  if (g5.status !== 'finished') lib.closeVote(g5);
  check(g5.outcome.winner === 'team' && /3 votes/.test(g5.outcome.reason), '3 of 6 on the Mole: team wins despite the smaller pot');
}


check(game.tells.length === 4 && game.tells.every(t => typeof t.strength === 'number'), 'a tell recorded for every task');

// ============ Bot game: one human host, four bots, a bot is the Mole ============
console.log('\n== Bot play-through ==');
{
  const realNow = Date.now; let skew = 0;
  Date.now = () => realNow() + skew;           // bots act on the server clock, so we move it
  const h = { id: lib.newPlayerId(), token: lib.newToken(), name: 'Jeff', joined: Date.now() };
  const gb = lib.newGame(h);
  for (let i = 0; i < 4; i++) lib.addBot(gb);
  check(gb.players.length === 5 && gb.players.filter(p => p.bot).length === 4, 'four bots added: ' + gb.players.filter(p => p.bot).map(p => p.name).join(', '));
  lib.removeBot(gb); lib.addBot(gb);
  check(gb.players.length === 5 && new Set(gb.players.map(p => p.name)).size === 5, 'remove then add keeps five distinct names');
  lib.startGame(gb, 'bot');
  const moleP = gb.players.find(p => p.id === gb.mole);
  check(moleP && moleP.bot, 'moleMode "bot" makes a bot the Mole (' + moleP.name + ')');
  check(lib.redactState(gb, h.id).players.every(p => typeof p.bot === 'boolean'), 'players carry a bot flag in views');
  lib.beginTasks(gb);
  const tick = (ms) => { skew += ms; return lib.tickGame(gb); };

  // Carol: bots submit all their notes within ~45 s and say so; clues open when the host submits.
  lib.beginTask(gb);
  const myNotes = gb.task.perPlayer[h.id].notes.length;
  tick(1000);
  check(gb.task.pub.submittedCount === 0, 'nothing submitted in the first second');
  tick(50 * 1000);
  check(gb.task.pub.submittedCount === gb.task.pub.total - myNotes, `bots submitted every note but the host's (${gb.task.pub.submittedCount} of ${gb.task.pub.total})`);
  check((gb.chat || []).length === 4, 'each bot said its notes are in');
  check(!gb.task.pub.cluesOpen, 'clues still closed');
  lib.submitNotes(gb, h.id, {});
  check(gb.task.pub.cluesOpen && gb.task.pub.tray.length === gb.task.pub.slots, 'host submits, tiles come out (pre-placed ones included)');
  const chatBefore = (gb.chat || []).length;
  tick(60 * 1000);
  const botClueCount = gb.players.filter(p => p.bot).reduce((n, p) => n + gb.task.perPlayer[p.id].clues.length, 0);
  check((gb.chat || []).length === chatBefore + botClueCount, `bots read every one of their clues aloud (${botClueCount})`);
  check(gb.chat.slice(chatBefore).every(c => /Tile [A-Z]/.test(c.text)), 'what the bots read are the clue texts');
  const hv = lib.redactState(gb, h.id);
  check(!/botQueue|"lied"|botActAt|trueSlots|"deal"/.test(JSON.stringify(hv)), 'bot plans and secrets never reach a client view');
  gb.task.board.slots = [...gb.task.secret.trueSlots]; lib.playBoard(gb);
  check(lib.submitAnswer(gb, { answer: gb.task.secret.title }).solved, 'host names the carol');

  // Reindeer: bots read their facts aloud; the mole bot may read padded ones.
  lib.nextTask(gb); lib.beginTask(gb);
  const before = gb.chat.length;
  tick(120 * 1000);
  const botClues = gb.players.filter(p => p.bot).reduce((n, p) => n + gb.task.perPlayer[p.id].clues.length, 0);
  check(gb.chat.length - before === botClues, `bots read out all ${botClues} of their facts in two minutes`);
  const said = gb.chat.slice(before).map(c => c.text);
  const moleClues = gb.task.perPlayer[gb.mole].clues;
  const paddedSaid = moleClues.filter(c => c.options && c.read != null && c.options[c.read].kind === 'soft').length;
  check(moleClues.filter(c => c.options).every(c => c.read != null), `mole bot marked every menu line it read (${paddedSaid} padded)`);
  check(moleClues.every(c => said.some(s => c.options ? c.options.some(o => s.endsWith(o.text)) : s.endsWith(c.text))), 'every mole fact was read as one of its lines');
  check(lib.submitAnswer(gb, { order: gb.task.secret.order }).solved, 'host solves the lineup');

  // Suspect: same shape.
  lib.nextTask(gb); lib.beginTask(gb);
  const b2 = gb.chat.length; tick(90 * 1000);
  check(gb.chat.length > b2, 'bots read out feature clues');
  check(lib.submitAnswer(gb, { suspect: gb.task.secret.culprit }).solved, 'host picks the culprit');

  // Telephone: bots take their turns; the host takes theirs.
  lib.nextTask(gb); lib.beginTask(gb);
  let guard = 0;
  while (!gb.task.pub.guessing && gb.task.status === 'active' && guard++ < 40) {
    const cur = gb.task.secret.order[gb.task.pub.stepIdx];
    if (cur === h.id) {
      const inp = lib.redactState(gb, h.id).you.task.input;
      check(inp && (inp.kind === 'text' || inp.content.startsWith('data:image/')), `host's turn: handed a ${inp.kind}`);
      if (gb.task.pub.stepKind === 'draw') lib.telephoneSubmit(gb, h.id, { image: 'data:image/png;base64,iVBORw0KGgo=' });
      else lib.telephoneSubmit(gb, h.id, { text: 'a host description' });
    } else {
      tick(5000);
    }
  }
  check(gb.task.pub.guessing, `telephone chain finished in ${guard} ticks, none skipped: ${gb.task.secret.chain.every(s => !s.skipped)}`);
  const botDraw = gb.task.secret.chain.find(s => s.kind === 'draw' && s.content.startsWith('data:image/svg+xml'));
  check(!!botDraw, 'a bot drew an SVG doodle');
  const svg = Buffer.from(botDraw.content.split(',')[1], 'base64').toString('utf8');
  check(/<text /.test(svg) && /<path /.test(svg), 'the doodle has strokes and words');
  lib.telephoneGuess(gb, gb.task.secret.prompt);
  check(lib.telephoneJudge(gb, true).solved, 'host rules the table right');

  // Vote: bots vote within 40 s and say who they picked; the host's vote closes it.
  lib.nextTask(gb);
  check(gb.state.phase === 'accuse' && gb.botVotes.length === 4, 'vote opens with four bot votes planned');
  tick(45 * 1000);
  check(Object.keys(gb.votes).length === 4, 'all four bots voted');
  check(gb.votes[gb.mole] !== gb.mole && gb.players.find(p => p.id === gb.votes[gb.mole]), 'the mole bot voted for someone else');
  lib.castVote(gb, h.id, gb.mole);
  check(gb.state.phase === 'gameOver' && gb.outcome, `game over: ${gb.outcome.winner} wins (${gb.outcome.reason})`);
  check(!/botQueue|botVotes|botActAt/.test(JSON.stringify(lib.redactState(gb, null))), 'tv view has no bot internals');
  Date.now = realNow;
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures ? 1 : 0);
