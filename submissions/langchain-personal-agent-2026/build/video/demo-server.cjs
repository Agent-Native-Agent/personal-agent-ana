#!/usr/bin/env node
// Start a throwaway copy of the app for recording: copies DEMO_DATA_DIR (a data folder prepared by using the app with
// the example user: a main chat and a workshop session), clears the change watch, seeds the example watched items,
// and prints "ready". The process id is written to $VIDEO_WORK/server.pid; stop it with kill.
'use strict';
const fs = require('fs'), cp = require('child_process'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../..'), WORK = process.env.VIDEO_WORK, SRC = process.env.DEMO_DATA_DIR, PORT = process.env.DEMO_PORT || '8889';
if (!WORK || !SRC || !fs.existsSync(SRC)) { console.error('set VIDEO_WORK and DEMO_DATA_DIR (an existing data folder)'); process.exit(1); }
const d = path.join(WORK, 'data-' + Date.now());
fs.cpSync(SRC, d, { recursive: true, filter: (s) => !/personal\/watch(-demo)?(\/|$)/.test(s) });
fs.writeFileSync(d + '/personal/secrets.json', JSON.stringify({ mode: 'local', verified: true }), { mode: 0o600 });
const log = fs.openSync(path.join(WORK, 'server.log'), 'w');
const c = cp.spawn(process.execPath, ['-r', path.join(__dirname, 'preload.cjs'), 'server.js'], { cwd: ROOT, detached: true, stdio: ['ignore', log, log], env: { ...process.env, ANTHROPIC_API_KEY: 'recorded', PORT, ANA_DATA_DIR: d, TMUX_SOCKET: 'pa-demo', ANA_AUTOCONFIG: '0' } });
fs.writeFileSync(path.join(WORK, 'server.pid'), String(c.pid)); c.unref();
(async () => {
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, '../../example/scenario.json'))), B = `http://127.0.0.1:${PORT}/api/personal/watch`;
  for (let i = 0; i < 40; i++) { try { await fetch(B); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  const post = async (p, b) => { const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); if (!r.ok) console.log(p, r.status); };
  await post('/profile', s.seed.profile); for (const a of s.seed.agreements) await post('/agreements', a); console.log('ready');
})();
