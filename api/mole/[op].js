// /api/mole/[op] — the one Vercel function for The Christmas Mole.
// op is one of: create, join, state, action, keepalive (see _handlers.js).
import * as handlers from './_handlers.js';

const STATUS = { create: 500, join: 400, state: 500, action: 400, keepalive: 500 };

export default async function handler(req, res) {
  const op = (req.query && req.query.op || '').toString();
  const fn = handlers[op];
  if (!fn) return res.status(404).json({ error: 'Unknown endpoint' });
  try {
    await fn(req, res);
  } catch (e) {
    console.error(`mole/${op} error:`, e);
    res.status(STATUS[op] || 500).json({ error: e.message, ok: false });
  }
}
