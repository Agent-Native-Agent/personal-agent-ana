'use strict';
// 연결(connector) 로더 — connectors/<id>/connector.js 를 읽어 모양을 확인하고, 켜진 연결의 도구만 에이전트에 준다.
// 연결의 모양은 docs/personal-agent/PRD.md 5장.
const fs = require('node:fs');
const path = require('node:path');
const { createOauth } = require('./oauth');

const NAME_RE = /^[a-z][a-z0-9_]{0,30}$/;

function validate(c, id) {
  const bad = (why) => { throw new Error(`connector ${id}: ${why}`); };
  if (!c || c.id !== id) bad('id must match its folder name');
  if (!NAME_RE.test(id)) bad('id must be lowercase letters, digits or _');
  if (!c.name || !c.description) bad('name and description are required');
  if (!Array.isArray(c.tools)) bad('tools must be an array');
  for (const t of c.tools) {
    if (!NAME_RE.test(t.name || '')) bad(`tool name "${t.name}" is not valid`);
    if (!['read', 'write'].includes(t.access)) bad(`tool ${t.name}: access must be read or write`);
    if (typeof t.run !== 'function' || !t.description || !t.input || t.input.type !== 'object') bad(`tool ${t.name}: description, input (JSON Schema object) and run are required`);
  }
  return c;
}

// 모델이 준 입력을 도구의 JSON Schema 로 한 번 더 본다(필수 항목·기본 타입·enum). 깊은 검증은 도구가 한다.
function checkInput(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'input must be an object';
  for (const k of schema.required || []) if (input[k] === undefined || input[k] === null) return `missing "${k}"`;
  for (const [k, v] of Object.entries(input)) {
    const p = (schema.properties || {})[k];
    if (!p) { if (schema.additionalProperties === false) return `unknown field "${k}"`; continue; }
    const t = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
    const want = p.type === 'integer' ? 'number' : p.type;
    if (want && t !== want) return `"${k}" must be ${p.type}`;
    if (p.type === 'integer' && !Number.isInteger(v)) return `"${k}" must be an integer`;
    if (p.enum && !p.enum.includes(v)) return `"${k}" must be one of ${p.enum.join(', ')}`;
  }
  return '';
}

