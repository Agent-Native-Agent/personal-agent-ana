'use strict';
// 개인 에이전트의 저장소 — 모두 ANA_DATA_DIR/personal/ 안의 JSON 파일(권한 600).
//   settings.json   모델·말투·연결 켜짐 상태(비밀 아님)
//   secrets.json    모델 키(화면·응답으로 나가지 않는다)
//   owner.json      이 에이전트의 주인(신원 헤더가 있는 배포에서만)
//   memory.json     세션들이 함께 쓰는 기억
//   sessions/<id>.json  세션 하나: 제목·미션·대화
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MAIN = 'main';
const newId = (p) => `${p}_${crypto.randomBytes(6).toString('hex')}`;

function createStore({ dataDir }) {
  const dir = path.join(dataDir, 'personal');
  const sessDir = path.join(dir, 'sessions');
  fs.mkdirSync(sessDir, { recursive: true, mode: 0o700 });

  const file = (name) => path.join(dir, name);
  function read(name, fallback) {
    try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') return fallback; throw new Error(`personal store: cannot read ${name}`); }
  }
  function write(name, value) {
    const f = file(name), tmp = `${f}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 1), { mode: 0o600 });
    fs.renameSync(tmp, f);
  }

  // ---- 설정 ----
  const DEFAULTS = { model: 'claude-opus-5-5', effort: 'medium', agentName: '타이리', about: '', budgetUsd: 0, memoryConfirm: true, connectors: {} };
  const settings = () => ({ ...DEFAULTS, ...read('settings.json', {}) });
  const saveSettings = (patch) => { const s = { ...settings(), ...patch }; write('settings.json', s); return s; };
  const secrets = () => read('secrets.json', {});
  const saveSecrets = (s) => write('secrets.json', s);
  // 등록한 키·토큰(모델 키 말고 연결·기타용). 이름 → { value, note, savedAt }
  const KEY_NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,60}$/;
  const keys = () => secrets().keys || {};
  function setKey(name, value, note = '') {
    if (!KEY_NAME.test(name)) return false;
    const sec = secrets();
    sec.keys = { ...(sec.keys || {}), [name]: { value: String(value), note: String(note || '').slice(0, 200), savedAt: new Date().toISOString() } };
    saveSecrets(sec); return true;
  }
  function removeKey(name) { const sec = secrets(); if (!sec.keys || !(name in sec.keys)) return false; delete sec.keys[name]; saveSecrets(sec); return true; }

  // 사용량: 모델 호출 한 번에 한 줄(토큰 수만 — 대화 내용·키는 적지 않는다)
  const usageFile = file('usage.jsonl');
  function addUsage(row) { try { fs.appendFileSync(usageFile, JSON.stringify(row) + '\n', { mode: 0o600 }); } catch {} }
  function usage(sinceMs) {
    let raw = ''; try { raw = fs.readFileSync(usageFile, 'utf8'); } catch { return []; }
    const out = [];
    for (const line of raw.split('\n')) { if (!line) continue; try { const r = JSON.parse(line); if (Date.parse(r.at) >= sinceMs) out.push(r); } catch {} }
    return out;
  }
  const owner = () => read('owner.json', null);
  const saveOwner = (email) => write('owner.json', { email, claimedAt: new Date().toISOString() });

  // ---- 기억(모든 세션 공유) ----
  const memory = () => read('memory.json', { items: [] }).items;
  function addMemory(text) {
    const items = memory();
    const item = { id: newId('mem'), text: String(text).trim().slice(0, 2000), at: new Date().toISOString() };
    items.push(item); write('memory.json', { items }); return item;
  }
  function removeMemory(id) {
    const items = memory(), next = items.filter((m) => m.id !== id);
    if (next.length === items.length) return false;
    write('memory.json', { items: next }); return true;
  }

  // ---- 첨부: 원본은 attachments/<id>, 설명은 attachments/<id>.json ----
  const attDir = path.join(dir, 'attachments');
  fs.mkdirSync(attDir, { recursive: true, mode: 0o700 });
  const attOk = (id) => /^att_[a-f0-9]{12}$/.test(String(id));
  function addAttachment({ name, mime, kind, buf }) {
    const id = newId('att');
    fs.writeFileSync(path.join(attDir, id), buf, { mode: 0o600 });
    const meta = { id, name: String(name || 'file').replace(/[\\/\r\n]/g, '_').slice(0, 120), mime, kind, size: buf.length, at: new Date().toISOString() };
    fs.writeFileSync(path.join(attDir, `${id}.json`), JSON.stringify(meta), { mode: 0o600 });
    return meta;
  }
  function attachment(id) { if (!attOk(id)) return null; try { return JSON.parse(fs.readFileSync(path.join(attDir, `${id}.json`), 'utf8')); } catch { return null; } }
  function attachmentData(id) { return attOk(id) ? fs.readFileSync(path.join(attDir, id)) : null; }
  function removeAttachment(id) { if (!attOk(id)) return; fs.rmSync(path.join(attDir, id), { force: true }); fs.rmSync(path.join(attDir, `${id}.json`), { force: true }); }

  // ---- 세션 ----
  const cache = new Map();
  const sessFile = (id) => path.join('sessions', `${id}.json`);
  const validId = (id) => /^[a-z0-9_]{1,40}$/.test(String(id));
  function load(id) {
    if (!validId(id)) return null;
    if (cache.has(id)) return cache.get(id);
    const s = read(sessFile(id), null);
    if (s) cache.set(id, s);
    return s;
  }
  function save(s) { s.updatedAt = new Date().toISOString(); cache.set(s.id, s); write(sessFile(s.id), s); return s; }
  function create({ title, mission = '', createdBy = 'user', id, greeting = '', starters = [], dueDate = '' }) {
    const now = new Date().toISOString();
    return save({ id: id || newId('s'), title: String(title || '새 세션').trim().slice(0, 80) || '새 세션',
      mission: String(mission || '').trim().slice(0, 4000), createdBy, createdAt: now, updatedAt: now, messages: [], pending: null,
      // 빈 세션의 첫 화면에 보일 인사 한 줄과, 눌러서 시작할 수 있는 첫 마디들
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(dueDate)) ? String(dueDate) : '',   // 날짜가 정해진 일(여행 출발일 등) — 남은 날을 센다
      greeting: String(greeting || '').trim().slice(0, 200),
      starters: (Array.isArray(starters) ? starters : []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 4) });
  }
  const deletedSessions = () => read('deleted.json', []).filter((x) => Date.now() - Date.parse(x.at) < 7 * 864e5).map((x) => x.title);
  function ensureMain() { return load(MAIN) || create({ id: MAIN, title: '메인', createdBy: 'system' }); }
  function list() {
    ensureMain();
    const out = [];
    for (const f of fs.readdirSync(sessDir)) {
      if (!f.endsWith('.json')) continue;
      const s = load(f.slice(0, -5)); if (!s) continue;
      const last = [...s.messages].reverse().find((m) => m.role !== 'notice');
      out.push({ id: s.id, title: s.title, mission: s.mission, createdBy: s.createdBy, createdAt: s.createdAt, updatedAt: s.updatedAt,
        main: s.id === MAIN, count: s.messages.filter((m) => m.role === 'user' && !(Array.isArray(m.content) && m.content.some((x) => x.type === 'tool_result'))).length,
        lastAt: last ? last.at : s.createdAt, waiting: !!s.pending });
    }
    return out.sort((a, b) => (b.main - a.main) || String(b.lastAt).localeCompare(String(a.lastAt)));
  }
  function remove(id) {
    if (id === MAIN || !load(id)) return false;
    for (const m of load(id).messages) if (m.role === 'user' && Array.isArray(m.content)) for (const blk of m.content) if (blk.type === 'attachment') removeAttachment(blk.id);
    // 지운 세션의 이름을 잠시 적어 둔다(최근 5개, 7일) — 에이전트가 '아직 있다'고 말하지 않게
    const gone = [{ title: load(id).title, at: new Date().toISOString() }, ...(read('deleted.json', []))].slice(0, 5);
    write('deleted.json', gone);
    cache.delete(id); fs.rmSync(file(sessFile(id)), { force: true }); return true;
  }

  return { dir, MAIN, newId, readJson: read, writeJson: write, settings, saveSettings, secrets, saveSecrets, keys, setKey, removeKey, KEY_NAME, addUsage, usage, addAttachment, attachment, attachmentData, deletedSessions, owner, saveOwner,
    memory, addMemory, removeMemory, load, save, create, ensureMain, list, remove };
}

module.exports = { createStore, MAIN };
