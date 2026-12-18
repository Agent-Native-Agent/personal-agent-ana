'use strict';
// 모델 공급자 — Claude API(Anthropic 공식 SDK), Microsoft Foundry 의 Claude(공식 Foundry SDK), Azure OpenAI(v1 chat completions) 가운데 설정에서 고른 하나로 돈다.
// ANA 코딩 채팅(tmux·구독)과는 별개의 길이다.
//   stream({ model, effort, system, messages, tools, signal, onText }) → { content, stop_reason, usage, model }
//   check() → 비용이 들지 않는 호출로 키를 확인한다.
const sdk = require('@anthropic-ai/sdk');
const Anthropic = sdk.default || sdk.Anthropic || sdk;
const fsdk = require('@anthropic-ai/foundry-sdk');
const AnthropicFoundry = fsdk.default || fsdk.AnthropicFoundry;

const PROVIDERS = [
  { id: 'anthropic', label: 'Claude API' },
  { id: 'azure-claude', label: 'Azure — Foundry 의 Claude' },
  { id: 'azure-openai', label: 'Azure OpenAI' },
];

const MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
  { id: 'claude-fable-5-2', label: 'Claude Fable 5.2' },
];
const EFFORTS = ['low', 'medium', 'high', 'xhigh'];
// 안전 분류기가 요청을 거절하면 같은 호출 안에서 다른 모델이 이어받게 한다(서버 쪽 fallback).
const SERVER_FALLBACK = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-fable-5-1']);
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

// 예상 비용 계산용 단가(USD / 100만 토큰). 캐시에 쓰는 입력은 입력 단가의 1.25배로 본다. 표에 없는 모델은 비용을 내지 않는다.
const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
  'claude-fable-5-2': { in: 8, out: 40, cacheRead: 0.2 },
};
const SEARCH_USD = 0.01;   // 웹 검색 1회(1,000회에 $10)
function costUsd(r) {
  const p = PRICES[r.model]; if (!p) return null;
  return ((r.in || 0) * p.in + (r.cacheWrite || 0) * p.in * 1.25 + (r.cacheRead || 0) * p.cacheRead + (r.out || 0) * p.out) / 1e6 + (r.searches || 0) * SEARCH_USD;
}
const needsWorkspace = (err) => err instanceof Anthropic.BadRequestError && /workspace/i.test(String(err.message || ''));

// 사람에게 보여 줄 오류 — 키·요청 본문은 넣지 않는다.
function explain(err) {
  if (err && err.azure) {   // Azure OpenAI 의 HTTP 오류
    const m = { 401: ['auth', 'Azure 키가 맞지 않거나 만료되었습니다. System › Settings 에서 다시 넣어 주세요.'], 403: ['permission', '이 키로는 이 배포를 쓸 수 없습니다.'], 404: ['model', '배포 이름을 찾을 수 없습니다. 설정에서 배포 이름을 확인해 주세요.'], 429: ['rate', '요청 한도에 걸렸습니다. 잠시 뒤 다시 보내 주세요.'] }[err.status];
    return m ? { code: m[0], message: m[1] } : err.status ? { code: 'api', message: `Azure 서버 오류(${err.status})입니다. 잠시 뒤 다시 시도해 주세요.` } : { code: 'network', message: 'Azure 에 연결하지 못했습니다. 리소스 이름과 네트워크를 확인해 주세요.' };
  }
  if (err && err.name === 'AbortError') return { code: 'aborted', message: '중단했습니다.' };
  if (needsWorkspace(err)) return { code: 'workspace', message: '이 키는 특정 워크스페이스에 묶여 있지 않습니다. System › Settings 에서 워크스페이스 ID(wrkspc_…)를 넣어 주세요.' };
  if (/credit balance is too low/i.test(String((err && err.message) || ''))) return { code: 'credit', message: 'Claude API 크레딧이 부족합니다. Claude Console 의 Billing 에서 충전한 뒤 다시 시도해 주세요.' };
  if (err instanceof Anthropic.AuthenticationError) return { code: 'auth', message: '모델 키가 맞지 않거나 만료되었습니다. 설정에서 키를 다시 넣어 주세요.' };
  if (err instanceof Anthropic.PermissionDeniedError) return { code: 'permission', message: '이 키로는 선택한 모델을 쓸 수 없습니다.' };
  if (err instanceof Anthropic.NotFoundError) return { code: 'model', message: '선택한 모델을 찾을 수 없습니다. 설정에서 모델을 확인해 주세요.' };
  if (err instanceof Anthropic.RateLimitError) return { code: 'rate', message: '요청 한도에 걸렸습니다. 잠시 뒤 다시 보내 주세요.' };
  if (err instanceof Anthropic.APIUserAbortError) return { code: 'aborted', message: '중단했습니다.' };
  if (err instanceof Anthropic.APIConnectionError) return { code: 'network', message: '모델 서버에 연결하지 못했습니다. 네트워크를 확인해 주세요.' };
  if (err instanceof Anthropic.APIError) return { code: 'api', message: `모델 서버 오류(${err.status || '?'})입니다. 잠시 뒤 다시 시도해 주세요.` };
  return { code: 'error', message: '답변을 만들지 못했습니다.' };
}

