// Run PIXEL COMMAND on this device only:  node local.mjs
// No Cloudflare account, no API key, no npm install. Needs Node 24.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import worker from './worker.js';

const dir = new URL('.', import.meta.url);
const file = n => new URL(n, dir);
const PORT = Number(process.env.PORT) || 8787;

// Optional settings file, same format as wrangler's: KEY=value
if (existsSync(file('.dev.vars'))) for (const line of readFileSync(file('.dev.vars'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/);
  if (m) process.env[m[1]] ||= m[2];
}

// The small part of Cloudflare D1 that worker.js uses, on a local SQLite file.
const db = new DatabaseSync(process.env.DB_FILE || fileURLToPath(file('pixel-local.db')));
try { db.exec('CREATE VIRTUAL TABLE temp.probe USING fts5(a)'); }
catch { console.error(`This Node (${process.version}) cannot run the search. Install Node 24:  nvm install 24`); process.exit(1); }
const prepare = sql => {
  const make = p => {
    const st = () => db.prepare(sql);
    // Numbered parameters (?1, ?2) are passed by name in node:sqlite.
    const args = /\?\d/.test(sql) ? [Object.fromEntries(p.map((v, i) => [`?${i + 1}`, v]))] : p;
    return {
      bind: (...v) => make(v),
      all: async () => ({ results: st().all(...args) }),
      first: async () => st().get(...args) ?? null,
      run: async () => st().run(...args)
    };
  };
  return make([]);
};
const DB = { prepare, batch: async list => { const out = []; for (const s of list) out.push(await s.run()); return out; } };

const setupToken = process.env.SETUP_TOKEN || randomBytes(12).toString('hex');
const env = { ...process.env, DB, SETUP_TOKEN: setupToken };

const hidden = new Set([...readFileSync(file('.assetsignore'), 'utf8').split(/\r?\n/), '_headers']);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const security = Object.fromEntries(readFileSync(file('_headers'), 'utf8').split('\n/sw.js')[0].split(/\r?\n/).slice(1)
  .filter(l => l.includes(':')).map(l => [l.slice(0, l.indexOf(':')).trim().toLowerCase(), l.slice(l.indexOf(':') + 1).trim()]));
delete security['strict-transport-security'];
env.ASSETS = {
  async fetch(req) {
    const name = new URL(req.url).pathname.slice(1) || 'index.html';
    const type = TYPES[name.split('.').pop()];
    if (!type || name.includes('/') || name.startsWith('.') || hidden.has(name) || !existsSync(file(name)) || !statSync(file(name)).isFile()) return new Response('Not found', { status: 404 });
    return new Response(readFileSync(file(name)), { headers: { ...security, 'content-type': type, 'cache-control': 'no-cache' } });
  }
};

http.createServer(async (req, res) => {
  try {
    // Only answer to local addresses, so a web page elsewhere cannot reach this through DNS tricks.
    const host = req.headers.host || '';
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) { res.writeHead(403).end('Local use only'); return; }
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 2e6) { res.writeHead(413).end(); return; } chunks.push(c); }
    const headers = new Headers(Object.entries(req.headers).filter(([k]) => k !== 'cf-connecting-ip'));
    const request = new Request(`http://${host}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
    const out = await worker.fetch(request, env, { waitUntil: p => p.catch(e => console.error(e.message)) });
    res.writeHead(out.status, Object.fromEntries(out.headers));
    out.body ? Readable.fromWeb(out.body).on('error', () => res.destroy()).pipe(res) : res.end();
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`\nPIXEL COMMAND is running: http://localhost:${PORT}`);
  console.log(env.GEMINI_API_KEY || env.NVIDIA_API_KEY ? 'AI key found.' : 'Demo mode (no API key).');
  if (!process.env.SETUP_TOKEN) console.log(`Setup token (first sign in only): ${setupToken}`);
  console.log('Press Ctrl+C to stop.\n');
});
