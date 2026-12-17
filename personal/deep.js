'use strict';
// DeepAgents 연결부 — 에이전트 루프(모델 ⇄ 도구 반복 · 계획 · 가상 파일 · 하위 에이전트 · 요약)는 deepagents 가 돌리고,
// 모델 호출은 우리 공급자(provider.js: Claude API 공식 SDK)를 그대로 쓴다.
//   ClaudeChatModel  LangChain 채팅 모델 모양의 어댑터. LangChain 메시지 ⇄ Claude API 메시지를 바꾸고 `call` 을 부른다.
//                    deepagents 가 모델을 몇 번 부르든(요약 · 하위 에이전트 포함) 모두 여기를 지나므로 예산 · 호출 수 · 사용량이 한 곳에서 지켜진다.
//   toLc / fromStored / toStored   저장된 대화와 LangChain 메시지 사이의 변환
const { BaseChatModel } = require('@langchain/core/language_models/chat_models');
const { AIMessage, HumanMessage, ToolMessage, mapChatMessagesToStoredMessages, mapStoredMessagesToChatMessages } = require('@langchain/core/messages');
const { convertToOpenAITool } = require('@langchain/core/utils/function_calling');
const crypto = require('node:crypto');

const newId = () => `lc_${crypto.randomBytes(8).toString('hex')}`;
const textOf = (content) => (typeof content === 'string' ? content : Array.isArray(content) ? content.filter((b) => b && b.type === 'text').map((b) => b.text).join('\n') : '');

// Claude 응답 → AIMessage. 원래 블록은 additional_kwargs.raw 에 그대로 둔다(다음 호출에 그대로 돌려보내기 위해).
function aiFromClaude(message) {
  const raw = message.content || [];
  return new AIMessage({ id: newId(), content: textOf(raw),
    tool_calls: raw.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, args: b.input && typeof b.input === 'object' ? b.input : {}, type: 'tool_call' })),
    additional_kwargs: { raw, stop_reason: message.stop_reason || '', model: message.model || '', usage: message.usage || null } });
}
// 저장된 대화(Claude API 모양: role + content) → LangChain 메시지. 예전 세션을 처음 옮길 때 쓴다.
function toLc(messages) {
  const out = [];
  for (const m of messages) {
    if (m.role === 'assistant') out.push(aiFromClaude({ content: Array.isArray(m.content) ? m.content : [{ type: 'text', text: String(m.content || '') }] }));
    else if (m.role === 'user' && Array.isArray(m.content) && m.content.some((b) => b.type === 'tool_result')) {
      for (const b of m.content) if (b.type === 'tool_result') out.push(new ToolMessage({ id: newId(), tool_call_id: b.tool_use_id, content: textOf(b.content) || String(b.content || ''), status: b.is_error ? 'error' : 'success' }));
    } else if (m.role === 'user') out.push(human(m.content));
  }
  return out;
}
const human = (content) => new HumanMessage({ id: newId(), content: textOf(content) || '(첨부)', additional_kwargs: { raw: content } });

// LangChain 메시지 → Claude API 메시지. expand: 저장된 첨부 표시를 실제 내용 블록으로 바꾸는 함수.
function toClaude(lc, expand) {
  const system = [], messages = [];
  const add = (role, blocks) => { const last = messages[messages.length - 1]; if (last && last.role === role && role === 'user') last.content.push(...blocks); else messages.push({ role, content: blocks }); };
  for (const m of lc) {
    const type = m.getType ? m.getType() : m._getType();
    if (type === 'system') { const t = textOf(m.content); if (t) system.push(t); }
    else if (type === 'human') {
      // deepagents 가 긴 입력을 가상 파일로 옮기고 미리보기로 바꿨으면, 원래 블록이 아니라 바뀐 내용을 보낸다
      const raw = m.additional_kwargs && !m.additional_kwargs.lc_evicted_to ? m.additional_kwargs.raw : undefined;
      const blocks = raw === undefined ? [{ type: 'text', text: textOf(m.content) || ' ' }] : typeof raw === 'string' ? [{ type: 'text', text: raw || ' ' }] : raw.flatMap(expand);
      add('user', blocks);
    } else if (type === 'ai') {
      const raw = m.additional_kwargs && m.additional_kwargs.raw, args = new Map((m.tool_calls || []).map((c) => [c.id, c.args || {}]));
      // 미들웨어가 오래된 도구 입력을 줄였으면 줄인 값을 보낸다
      const now = Array.isArray(raw) ? raw.map((b) => (b.type === 'tool_use' && args.has(b.id) && JSON.stringify(args.get(b.id)) !== JSON.stringify(b.input) ? { ...b, input: args.get(b.id) } : b)) : raw;
      const blocks = Array.isArray(now) && now.length ? now : [...(textOf(m.content) ? [{ type: 'text', text: textOf(m.content) }] : []), ...(m.tool_calls || []).map((c) => ({ type: 'tool_use', id: c.id, name: c.name, input: c.args || {} }))];
      if (blocks.length) messages.push({ role: 'assistant', content: blocks });
    } else if (type === 'tool') {
      add('user', [{ type: 'tool_result', tool_use_id: m.tool_call_id, content: textOf(m.content) || (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)) || '(empty)', ...(m.status === 'error' ? { is_error: true } : {}) }]);
    }
  }
  return { system: system.join('\n\n'), messages };
}

class ClaudeChatModel extends BaseChatModel {
  // call({ system, messages, tools, main }) → Claude 응답 메시지.  main: 사람과 말하는 본 에이전트의 호출인가(하위 에이전트 · 요약이 아닌가)
  constructor({ call, expand, tools = [], modelName = '' }) { super({}); if (modelName) this.modelName = modelName; this.call = call; this.expand = expand; this.tools = tools; }
  static lc_name() { return 'ClaudeChatModel'; }
  _llmType() { return 'claude-provider'; }
  // tool_choice 등 옵션은 받지 않는다. Claude Opus 5.5 · Sonnet 5.5 · Fable 5.2 는 강제 호출(any · tool)을 400 으로 거절한다
  // https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools#forcing-tool-use
  bindTools(tools) {
    const defs = (tools || []).map((t) => { const f = convertToOpenAITool(t).function; return { name: f.name, description: f.description || '', input_schema: f.parameters || { type: 'object', properties: {} } }; });
    return new ClaudeChatModel({ call: this.call, expand: this.expand, tools: defs, modelName: this.modelName });
  }
  async _generate(lcMessages, options) {
    const { system, messages } = toClaude(lcMessages, this.expand);
    const main = this.tools.some((t) => t.name === 'task');   // task(하위 에이전트 부르기) 도구는 본 에이전트만 가진다
    const message = await this.call({ system, messages, tools: this.tools, main, signal: options && options.signal });
    const ai = aiFromClaude(message);
    return { generations: [{ text: textOf(ai.content), message: ai }], llmOutput: {} };
  }
}

const toStored = (lc) => mapChatMessagesToStoredMessages(lc);
const fromStored = (stored) => mapStoredMessagesToChatMessages(stored);

module.exports = { ClaudeChatModel, toLc, toClaude, human, toStored, fromStored, textOf, newId };
