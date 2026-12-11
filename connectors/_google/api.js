'use strict';
// Google API 호출 공통부 — Gmail · Calendar 커넥터가 함께 쓴다(폴더 이름이 _ 로 시작해 커넥터로 읽히지 않는다).
// 액세스 토큰은 ctx.token() 이 준다(personal/oauth.js 가 갱신). 오류 본문은 모델에 그대로 넘기지 않는다.
const refuse = (msg) => Object.assign(new Error(msg), { userFacing: true });
const base = (real) => process.env.PERSONAL_GOOGLE_BASE || real;

async function call(ctx, real, pathname, { method = 'GET', query, body } = {}) {
  const token = await ctx.token();
  const u = new URL(base(real) + pathname);
  for (const [k, v] of Object.entries(query || {})) {
    if (v === undefined || v === null || v === '') continue;
    for (const x of Array.isArray(v) ? v : [v]) u.searchParams.append(k, String(x));
  }
  let r;
  try {
    r = await fetch(u, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  } catch { throw refuse('could not reach Google'); }
  if (r.status === 204) return {};
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) {
    const why = (j && j.error && (j.error.status || j.error.message)) || '';
    if (r.status === 401) throw refuse('Google sign-in expired — ask the user to sign in again from the Connectors screen');
    if (r.status === 403) throw refuse(`Google refused this request (403 ${String(why).slice(0, 120)}) — the API may be disabled in the Google Cloud project, or the scope was not granted`);
    if (r.status === 404) throw refuse('not found');
    if (r.status === 429) throw refuse('Google rate limit reached — try again shortly');
    throw refuse(`Google answered ${r.status} ${String(why).slice(0, 120)}`);
  }
  return j || {};
}

module.exports = { call, refuse };
