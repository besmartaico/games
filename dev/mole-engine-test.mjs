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
const SECRET_WORDS = /"secret"|"aliases"|"culprit"|"prompt"|"chain"|"perPlayer"|"mole":"p_|"notes":\[\[/;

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

lib.beginTasks(game);
check(game.task && game.task.type === 'carol' && game.task.status === 'brief', 'first task is carol, in brief');
expectThrow(() => lib.submitAnswer(game, { answer: 'x' }), 'no answers during brief');
lib.beginTask(game);
leakCheck('carol');

// Everyone submits their notes; the mole farts on one.
const carolTitle = game.task.secret.title;
let farted = false;
for (const p of game.players) {
  const mine = lib.redactState(game, p.id).you.task.notes;
  check(Array.isArray(mine) && mine.length >= 1, `${p.name} holds ${mine.length} notes`);
  if (p.id === mole) check(mine.every(n => n.options && n.options.length === 5), 'mole sees five options per note');
  else check(mine.every(n => !n.options), `${p.name} (innocent) sees no options`);
  for (const n of mine) {
    if (p.id === mole && !farted) { lib.submitNote(game, p.id, n.pos, content.FART); farted = true; }
    else if (p.id === mole) lib.submitNote(game, p.id, n.pos, n.midi);
    else lib.submitNote(game, p.id, n.pos, 999); // innocents cannot pick a pitch; server uses the true one
  }
}
check(game.task.pub.submittedCount === game.task.pub.total, 'all notes submitted');
check(game.task.pub.melody.filter(m => m === content.FART).length === 1, 'exactly one fart in the melody');
const trueNotes = game.task.secret.notes.map(n => n[0]);
check(game.task.pub.melody.filter((m, i) => m !== content.FART && m !== trueNotes[i]).length === 0, 'innocent notes are the true pitches');
expectThrow(() => lib.submitNote(game, innocent, 0, 60), 'cannot submit twice / not yours');
const innocentView = lib.redactState(game, innocent);
check(!JSON.stringify(innocentView).includes(carolTitle), 'carol title hidden before result');

// Wrong, then right.
let r = lib.submitAnswer(game, { answer: 'Baby Shark' });
check(r.solved === false && game.task.triesLeft === 1, 'wrong answer costs a try');
game.task.startedAt = Date.now() - 60 * 1000; // pretend 60s elapsed of 360
r = lib.submitAnswer(game, { answer: carolTitle });
check(r.solved === true && game.task.status === 'result', 'right answer solves');
check(game.task.result.teamPts >= 82 && game.task.result.teamPts <= 84 && game.task.result.molePts === 100 - game.task.result.teamPts, `split after 60s of 360: team ${game.task.result.teamPts} / mole ${game.task.result.molePts}`);
check(game.pots.team + game.pots.mole === 100, 'pots total 100 after one task');

// Reindeer
lib.nextTask(game);
check(game.task.type === 'reindeer', 'second task is reindeer');
lib.beginTask(game);
leakCheck('reindeer');
{
  let total = 0, moleOpts = true;
  for (const p of game.players) {
    const clues = lib.redactState(game, p.id).you.task.clues;
    total += clues.length;
    if (p.id === mole) moleOpts = clues.every(c => c.options && c.options.length >= 2 && c.options.filter(o => o.isTrue).length === 1);
  }
  check(total >= 10, `${total} clues dealt to 5 players (at least 2 each)`);
  check(moleOpts, 'mole has one true + false options per clue');
  lib.updateBoard(game, { order: ['Dasher', null, null, null, null, null, null, null, null] });
  check(lib.redactState(game, null).task.board.order[0] === 'Dasher', 'board syncs to the tv view');
  const wrong = [...game.task.secret.order].reverse();
  r = lib.submitAnswer(game, { order: wrong });
  check(r.solved === false, 'reversed order is wrong');
  game.task.startedAt = Date.now() - 300 * 1000; // 300s of 480 -> team 37/38
  r = lib.submitAnswer(game, { order: game.task.secret.order });
  check(r.solved === true && game.task.result.teamPts < 50, `slow solve pays the mole more (team ${game.task.result.teamPts})`);
}

// Suspect
lib.nextTask(game);
check(game.task.type === 'suspect', 'third task is suspect');
lib.beginTask(game);
leakCheck('suspect');
{
  const pub = lib.redactState(game, null).task.pub;
  check(pub.lineup.length === 6, 'lineup of six');
  let total = 0, moleOk = true;
  for (const p of game.players) {
    const clues = lib.redactState(game, p.id).you.task.clues;
    total += clues.length;
    if (p.id === mole) moleOk = clues.every(c => c.options && c.options.length >= 2);
  }
  check(total === 7, `${total} feature clues (one per attribute)`);
  check(moleOk, 'mole has decoys for each feature clue');
  // Fail it: two wrong picks.
  const culprit = game.task.secret.culprit;
  const wrongs = [0, 1, 2, 3, 4, 5].filter(i => i !== culprit);
  lib.submitAnswer(game, { suspect: wrongs[0] });
  r = lib.submitAnswer(game, { suspect: wrongs[1] });
  check(r.failed === true && game.task.result.molePts === 100, 'two wrong picks fails the task, mole +100');
}

