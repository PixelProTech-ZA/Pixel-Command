import { KINDS, PLATFORMS, STATUSES } from './schema.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
const money = n => 'R' + Number(n || 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let installEvent, cfg = {}, chatId = null;

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3500); }
async function api(path, method = 'GET', body) {
  const res = await fetch('/api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) }).catch(() => { throw new Error('You are offline. Private data is not stored on this device.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { if (res.status === 401 && !['login', 'setup'].includes(path)) boot(); throw new Error(data.error || `Server error (${res.status}). Is the Worker deployed?`); }
  return data;
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

/* Small, safe markdown: everything is escaped first. */
function md(src) {
  const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\[(CERTAIN|LIKELY|UNCONFIRMED|STRATEGIC RECOMMENDATION|HIGH RISK)\]/g, (m, l) => `<span class="tag ${l === 'CERTAIN' ? 'good' : l === 'LIKELY' ? 'hi' : 'warn'}">${l}</span>`);
  const lines = esc(src).split('\n'), out = [];
  let list = '';
  const close = () => { if (list) out.push(`</${list}>`); list = ''; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m;
    if (l.startsWith('|')) {
      close(); const rows = [];
      while (lines[i]?.startsWith('|')) rows.push(lines[i++]); i--;
      const cells = r => r.split('|').slice(1, -1).map(c => inline(c.trim()));
      out.push('<div class="scroll"><table>' + rows.filter(r => !/^\|[\s:|-]+\|$/.test(r)).map((r, n) => `<tr>${cells(r).map(c => n ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('') + '</table></div>');
    } else if ((m = l.match(/^(#{1,4})\s+(.*)/))) { close(); const h = Math.min(m[1].length, 3); out.push(`<h${h}>${inline(m[2])}</h${h}>`); }
    else if ((m = l.match(/^\s*(?:([-*])|\d+\.)\s+(.*)/))) { const want = m[1] ? 'ul' : 'ol'; if (list !== want) { close(); out.push(`<${want}>`); list = want; } out.push(`<li>${inline(m[2])}</li>`); }
    else { close(); if (l.trim()) out.push(`<p>${inline(l)}</p>`); }
  }
  close();
  return out.join('');
}

const I = {
  chat: 'M4 5h16v11H9l-5 4z', daily: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', social: 'M6 12a3 3 0 1 0 0 .1M17 6a2.5 2.5 0 1 0 0 .1M17 18a2.5 2.5 0 1 0 0 .1M8.7 10.7l6-3.4M8.7 13.3l6 3.4',
  competitors: 'M12 3a9 9 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0M12 12h.1', market: 'M4 19h16M6 16l4-5 3 3 5-7', tech: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  ideas: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 11c.5.5.5 1 .5 1h6s0-.5.5-1A6 6 0 0 0 12 3z', projects: 'M3 6h7l2 2h9v11H3z', finance: 'M3 7h18v11H3zM3 11h18M7 15h4',
  decisions: 'M5 4h14v16H5zM8.5 12l2.5 2.5 4.5-5', knowledge: 'M5 4h13v16H7a2 2 0 0 1-2-2zM5 17h13', settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4', menu: 'M4 7h16M4 12h16M4 17h16', send: 'M4 12l16-8-6 16-3-6z'
};
const icon = k => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const NAV = [['chat', 'Director Chat'], ['daily', 'Daily Intelligence'], ['social', 'Social Intelligence'], ['competitors', 'Competitor Intelligence'], ['market', 'Market Intelligence'], ['tech', 'Technology Radar'], ['ideas', 'Innovation Factory'], ['projects', 'Project Operations'], ['finance', 'Financial Intelligence'], ['decisions', 'Decision Archive'], ['knowledge', 'Company Knowledge'], ['settings', 'System Settings']];
const BOTTOM = [['chat', 'Chat'], ['daily', 'Daily'], ['projects', 'Projects'], ['ideas', 'Ideas']];

/* ---------- sign in ---------- */
async function boot() {
  let state;
  try { state = await api('state'); }
  catch (e) { $('#root').innerHTML = `<div class="gate"><form><img src="logo.svg" alt="" width="96" height="96"><h1>PIXEL COMMAND</h1><p class="error">${esc(e.message)}</p><button class="btn primary">Try again</button></form></div>`; return; }
  if (state.auth) return shell();
  const setup = state.setup;
  $('#root').innerHTML = `<div class="gate"><form>
    <img src="logo.svg" alt="PixelProTech Solutions" width="112" height="112">
    <h1>PIXEL COMMAND</h1><span class="label">Director only</span>
    ${setup ? '<label><span>Setup token</span><input name="token" type="password" required autocomplete="off"></label>' : ''}
    <label><span>Email</span><input name="email" type="email" required autocomplete="username"></label>
    <label><span>${setup ? 'New password (12+ characters)' : 'Password'}</span><input name="password" type="password" required ${setup ? 'minlength="12"' : ''} autocomplete="${setup ? 'new' : 'current'}-password"></label>
    ${setup ? '' : '<label><span>Authenticator code (if MFA is on)</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>'}
    <p class="error" role="alert"></p>
    <button class="btn primary">${setup ? 'Create director account' : 'Sign in'}</button></form></div>`;
  $('form').onsubmit = async e => {
    e.preventDefault(); const b = $('form .btn'); b.disabled = true;
    try { await api(setup ? 'setup' : 'login', 'POST', Object.fromEntries(new FormData(e.target))); shell(); }
    catch (x) { $('.error').textContent = x.message; b.disabled = false; }
  };
}

const shell = guard(async () => {
  cfg = await api('settings');
  $('#root').innerHTML = `<div class="shell">
    <nav class="side" aria-label="Departments"><div class="brand"><img src="logo.svg" alt="" width="44" height="44"><div><b>PIXEL COMMAND</b><small>PIXELPROTECH</small></div></div>
      ${NAV.map(([k, l]) => `<a href="#${k}" data-k="${k}">${icon(k)}${l}</a>`).join('')}</nav>
    <div class="scrim"></div>
    <header class="top"><button class="iconbtn" id="menu" aria-label="Open menu">${icon('menu')}</button><h1 id="title"></h1><span class="chip" id="mode"></span></header>
    <main id="view" tabindex="-1"></main>
    <nav class="bottom" aria-label="Main">${BOTTOM.map(([k, l]) => `<a href="#${k}" data-k="${k}"><span class="pill">${icon(k)}</span>${l}</a>`).join('')}<button id="more"><span class="pill">${icon('menu')}</span>More</button></nav></div>`;
  $('#menu').onclick = $('#more').onclick = () => $('.shell').classList.add('open');
  $('.scrim').onclick = () => $('.shell').classList.remove('open');
  $('.side').onclick = e => { if (e.target.closest('a')) $('.shell').classList.remove('open'); };
  chip(); route();
});
function chip() {
  const c = $('#mode'); if (!c) return;
  c.className = 'chip ' + (!navigator.onLine ? 'off' : cfg.live ? 'live' : 'demo');
  c.textContent = !navigator.onLine ? 'OFFLINE' : cfg.live ? cfg.provider.toUpperCase() + ' LIVE' : 'DEMO MODE';
}

const route = guard(async () => {
  const view = $('#view'); if (!view) return;
  const k = NAV.some(n => n[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'chat';
  $$('dialog').forEach(d => d.remove());
  $('#title').textContent = NAV.find(n => n[0] === k)[1];
  $$('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === k));
  const el = document.createElement('div');
  el.className = k === 'chat' ? 'chatwrap' : 'wrap';
  view.replaceChildren(el);
  await VIEWS[k](el);
});

/* ---------- dialogs and record forms ---------- */
function dialog(html, foot = '') {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><div class="body">${html}</div><div class="foot">${foot}<button class="btn" value="x" formnovalidate>Close</button></div></form>`;
  document.body.append(d);
  d.onclose = () => d.remove();
  d.showModal();
  return d;
}
function field(f, v) {
  const attr = `name="${f.k}" ${f.req ? 'required' : ''}`;
  const input = f.type === 'area' ? `<textarea ${attr} rows="${f.rows || 3}">${esc(v)}</textarea>`
    : f.type === 'select' ? `<select ${attr}>${f.opts.map(o => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(o || '—')}</option>`).join('')}</select>`
      : `<input ${attr} type="${f.type}" ${f.type === 'number' ? 'step="any"' : ''} value="${esc(v)}">`;
  return `<label><span>${esc(f.l)}${f.req ? ' *' : ''}</span>${input}</label>`;
}
function edit(kind, rec = {}, done = route) {
  const def = KINDS[kind];
  const init = f => rec[f.k] ?? (f.type === 'date' && f.req ? today() : '');
  const extra = rec.id ? `<button type="button" class="btn danger" data-x="del">Delete</button>${kind === 'project' ? '<button type="button" class="btn" data-x="hist">History</button>' : ''}${kind === 'idea' && rec.status !== 'Promoted' ? '<button type="button" class="btn" data-x="promote">Make it a project</button>' : ''}` : '';
  const d = dialog(`<h2>${rec.id ? 'Edit' : 'New'} ${def.label.toLowerCase()}</h2>${def.fields.map(f => field(f, init(f))).join('')}<div data-x="out"></div>`, extra + '<button class="btn primary" data-x="save" value="save">Save</button>');
  $('[data-x=save]', d).onclick = async e => {
    e.preventDefault();
    const form = $('form', d); if (!form.reportValidity()) return;
    try { await api(`records/${kind}${rec.id ? '/' + rec.id : ''}`, rec.id ? 'PUT' : 'POST', Object.fromEntries(new FormData(form))); d.close(); toast('Saved'); done(); }
    catch (x) { toast(x.message); }
  };
  if ($('[data-x=del]', d)) $('[data-x=del]', d).onclick = guard(async () => { if (confirm('Delete this record permanently?')) { await api(`records/${kind}/${rec.id}`, 'DELETE'); d.close(); done(); } });
  if ($('[data-x=hist]', d)) $('[data-x=hist]', d).onclick = guard(async () => {
    const h = await api(`records/${kind}/${rec.id}`);
    $('[data-x=out]', d).innerHTML = '<h3>Earlier versions</h3>' + (h.map(x => { const o = JSON.parse(x.data); return `<div class="card"><span class="tag">${esc(x.at.slice(0, 16).replace('T', ' '))}</span><p>${Object.entries(o).filter(e => e[1]).map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`).join('\n')}</p></div>`; }).join('') || '<p>No changes yet.</p>');
  });
  if ($('[data-x=promote]', d)) $('[data-x=promote]', d).onclick = guard(async () => { await api('promote', 'POST', { id: rec.id }); d.close(); toast('Project created'); done(); });
}
const tone = v => ['CERTAIN', 'Active', 'Completed', 'Approved', 'Paid', 'Done', 'Investigate'].includes(v) ? 'good' : ['UNCONFIRMED', 'Outstanding', 'Blocked', 'Paused', 'Projection'].includes(v) ? 'warn' : 'hi';
function card(kind, r) {
  const tags = [r.status, r.type, r.verification, r.category, r.platform, r.verdict, r.saturated === 'Yes' && 'Saturated'].filter(Boolean).map(v => `<span class="tag ${tone(v)}">${esc(v)}</span>`).join('');
  const stale = r.collected && (Date.parse(today()) - Date.parse(r.collected)) / 864e5 > 30 ? '<span class="tag warn">Stale</span>' : '';
  const text = r.body || r.description || r.problem || r.detail || r.final || r.why || r.services || r.notes || '';
  const scores = ['r_demand', 'r_original', 'r_feasible', 'r_cost', 'r_commercial', 'r_advantage'].map(k => +r[k]).filter(Boolean);
  const meta = [r.competitor, r.project, r.date, r.due && 'due ' + r.due, r.deadline && 'deadline ' + r.deadline, r.collected && 'collected ' + r.collected, r.dated && 'dated ' + r.dated, scores.length && `score ${(scores.reduce((a, b) => a + b) / scores.length).toFixed(1)}/5`].filter(Boolean).join(' · ');
  return `<button class="card" data-id="${r.id}" data-kind="${kind}"><h3>${esc(r._title)}</h3>${tags}${stale}<p>${esc(text.slice(0, 180))}${text.length > 180 ? '…' : ''}</p>${meta ? `<span class="label">${esc(meta)}</span>` : ''}</button>`;
}
/* One list component drives every record-based department. */
async function records(el, kind, { extra = '', empty, filter } = {}) {
  const host = document.createElement('section');
  host.innerHTML = `<div class="toolbar"><input type="search" placeholder="Search" aria-label="Search"><button class="btn primary" data-x="add">Add ${KINDS[kind].label.toLowerCase()}</button>${extra}</div><div class="grid"></div>`;
  el.append(host);
  let rows = await api('records/' + kind);
  const draw = () => {
    const q = $('input', host).value.toLowerCase();
    const shown = rows.filter(r => (!filter || filter(r)) && JSON.stringify(r).toLowerCase().includes(q));
    $('.grid', host).innerHTML = shown.map(r => card(kind, r)).join('') || `<div class="empty">${esc(empty || 'Nothing recorded yet.')}</div>`;
  };
  const reload = async () => { rows = await api('records/' + kind); draw(); };
  $('input', host).oninput = draw;
  $('[data-x=add]', host).onclick = () => edit(kind, {}, reload);
  $('.grid', host).onclick = e => { const c = e.target.closest('[data-id]'); if (c) edit(kind, rows.find(r => r.id === c.dataset.id), reload); };
  draw();
  return { host, rows };
}
function researchButton(el, kind, label) {
  const b = document.createElement('div');
  b.className = 'toolbar';
  b.innerHTML = `<button class="btn">${label}</button>${cfg.live ? '' : '<span class="label">needs API key</span>'}`;
  el.append(b);
  $('button', b).onclick = () => {
    const d = dialog(`<h2>${label}</h2><label><span>Focus (optional)</span><input name="topic" placeholder="e.g. school IT support in Centurion"></label><div data-x="out"></div>`, '<button type="button" class="btn primary" data-x="go">Run</button>');
    $('[data-x=go]', d).onclick = async e => {
      const out = $('[data-x=out]', d); e.target.disabled = true; out.innerHTML = '<p>Researching…</p>';
      try {
        const r = await api('research', 'POST', { kind, topic: $('input', d).value });
        out.innerHTML = `<p><span class="tag warn">AI output · review before saving</span></p><div class="md">${md(r.text)}</div><h3>Sources</h3>${r.sources.length ? `<ul>${r.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></li>`).join('')}</ul>` : '<p>No web sources were returned. Treat all of this as unconfirmed.</p>'}<button type="button" class="btn" data-x="keep">Save one item from this</button>`;
        $('[data-x=keep]', out).onclick = () => {
          const src = r.sources[0]?.url || '';
          const pre = { source: src, collected: r.collected, verification: 'UNCONFIRMED', confidence: 'Low' };
          if (kind === 'post') pre.body = r.text; else if (kind === 'idea') pre.problem = r.text.slice(0, 4000); else if (kind === 'tech') pre.why = r.text.slice(0, 4000); else pre.relevance = r.text.slice(0, 4000);
          d.close(); edit(kind, pre);
        };
      } catch (x) { out.innerHTML = `<p class="error">${esc(x.message)}</p>`; }
      e.target.disabled = false;
    };
  };
}
function tabs(el, items) {
  const bar = document.createElement('div'), body = document.createElement('div');
  bar.className = 'tabs'; el.append(bar, body);
  bar.innerHTML = items.map(([l], i) => `<button class="btn" data-i="${i}">${l}</button>`).join('');
  const show = guard(async i => { $$('button', bar).forEach((b, n) => b.classList.toggle('on', n === i)); const box = document.createElement('div'); body.replaceChildren(box); await items[i][1](box); });
  bar.onclick = e => { if (e.target.dataset.i) show(+e.target.dataset.i); };
  show(0);
}

/* ---------- director chat ---------- */
async function chatView(el) {
  el.innerHTML = `<div class="toolbar"><button class="btn" data-x="new">New chat</button><button class="btn" data-x="past">History</button></div><div class="log"></div>
    <div class="suggest">${['Give me today\'s full company intelligence', 'Which projects need attention?', 'Challenge my current business strategy', 'What should I prioritise this week?', 'Show me everything we know about Pixel Office'].map(s => `<button class="btn">${s}</button>`).join('')}</div>
    <form class="composer"><textarea rows="1" placeholder="Ask PIXEL COMMAND" aria-label="Message"></textarea><button class="btn primary" aria-label="Send">${icon('send')}</button></form>`;
  const log = $('.log', el), ta = $('textarea', el), send = $('.composer button', el);
  const bottom = () => { log.scrollTop = log.scrollHeight; };
  const bubble = (role, text) => { const d = document.createElement('div'); d.className = 'msg ' + role; if (role === 'user') d.textContent = text; else d.innerHTML = `<div class="md">${md(text)}</div>`; log.append(d); return d; };
  const footer = (d, m) => {
    let h = m.error ? `<p class="error">${esc(m.error)}</p>` : '';
    if (m.evidence?.length) h += `<p class="label">Evidence</p>` + m.evidence.map(e => `<button class="btn" data-ev="${e.id}" data-kind="${e.kind}">#${e.n} · ${esc(e.title)}</button> `).join('');
    h += (m.actions || []).map(a => `<p><button class="btn primary" data-promote="${a.id}">${esc(a.label)}</button></p>`).join('');
    d.insertAdjacentHTML('beforeend', h);
  };
  const welcome = () => { log.innerHTML = ''; bubble('assistant', cfg.live ? 'Ready. Ask about your projects, decisions, competitors, money or what to do next.' : '**DEMO MODE.** No AI key is connected. I can find and list your records, but I cannot analyse them yet.'); };
  async function open(id) {
    chatId = id;
    if (!id) return welcome();
    const rows = await api('chats/' + id); log.innerHTML = '';
    for (const r of rows) { const d = bubble(r.role, r.content); if (r.role === 'assistant') footer(d, r.meta); }
    bottom();
  }
  log.onclick = guard(async e => {
    const ev = e.target.closest('[data-ev]'), pr = e.target.closest('[data-promote]');
    if (ev) { const rec = (await api('records/' + ev.dataset.kind)).find(r => r.id === ev.dataset.ev); rec ? edit(ev.dataset.kind, rec, () => {}) : toast('That record was removed'); }
    if (pr && confirm('Create this project?')) { await api('promote', 'POST', { id: pr.dataset.promote }); pr.disabled = true; toast('Project created'); }
  });
  async function ask(text) {
    if (!text.trim() || send.disabled) return;
    send.disabled = true; ta.value = ''; ta.style.height = '';
    bubble('user', text); const d = bubble('assistant', '…'); bottom();
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chatId, message: text }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Request failed');
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '', answer = '';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += value; const parts = buf.split('\n\n'); buf = parts.pop();
        for (const p of parts) {
          const j = JSON.parse(p.slice(6));
          if (j.chatId) chatId = j.chatId;
          if (j.delta) { answer += j.delta; const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 80; d.innerHTML = `<div class="md">${md(answer)}</div>`; if (stick) bottom(); }
          if (j.done) { if (!answer) d.innerHTML = ''; footer(d, j); }
        }
      }
    } catch (x) { d.innerHTML = `<p class="error">${esc(x.message)}</p>`; ta.value = text; }
    send.disabled = false;
  }
  $('form', el).onsubmit = e => { e.preventDefault(); ask(ta.value); };
  ta.oninput = () => { ta.style.height = ''; ta.style.height = ta.scrollHeight + 2 + 'px'; };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); ask(ta.value); } };
  $('.suggest', el).onclick = e => { if (e.target.tagName === 'BUTTON') ask(e.target.textContent); };
  $('[data-x=new]', el).onclick = () => open(null);
  $('[data-x=past]', el).onclick = guard(async () => {
    const d = dialog('<h2>Conversations</h2><label><span>Search titles and messages</span><input type="search"></label><div data-x="list"></div>');
    const list = $('[data-x=list]', d);
    const load = guard(async () => { const rows = await api('chats?q=' + encodeURIComponent($('input', d).value)); list.innerHTML = rows.map(c => `<div class="card"><h3>${esc(c.title)}</h3><span class="label">${c.updated.slice(0, 10)}</span><div class="row"><button type="button" class="btn" data-o="${c.id}">Open</button><button type="button" class="btn" data-r="${c.id}">Rename</button><button type="button" class="btn danger" data-d="${c.id}">Delete</button></div></div>`).join('') || '<p>No conversations found.</p>'; });
    $('input', d).oninput = load;
    list.onclick = guard(async e => {
      const { o, r, d: del } = e.target.dataset;
      if (o) { d.close(); await open(o); }
      if (r) { const t = prompt('New title'); if (t) { await api('chats/' + r, 'PUT', { title: t }); load(); } }
      if (del && confirm('Delete this conversation?')) { await api('chats/' + del, 'DELETE'); if (chatId === del) open(null); load(); }
    });
    load();
  });
  await open(chatId).catch(() => open(null));
}

