// End-to-end smoke test: starts the app on a random port with an in-memory database.
process.env.DB_PATH = ':memory:';
const app = require('../server/index');
const server = app.listen(0);
const base = 'http://127.0.0.1:' + server.address().port;
let cookie = '', failed = 0;

async function call(method, url, body) {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { s: r.status, j: json, text };
}
function check(name, cond) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + name); if (!cond) failed++; }

(async () => {
  let r = await call('GET', '/api/health'); check('health endpoint', r.s === 200 && r.j.status === 'ok');
  r = await call('GET', '/'); check('frontend index.html served', r.s === 200 && r.text.includes('SKYGOD'));
  r = await call('GET', '/app.js'); check('frontend app.js served', r.s === 200);
  r = await call('GET', '/server/index.js'); check('server source NOT exposed', r.s === 404);
  r = await call('GET', '/package.json'); check('package.json NOT exposed', r.s === 404);
  r = await call('GET', '/api/auth/me'); check('me requires login (401)', r.s === 401);
  r = await call('POST', '/api/auth/register', { name: 'A', email: 'bad', password: 'short' }); check('register validation (400)', r.s === 400 && r.j.errors.email && r.j.errors.password);
  r = await call('POST', '/api/auth/register', { name: 'Test User', email: 'Test@Example.com', password: 'Passw0rd123' }); check('register (201) + cookie', r.s === 201 && cookie.startsWith('sg_token='));
  r = await call('POST', '/api/auth/register', { name: 'Test User', email: 'test@example.com', password: 'Passw0rd123' }); check('duplicate email (409)', r.s === 409);
  r = await call('GET', '/api/auth/me'); check('me returns user', r.s === 200 && r.j.user.email === 'test@example.com');
  r = await call('POST', '/api/locations', { name: 'Mumbai', country: 'India', latitude: 19.07, longitude: 72.88 }); const id = r.j && r.j.location && r.j.location.id; check('add location (201)', r.s === 201 && id);
  r = await call('POST', '/api/locations', { name: 'Mumbai', country: 'India', latitude: 19.07, longitude: 72.88 }); check('duplicate location (409)', r.s === 409);
  r = await call('POST', '/api/locations', { name: '', latitude: 999, longitude: 0 }); check('location validation (400)', r.s === 400);
  r = await call('GET', '/api/locations'); check('list locations', r.s === 200 && r.j.locations.length === 1);
  r = await call('POST', '/api/feedback', { name: 'Test User', email: 'test@example.com', message: 'Great project!' }); check('feedback (201)', r.s === 201);
  r = await call('POST', '/api/feedback', { name: 'T', email: 'x', message: '' }); check('feedback validation (400)', r.s === 400);
  r = await call('DELETE', '/api/locations/' + id); check('delete location', r.s === 200);
  r = await call('POST', '/api/auth/logout'); cookie = ''; check('logout', r.s === 200);
  r = await call('GET', '/api/locations'); check('locations need login after logout (401)', r.s === 401);
  r = await call('POST', '/api/auth/login', { email: 'test@example.com', password: 'wrong-pass1' }); check('wrong password (401)', r.s === 401);
  r = await call('POST', '/api/auth/login', { email: 'nobody@example.com', password: 'whatever12' }); check('unknown email (401, same message)', r.s === 401 && r.j.error === 'Invalid email or password.');
  r = await call('POST', '/api/auth/login', { email: 'test@example.com', password: 'Passw0rd123' }); check('login (200)', r.s === 200);
  const raw = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad json' }); check('malformed JSON (400)', raw.status === 400);
  console.log(failed ? '\n' + failed + ' test(s) FAILED' : '\nAll tests passed');
  server.close(); process.exit(failed ? 1 : 0);
})();
