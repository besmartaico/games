// POST /api/mole/join — player joins a room by code
import { getGame, saveGame, addPlayer } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const code = (body.code || '').toString().trim().toUpperCase();
    const name = (body.name || '').toString();
    if (!code || !name.trim()) return res.status(400).json({ error: 'Code and name required' });
    const game = await getGame(code);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    const player = addPlayer(game, name);
    await saveGame(game);
    res.json({ code: game.code, playerId: player.id, token: player.token });
  } catch (e) {
    console.error('mole/join error:', e);
    res.status(400).json({ error: e.message });
  }
}