/* ---------- daily ---------- */
async function dailyView(el) {
  el.innerHTML = `<div class="toolbar"><input type="search" placeholder="Search report archive" aria-label="Search reports"><button class="btn primary" data-t="daily">Daily report</button><button class="btn" data-t="weekly">Weekly</button><button class="btn" data-t="monthly">Monthly</button></div><p class="label">Scheduled 07:00 SAST · ${cfg.daily_report === 'on' ? 'on' : 'off'}</p><div data-x="body"></div><div data-x="old"></div>`;
  const body = $('[data-x=body]', el), old = $('[data-x=old]', el);
  let rows = [];
  const show = r => { body.innerHTML = r ? `<div class="card md">${md(r.body)}</div>` : '<div class="empty">No report yet. Tap “Daily report” to make the first one.</div>'; };
  const load = async () => {
    rows = await api('reports?q=' + encodeURIComponent($('input', el).value));
    show(rows[0]);
    old.innerHTML = rows.length > 1 ? '<h3>Archive</h3>' + rows.map((r, i) => `<button class="btn" data-i="${i}">${r.day} ${r.type}</button> `).join('') : '';
  };
  $('input', el).oninput = guard(load);
  old.onclick = e => { if (e.target.dataset.i) { show(rows[+e.target.dataset.i]); $('#view').scrollTop = 0; } };
  $$('[data-t]', el).forEach(b => b.onclick = guard(async () => { b.disabled = true; try { await api('reports', 'POST', { type: b.dataset.t }); await load(); toast('Report created'); } finally { b.disabled = false; } }));
  await load();
}

