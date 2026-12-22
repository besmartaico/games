// POST or GET /api/mole/state — polling endpoint, returns the per-viewer redacted state.
// playerId "tv" (no token) gets the public shared-screen view.
import { getGame, saveGame, tickGame, redactState } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'POST or GET only' });
  try {
    let params = req.method === 'POST' ? req.body : req.query;
    if (typeof params === 'string') params = JSON.parse(params);
    params = params || {};
    const code = (params.code || '').toString().trim().toUpperCase();
    const playerId = (params.playerId || '').toString();
    if (!code || !playerId) return res.status(400).json({ error: 'code and playerId required' });

    const game = await getGame(code);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    if (playerId !== 'tv') {
      const p = game.players.find(x => x.id === playerId);
      if (!p) return res.status(403).json({ error: 'Not a player' });
      if (params.token && p.token !== params.token) return res.status(403).json({ error: 'Invalid token' });
    }

    if (tickGame(game)) await saveGame(game);

    res.setHeader('Cache-Control', 'no-store');
    res.json(redactState(game, playerId === 'tv' ? null : playerId));
  } catch (e) {
    console.error('mole/state error:', e);
    res.status(500).json({ error: e.message });
  }
}
