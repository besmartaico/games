// POST /api/mole/create — host creates a new room
import { newGame, newPlayerId, newToken, saveGame } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const name = (body.name || '').toString().trim().substring(0, 20);
    if (!name) return res.status(400).json({ error: 'Name required' });
    const host = { id: newPlayerId(), token: newToken(), name, joined: Date.now() };
    const game = newGame(host);
    await saveGame(game);
    res.json({ code: game.code, playerId: host.id, token: host.token });
  } catch (e) {
    console.error('mole/create error:', e);
    res.status(500).json({ error: e.message });
  }
}