/* ---------- social ---------- */
async function socialView(el) {
  tabs(el, [
    ['Status', async box => {
      const rows = (await api('records/metric')).sort((a, b) => b.date.localeCompare(a.date));
      const v = (r, k) => r && r[k] !== '' ? esc(r[k]) : '—';
      box.innerHTML = `<div class="card"><div class="scroll"><table><tr><th>Platform</th><th>Connection</th><th>Last data</th><th>Followers</th><th>Reach</th><th>Engagement</th><th>Activity</th><th>Alerts</th></tr>${PLATFORMS.map(p => { const r = rows.find(x => x.platform === p); return `<tr><td>${p}</td><td><span class="tag warn">NOT CONNECTED${r ? '' : ' — DATA UNAVAILABLE'}</span></td><td>${r ? 'Manual ' + r.date : '—'}</td><td>${v(r, 'followers')}</td><td>${v(r, 'reach')}</td><td>${v(r, 'engagement')}</td><td>${v(r, 'activity')}</td><td>${v(r, 'alerts')}</td></tr>`; }).join('')}</table></div><p>No official platform API is connected. Figures shown are the ones you typed in.</p></div>`;
      const cut = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
      const cmp = PLATFORMS.flatMap(p => [['Week', 7], ['Month', 30]].map(([l, d]) => { const mine = rows.filter(r => r.platform === p && r.followers !== ''); const a = mine[0], b = mine.find(r => r.date <= cut(d)); return a && b && a !== b ? `<tr><td>${p}</td><td>${l}</td><td>${a.followers - b.followers}</td><td>${b.date} → ${a.date}</td></tr>` : ''; })).join('');
      box.insertAdjacentHTML('beforeend', `<div class="card"><h3>Follower change</h3>${cmp ? `<div class="scroll"><table><tr><th>Platform</th><th>Period</th><th>Change</th><th>Compared</th></tr>${cmp}</table></div>` : '<p>Needs two snapshots at least a week apart.</p>'}</div>`);
    }],
    ['Snapshots', box => records(box, 'metric', { empty: 'Add today\'s figures from each platform\'s own insights screen.' })],
    ['Content', async box => { researchButton(box, 'post', 'Suggest posts'); await records(box, 'post', { empty: 'No drafts. Nothing is ever published by this app.' }); }]
  ]);
}

