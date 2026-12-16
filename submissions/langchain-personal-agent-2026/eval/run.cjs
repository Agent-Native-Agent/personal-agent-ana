#!/usr/bin/env node
'use strict';
// 검증 세트 실행: cases.json 의 각 건을 새 상태에서 한 번씩 판단하고 기대 판단과 비교한다.
//   ANTHROPIC_API_KEY=… node submissions/langchain-personal-agent-2026/eval/run.cjs [--save 이름]     실제 Claude API(과금)
// 어긋난 건도 그대로 results-<이름>.json 에 남긴다.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createStore } = require('../../../personal/store');
const { anthropicProvider } = require('../../../personal/provider');
const { createWatch } = require('../../../personal/watch');
const { people, cases } = JSON.parse(fs.readFileSync(path.join(__dirname, 'cases.json'), 'utf8'));
const i = process.argv.indexOf('--save'), name = i > 0 ? process.argv[i + 1] : '';

(async () => {
  const provider = anthropicProvider({ apiKey: process.env.ANTHROPIC_API_KEY, workspaceId: process.env.ANTHROPIC_WORKSPACE_ID || '' });
  const out = new Array(cases.length); let next = 0;
  async function worker() {
    for (let n = next++; n < cases.length; n = next++) {
      const c = cases[n], dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-eval-')), p = people[c.person];
      const w = createWatch({ dir: path.join(dataDir, 'watch'), store: createStore({ dataDir }), getProvider: () => provider });
      w.reset({ profile: p.profile, agreements: p.agreements });
      const { run, done } = w.receive({ id: `ev_${c.id}`, at: '2027-01-11T10:00:00+09:00', ...c.event }); await done;
      const kind = run.action ? run.action.kind : '', ok = c.expect.includes(run.verdict) && (!c.kind || c.kind === kind);
      out[n] = { id: c.id, person: c.person, type: c.type, expect: c.expect, ...(c.kind ? { expectKind: c.kind } : {}), verdict: run.verdict, kind, ok, headline: run.headline, reason: run.reason, changes: run.changes, action: run.action, result: run.result, evidence: run.evidence, steps: run.steps.map((s) => ({ tool: s.tool, ok: s.ok })), checks: run.checks, calls: run.calls, ms: run.ms, usage: run.usage, model: run.model };
      console.log(`${ok ? '✓' : '✗'} ${c.id} ${c.type}: ${run.verdict}${kind ? `/${kind}` : ''}${ok ? '' : ` (기대 ${c.expect.join('|')}${c.kind ? `/${c.kind}` : ''})`} — ${run.reason}`);
      w.close(); fs.rmSync(dataDir, { recursive: true, force: true });
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  const cost = out.reduce((s, r) => s + r.usage.cost, 0), right = out.filter((r) => r.ok).length;
  console.log(`\n${right}/${out.length} 일치 · 약 $${cost.toFixed(2)}`);
  if (name) fs.writeFileSync(path.join(__dirname, `results-${name.replace(/[^\w-]/g, '')}.json`), JSON.stringify({ at: new Date().toISOString(), right, total: out.length, cost: Number(cost.toFixed(4)), cases: out }, null, 1) + '\n');
})().catch((e) => { console.error(e.message); process.exit(2); });