// ---- Azure (Microsoft Foundry) ----
// 리소스 하나에 엔드포인트가 둘이다: Claude 는 https://<리소스>.services.ai.azure.com/anthropic/, Azure OpenAI 는 https://<리소스>.openai.azure.com/openai/v1/.
// model 자리에는 배포 이름을 쓴다. 호출하는 쪽이 다른 모델 이름을 넘겨도(브리핑 등) 설정한 배포로 보낸다.
const azureError = (status, message = '') => Object.assign(new Error(message || `azure ${status}`), { azure: true, status });
// 키 확인: 같은 리소스의 모델 목록(비용 없음). 배포 이름은 첫 호출에서 확인된다.
async function azureCheck({ resource, apiKey, fetchImpl = fetch }) {
  let r; try { r = await fetchImpl(`https://${resource}.openai.azure.com/openai/v1/models`, { headers: { 'api-key': apiKey } }); } catch { throw azureError(0); }
  if (!r.ok) throw azureError(r.status); return true;
}
function foundryProvider({ resource, apiKey, deployment }) {
  const client = new AnthropicFoundry({ apiKey, resource });
  return {
    id: 'azure-claude',
    async stream({ effort, system, messages, tools, signal, onText }) {
      // Foundry 는 서버 쪽 fallbacks 를 받지 않는다.
      const params = { model: deployment, max_tokens: 64000, system, messages, cache_control: { type: 'ephemeral' }, output_config: { effort } };
      // Azure 에서 호스팅하는 배포는 기본 버전의 웹 검색 도구만 받는다.
      if (tools && tools.length) params.tools = tools.map((t) => (/^web_search_/.test(t.type || '') ? { ...t, type: 'web_search_20250305' } : t));
      const s = client.messages.stream(params, { signal });
      if (onText) s.on('text', onText);
      const m = await s.finalMessage();
      return { content: m.content, stop_reason: m.stop_reason, usage: m.usage, model: m.model || deployment };
    },
  };
}
// Claude 형식(system 블록 · content 블록 · tool_use / tool_result) → chat completions 형식
function toOpenAI({ system, messages, tools }) {
  const text = (c) => (typeof c === 'string' ? c : (c || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n'));
  const out = [];
  const sys = text(typeof system === 'string' ? system : system || []); if (sys) out.push({ role: 'system', content: sys });
  for (const m of messages) {
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content || [];
    if (m.role === 'assistant') {
      const calls = blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } }));
      const t = text(blocks); if (t || calls.length) out.push({ role: 'assistant', content: t || null, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    for (const b of blocks.filter((x) => x.type === 'tool_result')) out.push({ role: 'tool', tool_call_id: b.tool_use_id, content: (b.is_error ? 'ERROR: ' : '') + (text(b.content) || '(empty)') });
    const parts = blocks.flatMap((b) => (b.type === 'text' ? [{ type: 'text', text: b.text }]
      : b.type === 'image' && b.source && b.source.type === 'base64' ? [{ type: 'image_url', image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` } }]
        : b.type === 'document' ? [{ type: 'text', text: '(첨부 문서는 이 모델 연결에서 전달되지 않았습니다)' }] : []));
    if (parts.length) out.push({ role: 'user', content: parts.every((p) => p.type === 'text') ? parts.map((p) => p.text).join('\n') : parts });
  }
  const fns = (tools || []).filter((t) => t.input_schema).map((t) => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.input_schema } }));
  return { messages: out, ...(fns.length ? { tools: fns } : {}) };
}
function azureOpenAIProvider({ resource, apiKey, deployment, fetchImpl = fetch }) {
  return {
    id: 'azure-openai',
    async stream({ system, messages, tools, signal, onText }) {
      let r;
      try {
        r = await fetchImpl(`https://${resource}.openai.azure.com/openai/v1/chat/completions`, { method: 'POST', signal, headers: { 'api-key': apiKey, 'content-type': 'application/json' },
          body: JSON.stringify({ model: deployment, ...toOpenAI({ system, messages, tools }), stream: true, stream_options: { include_usage: true } }) });
      } catch (e) { if (e && e.name === 'AbortError') throw e; throw azureError(0); }
      if (!r.ok) throw azureError(r.status);
      let buf = '', said = '', finish = '', usage = null, model = deployment; const calls = [];
      const dec = new TextDecoder();
      for await (const chunk of r.body) {
        buf += dec.decode(chunk, { stream: true });
        for (let i; (i = buf.indexOf('\n')) >= 0;) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:') || line === 'data: [DONE]') continue;
          let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
          if (j.usage) usage = j.usage; if (j.model) model = j.model;
          const c = j.choices && j.choices[0]; if (!c) continue;
          if (c.finish_reason) finish = c.finish_reason;
          const d = c.delta || {};
          if (d.content) { said += d.content; if (onText) onText(d.content); }
          for (const t of d.tool_calls || []) { const x = (calls[t.index] ||= { id: '', name: '', args: '' }); if (t.id) x.id = t.id; if (t.function && t.function.name) x.name += t.function.name; if (t.function && t.function.arguments) x.args += t.function.arguments; }
        }
      }
      const content = said ? [{ type: 'text', text: said }] : [];
      for (const x of calls.filter(Boolean)) { let input = {}; try { input = JSON.parse(x.args || '{}'); } catch { /* 잘린 인자는 빈 입력으로: 도구가 필수 항목 오류를 돌려준다 */ } content.push({ type: 'tool_use', id: x.id, name: x.name, input }); }
      const u = usage || {}, cached = (u.prompt_tokens_details && u.prompt_tokens_details.cached_tokens) || 0;
      return { content, stop_reason: calls.length ? 'tool_use' : finish === 'length' ? 'max_tokens' : finish === 'content_filter' ? 'refusal' : 'end_turn',
        usage: { input_tokens: (u.prompt_tokens || 0) - cached, cache_read_input_tokens: cached, output_tokens: u.completion_tokens || 0 }, model };
    },
  };
}