function createConnectors({ root, dataDir, store, extra = [] }) {
  const all = new Map();
  const dir = path.join(root, 'connectors');
  let ids = [];
  try { ids = fs.readdirSync(dir).filter((d) => !d.startsWith('_') && fs.existsSync(path.join(dir, d, 'connector.js'))); } catch {}
  for (const id of ids.sort()) {
    try { all.set(id, validate(require(path.join(dir, id, 'connector.js')), id)); }
    catch (e) { console.error(`[personal] ${e.message} — skipped`); }
  }
  for (const c of extra) all.set(c.id, validate(c, c.id));   // 테스트가 넣는 연결

  // OAuth 로그인이 필요한 커넥터: 로그인 · 클라이언트 키는 auth.from 이 가리키는 커넥터의 것을 함께 쓸 수 있다(Calendar → Gmail).
  const oauthCore = createOauth({ dataDir, store });
  const isOauth = (c) => !!(c.auth && c.auth.type === 'oauth2' && c.auth.provider === 'google' && !c.planned);
  const authOwner = (c) => (isOauth(c) && c.auth.from && all.has(c.auth.from) ? c.auth.from : c.id);
  const scopesOf = (ownerId) => [...new Set([...all.values()].filter((c) => isOauth(c) && authOwner(c) === ownerId).flatMap((c) => c.auth.scopes || []))];
  const ready = (c) => !isOauth(c) || oauthCore.status(authOwner(c)).connected;   // 로그인 전에는 도구를 모델에 주지 않는다
  const oauth = {
    start(id, redirect) { const c = all.get(id); if (!c || !isOauth(c)) return null; const owner = authOwner(c); return oauthCore.start(owner, scopesOf(owner), redirect); },
    finish: (state, code) => oauthCore.finish(state, code),
    disconnect(id) { const c = all.get(id); return c && isOauth(c) ? oauthCore.disconnect(authOwner(c)) : false; },
  };

  // 연결마다 자기 폴더만 본다: ANA_DATA_DIR/connectors/<id>/
  function ctxFor(id) {
    const d = path.join(dataDir, 'connectors', id);
    fs.mkdirSync(d, { recursive: true, mode: 0o700 });
    const f = (name) => path.join(d, path.basename(name));
    return {
      dataDir: d,
      config: { ...(((store.settings().connectors || {})[id] || {}).config || {}) },   // 비밀이 아닌 설정 값
      // System › Settings 에 등록한 키·토큰. 이 연결의 것(<id>.<이름>)만 읽는다.
      secret(name) { const k = store.keys()[`${id}.${name}`]; return k ? k.value : ''; },
      token: () => { const c = all.get(id); if (!c || !isOauth(c)) throw new Error(`connector ${id} has no OAuth sign-in`); return oauthCore.accessToken(authOwner(c)); },
      readJson(name, fallback) { try { return JSON.parse(fs.readFileSync(f(name), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } },
      writeJson(name, value) { const tmp = `${f(name)}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(value, null, 1), { mode: 0o600 }); fs.renameSync(tmp, f(name)); },
    };
  }

  const stateOf = (c) => {
    const s = (store.settings().connectors || {})[c.id] || {};
    if (c.planned) return { enabled: false, autoApprove: false };   // 준비 중: 설정만 받고 켜지지 않는다
    return { enabled: s.enabled !== undefined ? !!s.enabled : c.defaultEnabled !== false,
      autoApprove: s.autoApprove !== undefined ? !!s.autoApprove : !!c.local };
  };
  function setState(id, patch) {
    const c = all.get(id); if (!c) return null;
    const cur = store.settings().connectors || {};
    const next = { ...stateOf(c) };
    if (typeof patch.enabled === 'boolean') next.enabled = patch.enabled;
    if (typeof patch.autoApprove === 'boolean') next.autoApprove = patch.autoApprove;
    next.config = { ...((cur[id] || {}).config || {}) };
    if (patch.config && typeof patch.config === 'object') {
      for (const f of (c.config || [])) if (f.type !== 'secret' && typeof patch.config[f.key] === 'string') next.config[f.key] = patch.config[f.key].slice(0, 4000);
    }
    store.saveSettings({ connectors: { ...cur, [id]: next } });
    return next;
  }

  // 연결이 선언한 비밀 설정 항목 — 설정 화면이 등록 칸으로 보여 준다.
  const secretFields = () => [...all.values()].flatMap((c) => (c.config || []).filter((f) => f.type === 'secret').map((f) => ({ name: `${c.id}.${f.key}`, label: `${c.name} — ${f.label || f.key}`, required: !!f.required })));

  // 화면용 목록 — 설정 값·비밀은 내보내지 않는다.
  const list = () => [...all.values()].map((c) => ({ id: c.id, name: c.name, description: c.description, version: c.version || '',
    local: !!c.local, planned: !!c.planned, ...stateOf(c), ...(isOauth(c) ? { oauth: { ...oauthCore.status(authOwner(c)), owner: authOwner(c), provider: c.auth.provider || '' } } : {}), server: (c.serverTools || []).map((t) => t.name),
    config: (c.config || []).filter((f) => f.type !== 'secret').map((f) => ({ key: f.key, label: f.label || f.key, type: f.type || 'text', value: (((store.settings().connectors || {})[c.id] || {}).config || {})[f.key] || '' })),
    tools: c.tools.map((t) => ({ name: t.name, access: t.access, description: t.description })) }));

  // 모델에 줄 도구 정의(이름은 <연결>__<도구>). 순서를 고정해 프롬프트 캐시가 깨지지 않게 한다.
  function toolDefs() {
    const out = [];
    for (const c of all.values()) {
      if (!stateOf(c).enabled || !ready(c)) continue;
      for (const t of c.tools) out.push({ name: `${c.id}__${t.name}`, description: `[${c.name}] ${t.description}`, input_schema: t.input });
    }
    return out;
  }
  // 모델 서버가 실행하는 도구(예: 웹 검색) — 켜진 연결의 것만
  const serverTools = () => [...all.values()].filter((c) => stateOf(c).enabled && ready(c)).flatMap((c) => c.serverTools || []);
  function find(fullName) {
    const i = String(fullName).indexOf('__'); if (i < 0) return null;
    const c = all.get(fullName.slice(0, i)); if (!c || !stateOf(c).enabled || !ready(c)) return null;
    const tool = c.tools.find((t) => t.name === fullName.slice(i + 2)); if (!tool) return null;
    return { connector: c, tool, needsApproval: tool.access === 'write' && !stateOf(c).autoApprove };
  }
  async function run(found, input) {
    const err = checkInput(found.tool.input, input);
    if (err) throw Object.assign(new Error(`invalid input: ${err}`), { userFacing: true });
    return found.tool.run(ctxFor(found.connector.id), input);
  }
  // 승인할 내용은 자르지 않는다. 화면에 다 싣지 못할 만큼 길면 몇 자가 더 있는지 적는다
  const whole = (s) => (s.length > 100_000 ? `${s.slice(0, 100_000)}\n\n… 뒤에 ${(s.length - 100_000).toLocaleString()}자 더 있음` : s);
  const preview = (found, input) => {
    try { if (found.tool.preview) return whole(String(found.tool.preview(input))); } catch {}
    return whole(JSON.stringify(input, null, 1));
  };

  // 서버 안에서 쓰는 읽기 호출(아침 브리핑) — 켜져 있고 로그인된 커넥터의 읽기 도구만.
  async function read(fullName, input) { const f = find(fullName); if (!f || f.tool.access !== 'read') return null; return run(f, input); }

  return { list, toolDefs, serverTools, find, run, read, preview, setState, secretFields, oauth, has: (id) => all.has(id) };
}

module.exports = { createConnectors, checkInput };
