#!/usr/bin/env node
'use strict';
// 10쪽 설명서: submission.json · records/ · build/shots/ → description.pdf(한국어) · description.en.pdf(영어). 본문은 pages.<언어>.cjs.  팀명을 바꾼 뒤 다시 실행한다. Chrome 필요(CHROME=/path/to/chrome).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
const here = path.resolve(__dirname, '..'), s = JSON.parse(fs.readFileSync(path.join(here, 'submission.json'), 'utf8'));
const recs = fs.readdirSync(path.join(here, 'records')).sort().map((f) => ({ f, ...JSON.parse(fs.readFileSync(path.join(here, 'records', f), 'utf8')) }));
const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const V = { act: '행동', silent: '침묵', hold: '보류', withdraw: '철회' }, ST = { pending: '결정 대기', approved: '승인', rejected: '거절', withdrawn: '철회됨' };
const shot = (n, h) => `<img style="max-height:${h}mm" src="data:image/png;base64,${fs.readFileSync(path.join(here, 'build/shots', `${n}.png`)).toString('base64')}">`;
const ul = (...a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const table = (head, rows) => `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const sum = (k) => recs.reduce((a, r) => a + k(r.run), 0), model = recs.filter((r) => r.run.calls), count = (v) => recs.filter((r) => r.run.verdict === v).length;
const b = recs.find((r) => r.scenario === 'b'), a1 = recs[0];
const ctx = { s, recs, esc, V, ST, shot, ul, table, sum, model, count, a1, b };
const css = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:10.5pt/1.6 "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#1D2939;word-break:keep-all}
.p{width:210mm;height:297mm;padding:19mm 18mm 16mm;page-break-after:always;position:relative;overflow:hidden}.p:last-child{page-break-after:auto}.p>footer{position:absolute;bottom:9mm;left:18mm;right:18mm;display:flex;justify-content:space-between;font-size:8pt;color:#98A2B3}
h2{font-size:19pt;line-height:1.35;margin:0 0 7mm}h3{font-size:12pt;margin:6mm 0 2mm}ul{margin:2mm 0 4mm;padding-left:5mm}li{margin:.8mm 0}
table{width:100%;border-collapse:collapse;font-size:9.3pt;line-height:1.5;margin:2mm 0 4mm}th{text-align:left;color:#667085;font-size:8.6pt}th,td{padding:1.7mm 3mm 1.7mm 0;border-bottom:.2mm solid #E4E7EC;vertical-align:top}td:first-child{font-weight:600}
img{display:block;max-width:100%;margin:3mm auto;border:.2mm solid #E4E7EC;border-radius:1.5mm}.two{display:grid;grid-template-columns:1fr;gap:2mm}.two img{max-height:98mm!important}
.mono,pre{font-family:Menlo,monospace;font-size:8.2pt}pre{background:#F2F4F7;padding:3.5mm;border-radius:1.5mm;white-space:pre-wrap;line-height:1.55}b.act{color:#1F3F8F}b.silent{color:#667085}
.flow{display:flex;align-items:center;gap:2mm;margin:0 0 6mm}.flow div{flex:1;background:#F2F4F7;border-radius:1.5mm;padding:3mm 2mm;text-align:center}.flow b{display:block;font-size:9.5pt}.flow span{font-size:7.8pt;color:#667085}.flow i{font-style:normal;color:#98A2B3}
.cover{padding-top:44mm}.cover small{color:#667085;font-size:10.5pt}.cover h1{font-size:36pt;line-height:1.25;margin:4mm 0 2mm}.lead{font-size:15pt;margin:0 0 4mm;color:#475467}.cover dl{display:grid;grid-template-columns:32mm 1fr;gap:3.5mm 0;margin:0;border-top:.3mm solid #1D2939;padding-top:7mm}.cover dt{color:#667085}.cover dd{margin:0;font-weight:600}
.state{margin:0 0 16mm;padding:4mm 0 0;color:#475467;font-size:10.5pt}blockquote{margin:2mm 0;padding:3.5mm 5mm;background:#F2F4F7;border-radius:1.5mm;font-size:11pt;font-weight:600}html[lang=en] body{font-size:10pt;word-break:normal}html[lang=en] table{font-size:8.8pt}`;
const chrome = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
for (const [lang, out, foot] of [['ko', 'description.pdf', '타이리 변경 감시 — 2026 LangChain Personal Agent Hackathon 제출작'], ['en', 'description.en.pdf', 'Tyri Change Watch — submission to the 2026 LangChain Personal Agent Hackathon']]) {
  const pages = require(`./pages.${lang}.cjs`)(ctx);
  if (pages.length !== 10) throw new Error(`${lang}: 10쪽이어야 합니다`);
  const html = `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${foot}</title><style>${css}</style>${pages.map((p, i) => `<section class="p">${p}<footer><span>${foot}</span><span>${i + 1} / 10</span></footer></section>`).join('')}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'desc-')), f = path.join(tmp, 'd.html'); fs.writeFileSync(f, html);
  const r = spawnSync(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${tmp}/p`, '--no-pdf-header-footer', `--print-to-pdf=${path.join(here, out)}`, `file://${f}`], { encoding: 'utf8', timeout: 90000 });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (r.status !== 0) { console.error(r.stderr || r.error); process.exit(1); }
  console.log(out);
}
