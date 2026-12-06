// Saved cities for the logged-in user (replaces browser-only LocalStorage when connected).
const router = require('express').Router();
const db = require('../db');
const v = require('../validate');
const { requireAuth } = require('../middleware');

const MAX_PER_USER = 20;
const list = db.prepare('SELECT id, name, country, latitude, longitude, created_at FROM locations WHERE user_id = ? ORDER BY created_at, id');
const count = db.prepare('SELECT COUNT(*) AS n FROM locations WHERE user_id = ?');
const insert = db.prepare('INSERT INTO locations (user_id, name, country, latitude, longitude) VALUES (?, ?, ?, ?, ?)');
const remove = db.prepare('DELETE FROM locations WHERE id = ? AND user_id = ?');

router.use(requireAuth);

router.get('/', (req, res) => res.json({ locations: list.all(req.user.id) }));

router.post('/', (req, res) => {
  const b = req.body || {};
  const errors = v.location(b);
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });
  if (count.get(req.user.id).n >= MAX_PER_USER) return res.status(400).json({ error: 'You can save up to ' + MAX_PER_USER + ' cities.' });
  try {
    const r = insert.run(req.user.id, b.name.trim(), b.country ? b.country.trim() : null, b.latitude, b.longitude);
    res.status(201).json({ location: { id: Number(r.lastInsertRowid), name: b.name.trim(), country: b.country || null, latitude: b.latitude, longitude: b.longitude } });
  } catch (e) {
    if (String(e.code).startsWith('SQLITE_CONSTRAINT')) return res.status(409).json({ error: 'This city is already saved.' });
    throw e;
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id.' });
  // user_id in the WHERE clause stops users deleting each other's rows
  if (remove.run(id, req.user.id).changes === 0) return res.status(404).json({ error: 'Location not found.' });
  res.json({ ok: true });
});

module.exports = router;
