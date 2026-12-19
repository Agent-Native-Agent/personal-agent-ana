#!/usr/bin/env node
// Drive headless Chrome over the DevTools protocol and hand the page to a scene module.
// usage: node cdp.cjs <scene.cjs> [dir for shot()]      (CHROME=<path to the browser> to override)
'use strict';
const { spawn } = require('node:child_process'), fs = require('fs'), os = require('os'), path = require('path');
const CHROME = process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const P = 9500 + Math.floor(Math.random() * 300), OUT = process.argv[3] || '.', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const ch = spawn(CHROME, ['--headless=new', '--hide-scrollbars', `--remote-debugging-port=${P}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
(async () => {
  let t; for (let i = 0; i < 60; i++) { try { t = await (await fetch(`http://127.0.0.1:${P}/json`)).json(); break; } catch { await sleep(250); } }
  const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
  let id = 0; const H = {}, on = (m, f) => H[m] = f, w = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method && H[d.method]) H[d.method](d.params); if (d.method === 'Runtime.exceptionThrown') console.log('PAGE EXC', JSON.stringify(d.params.exceptionDetails).slice(0, 300)); if (d.id && w.has(d.id)) { w.get(d.id)(d.result || d); w.delete(d.id); } };
  const c = (m, p = {}) => new Promise((r) => { w.set(++id, r); ws.send(JSON.stringify({ id, method: m, params: p })); });
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) console.log('EXC', JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result && r.result.value; };
  const size = (W, Hh, s = 1) => c('Emulation.setDeviceMetricsOverride', { width: W, height: Hh, deviceScaleFactor: s, mobile: W < 600 });
  const shot = async (n) => fs.writeFileSync(`${OUT}/${n}.png`, Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  const go = async (u) => { await c('Page.navigate', { url: u }); await sleep(2500); };
  await c('Runtime.enable');
  try { await require(path.resolve(process.argv[2]))({ c, ev, size, shot, go, sleep, on }); } catch (e) { console.log(e); process.exitCode = 1; }
  ch.kill('SIGKILL'); fs.rmSync(profile, { recursive: true, force: true }); process.exit();
})();