// apiKey 가 없으면 SDK 가 이 머신의 자격(ANTHROPIC_API_KEY · ANTHROPIC_AUTH_TOKEN · `ant auth login`)을 찾는다.
// workspaceId: 워크스페이스에 묶이지 않은 키는 어느 워크스페이스로 쓸지 헤더로 알려야 한다.
function anthropicProvider({ apiKey, workspaceId } = {}) {
  const opts = workspaceId ? { defaultHeaders: { 'anthropic-workspace-id': workspaceId } } : {};
  const client = apiKey ? new Anthropic({ apiKey, ...opts }) : new Anthropic(opts);
  return {
    id: 'anthropic',
    async check() { await client.models.list({ limit: 1 }); return true; },
    async stream({ model, effort, system, messages, tools, signal, onText }) {
      const params = { model, max_tokens: 64000, system, messages, cache_control: { type: 'ephemeral' }, output_config: { effort } };
      if (tools && tools.length) params.tools = tools;
      const s = SERVER_FALLBACK.has(model)
        ? client.beta.messages.stream({ ...params, betas: [FALLBACK_BETA], fallbacks: 'default' }, { signal })
        : client.messages.stream(params, { signal });
      if (onText) s.on('text', onText);
      return s.finalMessage();
    },
  };
}

// 키 없이 화면·흐름을 확인하는 가짜 공급자(PERSONAL_PROVIDER=mock, 테스트). 바깥으로 아무것도 보내지 않는다.
function mockProvider({ script } = {}) {
  let n = 0;
  const calls = [];   // 테스트가 모델에 무엇이 갔는지 볼 수 있게
  return {
    id: 'mock', calls,
    async check() { return true; },
    async stream({ messages, tools, signal, onText, system }) {
      calls.push({ system, messages: JSON.parse(JSON.stringify(messages)), tools });
      // 연습 모드의 아침 묶음: 받은 사실(세션·할 일)로 카드를 꾸민다
      if (!script && Array.isArray(system) && /morning brief/.test(system[0].text || '')) {
        let f = {}; try { f = JSON.parse(messages[0].content); } catch {}
        const cards = [...(f.sessions || []).filter((x) => x.id !== 'main').slice(0, 2).map((x) => ({ emoji: '🧭', title: x.title, body: x.daysLeft != null ? `${x.daysLeft}일 남았어요. 다음에 정할 것을 같이 볼까요?` : '이어서 할까요?', session: x.id, starter: '다음에 뭘 정하면 돼?' })),
          ...(f.todos || []).slice(0, 1).map((x) => ({ emoji: '✅', title: '오늘 할 일', body: x, session: 'main', starter: '오늘 할 일 정리해 줘' })),
          { emoji: '🙋', title: '요즘 챙기는 일을 알려 주세요', body: '연습 모드 카드입니다 — 모델 키를 넣으면 실제 내용으로 만듭니다.', session: 'main', starter: '나에 대해 알려 줄게' }];
        return { content: [{ type: 'text', text: JSON.stringify(cards) }], stop_reason: 'end_turn', usage: { input_tokens: 0, output_tokens: 0 }, model: 'mock' };
      }
      const step = script && script[n++];
      const last = messages[messages.length - 1];
      let content;
      if (step) content = step;
      else if (Array.isArray(last.content) && last.content.some((b) => b.type === 'tool_result')) content = [{ type: 'text', text: '처리했습니다. (연습 모드 응답)' }];
      else {
        const text = typeof last.content === 'string' ? last.content : (Array.isArray(last.content) ? last.content.filter((x) => x.type === 'text').map((x) => x.text).join(' ') : '');
        const add = (tools || []).find((t) => t.name === 'notes__add');
        const mem = (tools || []).find((t) => t.name === 'memory__save');
        if (mem && /기억해|remember/i.test(text)) return { content: [{ type: 'tool_use', id: `toolu_mock_${Date.now()}`, name: 'memory__save', input: { text: text.replace(/기억해\s*줘?\.?|remember( that)?/gi, '').trim().slice(0, 200) || text.slice(0, 200) } }], stop_reason: 'tool_use', usage: { input_tokens: 0, output_tokens: 0 }, model: 'mock' };
        content = add && /할\s*일|todo/i.test(text)
          ? [{ type: 'tool_use', id: `toolu_mock_${Date.now()}`, name: 'notes__add', input: { kind: 'todo', text: text.slice(0, 120) } }]
          : [{ type: 'text', text: `<<r:${/[?？]/.test(text) ? '🤔:thinking' : /고마|감사|좋아|최고/.test(text) ? '🥰:love' : '👋:happy'}>>연습 모드입니다 — 모델 키를 넣으면 실제로 답합니다.\n\n받은 말: ${text.slice(0, 200)}` }];
      }
      for (const b of content) {
        if (b.type !== 'text') continue;
        for (const piece of b.text.match(/.{1,12}/gs) || []) {
          if (signal && signal.aborted) throw Object.assign(new Error('aborted'), { mockAbort: true });
          if (onText) onText(piece);
          await new Promise((r) => setTimeout(r, 5));
        }
      }
      return { content, stop_reason: content.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn', usage: { input_tokens: 0, output_tokens: 0 }, model: 'mock' };
    },
  };
}

// 명령줄 도구(예제 재생 · 검증 세트)가 쓸 모델 커넥터를 환경 변수로 고른다.
//   AZURE_RESOURCE · AZURE_API_KEY · AZURE_DEPLOYMENT (+ AZURE_KIND=claude 면 Foundry 의 Claude)  → Azure
//   그 밖에는 ANTHROPIC_API_KEY (+ ANTHROPIC_WORKSPACE_ID)                                        → Claude API
function providerFromEnv(env = process.env) {
  if (env.AZURE_RESOURCE && env.AZURE_API_KEY && env.AZURE_DEPLOYMENT) return (env.AZURE_KIND === 'claude' ? foundryProvider : azureOpenAIProvider)({ resource: env.AZURE_RESOURCE, apiKey: env.AZURE_API_KEY, deployment: env.AZURE_DEPLOYMENT });
  return anthropicProvider({ apiKey: env.ANTHROPIC_API_KEY, workspaceId: env.ANTHROPIC_WORKSPACE_ID || '' });
}

module.exports = { providerFromEnv, foundryProvider, azureOpenAIProvider, azureCheck, toOpenAI, PROVIDERS, anthropicProvider, mockProvider, explain, needsWorkspace, costUsd, PRICES, MODELS, EFFORTS };
