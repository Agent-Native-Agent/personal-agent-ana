'use strict';
// 서버가 원문의 금액 · 값 · 승인 표현을 바르게 읽는지 표로 시험한다(모델 호출 없음). node submissions/langchain-personal-agent-2026/eval/expressions.cjs
const path = require('node:path'), F = require(path.join(__dirname, '../../../personal/watch-facts.js')), T = require('./expressions.json');
const relation = (text, to) => { const r = F.lacking('기존', to, text); return r.denied.length ? 'denied' : r.joined ? 'joined' : r.absent.length ? 'absent' : r.apart ? 'apart' : 'ok'; };
const money = (text) => [...new Set(F.amountsIn(text).filter((a) => a.marked).map((a) => `${a.cur ? `${a.cur} ` : ''}${a.value}`))];
function check() {
  const rows = [...T.money.map((x) => ['money', x, money(x.text)]), ...T.value.map((x) => ['value', x, relation(x.text, x.to)]), ...T.approval.map((x) => ['approval', x, F.approves(x.text) && !F.declines(x.text)])];
  return { n: rows.length, wrong: rows.filter(([, x, got]) => JSON.stringify(got) !== JSON.stringify(x.expect)).map(([kind, x, got]) => ({ kind, ...x, got })) };
}
module.exports = { check };
if (require.main === module) { const r = check(); for (const w of r.wrong) console.log('✗', JSON.stringify(w)); console.log(`표현 시험표 ${r.n}건 중 ${r.n - r.wrong.length}건 일치`); process.exitCode = r.wrong.length ? 1 : 0; }
