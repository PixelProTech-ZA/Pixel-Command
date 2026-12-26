# PIXEL COMMAND

Private Director Intelligence System for PixelProTech Solutions (Pty) Ltd.
Installable PWA + Cloudflare Worker + D1 database. All files sit flat in the repo root. No build step.

**Keep this repository private** (the starting company records are in `worker.js`).

## Deploy from a terminal
Test locally first. Run these from the project folder on a computer (Windows, macOS or Linux).
Wrangler, Cloudflare's tool, does not run natively in Termux.

```
git init && git add . && git commit -m "PIXEL COMMAND v1"
gh repo create pixel-command --private --source=. --push
npm install
npx wrangler login
npx wrangler d1 create pixel-command     # copy the ID into wrangler.toml
npx wrangler deploy
npx wrangler secret put SETUP_TOKEN      # long random text, 16+ characters
```
Open the address wrangler prints, create your login, turn on two-factor, then install from Chrome.

When ready for AI: `npx wrangler secret put GEMINI_API_KEY`
Optional: `NVIDIA_API_KEY`, `GEMINI_MODEL`, `NVIDIA_MODEL`, `AI_DAILY_LIMIT` (default 200).

GitHub Pages cannot run this app: it needs the Worker for sign-in and data.

## Test in a terminal (no API key, no Cloudflare)
Needs Node 24 (`node -v`). No packages to install.

**Linux Mint / Ubuntu** (the apt version of Node is too old):
```
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install 24
mkdir -p ~/pixel-command && cd ~/pixel-command
unzip -o ~/Downloads/pixel-command.zip
node local.mjs
```

```
node local.mjs
```
Open http://localhost:8787 and paste the setup token shown in the terminal. Stop with Ctrl+C.
Data is saved in `pixel-local.db` on this device. Delete that file to start again.
Test data does not move to Cloudflare. The 07:00 report does not run locally; use the Daily report button.

**Android (Termux):**
```
pkg update && pkg install nodejs unzip
termux-setup-storage
mkdir -p ~/pixel-command && cd ~/pixel-command
unzip -o ~/storage/downloads/pixel-command.zip
node local.mjs
```

**Automated tests** (two terminals):
```
DB_FILE=:memory: SETUP_TOKEN=test-setup-token-1234567890 node local.mjs
SETUP_TOKEN=test-setup-token-1234567890 node test.mjs
```

## Files
| File | Purpose |
|---|---|
| `worker.js` | API, sign-in, database, AI adapters, reports, 07:00 schedule |
| `schema.js` | Record fields, shared by server and app |
| `app.js`, `app.css`, `index.html` | The app |
| `sw.js`, `manifest.webmanifest`, `icon-*`, `screen-*` | PWA |
| `local.mjs`, `test.mjs` | Run and test on your own device |
| `_headers`, `.assetsignore`, `wrangler.toml` | Security headers and deployment |

## What works and what does not
| Area | State |
|---|---|
| Sign-in, MFA, sessions, audit log, rate limits | Working |
| 12 departments, records, decisions, projects, finance, CSV import | Working |
| Daily / weekly / monthly reports and archive | Working from your records |
| Chat | Demo mode until a key is set |
| Web research | Needs a Gemini key; on demand, you review before saving |
| Social platforms | **No API connections.** Manual snapshots only |
| Automatic monitoring of competitors, market, technology, social | **Not built** |
| Knowledge search | Keyword full-text (SQLite FTS5), not vector search |
| Document upload | PDF/Word/Excel readers load from cdnjs; no OCR |
| Backup | JSON download; there is no one-click restore |

The spec suggested FastAPI + PostgreSQL. This uses a Worker + D1 (SQLite) so there is no server to run.

## Privacy and limits
- Chat and research send matching company records to the AI provider. On Google's unpaid Gemini tier, content may be used to improve Google's products. Use a billed project before storing client or financial data, and keep client personal information to what you need (POPIA).
- The service worker caches only the app shell, never your data.
- Cloudflare's free plan has a tight CPU limit. If sign-in fails with error 1102, move the Worker to the paid plan.
- Forgot the password? In the D1 console run `DELETE FROM users; DELETE FROM sessions;` and set up again with `SETUP_TOKEN`.
