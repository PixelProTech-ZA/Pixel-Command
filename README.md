# PIXEL COMMAND

Private Director Intelligence System for PixelProTech Solutions (Pty) Ltd.
Installable PWA + Cloudflare Worker + D1 database. All files sit flat in the repo root. No build step.

**Keep this repository private** (the starting company records are in `worker.js`).

## Deploy (works from a phone browser)

1. **Repo:** create a private GitHub repo and upload every file, including `.assetsignore`, `.gitignore` and `_headers`. `.assetsignore` stops your server code being published, so check it is there.
2. **Database:** Cloudflare dashboard → Storage & Databases → D1 → Create database `pixel-command`. Copy its ID into `database_id` in `wrangler.toml` and commit.
3. **Worker:** Workers & Pages → Create → Import a repository → pick the repo → Deploy. Then open the Worker → Settings → Variables and Secrets → add a **Secret** `SETUP_TOKEN` (a long random text, 16+ characters).
4. **AI (when ready):** add the Secret `GEMINI_API_KEY`. Optional: `NVIDIA_API_KEY`, `GEMINI_MODEL`, `NVIDIA_MODEL`, `AI_DAILY_LIMIT` (default 200). The app leaves demo mode by itself.
5. **First sign in:** open the `workers.dev` address, enter the setup token, your email and a new password. Then turn on two-factor in System Settings.
6. **Install on Android:** Chrome → menu → Add to Home screen / Install app.
7. **Domain (optional):** Worker → Settings → Domains → add e.g. `command.pixelprotechsolutions.co.za` (the domain must be on Cloudflare).

GitHub Pages cannot run this app: it needs the Worker for sign-in and data.

## Local run and test
```
npm install
echo "SETUP_TOKEN=test-setup-token-1234567890" > .dev.vars
npm run dev
SETUP_TOKEN=test-setup-token-1234567890 node test.mjs   # use a fresh local database
```

## Files
| File | Purpose |
|---|---|
| `worker.js` | API, sign-in, database, AI adapters, reports, 07:00 schedule |
| `schema.js` | Record fields, shared by server and app |
| `app.js`, `app.css`, `index.html` | The app |
| `sw.js`, `manifest.webmanifest`, `icon-*`, `screen-*` | PWA |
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
