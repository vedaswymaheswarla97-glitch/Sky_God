// Authentication helpers: JWT stored in an httpOnly cookie.
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('./db');

const isProd = process.env.NODE_ENV === 'production';
let SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  if (isProd) { console.error('JWT_SECRET must be set in production.'); process.exit(1); }
  SECRET = crypto.randomBytes(32).toString('hex'); // dev only: sessions reset on restart
  console.warn('JWT_SECRET not set - using a temporary secret (development only).');
}

const COOKIE = 'sg_token';
const MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days
const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: MAX_AGE };

exports.issue = (res, userId) =>
  res.cookie(COOKIE, jwt.sign({ sub: userId }, SECRET, { expiresIn: '7d' }), cookieOpts);
exports.clear = res => res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: isProd });

const getUser = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
function load(req) {
  try {
    const { sub } = jwt.verify(req.cookies[COOKIE] || '', SECRET);
    return getUser.get(sub) || null;
  } catch { return null; }
}
exports.requireAuth = (req, res, next) => {
  const u = load(req);
  if (!u) return res.status(401).json({ error: 'Authentication required.' });
  req.user = u; next();
};
exports.optionalAuth = (req, res, next) => { req.user = load(req); next(); };
// Wrap async handlers so rejected promises reach the error handler (Express 4)
exports.wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
