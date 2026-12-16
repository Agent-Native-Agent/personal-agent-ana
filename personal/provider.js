'use strict';
// 모델 공급자 — 개인 에이전트는 Claude API(Anthropic 공식 SDK)로 돈다.
// ANA 코딩 채팅(tmux·구독)과는 별개의 길이다.
//   stream({ model, effort, system, messages, tools, signal, onText }) → { content, stop_reason, usage, model }
//   check() → 비용이 들지 않는 호출로 키를 확인한다.
const sdk = require('@anthropic-ai/sdk');
const Anthropic = sdk.default || sdk.Anthropic || sdk;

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

module.exports = { anthropicProvider, mockProvider, explain, needsWorkspace, costUsd, PRICES, MODELS, EFFORTS };
