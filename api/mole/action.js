// POST /api/mole/action — all game actions.
// Host-only: startGame, beginTasks, beginTask, answer, board, telephoneSkip, nextTask, closeVote
// Any player: submitNote, telephoneSubmit, vote
import {
  getGame, saveGame, tickGame, startGame, beginTasks, beginTask, submitNote, submitAnswer,
  updateBoard, telephoneSubmit, telephoneSkip, nextTask, castVote, closeVote
} from './_lib.js';

const HOST_ONLY = new Set(['startGame', 'beginTasks', 'beginTask', 'answer', 'board', 'telephoneSkip', 'nextTask', 'closeVote']);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { playerId, token, action, payload } = body;
    const code = (body.code || '').toString().trim().toUpperCase();
    if (!code || !playerId || !action) return res.status(400).json({ error: 'code, playerId, action required' });

    const game = await getGame(code);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    const player = game.players.find(x => x.id === playerId);
    if (!player) return res.status(403).json({ error: 'Not a player' });
    if (token && player.token !== token) return res.status(403).json({ error: 'Invalid token' });
    if (HOST_ONLY.has(action) && game.host !== playerId) throw new Error('Only the host can do that');

    // Apply clock expiries first so an action cannot land on a task that already timed out.
    tickGame(game);

    let result = { ok: true };
    switch (action) {
      case 'startGame': startGame(game); break;
      case 'beginTasks': beginTasks(game); break;
      case 'beginTask': beginTask(game); break;
      case 'submitNote': result = submitNote(game, playerId, Number(payload && payload.pos), payload && payload.midi); break;
      case 'answer': result = submitAnswer(game, payload || {}); break;
      case 'board': result = updateBoard(game, payload && payload.board); break;
      case 'telephoneSubmit': result = telephoneSubmit(game, playerId, payload || {}); break;
      case 'telephoneSkip': result = telephoneSkip(game); break;
      case 'nextTask': nextTask(game); break;
      case 'vote': result = castVote(game, playerId, payload && payload.targetId); break;
      case 'closeVote': result = closeVote(game); break;
      default: throw new Error('Unknown action: ' + action);
    }

    await saveGame(game);
    res.json(result);
  } catch (e) {
    console.error('mole/action error:', e);
    res.status(400).json({ error: e.message });
  }
}
