'use strict';
// Submissions 탭의 자료 — submissions/<id>/submission.json 하나가 출품 하나. 화면에는 그 파일이 목록에 올린 문서와 records/ 만 내보낸다.
const fs = require('node:fs');
const path = require('node:path');
const TYPES = { '.md': 'text/markdown; charset=utf-8', '.json': 'application/json; charset=utf-8', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.png': 'image/png', '.cjs': 'text/plain; charset=utf-8', '.srt': 'text/plain; charset=utf-8' };
const ID = /^[a-z0-9-]{1,60}$/;

function createSubmissions({ root }) {
  const base = path.join(root, 'submissions');
  const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  function load(id) {
    if (!ID.test(id)) return null;
    const dir = path.join(base, id);
    let s; try { s = readJson(path.join(dir, 'submission.json')); } catch { return null; }
    let records = []; try { records = fs.readdirSync(path.join(dir, 'records')).filter((f) => /^[\w-]+\.json$/.test(f)).sort(); } catch {}
    const docs = (s.documents || []).map((d) => { let size = 0; try { size = fs.statSync(path.join(dir, d.file)).size; } catch {} return { ...d, size, ready: size > 0 }; });
    return { ...s, id, documents: docs, dir,
      records: records.map((f) => { try { const r = readJson(path.join(dir, 'records', f)); return { file: `records/${f}`, scenario: r.scenario, label: r.label, limit: r.profile.approvalLimit, event: r.event, run: r.run }; } catch { return null; } }).filter(Boolean) };
  }
  function list() { let ids = []; try { ids = fs.readdirSync(base); } catch {} return ids.sort().map(load).filter(Boolean).map(({ dir, ...s }) => s); }
  function serve(req, res, id, rel) {
    const s = load(id), allowed = s && [...s.documents.map((d) => d.file), ...s.records.map((r) => r.file)];
    const type = TYPES[path.extname(rel || '').toLowerCase()];
    if (!allowed || !allowed.includes(rel) || !type) return false;
    let buf; try { buf = fs.readFileSync(path.join(s.dir, rel)); } catch { return false; }
    const head = { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');   // 영상 탐색(사파리는 범위 요청이 없으면 재생하지 않는다)
    if (m && (m[1] || m[2])) {
      const from = m[1] ? Number(m[1]) : Math.max(0, buf.length - Number(m[2])), to = m[1] && m[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1;
      if (from > to) { res.writeHead(416, { 'content-range': `bytes */${buf.length}` }); res.end(); return true; }
      res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${buf.length}`, 'content-length': to - from + 1 }); res.end(buf.subarray(from, to + 1)); return true;
    }
    res.writeHead(200, { ...head, 'content-length': buf.length }); res.end(buf); return true;
  }
  const scenario = () => { for (const s of list()) { try { const d = path.join(base, s.id, 'example'); return { scenario: readJson(path.join(d, 'scenario.json')), tapes: readJson(path.join(d, 'recordings.json')) }; } catch {} } return null; };
  return { list, serve, scenario };
}
module.exports = { createSubmissions };