/* ---------- finance ---------- */
async function financeView(el) {
  const rows = await api('records/finance');
  const real = rows.filter(r => r.status !== 'Projection'), inc = r => /income/.test(r.type), sum = a => a.reduce((t, r) => t + Number(r.amount), 0);
  const months = [...new Set(real.map(r => r.date.slice(0, 7)))].sort().slice(-6);
  const data = months.map(m => ({ m, i: sum(real.filter(r => r.date.startsWith(m) && inc(r))), e: sum(real.filter(r => r.date.startsWith(m) && !inc(r))) }));
  const max = Math.max(1, ...data.flatMap(d => [d.i, d.e]));
  const month = today().slice(0, 7), cur = data.find(d => d.m === month), owed = real.filter(r => inc(r) && r.status === 'Outstanding');
  const done = data.filter(d => d.m < month).slice(-3);
  const stat = (l, v) => `<div class="card stat"><span class="label">${l}</span><b>${v}</b></div>`;
  const warn = [cur && cur.e > cur.i && 'Expenses exceed income this month.', done.length && cur && cur.e > 1.25 * done.reduce((t, d) => t + d.e, 0) / done.length && 'Expenses are more than 25% above the recent average.', owed.some(r => r.due && r.due < today()) && 'You have overdue invoices.'].filter(Boolean);
  el.innerHTML = `<div class="grid">${stat('Income this month', cur ? money(cur.i) : 'No data')}${stat('Expenses this month', cur ? money(cur.e) : 'No data')}${stat('Outstanding invoices', rows.length ? money(sum(owed)) : 'No data')}</div>
    ${warn.map(w => `<div class="card"><span class="tag warn">Warning</span> ${w}</div>`).join('')}
    <div class="card"><h3>Actual, last six months</h3>${data.map(d => `<div class="bar"><span>${d.m}</span><i style="width:${d.i / max * 55}%"></i>${money(d.i)} in</div><div class="bar out"><span></span><i style="width:${d.e / max * 55}%"></i>${money(d.e)} out</div>`).join('') || '<p>No data. Enter income and expenses below.</p>'}</div>
    <div class="card"><h3>Forecast <span class="tag warn">Projection</span></h3><p>${done.length >= 2 ? `Next month, if the last ${done.length} recorded months repeat: income ${money(done.reduce((t, d) => t + d.i, 0) / done.length)}, expenses ${money(done.reduce((t, d) => t + d.e, 0) / done.length)}. This is a simple average, not revenue.` : 'Needs two full months of entries.'}</p></div>
    <div class="card"><label><span>Import CSV — columns: date,type,description,amount,status</span><input type="file" accept=".csv"></label></div>`;
  $('input[type=file]', el).onchange = guard(async e => {
    const lines = (await e.target.files[0].text()).split(/\r?\n/).filter(Boolean);
    const split = l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)].map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"').trim());
    const head = split(lines.shift()).map(h => h.toLowerCase());
    if (!['date', 'description', 'amount', 'type'].every(h => head.includes(h))) throw new Error('CSV needs date, type, description and amount columns');
    if (!confirm(`Import ${lines.length} rows?`)) return;
    let ok = 0; const bad = [];
    for (const [n, l] of lines.entries()) { const c = split(l), o = Object.fromEntries(head.map((h, i) => [h, c[i]])); try { await api('records/finance', 'POST', { ...o, title: o.description }); ok++; } catch (x) { bad.push(`row ${n + 2}: ${x.message}`); } }
    alert(`${ok} imported.${bad.length ? '\nSkipped:\n' + bad.slice(0, 8).join('\n') : ''}`); route();
  });
  await records(el, 'finance', { empty: 'No entries. Nothing here moves money.' });
}

