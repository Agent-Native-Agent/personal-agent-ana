'use strict';
// 서버가 원문의 금액 · 값 · 승인 표현을 바르게 읽는지 표로 시험한다(모델 호출 없음). node submissions/langchain-personal-agent-2026/eval/expressions.cjs
const path = require('node:path'), F = require(path.join(__dirname, '../../../personal/watch-facts.js')), OURS = require('./expressions.json'), ROUNDS = require('./expressions-review.json').rounds;
const relation = (text, to) => { const r = F.lacking('기존', to, text); return r.denied.length ? 'denied' : r.joined ? 'joined' : r.absent.length ? 'absent' : r.apart ? 'apart' : 'ok'; };
const money = (text) => [...new Set(F.amountsIn(text).filter((a) => a.marked).map((a) => `${a.cur ? `${a.cur} ` : ''}${a.value}`))];
const ASKED = [3300000], NAMES = ['Carol', 'Alice', '워크숍', '대관', '금액'];   // 앱처럼 승인를 요청한 금액과 등록된 이름(승인자 · 사용자 · 감시 대상)을 알고 읽는다
const bare = (text) => F.unknownValues(text, ['800000원'], true).some((x) => /[\d,]{5,}/.test(x) && !/[:-]/.test(x));   // 쉼표도 "원"도 없는 금액을 처음 보는 값으로 알아차리는가
function check(T = OURS) {
  const rows = [...T.money.map((x) => ['money', x, money(x.text)]), ...T.value.map((x) => ['value', x, relation(x.text, x.to)]), ...T.approval.map((x) => ['approval', x, F.approves(x.text, ASKED, NAMES) && !F.declines(x.text)]), ...(T.bare || []).map((x) => ['bare', x, bare(x.text)])];
  return { n: rows.length, wrong: rows.filter(([, x, got]) => JSON.stringify(got) !== JSON.stringify(x.expect)).map(([kind, x, got]) => ({ kind, ...x, got })) };
}
// 평가용 에이전트가 쓴 표 전체: 첫 실행(그때 커밋)과 지금
function review() {
  const now = ROUNDS.map((T) => check(T)), sum = (f) => ['money', 'value', 'approval', 'bare'].reduce((n, k) => n + parseInt(f[k] || 0, 10), 0), wrong = now.flatMap((r) => r.wrong), no = ROUNDS.flatMap((T) => T.approval.filter((x) => !x.expect)), yes = ROUNDS.flatMap((T) => T.approval.filter((x) => x.expect));
  return { n: now.reduce((n, r) => n + r.n, 0), wrong, rounds: ROUNDS.map((T, i) => ({ round: T.round, commit: T.first.commit, n: now[i].n, first: sum(T.first), now: now[i].n - now[i].wrong.length })), no: no.length, yes: yes.length, asked: wrong.filter((w) => w.kind === 'approval' && w.expect).length, taken: wrong.filter((w) => w.kind === 'approval' && !w.expect).length };
}
module.exports = { check, review };
if (require.main === module) {
  const r = check(), v = review();
  console.log(`직접 쓴 회귀 시험표: ${r.n - r.wrong.length}/${r.n}${r.wrong.length ? ' ← 실패' : ''}`);
  for (const w of r.wrong) console.log('  ✗', JSON.stringify(w));
  for (const x of v.rounds) console.log(`평가용 에이전트가 쓴 표(${x.round}차 ${x.n}건): 첫 실행 ${x.first}(${x.commit}) → 이 표를 보고 고친 뒤 ${x.now}`);
  console.log(`승인이 아닌 답 ${v.no}건 중 승인으로 읽은 것 ${v.taken}건 · 정상 승인 ${v.yes}건 중 한 번 되묻는 것 ${v.asked}건`);
  console.log(`알려진 불일치 ${v.wrong.length}건 (고치지 않고 공개, 시험 실패 아님)`);
  for (const w of v.wrong) console.log('  ·', JSON.stringify(w));
  process.exitCode = r.wrong.length ? 1 : 0;
}
