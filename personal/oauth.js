'use strict';
// OAuth 2.0 로그인(현재 Google) — 인가 코드 + PKCE. 커넥터가 선언한 범위(scope)로 사용자가 직접 동의한다.
//   클라이언트 ID · 보안 비밀: System › Settings 의 키 · 토큰 저장소(<커넥터>.clientId / .clientSecret)
//   받은 토큰: ANA_DATA_DIR/connectors/<커넥터>/oauth.json (권한 600) — 화면 · 모델에 내보내지 않는다
// 테스트는 PERSONAL_GOOGLE_BASE 로 가짜 서버를 가리킨다.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const base = () => process.env.PERSONAL_GOOGLE_BASE || '';
const AUTH_URL = () => (base() ? `${base()}/o/oauth2/v2/auth` : 'https://accounts.google.com/o/oauth2/v2/auth');
const TOKEN_URL = () => (base() ? `${base()}/token` : 'https://oauth2.googleapis.com/token');
const REVOKE_URL = () => (base() ? `${base()}/revoke` : 'https://oauth2.googleapis.com/revoke');
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const refuse = (msg, code) => Object.assign(new Error(msg), { userFacing: true, code });

function createOauth({ dataDir, store }) {
  const pending = new Map();   // state → { id, verifier, redirect, at }
  const file = (id) => { const d = path.join(dataDir, 'connectors', id); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); return path.join(d, 'oauth.json'); };
  const load = (id) => { try { return JSON.parse(fs.readFileSync(file(id), 'utf8')); } catch { return null; } };
  const save = (id, t) => { const f = file(id), tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(t, null, 1), { mode: 0o600 }); fs.renameSync(tmp, f); };
  const client = (id) => { const k = store.keys(); return { id: (k[`${id}.clientId`] || {}).value || '', secret: (k[`${id}.clientSecret`] || {}).value || '' }; };

  const status = (id) => {
    const t = load(id), c = client(id);
    return { hasClient: !!(c.id && c.secret), connected: !!(t && t.refresh_token), account: (t && t.account) || '', connectedAt: (t && t.savedAt) || '' };
  };

  function start(id, scopes, redirect) {
    const c = client(id);
    if (!c.id || !c.secret) throw refuse('OAuth 클라이언트 ID 와 보안 비밀을 먼저 System › Settings 에 등록해 주세요.', 'no_client');
    for (const [k, v] of pending) if (Date.now() - v.at > 10 * 60000) pending.delete(k);
    const state = b64u(crypto.randomBytes(24)), verifier = b64u(crypto.randomBytes(48));
    pending.set(state, { id, verifier, redirect, at: Date.now() });
    const q = new URLSearchParams({ client_id: c.id, redirect_uri: redirect, response_type: 'code', scope: ['openid', 'email', ...scopes].join(' '),
      access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state,
      code_challenge: b64u(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256' });
    return `${AUTH_URL()}?${q}`;
  }

  async function tokenCall(params) {
    let r, j;
    try { r = await fetch(TOKEN_URL(), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params), signal: AbortSignal.timeout(15000) }); j = await r.json(); }
    catch { throw refuse('Google 로그인 서버에 닿지 못했습니다.', 'network'); }
    if (!r.ok) throw refuse(j && j.error === 'invalid_grant' ? 'Google 로그인이 만료되었습니다. 연결 화면에서 다시 로그인해 주세요.' : `Google 이 요청을 거절했습니다(${(j && j.error) || r.status}).`, (j && j.error) || 'denied');
    return j;
  }

  async function finish(state, code) {
    const p = pending.get(state); pending.delete(state);
    if (!p || Date.now() - p.at > 10 * 60000) throw refuse('로그인 요청이 만료되었습니다. 다시 시도해 주세요.', 'state');
    const c = client(p.id);
    const j = await tokenCall({ grant_type: 'authorization_code', code, client_id: c.id, client_secret: c.secret, redirect_uri: p.redirect, code_verifier: p.verifier });
    const old = load(p.id) || {};
    let account = old.account || '';
    try { account = JSON.parse(Buffer.from(String(j.id_token).split('.')[1], 'base64url').toString('utf8')).email || account; } catch {}
    if (!j.refresh_token && !old.refresh_token) throw refuse('Google 이 갱신 토큰을 주지 않았습니다. Google 계정의 "서드 파티 액세스"에서 이 앱을 지운 뒤 다시 로그인해 주세요.', 'no_refresh');
    save(p.id, { refresh_token: j.refresh_token || old.refresh_token, access_token: j.access_token, expires_at: Date.now() + (Number(j.expires_in) || 3000) * 1000, scope: j.scope || '', account, savedAt: new Date().toISOString() });
    return { id: p.id, account };
  }

  const refreshing = new Map();
  async function accessToken(id) {
    const t = load(id);
    if (!t || !t.refresh_token) throw refuse('Google 로그인이 필요합니다. 연결 화면에서 "Google 로그인"을 눌러 주세요.', 'login');
    if (t.access_token && t.expires_at - Date.now() > 60000) return t.access_token;
    if (refreshing.has(id)) return refreshing.get(id);
    const job = (async () => {
      const c = client(id);
      const j = await tokenCall({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: c.id, client_secret: c.secret });
      save(id, { ...t, access_token: j.access_token, expires_at: Date.now() + (Number(j.expires_in) || 3000) * 1000, scope: j.scope || t.scope });
      return j.access_token;
    })().finally(() => refreshing.delete(id));
    refreshing.set(id, job);
    return job;
  }

  async function disconnect(id) {
    const t = load(id);
    if (t && t.refresh_token) { try { await fetch(REVOKE_URL(), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: t.refresh_token }), signal: AbortSignal.timeout(8000) }); } catch {} }
    try { fs.unlinkSync(file(id)); } catch {}
    return true;
  }

  return { status, start, finish, accessToken, disconnect };
}

module.exports = { createOauth };
