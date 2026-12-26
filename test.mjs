// Acceptance tests. Use a throwaway database:
//   DB_FILE=:memory: SETUP_TOKEN=test-setup-token-1234567890 node local.mjs
//   SETUP_TOKEN=test-setup-token-1234567890 node test.mjs
const B = process.env.BASE || 'http://127.0.0.1:8787';
let jar = '', pass = 0, fail = 0;
const req = async (path, method = 'GET', body, headers = {}) => {
  const r = await fetch(B + path, { method, headers: { cookie: jar, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) });
  if (r.headers.get('set-cookie')) jar = r.headers.get('set-cookie').split(';')[0];
  return { status: r.status, text: await r.text(), headers: r.headers, get json() { return JSON.parse(this.text); } };
};
const ok = (name, cond) => { cond ? pass++ : fail++; console.log(cond ? 'PASS' : 'FAIL', name); };
const creds = { email: 'director@example.com', password: 'correct-horse-battery-9' };

for (const f of ['/worker.js', '/wrangler.toml', '/.dev.vars', '/README.md', '/test.mjs', '/package.json', '/local.mjs', '/pixel-local.db']) ok('not public: ' + f, (await req(f)).status === 404);
ok('no access without login', (await req('/api/records/project')).status === 401 && (await req('/api/export')).status === 401);
ok('setup rejects wrong token', (await req('/api/setup', 'POST', { ...creds, token: 'nope' })).status === 403);
ok('setup works', (await req('/api/setup', 'POST', { ...creds, token: process.env.SETUP_TOKEN })).status === 200);
ok('no second account', (await req('/api/setup', 'POST', { ...creds, token: process.env.SETUP_TOKEN })).status === 403);
ok('cross-site write refused', (await req('/api/records/project', 'POST', { title: 'x' }, { origin: 'https://evil.example' })).status === 403);
ok('seeded projects', (await req('/api/records/project')).json.length === 4);
const made = await req('/api/records/project', 'POST', { title: 'Test project', status: 'Planned', deadline: '2026-12-28' });
ok('project created', made.status === 200);
ok('project updated', (await req('/api/records/project/' + made.json.id, 'PUT', { title: 'Test project', status: 'Active', problems: 'Waiting on parts' })).status === 200);
ok('history kept', (await req('/api/records/project/' + made.json.id)).json.length === 1);
ok('claim needs a source', (await req('/api/records/claim', 'POST', { title: 'a', competitor: 'b' })).status === 400);
ok('decision saved', (await req('/api/records/decision', 'POST', { title: 'Focus on schools', date: '2026-12-26', final: 'Yes' })).status === 200);
ok('decision found', (await req('/api/search?q=schools')).json.some(r => r.kind === 'decision'));
ok('knowledge found', (await req('/api/search?q=coverage+Midrand')).json.length > 0);
const chat = await req('/api/chat', 'POST', { message: 'Show me everything about Pixel Office' });
ok('chat labelled demo', chat.text.includes('DEMO MODE') && chat.text.includes('Pixel Office'));
const id = JSON.parse(chat.text.split('\n')[0].slice(6)).chatId;
await new Promise(r => setTimeout(r, 500));
ok('chat persists', (await req('/api/chats/' + id)).json.length === 2);
ok('chat searchable', (await req('/api/chats?q=Pixel+Office')).json.length === 1);
const idea = await req('/api/records/idea', 'POST', { title: 'School lab checker', problem: 'Labs fail unnoticed', status: 'Approved' });
ok('chat offers project from idea', (await req('/api/chat', 'POST', { message: 'Create a new project from this approved idea' })).text.includes('promote'));
ok('idea promoted', (await req('/api/promote', 'POST', { id: idea.json.id })).status === 200);
const rep = await req('/api/reports', 'POST', { type: 'daily' });
ok('report states missing data', rep.text.includes('NOT CONNECTED — DATA UNAVAILABLE') && rep.text.includes('Missing information'));
ok('monthly report', (await req('/api/reports', 'POST', { type: 'monthly' })).text.includes('no data'));
ok('research refused without key', (await req('/api/research', 'POST', { kind: 'tech' })).status === 400);
const set = await req('/api/settings', 'PUT', { provider: 'nvidia' });
ok('provider switch', set.json.provider === 'nvidia' && set.json.live === false);
await req('/api/settings', 'PUT', { provider: 'gemini' });
ok('export has no password data', !/"hash"|"salt"|"totp"/.test((await req('/api/export')).text));

// MFA round trip
const { createHmac } = await import('node:crypto');
const totp = (secret, step) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; const bits = [...secret].map(c => A.indexOf(c).toString(2).padStart(5, '0')).join(''); const msg = Buffer.alloc(8); msg.writeUInt32BE(step, 4); const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)))).update(msg).digest(); return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0'); };
const mfa = (await req('/api/mfa/start', 'POST', {})).json;
ok('mfa on', (await req('/api/mfa/confirm', 'POST', { code: totp(mfa.secret, Math.floor(Date.now() / 30000) - 1) })).status === 200);
await req('/api/logout', 'POST', {});
ok('logged out', (await req('/api/records/project')).status === 401);
ok('password alone refused with mfa', (await req('/api/login', 'POST', creds)).status === 401);
ok('password + code accepted', (await req('/api/login', 'POST', { ...creds, code: totp(mfa.secret, Math.floor(Date.now() / 30000)) })).status === 200);
ok('mfa off', (await req('/api/mfa/disable', 'POST', { code: totp(mfa.secret, Math.floor(Date.now() / 30000) + 1) })).status === 200);
let last; for (let i = 0; i < 8; i++) last = await req('/api/login', 'POST', { ...creds, password: 'wrong' });
ok('login rate limited', last.status === 429);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
