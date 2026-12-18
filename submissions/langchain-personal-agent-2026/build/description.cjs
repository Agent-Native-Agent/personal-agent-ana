#!/usr/bin/env node
'use strict';
// 10쪽 설명서: submission.json · records/ · build/shots/ → description.pdf(한국어) · description.en.pdf(영어). 본문은 pages.<언어>.cjs.  팀명을 바꾼 뒤 다시 실행한다. Chrome 필요(CHROME=/path/to/chrome).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
const here = path.resolve(__dirname, '..'), s = JSON.parse(fs.readFileSync(path.join(here, 'submission.json'), 'utf8'));
const recs = fs.readdirSync(path.join(here, 'records')).sort().map((f) => ({ f, ...JSON.parse(fs.readFileSync(path.join(here, 'records', f), 'utf8')) }));
const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const V = { act: '행동', silent: '침묵', hold: '보류', withdraw: '철회' }, ST = { pending: '결정 대기', approved: '승인', rejected: '거절', withdrawn: '철회됨' };
const shot = (n, h) => `<img style="max-height:${h}mm" src="data:image/jpeg;base64,${fs.readFileSync(path.join(here, 'build/shots', `${n}.jpg`)).toString('base64')}">`;
const ul = (...a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const table = (head, rows) => `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const sum = (k) => recs.reduce((a, r) => a + k(r.run), 0), model = recs.filter((r) => r.run.calls), count = (v) => recs.filter((r) => r.run.verdict === v).length;
const b = recs.find((r) => r.scenario === 'b'), a1 = recs[0], c1 = recs.find((r) => r.scenario === 'c'), a5 = recs.find((r) => r.event.id === 'ev_05');
const svg = (n, h) => `<div class="dia" style="max-height:${h}mm">${fs.readFileSync(path.join(here, 'build/svg', `${n}.svg`), 'utf8').replace('<svg ', `<svg style="width:100%;height:auto;max-height:${h}mm" `)}</div>`;
// 검증 세트 수치: run1 은 메모리 · 스킬 · 서브에이전트 적용 전, run2 · run3 은 적용 뒤 · 강화 전 구성(Claude API), run4 는 현재 구성(Azure OpenAI 커넥터)
const ev = (() => {
  const run = (n) => JSON.parse(fs.readFileSync(path.join(here, `eval/results-run${n}.json`), 'utf8')), r1 = run(1), r2 = run(2), r3 = run(3), all = [...r2.cases, ...r3.cases], n = r2.total, avg = (k) => all.reduce((a, c) => a + k(c), 0) / all.length;
  const act = all.filter((c) => c.verdict === 'act'), quiet = all.filter((c) => c.verdict !== 'act'), task = (l) => l.filter((c) => c.steps.some((x) => x.tool === 'task')).length;
  const r4 = run(4), a4 = r4.cases.filter((c) => c.verdict === 'act'), q4 = r4.cases.filter((c) => c.verdict !== 'act'), mean = (l, k) => l.reduce((a, c) => a + k(c), 0) / l.length, kt = (x) => `${Math.round(x / 1000)}천`;
  const now = { model: r4.cases.find((c) => c.model).model, right: r4.right, sec: mean(r4.cases, (c) => c.ms / 1000).toFixed(0), actSec: mean(a4, (c) => c.ms / 1000).toFixed(0), calls: mean(r4.cases, (c) => c.calls).toFixed(1), tin: Math.round(mean(r4.cases, (c) => c.usage.in) / 1000), tout: Math.round(mean(r4.cases, (c) => c.usage.out)), actRuns: a4.length, actTask: task(a4), quietRuns: q4.length, quietTask: task(q4), refused: a4.filter((c) => c.steps.some((x) => x.tool === 'report__submit' && x.ok === false)).length, asked: r4.cases.filter((c) => c.steps.some((x) => x.tool === 'report__submit' && x.ok === false)).length, by: (p) => r4.cases.filter((c) => c.person === p && c.ok).length };
  return { now, n, right: r2.right + r3.right, before: r1.right, actSec: (act.reduce((a, c) => a + c.ms, 0) / act.length / 1000).toFixed(0), actCost: (act.reduce((a, c) => a + c.usage.cost, 0) / act.length).toFixed(3), refused: act.filter((c) => c.steps.some((x) => x.tool === 'report__submit' && x.ok === false)).length, sec: avg((c) => c.ms / 1000).toFixed(0), calls: avg((c) => c.calls).toFixed(1), cost: avg((c) => c.usage.cost).toFixed(3), costBefore: (r1.cost / r1.total).toFixed(3),
    actRuns: act.length, actTask: task(act), quietRuns: quiet.length, quietTask: task(quiet), multi: r2.cases.filter((c) => c.expect.length > 1).length,
    rows: ['dana', 'evan', 'grace'].map((p) => { const l = r2.cases.filter((c) => c.person === p), m = r3.cases.filter((c) => c.person === p); return { p, n: l.length, act: l.filter((c) => c.verdict === 'act').length, quiet: l.filter((c) => c.verdict !== 'act').length, r2: l.filter((c) => c.ok).length, r3: m.filter((c) => c.ok).length }; }) };
})();
// 검증 규칙을 강화한 뒤 저장된 제출문과 망가뜨린 제출문을 다시 통과시킨 결과(eval/recheck.cjs)
const rc = JSON.parse(fs.readFileSync(path.join(here, 'eval/recheck.json'), 'utf8')), tp = Object.values(rc.tampered).reduce((a, x) => ({ n: a.n + x.n, held: a.held + x.held, warned: a.warned + x.warned }));
const letter = (r, label) => `<div class="mailbox"><b>${esc(label)}</b> ${esc(r.run.action.to)}<br><b>${esc(r.run.action.subject)}</b><pre>${esc(r.run.action.body.replace(/\n{2,}/g, '\n'))}</pre></div>`;
// 망가뜨린 제출문 결과를 두 열로 접는다
const fold = (rows) => Array.from({ length: Math.ceil(rows.length / 2) }, (_, i) => [...rows[i], ...(rows[i + Math.ceil(rows.length / 2)] || ['', '', ''])]);
const mail = `<div class="mailbox"><b>${esc(a1.event.from)}</b><br><b>${esc(a1.event.subject)}</b><pre>${a1.run.evidence.filter((x) => x.source === a1.event.id).reduce((t, x) => t.replace(esc(x.quote), `<mark>${esc(x.quote)}</mark>`), esc(a1.event.body))}</pre></div>`;
const ctx = { rc, tp, mail, letter, fold, xp: require('../eval/expressions.cjs').review(), s, recs, esc, V, ST, shot, ul, table, sum, model, count, a1, b, c1, a5, svg, ev };
const css = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:9.8pt/1.55 "Pretendard","Nanum Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#1D2939;word-break:keep-all}
.p{width:210mm;height:297mm;padding:15mm 18mm 15mm;page-break-after:always;position:relative;overflow:hidden}.p:last-child{page-break-after:auto}.p>footer{position:absolute;bottom:9mm;left:18mm;right:18mm;display:flex;justify-content:space-between;font-size:8pt;color:#98A2B3}
h2{font-size:18pt;line-height:1.3;margin:0 0 5mm}h3{font-size:11.5pt;margin:4.5mm 0 1.5mm}ul{margin:2mm 0 4mm;padding-left:5mm}li{margin:.8mm 0}
table{width:100%;border-collapse:collapse;font-size:8.8pt;line-height:1.45;margin:1.5mm 0 3mm}th{text-align:left;color:#667085;font-size:8.6pt}th,td{padding:1.3mm 3mm 1.3mm 0;border-bottom:.2mm solid #E4E7EC;vertical-align:top}td:first-child{font-weight:600}
img{display:block;max-width:100%;margin:3mm auto;border:.2mm solid #E4E7EC;border-radius:1.5mm}.two{display:grid;grid-template-columns:1fr;gap:2mm}.two img{max-height:98mm!important}
.mono,pre{font-family:Menlo,"Nanum Gothic",monospace;font-size:7.6pt}pre{background:#F2F4F7;padding:3.5mm;border-radius:1.5mm;white-space:pre-wrap;line-height:1.55}b.act{color:#1F3F8F}b.silent{color:#667085}
.flow{display:flex;align-items:center;gap:2mm;margin:0 0 6mm}.flow div{flex:1;background:#F2F4F7;border-radius:1.5mm;padding:3mm 2mm;text-align:center}.flow b{display:block;font-size:9.5pt}.flow span{font-size:7.8pt;color:#667085}.flow i{font-style:normal;color:#98A2B3}
.cover{padding-top:6mm}.cover small{color:#667085;font-size:10.5pt}.cover h1{font-size:34pt;line-height:1.25;margin:4mm 0 2mm}.lead{font-size:15pt;margin:0 0 4mm;color:#475467}.cover dl{display:grid;grid-template-columns:32mm 1fr;gap:2.6mm 0;margin:8mm 0 0;border-top:.3mm solid #1D2939;padding-top:6mm}.cover dt{color:#667085}.cover dd{margin:0;font-weight:600}
.pair .mailbox{padding:2.5mm 3mm;font-size:7.6pt}.pair .mailbox pre{font-size:7.4pt;line-height:1.36;margin:1mm 0 0}.state{margin:7mm 0 0;color:#475467;font-size:9.5pt}.grid{display:grid;grid-template-columns:1fr 1fr;gap:3mm 5mm}figure{margin:0}figure img{margin:0 0 1.5mm}figcaption{font-size:8.6pt;line-height:1.45;color:#475467}figcaption b{color:#1D2939;margin-right:1.5mm}.dia{border:0}.dia svg{display:block;margin:0 auto}.dia svg,.dia svg *{font-family:"Pretendard","Nanum Gothic","Apple SD Gothic Neo",sans-serif!important}.mailbox{background:#F9FAFB;border:.2mm solid #E4E7EC;border-radius:1.5mm;padding:3.5mm;font-size:8.6pt;margin:0 0 3mm}.mailbox pre{font-family:inherit;font-size:8.6pt;background:none;padding:0;margin:2mm 0 0}mark{background:#FEF0C7}.scene{display:grid;grid-template-columns:78mm 1fr;gap:5mm;align-items:start}.scene img{margin:0}.shotrow{display:grid;grid-template-columns:122mm 1fr;gap:5mm;align-items:start;margin:0 0 4mm}.shotrow img{margin:0;max-width:122mm}.shotrow b{font-size:11pt}.shotrow ul{margin:1.5mm 0}.note{font-size:8.6pt;color:#667085}.side{display:grid;grid-template-columns:1fr 92mm;gap:6mm;align-items:start}.side img{margin:0}.pair{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.pair img{margin:0 auto}blockquote{margin:2mm 0;padding:3.5mm 5mm;background:#F2F4F7;border-radius:1.5mm;font-size:11pt;font-weight:600}html[lang=en] body{font-size:9.4pt;word-break:normal}html[lang=en] table{font-size:8.4pt}`;
const chrome = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
for (const [lang, out, foot] of [['ko', 'description.pdf', '타이리 퍼스널 에이전트 · 타이리매니저 — 2026 LangChain Personal Agent Hackathon 제출작'], ['en', 'description.en.pdf', 'Tyri Personal Agent · 타이리매니저 — submission to the 2026 LangChain Personal Agent Hackathon']]) {
  const pages = require(`./pages.${lang}.cjs`)(ctx);
  if (pages.length !== 10) throw new Error(`${lang}: 10쪽이어야 합니다`);
  const html = `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${foot}</title><style>${css}</style>${pages.map((p, i) => `<section class="p">${p}<footer><span>${foot}</span><span>${i + 1} / 10</span></footer></section>`).join('')}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'desc-')), f = path.join(tmp, 'd.html'); fs.writeFileSync(f, html);
  const r = spawnSync(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${tmp}/p`, '--no-pdf-header-footer', `--print-to-pdf=${path.join(here, out)}`, `file://${f}`], { encoding: 'utf8', timeout: 90000 });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (r.status !== 0) { console.error(r.stderr || r.error); process.exit(1); }
  console.log(out);
}
