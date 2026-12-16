#!/usr/bin/env node
'use strict';
// 예제 시나리오 실행.
//   node submissions/langchain-personal-agent-2026/replay.cjs           기록된 모델 응답으로 재현(키 불필요, 바깥으로 아무것도 보내지 않음)
//   ANTHROPIC_API_KEY=… node …/replay.cjs --live                        실제 Claude API 로 실행(과금)
//   … --live --save --only c                                            변형 하나만 다시 실행하고 나머지 기록은 그대로 둠
//   … --live --save                                                     실행 기록(records/)과 모델 응답(example/recordings.json)을 새로 저장
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createStore } = require('../../personal/store');
const { anthropicProvider } = require('../../personal/provider');
const { createWatch, createScenario, recordedProvider, recordingProvider } = require('../../personal/watch');

const here = __dirname, live = process.argv.includes('--live'), save = process.argv.includes('--save');
const scenario = JSON.parse(fs.readFileSync(path.join(here, 'example/scenario.json'), 'utf8'));
const tapeFile = path.join(here, 'example/recordings.json');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
const VERDICT = { act: '행동', silent: '침묵', hold: '보류', withdraw: '철회' };

(async () => {
  if (save && !live) throw new Error('--save 는 --live 와 함께만 씁니다');
  const tapes = {}, records = [];
  let wrong = 0;
  for (const variant of ['a', ...Object.keys(scenario.variants)]) {
    if (only && variant !== only) continue;
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-replay-'));
    const store = createStore({ dataDir });
    const provider = live ? recordingProvider(anthropicProvider({ apiKey: process.env.ANTHROPIC_API_KEY, workspaceId: process.env.ANTHROPIC_WORKSPACE_ID || '' }), tapes) : recordedProvider(JSON.parse(fs.readFileSync(tapeFile, 'utf8')));
    const watch = createWatch({ dir: path.join(dataDir, 'watch'), store, getProvider: () => provider });
    const play = createScenario({ watch, scenario, variant });
    console.log(`\n■ ${variant === 'a' ? scenario.title : scenario.variants[variant].title}`);
    while (play.left()) {
      const { step, run, done } = play.next(); await done;
      if (step.decide) { console.log(`   └ ${step.label} → ${run.action.label} ${run.action.status}${run.action.file ? ` (${run.action.file})` : ''}`); continue; }
      const match = run.verdict === step.expect; if (!match) wrong++;
      console.log(`${match ? '✓' : '✗'} ${step.event.id} ${step.label}\n   ${VERDICT[run.verdict]}${run.action ? ` · ${run.action.label}` : ''} — ${run.headline} (모델 호출 ${run.calls}회)\n   ${run.reason}`);
    }
    const st = watch.state();
    for (const r of st.runs) { const s = play.steps.find((x) => x.event && x.event.id === r.event); records.push({ scenario: variant, label: s.label, expected: s.expect, profile: { approvalLimit: st.profile.approvalLimit, ...(st.notes.length ? { criteria: st.notes.map((n) => n.text) } : {}) }, event: st.events.find((e) => e.id === r.event), run: r }); }
    if (variant === 'a') console.log(`   최종 합의 대장: ${st.agreements.map((a) => `${a.title} {${Object.entries(a.facts).map(([k, v]) => `${k} ${v}`).join(', ')}}`).join(' / ')}`);
    watch.close(); fs.rmSync(dataDir, { recursive: true, force: true });
  }
  console.log(`\n${records.length}건 중 ${records.length - wrong}건이 기대한 판단과 같음 · ${live ? `실제 호출 비용 약 $${records.reduce((s, r) => s + r.run.usage.cost, 0).toFixed(2)}` : '기록된 모델 응답으로 재현'}`);
  if (save) {
    if (wrong) throw new Error('기대와 다른 판단이 있어 저장하지 않았습니다.');
    for (const r of records) for (const f of fs.readdirSync(path.join(here, 'records'))) if (f.startsWith(`${r.event.id.replace('ev_', '')}-`)) fs.unlinkSync(path.join(here, 'records', f));
    for (const r of records) fs.writeFileSync(path.join(here, 'records', `${r.event.id.replace('ev_', '')}-${r.run.verdict}.json`), JSON.stringify(r, null, 2) + '\n');
    fs.writeFileSync(tapeFile, JSON.stringify(only ? { ...JSON.parse(fs.readFileSync(tapeFile, 'utf8')), ...tapes } : tapes, null, 1) + '\n');
    console.log('records/ 와 example/recordings.json 을 저장했습니다.');
  }
  process.exitCode = wrong ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exit(2); });
