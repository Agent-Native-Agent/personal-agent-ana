'use strict';
// 개인 에이전트 — server.js 가 extraApi 앞단에 꽂는 한 덩어리.
//   /api/personal/*   주인만 쓰는 API(상태·세션·대화·승인·설정·연결·기억, SSE)
//   /personal/ui/*    Work 탭에 올라가는 화면(정적 파일)
//   /personal/tyri/*  타이리 캐릭터 이미지
const fs = require('node:fs');
const path = require('node:path');
const { createStore } = require('./store');
const { createConnectors } = require('./connectors');
const { createEngine } = require('./engine');
const { createBrief } = require('./brief');
const { createWatch, createScenario, recordedProvider } = require('./watch');
const { draftAgreement } = require('./watch-facts');
const { createSubmissions } = require('./submissions');
const { instructions } = require('./instructions');
const { anthropicProvider, foundryProvider, azureOpenAIProvider, azureCheck, PROVIDERS, mockProvider, explain, needsWorkspace, costUsd, MODELS, EFFORTS } = require('./provider');

const STATIC = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp' };
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// 이 머신의 알림(화면이 닫혀 있어도 뜬다). 제목과 내용은 명령 문자열에 섞지 않고 인자로 넘긴다. 지원하지 않는 시스템이면 null
function osNotify() {
  const { execFile } = require('node:child_process'), cmd = { darwin: (t, b) => ['osascript', ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv)', '-e', 'end run', t, b]], linux: (t, b) => ['notify-send', ['--', t, b]] }[process.platform];
  return cmd ? (title, body) => { const [bin, args] = cmd(String(title).slice(0, 80), String(body).slice(0, 200)); execFile(bin, args, { timeout: 5000 }, () => {}); } : null;
}

function createPersonalApi({ core, root, dataDir, identify, identityHeader = '', ownerEnv = '', bind = '127.0.0.1', enabled = true,
  providerMode = '', providerFactory, extraConnectors }) {
  const { sendJson, jsonBody, csrfOk } = core;
  const store = createStore({ dataDir });
  const connectors = createConnectors({ root, dataDir, store, extra: extraConnectors });
  store.ensureMain();

  // ---- 실시간 알림(SSE). 내용은 싣지 않고 "무엇이 바뀌었다"만 보낸다 — 답변 글자 조각(delta)만 예외 ----
  const clients = new Set();
  const emit = (ev) => { const line = `data: ${JSON.stringify(ev)}\n\n`; for (const res of clients) { try { res.write(line); } catch {} } };
  const beat = setInterval(() => { for (const res of clients) { try { res.write(': keep\n\n'); } catch {} } }, 20000);
  beat.unref();

  // ---- 모델 공급자 ----
  let provider = null, providerKey = '';
  function getProvider() {
    if (providerFactory) return providerFactory();
    if (providerMode === 'mock') return provider || (provider = mockProvider());
    const sec = store.secrets(), mode = sec.mode || '', set = store.settings(), which = set.provider || 'anthropic';
    if (which !== 'anthropic') {   // Azure: 리소스 · 키 · 배포 이름이 모두 있어야 한다
      const az = sec.azure, dep = set.azureModel || ''; if (!az || !dep) return null;
      const k = `${which}:${az.resource}:${az.apiKey}:${dep}`;
      if (!provider || providerKey !== k) { provider = (which === 'azure-claude' ? foundryProvider : azureOpenAIProvider)({ resource: az.resource, apiKey: az.apiKey, deployment: dep }); providerKey = k; }
      return provider;
    }
    if (!mode) return null;
    const key = `${mode}:${sec.apiKey || ''}:${sec.workspaceId || ''}`;
    if (!provider || providerKey !== key) { provider = anthropicProvider({ ...(mode === 'key' ? { apiKey: sec.apiKey } : {}), workspaceId: sec.workspaceId || '' }); providerKey = key; }
    return provider;
  }
  const modelState = () => {
    const sec = store.secrets(), set = store.settings(), which = set.provider || 'anthropic', az = sec.azure;
    const azure = az ? { resource: az.resource, hint: `…${az.apiKey.slice(-4)}`, savedAt: az.savedAt || '' } : null;
    if (providerFactory || providerMode === 'mock') return { ready: true, mode: 'mock', azure };
    if (which !== 'anthropic') return { ready: !!(az && set.azureModel), provider: which, mode: sec.mode || '', hint: sec.mode === 'key' && sec.apiKey ? `…${sec.apiKey.slice(-4)}` : '', savedAt: sec.savedAt || '', workspaceId: sec.workspaceId || '', verified: true, needs: !az ? 'azure' : !set.azureModel ? 'deployment' : '', azure };
    // 키는 끝 4자만 — 무엇이 들어 있는지 알아볼 수 있을 만큼만 보여 준다.
    return { ready: !!sec.mode, mode: sec.mode || '', hint: sec.mode === 'key' && sec.apiKey ? `…${sec.apiKey.slice(-4)}` : '', savedAt: sec.savedAt || '',
      workspaceId: sec.workspaceId || '', verified: sec.verified !== false, needs: sec.needs || '', provider: 'anthropic', azure };
  };

  const engine = createEngine({ store, connectors, getProvider, instructions, emit, getWatch: () => watch });
  const brief = createBrief({ store, connectors, getProvider, emit, getWatch: () => watch }); brief.start();
  // 변경 감시: 내 데이터(watch/)와 예제 재생(watch-demo/ — 기록된 모델 응답만 쓰고 내 데이터와 섞이지 않는다)
  const watch = createWatch({ dir: path.join(store.dir, 'watch'), store, getProvider, emit, connectors, notify: osNotify() }); watch.start();
  const submissions = createSubmissions({ root });
  let demo = null;
  function demoSpace(variant) {
    if (demo && !variant) return demo;
    const src = submissions.scenario(); if (!src) return null;
    const tape = recordedProvider(src.tapes), w = demo ? demo.watch : createWatch({ dir: path.join(store.dir, 'watch-demo'), store, getProvider: () => demo.tape, emit });
    const want = Object.hasOwn(src.scenario.variants, variant || '') ? variant : 'a';
    const play = createScenario({ watch: w, scenario: src.scenario, variant: want });
    demo = { watch: w, tape, play, title: want === 'a' ? src.scenario.title : src.scenario.variants[want].title };
    return demo;
  }
  const watchView = (space) => {
    if (space !== 'demo') return { space: 'mine', ...watch.view() };
    const d = demoSpace(); if (!d) return null;
    return { space: 'demo', ...d.watch.view(), inbox: '', demo: { title: d.title, variant: d.play.variant, position: d.play.position(), steps: d.play.steps.map((x) => ({ label: x.label, decide: x.decide || '' })) } };
  };

  // ---- 주인 확인 ----
  // 신원 헤더가 있는 배포: PERSONAL_OWNER 와 같은 계정만. 정해 두지 않았으면 처음 들어온 계정이 주인이 된다(owner.json).
  // 신원 헤더가 없는 단독 실행: 이 머신에서 온 요청만.
  function ownerCheck(req) {
    if (identityHeader) {
      const who = identify && identify(req);
      const email = who && who.email ? String(who.email).toLowerCase() : '';
      if (!email) return { ok: false, code: 401, error: '로그인이 필요합니다.' };
      const fixed = String(ownerEnv || '').toLowerCase();
      if (fixed) return email === fixed ? { ok: true, email } : { ok: false, code: 403, error: '이 개인 에이전트의 주인만 쓸 수 있습니다.' };
      const o = store.owner();
      if (!o) { store.saveOwner(email); return { ok: true, email, claimed: true }; }
      return o.email === email ? { ok: true, email } : { ok: false, code: 403, error: '이 개인 에이전트의 주인만 쓸 수 있습니다.' };
    }
    if (!LOOPBACK.has(bind) && bind !== 'localhost') return { ok: false, code: 403, error: '로그인 없이 바깥에 열린 서버에서는 개인 에이전트를 쓸 수 없습니다(ANA_IDENTITY_HEADER 를 설정하세요).' };
    return LOOPBACK.has(req.socket.remoteAddress) ? { ok: true, email: '' } : { ok: false, code: 403, error: '이 머신에서만 쓸 수 있습니다.' };
  }

  // ---- 화면에 보낼 세션 모양: 모델과 주고받은 원본에서 말풍선·도구 표시만 뽑는다 ----
  const toolLabels = () => {
    const map = { sessions__list: '세션 목록 보기', sessions__create: '새 세션 만들기', memory__save: '기억하기', memory__forget: '기억 지우기', watch__status: '변경 감시 확인', watch__add_agreement: '대상 등록' };
    // DeepAgents 가 가져오는 도구: 계획 · 하위 에이전트 · 세션 안의 작업 파일
    Object.assign(map, { write_todos: '계획 세우기', task: '하위 에이전트에게 맡기기', ls: '작업 파일 · 목록', read_file: '작업 파일 · 읽기', write_file: '작업 파일 · 쓰기', edit_file: '작업 파일 · 고치기', delete: '작업 파일 · 지우기', glob: '작업 파일 · 찾기', grep: '작업 파일 · 검색' });
    for (const c of connectors.list()) for (const t of c.tools) map[`${c.id}__${t.name}`] = `${c.name} · ${t.name}`;
    return map;
  };
  // 답 첫머리의 숨은 반응 표시 <<r:이모지:표정>> — 글에서는 빼고, 내 말에 붙는 반응과 타이리 표정으로 바꾼다.
  // (모델이 가끔 맨 앞에 붙이는 <thinking_mode>…</thinking_mode> 조각도 함께 걷어 낸다)
  const REACT = /^\s*(?:<thinking_mode>[a-z]*<\/thinking_mode>\s*)?(?:<<r:([^:<>\s]{1,12}):([a-z_]{1,12})>>\s*)?/;
  const USER_REACTIONS = ['👍', '❤️', '😂', '🤔', '👏', '😮'];
  function view(s) {
    const labels = toolLabels(), items = [], tools = new Map();
    for (const [mi, m] of s.messages.entries()) {
      if (m.role === 'notice') items.push({ t: 'notice', text: m.text, kind: m.kind || 'info', at: m.at });
      else if (m.role === 'user' && typeof m.content === 'string') items.push({ t: 'user', text: m.content, at: m.at, from: m.from || 'user' });
      else if (m.role === 'user' && m.content.some((b) => b.type === 'tool_result')) {
        for (const b of m.content) if (b.type === 'tool_result' && tools.has(b.tool_use_id)) tools.get(b.tool_use_id).status = b.is_error ? 'error' : 'done';
      } else if (m.role === 'user') {     // 첨부가 달린 말
        items.push({ t: 'user', at: m.at, from: m.from || 'user', text: m.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'),
          files: m.content.filter((b) => b.type === 'attachment').map((b) => ({ id: b.id, name: b.name, kind: b.kind })) });
      } else if (m.role === 'assistant') {
        // 출처가 붙은 답은 글 블록이 여러 조각으로 온다 — 도구가 끼어들기 전까지는 한 말풍선으로 잇는다.
        let cur = null;
        const looked = [];     // 검색 결과로 받은 주소(인용 표시가 없는 답에서 '찾아본 곳'으로 보여 준다)
        const flush = () => {
          if (cur) {
            const r = REACT.exec(cur.text);
            if (r) cur.text = cur.text.slice(r[0].length);
            if (r && r[1]) {
              cur.mood = r[2];
              for (let k = items.length - 1; k >= 0; k--) if (items[k].t === 'user') { if (!items[k].react) items[k].react = r[1]; break; }
            }
          }
          if (cur && cur.text.trim()) { if (!cur.sources.length && looked.length) { cur.sources = looked.slice(0, 5); cur.looked = true; } items.push(cur); }
          cur = null;
        };
        for (const b of m.content || []) {
          if (b.type === 'text') {
            cur = cur || { t: 'agent', text: '', at: m.at, sources: [], mi, ...(m.userReact ? { myReact: m.userReact } : {}) };
            cur.text += b.text;
            for (const c of b.citations || []) if (c.url && !cur.sources.some((x) => x.url === c.url) && cur.sources.length < 12) cur.sources.push({ url: c.url, title: String(c.title || c.url).slice(0, 120) });
          } else if (b.type === 'tool_use') {
            flush();
            const it = { t: 'tool', id: b.id, name: b.name, label: labels[b.name] || b.name, status: 'running', at: m.at };
            if (b.name === 'sessions__create' && b.input && b.input.title) it.detail = String(b.input.title).slice(0, 80);
            tools.set(b.id, it); items.push(it);
          } else if (b.type === 'server_tool_use' && b.name === 'web_search') {
            flush();
            const it = { t: 'tool', id: b.id, name: b.name, label: '웹 검색', detail: String((b.input && b.input.query) || '').slice(0, 100), status: 'running', at: m.at };
            tools.set(b.id, it); items.push(it);
          } else if (b.type === 'web_search_tool_result' && tools.has(b.tool_use_id)) {
            tools.get(b.tool_use_id).status = Array.isArray(b.content) ? 'done' : 'error';     // 성공이면 목록, 실패면 오류 객체
          }
          if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
            for (const r of b.content) if (r && r.url && !looked.some((x) => x.url === r.url)) looked.push({ url: r.url, title: String(r.title || r.url).slice(0, 120) });
          }
        }
        flush();
      }
    }
    // 서버 쪽 도구는 응답이 끝나면 더 돌지 않는다 — 결과 블록이 없어도 '도는 중'으로 남기지 않는다.
    if (!engine.busy(s.id)) for (const it of tools.values()) if (it.status === 'running' && it.name === 'web_search') it.status = 'done';
    return { id: s.id, title: s.title, mission: s.mission, greeting: s.greeting || '', starters: s.starters || [], dueDate: s.dueDate || '', daysLeft: s.dueDate ? brief.dday(s.dueDate) : null, createdBy: s.createdBy, main: s.id === store.MAIN, busy: engine.busy(s.id), pending: s.pending, work: workOf(s), items };
  }
  // 세션의 DeepAgents 작업 상태: 계획(todos)과 가상 파일. 화면의 작업 패널이 쓴다.
  const fileText = (f) => (f && Array.isArray(f.content) ? f.content.join('\n') : String((f && f.content) || ''));
  const workOf = (s) => {
    const d = s.deep || {};
    const todos = (Array.isArray(d.todos) ? d.todos : []).slice(0, 50).map((t) => ({ text: String(t.content || '').slice(0, 300), status: ['pending', 'in_progress', 'completed'].includes(t.status) ? t.status : 'pending' }));
    const files = Object.entries(d.files || {}).filter(([p]) => !p.startsWith('/large_tool_results/') && !p.startsWith('/conversation_history/')).slice(0, 100)
      .map(([p, f]) => ({ path: p, size: Buffer.byteLength(fileText(f)), modifiedAt: (f && f.modified_at) || '' })).sort((x, y) => String(y.modifiedAt).localeCompare(String(x.modifiedAt)));
    return { todos, files, summarized: d.summarized || '' };
  };
  const sessions = () => store.list().map((x) => ({ ...x, busy: engine.busy(x.id) }));
  const publicSettings = () => { const s = store.settings(); return { provider: s.provider || 'anthropic', azureModel: s.azureModel || '', model: s.model, effort: s.effort, agentName: s.agentName, about: s.about, budgetUsd: s.budgetUsd || 0, memoryConfirm: s.memoryConfirm !== false }; };
  const hasTyri = fs.existsSync(path.join(__dirname, 'tyri', 'neutral.webp'));

  function serveStatic(req, res, p) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return true; }
    const m = /^\/personal\/(ui|tyri)\/([a-z0-9_.-]+)$/i.exec(p);
    const type = m && STATIC[path.extname(m[2]).toLowerCase()];
    const file = m && path.join(__dirname, m[1], m[2]);
    if (!type || !fs.existsSync(file)) return sendJson(res, 404, { error: 'not found' }), true;
    res.writeHead(200, { 'content-type': type, 'cache-control': m[1] === 'tyri' ? 'public, max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(req.method === 'HEAD' ? '' : fs.readFileSync(file));
    return true;
  }

  async function handle(req, res, url) {
    const p = url.pathname;
    if (p.startsWith('/personal/')) return serveStatic(req, res, p);
    if (!p.startsWith('/api/personal/')) return false;
    if (!enabled) return sendJson(res, 404, { error: 'personal agent is off (PERSONAL_ENABLED=0)' }), true;
    const own = ownerCheck(req);
    if (!own.ok) return sendJson(res, own.code, { error: own.error }), true;
    const rest = p.slice('/api/personal/'.length).split('/').filter(Boolean), [a, b, c, d] = rest, method = req.method;
    const json = (code, obj) => (sendJson(res, code, obj), true);
    let body = null;
    if (method === 'POST' || method === 'DELETE') {
      if (!csrfOk(req)) return json(403, { error: 'forbidden (origin/content-type)' });
      body = await jsonBody(req, res, a === 'attachments' ? 12_000_000 : 200_000); if (!body) return true;   // 첨부는 base64 로 온다(파일당 8MB)
    }

    if (a === 'state' && method === 'GET') return json(200, { owner: own.email, model: modelState(), settings: publicSettings(), models: MODELS, providers: PROVIDERS, efforts: EFFORTS,
      sessions: sessions(), connectors: connectors.list(), memory: store.memory(), tyri: hasTyri, brief: brief.view() });

    if (a === 'stream' && method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      res.write(': hello\n\n');
      clients.add(res); req.on('close', () => clients.delete(res));
      return true;
    }

    // 모델 키 넣기: 비용 없는 호출로 확인한 뒤에만 저장한다. 값은 다시 내보내지 않는다.
    if (a === 'setup' && !b && method === 'POST') {
      if (providerFactory || providerMode === 'mock') return json(200, { ok: true, model: modelState() });
      const old = store.secrets();
      const mode = body.mode === 'machine' ? 'machine' : 'key';
      // apiKey 를 비워 보내면 저장된 키를 그대로 쓴다(워크스페이스 ID 만 바꿀 때).
      const apiKey = mode === 'key' ? (String(body.apiKey || '').trim() || old.apiKey || '') : '';
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : (old.workspaceId || '');
      if (mode === 'key' && (apiKey.length < 20 || /\s/.test(apiKey))) return json(400, { error: '키 모양이 올바르지 않습니다.' });
      if (workspaceId && !/^[A-Za-z0-9_-]{4,80}$/.test(workspaceId)) return json(400, { error: '워크스페이스 ID 모양이 올바르지 않습니다(wrkspc_…).' });
      const keep = { ...(old.keys ? { keys: old.keys } : {}), ...(old.azure ? { azure: old.azure } : {}) };
      const base = { ...keep, mode, ...(mode === 'key' ? { apiKey } : {}), ...(workspaceId ? { workspaceId } : {}), savedAt: new Date().toISOString() };
      try { await anthropicProvider({ ...(mode === 'key' ? { apiKey } : {}), workspaceId }).check(); }
      catch (e) {
        // 키는 맞지만 워크스페이스를 알려 줘야 하는 경우: 키는 저장해 두고, 무엇이 더 필요한지 알린다.
        if (needsWorkspace(e)) { store.saveSecrets({ ...base, verified: false, needs: 'workspace' }); provider = null; return json(200, { ok: true, model: modelState(), needs: 'workspace', message: explain(e).message }); }
        const x = explain(e);
        return json(400, { error: mode === 'machine' && x.code === 'error' ? '이 머신에서 쓸 수 있는 Claude API 자격을 찾지 못했습니다.' : x.message });
      }
      store.saveSecrets({ ...base, verified: true });
      provider = null;
      return json(200, { ok: true, model: modelState() });
    }
    // Azure(Microsoft Foundry) 리소스와 키: 같은 리소스의 모델 목록으로 확인한 뒤에만 저장한다. 값은 다시 내보내지 않는다.
    if (a === 'setup' && b === 'azure' && method === 'POST') {
      const old = store.secrets(), raw = String(body.resource || '').trim().toLowerCase();
      const resource = (raw.match(/^https?:\/\/([a-z0-9-]+)\.(?:openai\.azure\.com|services\.ai\.azure\.com|cognitiveservices\.azure\.com)/) || [])[1] || raw || (old.azure && old.azure.resource) || '';
      const apiKey = String(body.apiKey || '').trim() || (old.azure && old.azure.apiKey) || '';
      if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(resource)) return json(400, { error: '리소스 이름 또는 엔드포인트 주소 모양이 올바르지 않습니다(예: my-foundry).' });
      if (apiKey.length < 20 || /\s/.test(apiKey)) return json(400, { error: '키 모양이 올바르지 않습니다.' });
      if (!(providerFactory || providerMode === 'mock')) { try { await azureCheck({ resource, apiKey }); } catch (e) { return json(400, { error: explain(e).message }); } }
      store.saveSecrets({ ...old, azure: { resource, apiKey, savedAt: new Date().toISOString() } }); provider = null;
      return json(200, { ok: true, model: modelState() });
    }
    if (a === 'setup' && b === 'azure' && method === 'DELETE') { const { azure, ...rest } = store.secrets(); store.saveSecrets(rest); provider = null; return json(200, { ok: true, model: modelState() }); }
    if (a === 'setup' && method === 'DELETE') { const o = store.secrets(), k = o.keys; store.saveSecrets({ ...(k ? { keys: k } : {}), ...(o.azure ? { azure: o.azure } : {}) }); provider = null; return json(200, { ok: true, model: modelState() }); }

    // Submissions 탭: 출품 목록과 문서
    if (a === 'submissions' && method === 'GET') {
      if (!b) return json(200, { submissions: submissions.list() });
      if (c === 'file' && submissions.serve(req, res, b, rest.slice(3).join('/'))) return true;
      return json(404, { error: 'not found' });
    }

    // 변경 감시
    if (a === 'watch') {
      const fail = (e) => { if (e && e.userFacing) return json(e.code || 400, { error: e.message }); throw e; };
      if (!b && method === 'GET') { const v = watchView(url.searchParams.get('space')); return v ? json(200, v) : json(404, { error: '예제 시나리오가 없습니다.' }); }
      try {
        if (b === 'demo' && method === 'POST') {
          const cur = demoSpace(); if (!cur) return json(404, { error: '예제 시나리오가 없습니다.' });
          if (cur.watch.busy()) return json(409, { error: '앞의 이벤트를 판단하는 중입니다.' });
          if (c === 'reset') demoSpace(String(body.variant || 'a'));
          else if (c === 'next') cur.play.next();
          else return json(404, { error: 'not found' });
          return json(200, watchView('demo'));
        }
        if (b === 'events' && method === 'POST') { watch.receive(body); return json(202, watchView()); }
        if (b === 'profile' && method === 'POST') { watch.setProfile(body); return json(200, watchView()); }
        if (b === 'notify' && method === 'POST') { watch.setNotify(body.on === true); return json(200, watchView()); }
        if (b === 'runs' && c && d === 'draft' && method === 'POST') { await watch.mailDraft(c); return json(200, watchView()); }
        if (b === 'gmail' && method === 'POST') { watch.setGmail(body.on === true); return json(200, watchView()); }
        if (b === 'agreements' && c === 'draft' && method === 'POST') return json(200, draftAgreement(body.text));
        if (b === 'agreements' && !c && method === 'POST') { watch.saveAgreement(body); return json(200, watchView()); }
        if (b === 'agreements' && c && method === 'DELETE') return watch.removeAgreement(c) ? json(200, watchView()) : json(404, { error: 'not found' });
        if (b === 'runs' && c && d === 'ack' && method === 'POST') { watch.ack(c); return json(200, watchView()); }
        if (b === 'runs' && c && d === 'retry' && method === 'POST') { watch.retry(c); return json(202, watchView()); }
        if (b === 'runs' && c && d === 'settle' && method === 'POST') { watch.settle(c, String(body.outcome || '')); return json(200, watchView()); }
        if (b === 'runs' && c && d === 'granted' && method === 'POST') { watch.confirmGrant(c); return json(202, watchView()); }
        if (b === 'notes' && !c && method === 'POST') { watch.addNote(body.text, String(body.run || '')); return json(200, watchView()); }
        if (b === 'notes' && c && method === 'DELETE') return watch.removeNote(c) ? json(200, watchView()) : json(404, { error: 'not found' });
        if (b === 'runs' && c && ['approve', 'reject'].includes(d) && method === 'POST') { watch.decide(c, d === 'approve', body); return json(200, watchView()); }
      } catch (e) { return fail(e); }
      return json(404, { error: 'not found' });
    }

    // Design 탭: 구조 설계 문서와 그림. 문서는 저장소의 docs/personal-agent/DESIGN.md, 그림은 design/<이름>(.dark).svg
    if (a === 'design' && !b && method === 'GET') {
      const dir = path.join(root, 'docs', 'personal-agent');
      let md = '', updatedAt = '';
      try { md = fs.readFileSync(path.join(dir, 'DESIGN.md'), 'utf8'); updatedAt = fs.statSync(path.join(dir, 'DESIGN.md')).mtime.toISOString(); } catch {}
      const diagrams = {};
      for (const m of md.matchAll(/\{\{diagram:([a-z0-9-]{1,40})\}\}/g)) {
        const read = (f) => { try { return fs.readFileSync(path.join(dir, 'design', f), 'utf8'); } catch { return ''; } };
        diagrams[m[1]] = { light: read(`${m[1]}.svg`), dark: read(`${m[1]}.dark.svg`) };
      }
      return json(200, { md, updatedAt, diagrams });
    }
    // Design 문서에 넣은 화면 갈무리: docs/personal-agent/design/shots/<이름>.png ({{shot:이름}})
    if (a === 'design' && b === 'shot' && c && method === 'GET') {
      if (!/^[a-z0-9-]{1,40}\.png$/.test(c)) return json(404, { error: 'not found' });
      let buf; try { buf = fs.readFileSync(path.join(root, 'docs', 'personal-agent', 'design', 'shots', c)); } catch { return json(404, { error: 'not found' }); }
      res.writeHead(200, { 'content-type': 'image/png', 'content-length': buf.length, 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff' });
      res.end(buf); return true;
    }

    // 첨부 올리기: 이미지·PDF·텍스트만. 내용은 주인만 다시 받을 수 있다.
    if (a === 'attachments' && !b && method === 'POST') {
      const mime = String(body.mime || '').toLowerCase().split(';')[0].trim(), name = String(body.name || 'file');
      let buf; try { buf = Buffer.from(String(body.data || ''), 'base64'); } catch { buf = null; }
      if (!buf || !buf.length) return json(400, { error: '빈 파일입니다.' });
      if (buf.length > 8_000_000) return json(413, { error: '파일이 너무 큽니다(파일당 8MB 까지).' });
      const head = buf.subarray(0, 12), hex = head.toString('hex');
      const image = { 'image/png': hex.startsWith('89504e47'), 'image/jpeg': hex.startsWith('ffd8ff'), 'image/gif': head.toString('latin1').startsWith('GIF8'), 'image/webp': head.toString('latin1', 8, 12) === 'WEBP' };
      let kind = '';
      if (mime in image) { if (!image[mime]) return json(400, { error: '이미지 파일이 아닙니다.' }); kind = 'image'; }
      else if (mime === 'application/pdf') { if (!head.toString('latin1').startsWith('%PDF')) return json(400, { error: 'PDF 파일이 아닙니다.' }); kind = 'pdf'; }
      else if (/^text\//.test(mime) || /^application\/(json|xml|x-yaml|yaml|csv)$/.test(mime) || /\.(txt|md|csv|json|ya?ml|xml|log|js|ts|py|html|css|sql|sh)$/i.test(name)) {
        if (buf.subarray(0, 8000).includes(0)) return json(400, { error: '텍스트 파일이 아닙니다.' });
        if (buf.length > 400_000) return json(413, { error: '텍스트 파일은 400KB 까지 붙일 수 있습니다. 나눠서 붙여 주세요.' });
        kind = 'text';
      } else return json(415, { error: '이미지(PNG·JPEG·GIF·WebP), PDF, 텍스트 파일만 붙일 수 있습니다.' });
      const meta = store.addAttachment({ name, mime: kind === 'text' ? 'text/plain' : mime, kind, buf });
      return json(200, { ok: true, attachment: { id: meta.id, name: meta.name, kind: meta.kind, size: meta.size } });
    }
    if (a === 'attachments' && b && method === 'GET') {
      const meta = store.attachment(b);
      if (!meta) return json(404, { error: 'not found' });
      const inline = meta.kind === 'image';
      res.writeHead(200, { 'content-type': inline ? meta.mime : 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=3600',
        'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(meta.name)}`, 'content-security-policy': "default-src 'none'" });
      res.end(store.attachmentData(b));
      return true;
    }

    // 키·토큰 등록부. 값은 받기만 하고 내보내지 않는다(끝 4자와 저장 시각만).
    if (a === 'keys') {
      const listKeys = () => {
        const saved = store.keys(), fields = connectors.secretFields(), seen = new Set(fields.map((f) => f.name));
        const row = (name, label, extra = {}) => { const k = saved[name]; return { name, label, set: !!k, hint: k ? `…${String(k.value).slice(-4)}` : '', note: k ? k.note : '', savedAt: k ? k.savedAt : '', ...extra }; };
        return [...fields.map((f) => row(f.name, f.label, { declared: true, required: f.required })), ...Object.keys(saved).filter((n) => !seen.has(n)).sort().map((n) => row(n, n, { declared: false }))];
      };
      if (!b && method === 'GET') return json(200, { model: modelState(), keys: listKeys() });
      if (!b && method === 'POST') {
        const name = String(body.name || '').trim(), value = String(body.value || '').trim();
        if (!store.KEY_NAME.test(name)) return json(400, { error: '이름은 영문자로 시작하고 영문·숫자·_ . - 만 쓸 수 있습니다.' });
        if (!value || value.length > 8000) return json(400, { error: '값이 비었거나 너무 깁니다.' });
        store.setKey(name, value, body.note);
        return json(200, { ok: true, keys: listKeys() });
      }
      if (b && method === 'DELETE') return json(store.removeKey(b) ? 200 : 404, { ok: true, keys: listKeys() });
    }

    // 사용량: 일별·모델별·세션별 합계와 예상 비용
    if (a === 'usage' && method === 'GET') {
      const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 14));
      const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (days - 1));
      const rows = store.usage(start.getTime());
      const zero = () => ({ calls: 0, in: 0, out: 0, cacheRead: 0, cacheWrite: 0, searches: 0, cost: 0, unpriced: 0 });
      const add = (t, r) => { const c = costUsd(r); t.calls++; t.in += r.in || 0; t.out += r.out || 0; t.cacheRead += r.cacheRead || 0; t.cacheWrite += r.cacheWrite || 0; t.searches += r.searches || 0; if (c === null) t.unpriced++; else t.cost += c; return t; };
      const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const byDay = new Map(), byModel = new Map(), bySession = new Map(), total = zero(), today = zero(), todayKey = dayKey(new Date());
      for (let i = 0; i < days; i++) { const d = new Date(start); d.setDate(d.getDate() + i); byDay.set(dayKey(d), zero()); }
      for (const r of rows) {
        const k = dayKey(new Date(r.at));
        add(total, r); if (byDay.has(k)) add(byDay.get(k), r); if (k === todayKey) add(today, r);
        add(byModel.get(r.model) || byModel.set(r.model, zero()).get(r.model), r);
        add(bySession.get(r.session) || bySession.set(r.session, zero()).get(r.session), r);
      }
      const title = (id) => { if (id === 'watch') return '변경 감시'; const x = store.load(id); return x ? x.title : '(지운 세션)'; };
      const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
      const month = store.usage(m0.getTime()).reduce((t, r) => add(t, r), zero());
      return json(200, { days, total, today, month: { cost: month.cost, calls: month.calls, budgetUsd: store.settings().budgetUsd || 0 },
        byDay: [...byDay].map(([day, t]) => ({ day, ...t })),
        byModel: [...byModel].map(([model, t]) => ({ model, ...t })).sort((x, y) => y.cost - x.cost),
        bySession: [...bySession].map(([id, t]) => ({ id, title: title(id), ...t })).sort((x, y) => y.cost - x.cost).slice(0, 30) });
    }

    if (a === 'settings' && method === 'POST') {
      const patch = {};
      if (typeof body.model === 'string' && /^[a-z0-9.-]{3,60}$/.test(body.model)) patch.model = body.model;
      if (PROVIDERS.some((p) => p.id === body.provider)) patch.provider = body.provider;
      if (typeof body.azureModel === 'string' && /^[A-Za-z0-9._-]{0,64}$/.test(body.azureModel.trim())) patch.azureModel = body.azureModel.trim();
      if (EFFORTS.includes(body.effort)) patch.effort = body.effort;
      if (typeof body.agentName === 'string') patch.agentName = body.agentName.trim().slice(0, 30) || '타이리';
      if (typeof body.about === 'string') patch.about = body.about.slice(0, 4000);
      if (typeof body.memoryConfirm === 'boolean') patch.memoryConfirm = body.memoryConfirm;
      if (body.budgetUsd !== undefined) { const v = Number(body.budgetUsd); if (!(v >= 0 && v <= 100000)) return json(400, { error: '예산은 0 이상의 숫자여야 합니다(0 = 한도 없음).' }); patch.budgetUsd = Math.round(v * 100) / 100; }
      store.saveSettings(patch);
      return json(200, { ok: true, settings: publicSettings() });
    }

    // OAuth 로그인: 시작(동의 화면으로 이동) → 콜백(코드 교환 · 토큰 저장) → 화면으로 복귀. 토큰은 화면에 내보내지 않는다.
    if (a === 'oauth') {
      const page = (title, msg) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
        res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font:16px system-ui;max-width:520px;margin:18vh auto;padding:0 20px;line-height:1.6"><h2>${title}</h2><p>${msg}</p><p><a href="/#/work">개인 에이전트로 돌아가기</a></p>`); return true; };
      const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
      if (b === 'callback' && method === 'GET') {
        if (url.searchParams.get('error')) return page('로그인이 취소되었습니다', `Google 응답: ${esc(url.searchParams.get('error'))}`);
        try { const r = await connectors.oauth.finish(String(url.searchParams.get('state') || ''), String(url.searchParams.get('code') || '')); emit({ type: 'connectors' }); return page('Google 계정이 연결되었습니다', `${esc(r.account || '계정')} — 이제 연결 화면에서 Gmail · Google Calendar 를 켜면 됩니다.`); }
        catch (e) { return page('로그인을 마치지 못했습니다', esc(e.userFacing ? e.message : '알 수 없는 오류입니다. 다시 시도해 주세요.')); }
      }
      if (b && c === 'start' && method === 'GET') {
        let origin; try { origin = new URL(String(url.searchParams.get('origin') || '')).origin; } catch { origin = ''; }
        if (!/^https?:\/\//.test(origin)) return json(400, { error: 'origin required' });
        let to; try { to = connectors.oauth.start(b, `${origin}/api/personal/oauth/callback`); } catch (e) { return page('로그인을 시작할 수 없습니다', esc(e.userFacing ? e.message : '알 수 없는 오류입니다.')); }
        if (!to) return json(404, { error: 'no such connector' });
        res.writeHead(302, { location: to, 'cache-control': 'no-store' }); res.end(); return true;
      }
      if (b && c === 'disconnect' && method === 'POST') { await connectors.oauth.disconnect(b); emit({ type: 'connectors' }); return json(200, { ok: true, connectors: connectors.list() }); }
      return json(404, { error: 'not found' });
    }

    if (a === 'connectors' && b && method === 'POST') {
      const st = connectors.setState(b, body);
      return st ? (emit({ type: 'connectors' }), json(200, { ok: true, connectors: connectors.list() })) : json(404, { error: 'no such connector' });
    }

    if (a === 'memory' && b && method === 'DELETE') { const ok = store.removeMemory(b); emit({ type: 'memory' }); return json(ok ? 200 : 404, { ok, memory: store.memory() }); }

    // 아침 묶음: 오늘 카드 보기 · 지금 만들기 · 켜기/시각 · 카드에 👍/👎/치우기
    if (a === 'brief') {
      if (!b && method === 'GET') return json(200, brief.view());
      if (b === 'settings' && method === 'POST') { if (!brief.setConf(body)) return json(400, { error: '시각은 0–23 사이의 숫자여야 합니다.' }); return json(200, brief.view()); }
      if (b === 'run' && method === 'POST') { const out = await brief.generate({ force: true }); return json(out.error ? 409 : 200, { ...brief.view(), ...(out.error ? { error: out.error } : {}) }); }
      if (b && c === 'feedback' && method === 'POST') {
        if (!['up', 'down', 'dismiss'].includes(body.vote)) return json(400, { error: 'vote: up | down | dismiss' });
        return brief.vote(b, body.vote) ? json(200, brief.view()) : json(404, { error: 'no such card' });
      }
      return json(404, { error: 'not found' });
    }

    if (a === 'sessions') {
      if (!b && method === 'GET') return json(200, { sessions: sessions() });
      if (!b && method === 'POST') { const s = store.create({ title: body.title, mission: body.mission, dueDate: body.dueDate, createdBy: 'user' }); emit({ type: 'sessions' }); return json(200, { ok: true, session: view(s) }); }
      const s = engine.session(b);
      if (!s) return json(404, { error: 'no such session' });
      if (!c && method === 'GET') return json(200, { session: view(s) });
      if (!c && method === 'POST') {       // 제목·미션 고치기
        if (typeof body.title === 'string' && body.title.trim()) s.title = body.title.trim().slice(0, 80);
        if (typeof body.mission === 'string') s.mission = body.mission.trim().slice(0, 4000);
        if (typeof body.dueDate === 'string' && (body.dueDate === '' || /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate))) s.dueDate = body.dueDate;
        store.save(s); emit({ type: 'sessions' }); emit({ type: 'session', id: s.id });
        return json(200, { ok: true, session: view(s) });
      }
      if (!c && method === 'DELETE') {
        if (s.id === store.MAIN) return json(400, { error: '메인 세션은 지울 수 없습니다.' });
        engine.stop(s.id); store.remove(s.id); emit({ type: 'sessions' });
        return json(200, { ok: true });
      }
      if (c === 'messages' && method === 'POST') {
        const text = String(body.text || '').trim();
        if (!text && !(Array.isArray(body.attachments) && body.attachments.length)) return json(400, { error: 'empty' });
        if (text.length > 30000) return json(413, { error: '메시지가 너무 깁니다.' });
        const atts = Array.isArray(body.attachments) ? body.attachments.slice(0, 4).map(String).filter((x) => store.attachment(x)) : [];
        const r = await engine.send(s.id, text, { attachments: atts });
        return r.ok ? json(202, { ok: true }) : json(r.code, { error: r.error === 'busy' ? '아직 앞의 답변을 쓰는 중입니다.' : r.error });
      }
      // 가상 파일 하나 보기 · 내려받기(download=1). 세션 상태에 있는 경로만.
      if (c === 'files' && method === 'GET') {
        const want = String(url.searchParams.get('path') || ''), f = ((s.deep || {}).files || {})[want];
        if (!f) return json(404, { error: 'no such file' });
        const content = fileText(f);
        if (url.searchParams.get('download') !== '1') return json(200, { path: want, content: content.slice(0, 400000), truncated: content.length > 400000, modifiedAt: f.modified_at || '' });
        const name = (want.split('/').pop() || 'file.txt').replace(/[^\w.\-가-힣 ]/g, '_');
        res.writeHead(200, { 'content-type': 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`, 'content-security-policy': "default-src 'none'" });
        res.end(content); return true;
      }
      // 답변에 내가 붙이는 반응(이모지 하나). 같은 것을 다시 누르면 뗀다.
      if (c === 'react' && method === 'POST') {
        const m = s.messages[Number(body.mi)];
        if (!m || m.role !== 'assistant') return json(404, { error: 'not found' });
        if (body.emoji && !USER_REACTIONS.includes(body.emoji)) return json(400, { error: 'unknown reaction' });
        if (!body.emoji || m.userReact === body.emoji) delete m.userReact; else m.userReact = body.emoji;
        store.save(s); emit({ type: 'session', id: s.id });
        return json(200, { ok: true, react: m.userReact || '' });
      }
      if (c === 'stop' && method === 'POST') return json(200, { ok: engine.stop(s.id) });
      if (c === 'approve' && method === 'POST') return json(200, { ok: engine.approve(s.id, String(body.toolUseId || ''), body.ok === true) });
    }
    return json(404, { error: 'not found' });
  }

  return { handle, engine, store, connectors, brief, watch, close: () => { clearInterval(beat); brief.stop(); watch.close(); if (demo) demo.watch.close(); engine.stopAll(); for (const res of clients) { try { res.end(); } catch {} } } };
}

module.exports = { createPersonalApi };
