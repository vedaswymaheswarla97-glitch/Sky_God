# SKYGOD – Smart Weather Monitoring System
*See Beyond the Sky.*

B.Tech Software Engineering project.
**Frontend:** HTML5, CSS3, vanilla JavaScript (`index.html`, `style.css`, `app.js`).
**Backend:** Node.js, Express, SQLite (`server/`).

## Project structure
```
skygod/
├── index.html  style.css  app.js     Frontend (unchanged)
├── server/
│   ├── index.js                      Express app: security headers, rate limits, static files, API
│   ├── db.js                         SQLite schema (users, locations, feedback)
│   ├── middleware.js                 JWT cookie auth helpers
│   ├── validate.js                   Input validation
│   └── routes/ auth.js  locations.js  feedback.js
├── test/smoke.js                     End-to-end API test (npm test)
├── package.json  render.yaml  .env.example  .gitignore
```

## Run locally
1. Install **Node.js 22** (the project is pinned to 22.x).
2. In the project folder: `npm install`
3. (Optional) copy `.env.example` to `.env` and set values, or just run with the defaults.
4. `npm start` and open **http://localhost:3000**
5. `npm test` runs the automated API tests.

The server serves the frontend and the API from the same address, so no extra setup is needed.

> **Important:** the frontend (`app.js`) has not been changed, so its Login, Saved Cities and Feedback screens still use their built-in demo/LocalStorage behaviour and do **not** call this API yet. The API is complete, tested and live; connecting the screens is a small follow-up change in `app.js`.

## API documentation
Base URL: `/api`. Requests and responses are JSON. Login uses an **httpOnly cookie** (`sg_token`, 7 days).
Errors look like `{ "error": "message", "errors": { "field": "message" } }`.

| Method | Endpoint | Auth | Body | Success |
|---|---|---|---|---|
| GET | `/api/health` | no | – | 200 `{status:"ok"}` |
| POST | `/api/auth/register` | no | `name, email, password` | 201 `{user}` + cookie |
| POST | `/api/auth/login` | no | `email, password` | 200 `{user}` + cookie |
| POST | `/api/auth/logout` | no | – | 200 `{ok:true}` |
| GET | `/api/auth/me` | yes | – | 200 `{user}` |
| GET | `/api/locations` | yes | – | 200 `{locations:[…]}` |
| POST | `/api/locations` | yes | `name, country?, latitude, longitude` | 201 `{location}` |
| DELETE | `/api/locations/:id` | yes | – | 200 `{ok:true}` |
| POST | `/api/feedback` | optional | `name, email, message` | 201 `{ok:true}` |

Common errors: 400 validation, 401 not logged in / wrong credentials, 404 not found, 409 duplicate (email or city), 429 rate limited.

Quick try with curl (`-c`/`-b` keep the cookie):
```bash
curl -c jar.txt -H "Content-Type: application/json" -d '{"name":"Test User","email":"test@example.com","password":"Passw0rd123"}' http://localhost:3000/api/auth/register
curl -b jar.txt http://localhost:3000/api/auth/me
curl -b jar.txt -H "Content-Type: application/json" -d '{"name":"Mumbai","country":"India","latitude":19.07,"longitude":72.88}' http://localhost:3000/api/locations
curl -b jar.txt http://localhost:3000/api/locations
```

## Security measures
- Passwords hashed with **bcrypt** (cost 12); never stored or returned in plain text.
- Sessions via **JWT in an httpOnly, SameSite=Lax cookie** (`Secure` in production), so JavaScript cannot read the token.
- Same error for unknown email and wrong password; timing equalised.
- **Parameterised SQL** only (no SQL injection); server-side validation of every input.
- `helmet` security headers with a Content-Security-Policy; request size limit; **rate limiting** (stricter on login/register/feedback).
- Only `index.html`, `style.css` and `app.js` are public; server code and the database are not served.
- Users can only read and delete their own saved cities.

## Deploy to Render
1. Push this folder to a GitHub repository (the folder containing `package.json` must be the repository root).
2. On https://render.com choose **New + → Web Service** and connect the repository.
3. Settings: **Runtime** Node · **Build Command** `npm install` · **Start Command** `npm start` · **Instance Type** Free.
4. Under **Environment**, add:
   - `NODE_ENV` = `production`
   - `NODE_VERSION` = `22`
   - `JWT_SECRET` = a long random string (generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
5. Set **Health Check Path** to `/api/health`, then click **Create Web Service**.
6. When the deploy finishes, open `https://<your-service-name>.onrender.com`.

Alternative: **New + → Blueprint** and select the repo; Render reads `render.yaml` and creates the service for you.

### Free-tier limits (check Render's current pricing page)
- Free services sleep after a period without traffic; the first request afterwards can take about a minute.
- The free filesystem is **temporary**: the SQLite file is wiped on every redeploy or restart, so **registered users, saved cities and feedback are lost**. This is fine for a demo, not for real data.
- To keep data, use a paid instance with a **Persistent Disk** (mount path e.g. `/var/data`, then set `DB_PATH=/var/data/skygod.db`), or move to a hosted database.

## Known limitations
- The frontend does not call the API yet (see note above).
- Map page is a placeholder; Analytics uses forecast data only (no archive history yet).
- Alerts are demo rules, **not official government warnings**.
- No email verification or password reset.