/* ---------- knowledge ---------- */
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const script = src => new Promise((ok, no) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('Could not load the file reader. Check your connection.')); }; document.head.append(s); });
async function extract(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (file.size > 10e6) throw new Error('Keep files under 10 MB');
  if (ext === 'pdf') {
    const pdf = await import(CDN + 'pdf.js/4.10.38/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/4.10.38/pdf.worker.min.mjs';
    const doc = await pdf.getDocument({ data: await file.arrayBuffer() }).promise; let out = '';
    for (let i = 1; i <= doc.numPages; i++) out += (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n';
    return out;
  }
  if (ext === 'docx') { await script(CDN + 'mammoth/1.8.0/mammoth.browser.min.js'); return (await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value; }
  if (ext === 'xlsx' || ext === 'xls') { await script(CDN + 'xlsx/0.18.5/xlsx.full.min.js'); const wb = window.XLSX.read(await file.arrayBuffer()); return wb.SheetNames.map(n => `Sheet: ${n}\n${window.XLSX.utils.sheet_to_csv(wb.Sheets[n])}`).join('\n'); }
  if (['txt', 'md', 'csv', 'json'].includes(ext)) return file.text();
  throw new Error('Use PDF, DOCX, XLSX, TXT, MD, CSV or JSON');
}
async function knowledgeView(el) {
  el.innerHTML = '<div class="card"><label><span>Upload a document (PDF, Word, Excel, text)</span><input type="file" accept=".pdf,.docx,.xlsx,.xls,.txt,.md,.csv,.json"></label><p>Text is read on this device, then saved to your private database. Scanned images are not read.</p></div>';
  $('input', el).onchange = guard(async e => {
    const f = e.target.files[0]; toast('Reading…');
    const text = (await extract(f)).trim();
    if (!text) throw new Error('No readable text found. It may be a scanned document.');
    const dated = prompt('Date of this document (YYYY-MM-DD). Change it if the file date is wrong.', new Date(f.lastModified).toISOString().slice(0, 10));
    if (dated === null) return;
    const parts = text.match(/[\s\S]{1,8000}/g).slice(0, 40);
    for (const [i, body] of parts.entries()) await api('records/knowledge', 'POST', { title: f.name + (parts.length > 1 ? ` (${i + 1}/${parts.length})` : ''), category: 'Other', dated, body });
    toast(text.length > 320000 ? 'Saved the first 320 000 characters' : 'Document indexed'); route();
  });
  await records(el, 'knowledge');
}

/* ---------- settings ---------- */
async function settingsView(el) {
  cfg = await api('settings'); chip();
  const opt = (v, cur, l) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;
  el.innerHTML = `
  <div class="card" ${installEvent ? '' : 'hidden'} data-x="installbox"><h3>Install on this device</h3><button class="btn primary" data-x="install">Install app</button></div>
  <form class="card" data-x="ai"><h3>AI provider</h3><p>${cfg.providers.map(p => `<span class="tag ${p.configured ? 'good' : 'warn'}">${p.name}: ${p.configured ? 'key set' : 'no key'}</span>`).join('')}</p>
    <label><span>Active provider</span><select name="provider">${cfg.providers.map(p => opt(p.id, cfg.provider, p.name)).join('')}</select></label>
    <label><span>Gemini model ID</span><input name="gemini_model" value="${esc(cfg.gemini_model)}"></label>
    <label><span>NVIDIA model ID</span><input name="nvidia_model" value="${esc(cfg.nvidia_model)}"></label>
    <label><span>07:00 daily report</span><select name="daily_report">${opt('on', cfg.daily_report, 'On')}${opt('off', cfg.daily_report, 'Off')}</select></label>
    <p>API keys are never typed here. They are stored as Worker secrets.</p><button class="btn primary">Save</button></form>
  <div class="card"><h3>Usage</h3>${cfg.usage.length ? `<div class="scroll"><table><tr><th>Day (UTC)</th><th>Calls</th><th>Tokens in</th><th>Tokens out</th><th>Failed</th></tr>${cfg.usage.map(u => `<tr><td>${u.day}</td><td>${u.calls}</td><td>${u.tin}</td><td>${u.tout}</td><td>${u.failed}</td></tr>`).join('')}</table></div>` : '<p>No AI calls yet.</p>'}${cfg.last_error ? `<p class="error">Last failure ${esc(cfg.last_error.at.slice(0, 16))}: ${esc(cfg.last_error.status)}</p>` : ''}</div>
  <div class="card"><h3>Two-factor sign in</h3><p>${cfg.mfa ? 'On.' : 'Off. Turn this on before storing company data.'}</p><button class="btn" data-x="mfa">${cfg.mfa ? 'Turn off' : 'Set up'}</button></div>
  <form class="card" data-x="pw"><h3>Password</h3><label><span>Current</span><input name="current" type="password" required autocomplete="current-password"></label><label><span>New (12+)</span><input name="next" type="password" minlength="12" required autocomplete="new-password"></label><button class="btn">Change password</button></form>
  <div class="card"><h3>Session and data</h3><p>${esc(cfg.email)} · ${cfg.sessions} active session(s). Sessions end after 12 hours.</p><div class="row"><a class="btn" href="/api/export">Download backup</a><button class="btn" data-x="others">Sign out other devices</button><button class="btn danger" data-x="out">Sign out</button></div></div>
  <div class="card"><h3>Audit log</h3><div class="scroll"><table><tr><th>When (UTC)</th><th>Event</th><th>Detail</th></tr>${cfg.audit.map(a => `<tr><td>${a.at.slice(0, 16).replace('T', ' ')}</td><td>${esc(a.event)}</td><td>${esc(a.detail.slice(0, 40))}</td></tr>`).join('')}</table></div></div>
  <h3>Source registry</h3>`;
  $('[data-x=ai]', el).onsubmit = guard(async e => { e.preventDefault(); await api('settings', 'PUT', Object.fromEntries(new FormData(e.target))); toast('Saved'); route(); });
  $('[data-x=pw]', el).onsubmit = guard(async e => { e.preventDefault(); await api('password', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Password changed'); });
  $('[data-x=out]', el).onclick = guard(async () => { await api('logout', 'POST', {}); chatId = null; boot(); });
  $('[data-x=others]', el).onclick = guard(async () => { await api('signout-others', 'POST', {}); toast('Other devices signed out'); route(); });
  $('[data-x=install]', el).onclick = async () => { await installEvent?.prompt(); installEvent = null; $('[data-x=installbox]', el).hidden = true; };
  $('[data-x=mfa]', el).onclick = guard(async () => {
    if (cfg.mfa) { const code = prompt('Enter your current authenticator code'); if (code) { await api('mfa/disable', 'POST', { code }); route(); } return; }
    const s = await api('mfa/start', 'POST', {});
    const d = dialog(`<h2>Set up authenticator</h2><p>Tap the button on this phone, or type the key into your authenticator app.</p><p><a class="btn" href="${esc(s.uri)}">Open authenticator</a></p><p style="font-family:var(--mono);overflow-wrap:anywhere">${s.secret}</p><label><span>6-digit code</span><input inputmode="numeric" maxlength="6"></label>`, '<button type="button" class="btn primary" data-x="ok">Turn on</button>');
    $('[data-x=ok]', d).onclick = guard(async () => { await api('mfa/confirm', 'POST', { code: $('input', d).value }); d.close(); toast('MFA is on'); route(); });
  });
  await records(el, 'source', { empty: 'List the sites you rely on for intelligence.' });
}

const VIEWS = {
  chat: chatView, daily: dailyView, social: socialView, finance: financeView, knowledge: knowledgeView, settings: settingsView,
  competitors: el => tabs(el, [
    ['Competitors', box => records(box, 'competitor', { empty: 'Add a competitor with a link showing where you got the information.' })],
    ['Updates', async box => { researchButton(box, 'claim', 'Research competitors'); await records(box, 'claim'); }],
    ['Compare', async box => {
      const rows = await api('records/competitor');
      const keys = [['services', 'Services'], ['pricing', 'Pricing'], ['coverage', 'Coverage'], ['positioning', 'Positioning'], ['strengths', 'Strengths'], ['weaknesses', 'Weaknesses'], ['collected', 'Collected']];
      const us = { _title: 'PixelProTech', services: 'Field IT support, networks, business tech, data and security, custom PWAs', pricing: 'Diagnostic R350, business call-out R650, schools quoted (website, Dec 2026)', coverage: 'Gauteng (JHB, PTA, Centurion)', positioning: 'Evidence-based field engineering that also builds its own tools', collected: '2026 profile' };
      box.innerHTML = rows.length ? `<div class="card scroll"><table><tr><th></th>${[us, ...rows].map(r => `<th>${esc(r._title)}</th>`).join('')}</tr>${keys.map(([k, l]) => `<tr><th>${l}</th>${[us, ...rows].map(r => `<td>${esc(r[k] || '—')}</td>`).join('')}</tr>`).join('')}</table></div>` : '<div class="empty">Add a competitor to compare.</div>';
    }]
  ]),
  market: async el => { researchButton(el, 'market', 'Research the market'); await records(el, 'market'); },
  tech: async el => { researchButton(el, 'tech', 'Scan technology'); await records(el, 'tech'); },
  ideas: el => tabs(el, [
    ['Concepts', async box => { researchButton(box, 'idea', 'Generate concepts'); await records(box, 'idea', { filter: r => r.status !== 'Rejected' }); }],
    ['Compare', async box => {
      const rows = (await api('records/idea')).filter(r => r.status !== 'Rejected');
      const f = KINDS.idea.fields.filter(f => f.k.startsWith('r_') || ['difficulty', 'saturated', 'costs'].includes(f.k));
      box.innerHTML = rows.length > 1 ? `<div class="card scroll"><table><tr><th></th>${rows.map(r => `<th>${esc(r.title)}</th>`).join('')}</tr>${f.map(x => `<tr><th>${x.l}</th>${rows.map(r => `<td>${esc(r[x.k] || '—')}</td>`).join('')}</tr>`).join('')}</table></div>` : '<div class="empty">Save two or more concepts to compare.</div>';
    }],
    ['Rejected', box => records(box, 'idea', { filter: r => r.status === 'Rejected' })]
  ]),
  projects: el => tabs(el, [
    ['Projects', async box => { const p = await api('records/project'); box.innerHTML = `<p>${STATUSES.map(s => [s, p.filter(x => x.status === s).length]).filter(x => x[1]).map(([s, n]) => `<span class="tag ${tone(s)}">${s} ${n}</span>`).join('')}</p>`; await records(box, 'project'); }],
    ['Tasks', box => records(box, 'task')]
  ]),
  decisions: el => records(el, 'decision', { empty: 'Record your first decision, so advice can be checked against it.' })
};

addEventListener('hashchange', route);
addEventListener('online', chip);
addEventListener('offline', chip);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; const b = $('[data-x=installbox]'); if (b) b.hidden = false; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
boot();
