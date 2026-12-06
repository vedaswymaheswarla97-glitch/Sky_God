// SKYGOD server: serves the unchanged frontend files and a JSON API (auth, saved cities, feedback).
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const path = require('path');

const isProd = process.env.NODE_ENV === 'production';
const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy; needed for correct client IPs

// Security headers. CSP allows only what the frontend actually uses.
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      scriptSrc: ["'self'", 'https://cdnjs.cloudflare.com'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", 'https://geocoding-api.open-meteo.com', 'https://api.open-meteo.com', 'https://archive-api.open-meteo.com'],
      upgradeInsecureRequests: isProd ? [] : null
    }
  }
}));
// Only needed when the frontend runs on another origin (e.g. VS Code Live Server)
if (process.env.CORS_ORIGIN) app.use(cors({ origin: process.env.CORS_ORIGIN.split(','), credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

const limiter = (windowMs, limit) => rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests, please try again later.' } });
app.use('/api', limiter(15 * 60 * 1000, 300));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/auth', limiter(15 * 60 * 1000, 30), require('./routes/auth'));
app.use('/api/locations', require('./routes/locations'));
app.use('/api/feedback', limiter(60 * 60 * 1000, 10), require('./routes/feedback'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Serve ONLY the three frontend files (never the project folder, so server code and the database stay private)
const root = path.join(__dirname, '..');
app.get('/', (req, res) => res.sendFile(path.join(root, 'index.html')));
['index.html', 'style.css', 'app.js'].forEach(f => app.get('/' + f, (req, res) => res.sendFile(path.join(root, f))));

// Error handler: JSON errors, no stack traces to the client
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large.' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('SKYGOD running on http://localhost:' + port));
}
module.exports = app;
