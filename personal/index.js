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
const { instructions } = require('./instructions');
const { anthropicProvider, mockProvider, explain, needsWorkspace, costUsd, MODELS, EFFORTS } = require('./provider');

const STATIC = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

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
    const sec = store.secrets(), mode = sec.mode || '';
    if (!mode) return null;
    const key = `${mode}:${sec.apiKey || ''}:${sec.workspaceId || ''}`;
    if (!provider || providerKey !== key) { provider = anthropicProvider({ ...(mode === 'key' ? { apiKey: sec.apiKey } : {}), workspaceId: sec.workspaceId || '' }); providerKey = key; }
    return provider;
  }
  const modelState = () => {
    if (providerFactory || providerMode === 'mock') return { ready: true, mode: 'mock' };
    const sec = store.secrets();
    // 키는 끝 4자만 — 무엇이 들어 있는지 알아볼 수 있을 만큼만 보여 준다.
    return { ready: !!sec.mode, mode: sec.mode || '', hint: sec.mode === 'key' && sec.apiKey ? `…${sec.apiKey.slice(-4)}` : '', savedAt: sec.savedAt || '',
      workspaceId: sec.workspaceId || '', verified: sec.verified !== false, needs: sec.needs || '' };
  };

  const engine = createEngine({ store, connectors, getProvider, instructions, emit });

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
    const map = { sessions__list: '세션 목록 보기', sessions__create: '새 세션 만들기', memory__save: '기억하기', memory__forget: '기억 지우기' };
    for (const c of connectors.list()) for (const t of c.tools) map[`${c.id}__${t.name}`] = `${c.name} · ${t.name}`;
    return map;
  };
  function view(s) {
    const labels = toolLabels(), items = [], tools = new Map();
    for (const m of s.messages) {
      if (m.role === 'notice') items.push({ t: 'notice', text: m.text, kind: m.kind || 'info', at: m.at });
      else if (m.role === 'user' && typeof m.content === 'string') items.push({ t: 'user', text: m.content, at: m.at, from: m.from || 'user' });
      else if (m.role === 'user') {
        for (const b of m.content) if (b.type === 'tool_result' && tools.has(b.tool_use_id)) tools.get(b.tool_use_id).status = b.is_error ? 'error' : 'done';
      } else if (m.role === 'assistant') {
        for (const b of m.content || []) {
          if (b.type === 'text' && b.text.trim()) items.push({ t: 'agent', text: b.text, at: m.at });
          else if (b.type === 'tool_use') {
            const it = { t: 'tool', id: b.id, name: b.name, label: labels[b.name] || b.name, status: 'running', at: m.at };
            if (b.name === 'sessions__create' && b.input && b.input.title) it.detail = String(b.input.title).slice(0, 80);
            tools.set(b.id, it); items.push(it);
          }
        }
      }
    }
    return { id: s.id, title: s.title, mission: s.mission, createdBy: s.createdBy, main: s.id === store.MAIN, busy: engine.busy(s.id), pending: s.pending, items };
  }
  const sessions = () => store.list().map((x) => ({ ...x, busy: engine.busy(x.id) }));
  const publicSettings = () => { const s = store.settings(); return { model: s.model, effort: s.effort, agentName: s.agentName, about: s.about }; };
  const hasTyri = fs.existsSync(path.join(__dirname, 'tyri', 'neutral.png'));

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
    const rest = p.slice('/api/personal/'.length).split('/').filter(Boolean), [a, b, c] = rest, method = req.method;
    const json = (code, obj) => (sendJson(res, code, obj), true);
    let body = null;
    if (method === 'POST' || method === 'DELETE') {
      if (!csrfOk(req)) return json(403, { error: 'forbidden (origin/content-type)' });
      body = await jsonBody(req, res, 200_000); if (!body) return true;
    }

    if (a === 'state' && method === 'GET') return json(200, { owner: own.email, model: modelState(), settings: publicSettings(), models: MODELS, efforts: EFFORTS,
      sessions: sessions(), connectors: connectors.list(), memory: store.memory(), tyri: hasTyri });

    if (a === 'stream' && method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      res.write(': hello\n\n');
      clients.add(res); req.on('close', () => clients.delete(res));
      return true;
    }

    // 모델 키 넣기: 비용 없는 호출로 확인한 뒤에만 저장한다. 값은 다시 내보내지 않는다.
    if (a === 'setup' && method === 'POST') {
      if (providerFactory || providerMode === 'mock') return json(200, { ok: true, model: modelState() });
      const old = store.secrets();
      const mode = body.mode === 'machine' ? 'machine' : 'key';
      // apiKey 를 비워 보내면 저장된 키를 그대로 쓴다(워크스페이스 ID 만 바꿀 때).
      const apiKey = mode === 'key' ? (String(body.apiKey || '').trim() || old.apiKey || '') : '';
      const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : (old.workspaceId || '');
      if (mode === 'key' && (apiKey.length < 20 || /\s/.test(apiKey))) return json(400, { error: '키 모양이 올바르지 않습니다.' });
      if (workspaceId && !/^[A-Za-z0-9_-]{4,80}$/.test(workspaceId)) return json(400, { error: '워크스페이스 ID 모양이 올바르지 않습니다(wrkspc_…).' });
      const keep = { ...(old.keys ? { keys: old.keys } : {}) };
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
    if (a === 'setup' && method === 'DELETE') { const k = store.secrets().keys; store.saveSecrets(k ? { keys: k } : {}); provider = null; return json(200, { ok: true, model: modelState() }); }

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
      const zero = () => ({ calls: 0, in: 0, out: 0, cacheRead: 0, cacheWrite: 0, cost: 0, unpriced: 0 });
      const add = (t, r) => { const c = costUsd(r); t.calls++; t.in += r.in || 0; t.out += r.out || 0; t.cacheRead += r.cacheRead || 0; t.cacheWrite += r.cacheWrite || 0; if (c === null) t.unpriced++; else t.cost += c; return t; };
      const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const byDay = new Map(), byModel = new Map(), bySession = new Map(), total = zero(), today = zero(), todayKey = dayKey(new Date());
      for (let i = 0; i < days; i++) { const d = new Date(start); d.setDate(d.getDate() + i); byDay.set(dayKey(d), zero()); }
      for (const r of rows) {
        const k = dayKey(new Date(r.at));
        add(total, r); if (byDay.has(k)) add(byDay.get(k), r); if (k === todayKey) add(today, r);
        add(byModel.get(r.model) || byModel.set(r.model, zero()).get(r.model), r);
        add(bySession.get(r.session) || bySession.set(r.session, zero()).get(r.session), r);
      }
      const title = (id) => { const x = store.load(id); return x ? x.title : '(지운 세션)'; };
      return json(200, { days, total, today,
        byDay: [...byDay].map(([day, t]) => ({ day, ...t })),
        byModel: [...byModel].map(([model, t]) => ({ model, ...t })).sort((x, y) => y.cost - x.cost),
        bySession: [...bySession].map(([id, t]) => ({ id, title: title(id), ...t })).sort((x, y) => y.cost - x.cost).slice(0, 30) });
    }

    if (a === 'settings' && method === 'POST') {
      const patch = {};
      if (typeof body.model === 'string' && /^[a-z0-9.-]{3,60}$/.test(body.model)) patch.model = body.model;
      if (EFFORTS.includes(body.effort)) patch.effort = body.effort;
      if (typeof body.agentName === 'string') patch.agentName = body.agentName.trim().slice(0, 30) || '타이리';
      if (typeof body.about === 'string') patch.about = body.about.slice(0, 4000);
      store.saveSettings(patch);
      return json(200, { ok: true, settings: publicSettings() });
    }

    if (a === 'connectors' && b && method === 'POST') {
      const st = connectors.setState(b, body);
      return st ? (emit({ type: 'connectors' }), json(200, { ok: true, connectors: connectors.list() })) : json(404, { error: 'no such connector' });
    }

    if (a === 'memory' && b && method === 'DELETE') { const ok = store.removeMemory(b); emit({ type: 'memory' }); return json(ok ? 200 : 404, { ok, memory: store.memory() }); }

    if (a === 'sessions') {
      if (!b && method === 'GET') return json(200, { sessions: sessions() });
      if (!b && method === 'POST') { const s = store.create({ title: body.title, mission: body.mission, createdBy: 'user' }); emit({ type: 'sessions' }); return json(200, { ok: true, session: view(s) }); }
      const s = engine.session(b);
      if (!s) return json(404, { error: 'no such session' });
      if (!c && method === 'GET') return json(200, { session: view(s) });
      if (!c && method === 'POST') {       // 제목·미션 고치기
        if (typeof body.title === 'string' && body.title.trim()) s.title = body.title.trim().slice(0, 80);
        if (typeof body.mission === 'string') s.mission = body.mission.trim().slice(0, 4000);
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
        if (!text) return json(400, { error: 'empty' });
        if (text.length > 30000) return json(413, { error: '메시지가 너무 깁니다.' });
        const r = await engine.send(s.id, text);
        return r.ok ? json(202, { ok: true }) : json(r.code, { error: r.error === 'busy' ? '아직 앞의 답변을 쓰는 중입니다.' : r.error });
      }
      if (c === 'stop' && method === 'POST') return json(200, { ok: engine.stop(s.id) });
      if (c === 'approve' && method === 'POST') return json(200, { ok: engine.approve(s.id, String(body.toolUseId || ''), body.ok === true) });
    }
    return json(404, { error: 'not found' });
  }

  return { handle, engine, store, connectors, close: () => { clearInterval(beat); engine.stopAll(); for (const res of clients) { try { res.end(); } catch {} } } };
}

module.exports = { createPersonalApi };
