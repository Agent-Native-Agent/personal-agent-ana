'use strict';
// 서버가 원문의 금액 · 값 · 승인 표현을 바르게 읽는지 표로 시험한다(모델 호출 없음). node submissions/langchain-personal-agent-2026/eval/expressions.cjs
const path = require('node:path'), F = require(path.join(__dirname, '../../../personal/watch-facts.js')), OURS = require('./expressions.json'), REVIEW = require('./expressions-review.json');
const relation = (text, to) => { const r = F.lacking('기존', to, text); return r.denied.length ? 'denied' : r.joined ? 'joined' : r.absent.length ? 'absent' : r.apart ? 'apart' : 'ok'; };
const money = (text) => [...new Set(F.amountsIn(text).filter((a) => a.marked).map((a) => `${a.cur ? `${a.cur} ` : ''}${a.value}`))];
function check(T = OURS) {
  const rows = [...T.money.map((x) => ['money', x, money(x.text)]), ...T.value.map((x) => ['value', x, relation(x.text, x.to)]), ...T.approval.map((x) => ['approval', x, F.approves(x.text) && !F.declines(x.text)])];
  const wrong = rows.filter(([, x, got]) => JSON.stringify(got) !== JSON.stringify(x.expect)).map(([kind, x, got]) => ({ kind, ...x, got }));
  return { n: rows.length, wrong };
}
const by = (T, r) => ['money', 'value', 'approval'].map((k) => `${{ money: '금액', value: '값', approval: '승인' }[k]} ${T[k].length - r.wrong.filter((w) => w.kind === k).length}/${T[k].length}`).join(' · ');
module.exports = { check, REVIEW };
if (require.main === module) {
  const r = check(), v = check(REVIEW);
  for (const w of [...r.wrong, ...v.wrong]) console.log('✗', JSON.stringify(w));
  console.log(`회귀 시험표(직접 작성, 규칙을 맞춘 표) ${r.n - r.wrong.length}/${r.n} · ${by(OURS, r)}`);
  console.log(`평가용 에이전트가 쓴 표: 처음(${REVIEW.first.commit}) 금액 ${REVIEW.first.money} · 값 ${REVIEW.first.value} · 승인 ${REVIEW.first.approval} → 이 표를 보고 고친 뒤 ${by(REVIEW, v)}`);
  process.exitCode = r.wrong.length ? 1 : 0;
}
