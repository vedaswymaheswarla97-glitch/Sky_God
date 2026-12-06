// Contact / feedback form submissions (stored in the database).
const router = require('express').Router();
const db = require('../db');
const v = require('../validate');
const { optionalAuth } = require('../middleware');

const insert = db.prepare('INSERT INTO feedback (user_id, name, email, message) VALUES (?, ?, ?, ?)');

router.post('/', optionalAuth, (req, res) => {
  const b = req.body || {};
  const errors = v.feedback(b);
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed.', errors });
  insert.run(req.user ? req.user.id : null, b.name.trim(), b.email.trim().toLowerCase(), b.message.trim());
  res.status(201).json({ ok: true });
});

module.exports = router;
