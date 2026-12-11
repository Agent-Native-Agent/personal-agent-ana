'use strict';
// 메모·할 일 — 이 머신에만 저장되는 가장 단순한 연결. 키도 로그인도 필요 없다.
// 저장: ANA_DATA_DIR/connectors/notes/items.json
const crypto = require('node:crypto');

const load = (ctx) => ctx.readJson('items.json', { items: [] }).items;
const save = (ctx, items) => ctx.writeJson('items.json', { items });
const view = (i) => ({ id: i.id, kind: i.kind, text: i.text, done: !!i.done, due: i.due || null, createdAt: i.createdAt });

module.exports = {
  id: 'notes',
  name: '메모·할 일',
  description: '메모와 할 일을 이 머신에 적어 두고 찾아봅니다.',
  version: '0.1.0',
  local: true,            // 바깥으로 나가지 않는 연결 — 쓰기도 기본으로 바로 실행
  config: [],
  auth: { type: 'none' },
  tools: [
    { name: 'list', access: 'read',
      description: 'List saved notes and todos. Filter by kind, by done state, or by a search word.',
      input: { type: 'object', properties: {
        kind: { type: 'string', enum: ['note', 'todo'] },
        done: { type: 'boolean', description: 'Only todos that are done (true) or still open (false).' },
        query: { type: 'string', description: 'Case-insensitive text to look for.' } } },
      run: async (ctx, a) => {
        const q = (a.query || '').toLowerCase();
        const items = load(ctx).filter((i) => (!a.kind || i.kind === a.kind) && (a.done === undefined || !!i.done === a.done) && (!q || i.text.toLowerCase().includes(q)));
        return { checkedAt: new Date().toISOString(), total: items.length, items: items.slice(-200).map(view), truncated: items.length > 200 };
      } },
    { name: 'add', access: 'write',
      description: 'Save a note or a todo. Use kind "todo" for something to do, "note" for something to remember. due is an optional ISO date.',
      input: { type: 'object', required: ['kind', 'text'], properties: {
        kind: { type: 'string', enum: ['note', 'todo'] }, text: { type: 'string' }, due: { type: 'string' } } },
      preview: (a) => `${a.kind === 'todo' ? '할 일' : '메모'} 추가: ${a.text}${a.due ? ` (기한 ${a.due})` : ''}`,
      run: async (ctx, a) => {
        const text = String(a.text).trim().slice(0, 4000);
        if (!text) throw Object.assign(new Error('text is empty'), { userFacing: true });
        const items = load(ctx);
        const item = { id: `n_${crypto.randomBytes(4).toString('hex')}`, kind: a.kind, text, done: false, due: a.due || null, createdAt: new Date().toISOString() };
        items.push(item); save(ctx, items);
        return { saved: view(item) };
      } },
    { name: 'update', access: 'write',
      description: 'Change a saved item by id: mark a todo done or open, change its text or due date.',
      input: { type: 'object', required: ['id'], properties: {
        id: { type: 'string' }, done: { type: 'boolean' }, text: { type: 'string' }, due: { type: 'string' } } },
      preview: (a) => `항목 ${a.id} 변경: ${[a.done !== undefined ? (a.done ? '완료' : '미완료') : '', a.text ? `내용 "${a.text}"` : '', a.due ? `기한 ${a.due}` : ''].filter(Boolean).join(', ')}`,
      run: async (ctx, a) => {
        const items = load(ctx), item = items.find((i) => i.id === a.id);
        if (!item) throw Object.assign(new Error(`no item with id ${a.id}`), { userFacing: true });
        if (a.done !== undefined) item.done = a.done;
        if (a.text) item.text = String(a.text).trim().slice(0, 4000);
        if (a.due !== undefined) item.due = a.due || null;
        save(ctx, items);
        return { saved: view(item) };
      } },
    { name: 'remove', access: 'write',
      description: 'Delete a saved item by id.',
      input: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
      preview: (a) => `항목 ${a.id} 삭제`,
      run: async (ctx, a) => {
        const items = load(ctx), next = items.filter((i) => i.id !== a.id);
        if (next.length === items.length) throw Object.assign(new Error(`no item with id ${a.id}`), { userFacing: true });
        save(ctx, next);
        return { removed: a.id };
      } },
  ],
  status: async (ctx) => ({ ok: true, items: load(ctx).length, checkedAt: Date.now() }),
};
