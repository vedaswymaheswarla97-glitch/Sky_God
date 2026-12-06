const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const v = require('../validate');
const { issue, clear, requireAuth, wrap } = require('../middleware');

const ROUNDS = 12;
const DUMMY = bcrypt.hashSync('not-a-real-password-1', ROUNDS); // equalises timing for unknown emails
const findByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
const insert = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');

router.post('/register', wrap(async (req, res) => {
  const errors = v.register(req.body || {});
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });
  const email = req.body.email.trim().toLowerCase();
  if (findByEmail.get(email)) return res.status(409).json({ error: 'An account with this email already exists.' });
  const hash = await bcrypt.hash(req.body.password, ROUNDS);
  const { lastInsertRowid } = insert.run(req.body.name.trim(), email, hash);
  issue(res, lastInsertRowid);
  res.status(201).json({ user: { id: Number(lastInsertRowid), name: req.body.name.trim(), email } });
}));

router.post('/login', wrap(async (req, res) => {
  const errors = v.login(req.body || {});
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });
  const user = findByEmail.get(req.body.email.trim().toLowerCase());
  const ok = await bcrypt.compare(req.body.password, user ? user.password_hash : DUMMY);
  if (!user || !ok) return res.status(401).json({ error: 'Invalid email or password.' }); // same message for both cases
  issue(res, user.id);
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
}));

router.post('/logout', (req, res) => { clear(res); res.json({ ok: true }); });
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

module.exports = router;
