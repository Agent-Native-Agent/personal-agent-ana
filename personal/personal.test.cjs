'use strict';
// 개인 에이전트 테스트 — 임시 데이터 폴더와 가짜 모델만 쓴다(바깥으로 아무것도 보내지 않는다).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const core = require('../channel-core.js');
const { createPersonalApi } = require('./index.js');
const { mockProvider } = require('./provider.js');
const { checkInput } = require('./connectors.js');
const web = require('../connectors/web/connector.js');

const ROOT = path.resolve(__dirname, '..');
const text = (t) => [{ type: 'text', text: t }];
const use = (name, input, id = `toolu_${name}_${Math.random().toString(36).slice(2, 8)}`) => [{ type: 'tool_use', id, name, input }];

// 바깥으로 무언가를 보내는 척하는 연결 — 쓰기는 승인을 거쳐야 한다(local 이 아니므로).
function outbox() {
  const sent = [];
  return { sent, connector: { id: 'outbox', name: 'Outbox', description: 'test connector', tools: [
    { name: 'send', access: 'write', description: 'send a message', input: { type: 'object', required: ['to', 'body'], properties: { to: { type: 'string' }, body: { type: 'string' } } },
      preview: (a) => `to ${a.to}: ${a.body}`, run: async (ctx, a) => { sent.push(a); return { sent: true }; } }] } };
}
function make({ script, extra = [], ...opts } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pa-test-'));
  const provider = mockProvider({ script });
  const api = createPersonalApi({ core, root: ROOT, dataDir, providerFactory: () => provider, extraConnectors: extra, ...opts });
  return { api, dataDir, close: () => { api.close(); fs.rmSync(dataDir, { recursive: true, force: true }); } };
}
const until = async (fn, ms = 3000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 10)); } };
// handle() 를 가짜 요청으로 부른다.
function request(api, method, url, { body, headers = {}, remote = '127.0.0.1' } = {}) {
  return new Promise((resolve) => {
    const { Readable } = require('node:stream');
    const req = Readable.from(body ? [JSON.stringify(body)] : []);
    Object.assign(req, { method, headers: { host: 'x', ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, socket: { remoteAddress: remote } });
    const res = { code: 0, writeHead(c) { this.code = c; }, end(d) { resolve({ code: this.code, json: d ? JSON.parse(d) : null }); }, write() {} };
    api.handle(req, res, new URL(url, 'http://x')).then((handled) => { if (!handled) resolve({ code: 0, json: null }); });
  });
}

test('a message gets an answer, and the conversation survives a reload', async () => {
  const t = make({ script: [text('안녕하세요!')] });
  const r = await t.api.engine.send('main', '안녕'); await r.done;
  const s = t.api.store.load('main');
  assert.equal(s.messages[0].content, '안녕');
  assert.equal(s.messages[1].content[0].text, '안녕하세요!');
  assert.ok(JSON.parse(fs.readFileSync(path.join(t.dataDir, 'personal/sessions/main.json'), 'utf8')).messages.length === 2);
  t.close();
});

test('a local write tool runs straight away and its result goes back to the model', async () => {
  const t = make({ script: [use('notes__add', { kind: 'todo', text: 'buy milk' }), text('적어 두었습니다.')] });
  await (await t.api.engine.send('main', '우유 사기 추가')).done;
  const items = JSON.parse(fs.readFileSync(path.join(t.dataDir, 'connectors/notes/items.json'), 'utf8')).items;
  assert.equal(items[0].text, 'buy milk');
  const s = t.api.store.load('main');
  assert.equal(s.messages[2].content[0].type, 'tool_result');
  assert.equal(s.messages[3].content[0].text, '적어 두었습니다.');
  t.close();
});

test('a write tool that reaches outside waits for approval; declining runs nothing', async () => {
  const o = outbox();
  const t = make({ extra: [o.connector], script: [use('outbox__send', { to: 'Alice', body: 'hi' }, 'toolu_a'), text('보내지 않았습니다.'),
    use('outbox__send', { to: 'Alice', body: 'hi' }, 'toolu_b'), text('보냈습니다.')] });
  const first = await t.api.engine.send('main', 'Alice 에게 hi 보내');
  await until(() => t.api.store.load('main').pending);
  assert.equal(t.api.store.load('main').pending.preview, 'to Alice: hi');
  assert.equal(o.sent.length, 0);
  assert.equal((await t.api.engine.send('main', '또')).code, 409);      // 답하는 중에는 새 말을 받지 않는다
  t.api.engine.approve('main', 'toolu_a', false); await first.done;
  assert.equal(o.sent.length, 0);
  assert.equal(t.api.store.load('main').messages[2].content[0].is_error, true);

  const second = await t.api.engine.send('main', '그래도 보내');
  await until(() => t.api.store.load('main').pending);
  t.api.engine.approve('main', 'toolu_b', true); await second.done;
  assert.deepEqual(o.sent, [{ to: 'Alice', body: 'hi' }]);
  assert.equal(t.api.store.load('main').pending, null);
  t.close();
});

test('bad tool input and unknown tools come back as errors instead of running', async () => {
  const o = outbox();
  const t = make({ extra: [o.connector], script: [[...use('notes__add', { kind: 'nope', text: 'x' }, 'a'), ...use('nothing__here', {}, 'b')], text('ok')] });
  await (await t.api.engine.send('main', 'go')).done;
  const results = t.api.store.load('main').messages[2].content;
  assert.equal(results.length, 2);                       // 한 턴의 결과는 한 메시지에
  assert.ok(results.every((r) => r.is_error));
  assert.equal(checkInput({ type: 'object', required: ['a'], properties: { a: { type: 'string' } } }, { a: 1 }), '"a" must be string');
  t.close();
});

test('the agent can open a session and start work in it; sessions share memory and tools', async () => {
  const t = make({ script: [
    use('sessions__create', { title: 'Trip', mission: 'Plan the trip', kickoff: 'Draft a plan' }),
    use('memory__save', { text: 'Prefers short answers' }), text('세션을 열었습니다.'), text('계획 초안입니다.')] });
  await (await t.api.engine.send('main', '여행 계획 세션 만들어 줘')).done;
  await until(() => t.api.store.list().some((s) => s.createdBy === 'agent' && !t.api.engine.busy(s.id) && t.api.store.load(s.id).messages.length >= 2));
  const made = t.api.store.list().find((s) => s.createdBy === 'agent');
  assert.equal(made.title, 'Trip');
  const m = t.api.store.load(made.id).messages;
  assert.equal(m[0].from, 'agent');
  assert.equal(t.api.store.memory()[0].text, 'Prefers short answers');
  const st = (await request(t.api, 'GET', '/api/personal/state')).json;
  assert.equal(st.sessions[0].id, 'main');               // 메인이 늘 맨 위
  assert.equal(st.sessions.length, 2);
  t.close();
});

test('a turn cut off by a restart is closed so the conversation can go on', async () => {
  const t = make({ script: [text('이어서 답합니다.')] });
  const s = t.api.store.load('main');
  s.messages.push({ role: 'user', content: 'hi', at: 'x' }, { role: 'assistant', content: use('notes__add', { kind: 'note', text: 'x' }, 'toolu_cut'), at: 'x' });
  s.pending = { toolUseId: 'toolu_cut' }; t.api.store.save(s);
  await (await t.api.engine.send('main', '계속')).done;
  const m = t.api.store.load('main').messages;
  assert.equal(m[2].content[0].tool_use_id, 'toolu_cut');
  assert.equal(m[2].content[0].is_error, true);
  assert.equal(m[4].content[0].text, '이어서 답합니다.');
  t.close();
});

test('only the owner can use the API, and the key never comes back', async () => {
  const identify = (req) => (req.headers['x-user'] ? { email: req.headers['x-user'] } : null);
  const t = make({ identityHeader: 'x-user', identify, providerFactory: undefined, providerMode: '' });
  assert.equal((await request(t.api, 'GET', '/api/personal/state')).code, 401);
  assert.equal((await request(t.api, 'GET', '/api/personal/state', { headers: { 'x-user': 'alice@example.com' } })).code, 200);   // 처음 들어온 계정이 주인
  assert.equal((await request(t.api, 'GET', '/api/personal/state', { headers: { 'x-user': 'bob@example.com' } })).code, 403);
  t.api.store.saveSecrets({ mode: 'key', apiKey: 'test-key-not-real-0000000000ABCD' });   // secret-scan:allow (가짜 값)
  const st = (await request(t.api, 'GET', '/api/personal/state', { headers: { 'x-user': 'alice@example.com' } })).json;
  assert.equal(st.model.hint, '…ABCD');
  assert.ok(!JSON.stringify(st).includes('test-key-not-real'));
  assert.equal(fs.statSync(path.join(t.dataDir, 'personal/secrets.json')).mode & 0o777, 0o600);
  // 다른 출처에서 온 변경 요청은 막는다
  assert.equal((await request(t.api, 'POST', '/api/personal/sessions', { body: { title: 'x' }, headers: { 'x-user': 'alice@example.com', origin: 'https://evil.example' } })).code, 403);
  t.close();

  const local = make();
  assert.equal((await request(local.api, 'GET', '/api/personal/state', { remote: '203.0.113.9' })).code, 403);   // 신원 헤더가 없으면 이 머신에서만
  assert.equal((await request(local.api, 'DELETE', '/api/personal/sessions/main', { body: {} })).code, 400);     // 메인은 못 지운다
  local.close();
});

test('the web connector refuses private addresses and strips markup', async () => {
  const { isPrivate, toText, checkUrl } = web._test;
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.1', '172.16.0.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', '::ffff:127.0.0.1']) assert.ok(isPrivate(ip), ip);   // secret-scan:allow (범위를 대표하는 예시 주소)
  for (const ip of ['93.184.216.34', '2606:2800:220:1::1']) assert.ok(!isPrivate(ip), ip);
  await assert.rejects(checkUrl('http://127.0.0.1:8809/api/personal/state'), /private/);
  await assert.rejects(checkUrl('file:///etc/hosts'), /http/);
  await assert.rejects(checkUrl('http://user:pw@example.com/'), /credentials/);
  const t = toText('<html><head><title>Hi &amp; bye</title><script>x()</script></head><body><p>One</p><p>Two</p></body></html>');
  assert.equal(t.title, 'Hi & bye');
  assert.match(t.text, /One\s+Two/);
  assert.ok(!t.text.includes('x()'));
});