// Telephone
lib.nextTask(game);
check(game.task.type === 'telephone', 'fourth task is telephone');
check(game.task.duration === 5 * 70 + 120, 'telephone duration from player count');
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
    const other = game.players.find(p => p.id !== current.id);
    expectThrow(() => lib.telephoneSubmit(game, other.id, { text: 'hi' }), 'wrong player cannot submit');
    if (view.input && steps > 0) check(view.input.kind === (game.task.pub.stepKind === 'draw' ? 'text' : 'draw'), 'input alternates kinds');
    if (game.task.pub.stepKind === 'draw') lib.telephoneSubmit(game, current.id, { image: png });
    else lib.telephoneSubmit(game, current.id, { text: 'Santa doing something' });
    steps++;
  }
  check(steps === 5, 'five steps for five players');
  const tv = lib.redactState(game, null);
  check(tv.task.pub.final && tv.task.pub.options.length === 6, 'final artifact and six options on the tv');
  check(!JSON.stringify(tv).includes('"chain"'), 'chain hidden until result');
  const idx = game.task.pub.options.indexOf(game.task.secret.prompt);
  r = lib.submitAnswer(game, { choice: idx });
  check(r.solved === true, 'picking the real prompt solves');
  check(lib.redactState(game, null).task.result.solution.chain.length === 5, 'chain revealed anonymously in result');
}

// Timeout path on a fresh carol: tick after the clock runs out fails the task.
{
  const g2 = lib.newGame({ id: 'h', token: 't', name: 'H', joined: 0 });
  lib.addPlayer(g2, 'A'); lib.addPlayer(g2, 'B');
  lib.startGame(g2); lib.beginTasks(g2); lib.beginTask(g2);
  g2.task.startedAt = Date.now() - 400 * 1000;
  check(lib.tickGame(g2) === true && g2.task.status === 'result' && g2.pots.mole === 100, 'clock expiry fails the task for the mole');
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
const finalTv = lib.redactState(game, null);
check(finalTv.mole === mole && finalTv.outcome && finalTv.votes, 'game over reveals the mole, votes and outcome');

// Wrong-majority and no-majority outcomes
{
  const g3 = lib.newGame({ id: 'h3', token: 't', name: 'H', joined: 0 });
  const a = lib.addPlayer(g3, 'A'), b = lib.addPlayer(g3, 'B'), c = lib.addPlayer(g3, 'C');
  lib.startGame(g3);
  g3.state = { phase: 'accuse' }; g3.taskIdx = 4; g3.task = null;
  const inn = g3.players.find(p => p.id !== g3.mole);
  const others = g3.players.filter(p => p.id !== inn.id);
  for (const p of others) lib.castVote(g3, p.id, inn.id); // 3 of 4 accuse an innocent
  lib.closeVote(g3); // the innocent never votes; host closes it
  check(g3.outcome.winner === 'mole' && /innocent/.test(g3.outcome.reason), 'majority on an innocent: mole wins');

  const g4 = lib.newGame({ id: 'h4', token: 't', name: 'H', joined: 0 });
  lib.addPlayer(g4, 'A'); lib.addPlayer(g4, 'B'); lib.addPlayer(g4, 'C');
  lib.startGame(g4);
  g4.state = { phase: 'accuse' }; g4.pots = { team: 210, mole: 190 };
  const ids = g4.players.map(p => p.id);
  lib.castVote(g4, ids[0], ids[1]); lib.castVote(g4, ids[1], ids[0]);
  lib.castVote(g4, ids[2], ids[3]); lib.castVote(g4, ids[3], ids[2]);
  check(g4.outcome.winner === 'team' && /pot/.test(g4.outcome.reason), 'no majority: bigger pot (team) wins');
}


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

  // Carol: bots submit all their notes within ~50 s and say so.
  lib.beginTask(gb);
  const myNotes = gb.task.perPlayer[h.id].notes.length;
  tick(1000);
  check(gb.task.pub.submittedCount === 0, 'nothing submitted in the first second');
  tick(55 * 1000);
  check(gb.task.pub.submittedCount === gb.task.pub.total - myNotes, `bots submitted every note but the host's (${gb.task.pub.submittedCount} of ${gb.task.pub.total})`);
  check((gb.chat || []).length === 4, 'each bot said its notes are in');
  for (const n of gb.task.perPlayer[h.id].notes) lib.submitNote(gb, h.id, n.pos, n.midi);
  const hv = lib.redactState(gb, h.id);
  check(!/botQueue|"lied"|botActAt/.test(JSON.stringify(hv)), 'bot plans never reach a client view');
  check(lib.submitAnswer(gb, { answer: gb.task.secret.title }).solved, 'host names the carol');

  // Reindeer: bots read their facts aloud; the mole bot may lie.
  lib.nextTask(gb); lib.beginTask(gb);
  const before = gb.chat.length;
  tick(120 * 1000);
  const botClues = gb.players.filter(p => p.bot).reduce((n, p) => n + gb.task.perPlayer[p.id].clues.length, 0);
  check(gb.chat.length - before === botClues, `bots read out all ${botClues} of their facts in two minutes`);
  const said = gb.chat.slice(before).map(c => c.text);
  const moleClues = gb.task.perPlayer[gb.mole].clues;
  const liesSaid = moleClues.filter(c => !said.some(s => s.endsWith(c.text))).length;
  check(liesSaid <= moleClues.length, `mole bot replaced ${liesSaid} of ${moleClues.length} facts with false ones`);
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
  check(lib.submitAnswer(gb, { choice: gb.task.pub.options.indexOf(gb.task.secret.prompt) }).solved, 'host picks the original scene');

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
