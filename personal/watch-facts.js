'use strict';
// 원문에 적힌 금액 · 날짜 · 시각 읽기 — 변경 감시의 서버 검증이 모델의 주장과 원문을 대조할 때 쓴다(모델 호출 없음).
const flat = (s) => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim();
const DATE = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?$/;
const UNIT = { 천: 1e3, 만: 1e4, 십만: 1e5, 백만: 1e6, 천만: 1e7, 억: 1e8 };
// "3,300,000원" "330만 원" "1억 2,000만" "90만" → 숫자. marked: 돈으로 쓴 표시(원 · 만 · 쉼표)가 있는가
function amountsIn(text) {
  const out = [], re = /(\d[\d,]*(?:\.\d+)?)\s*(억|천만|백만|십만|만|천)?(?:\s*(\d[\d,]*)\s*(천만|백만|만|천))?\s*(원|won|krw)?/gi, t = flat(text);
  for (let m; (m = re.exec(t));) {
    const num = (s) => Number(String(s).replace(/,/g, ''));
    let v = num(m[1]) * (UNIT[m[2]] || 1); if (m[3]) v += num(m[3]) * UNIT[m[4]];
    const marked = !!(m[5] || (m[2] && m[2] !== '천') || /\d,\d{3}(?!\d)/.test(m[1]) || /(krw|₩)\s*$/i.test(t.slice(Math.max(0, m.index - 5), m.index)));
    if (Number.isFinite(v)) out.push({ value: Math.round(v), marked });
  }
  return out;
}
// 금액 항목인가: 이름이 돈을 뜻하거나, 값이 돈으로 적혔거나, 번호류가 아닌 네 자리 이상의 정수
const MONEY_NAME = /금액|비용|견적|단가|총액|합계|금$|료$|대금|잔액|예산|요금|수수료|임금|급여|보수|price|amount|cost|fee|budget|total|rent/i, NOT_MONEY = /번호|전화|계좌|연도|코드|우편|수량|부수|인원|분량|no\.?$|phone|code|year|qty/i;
function isMoney(field, value = '') {
  const v = flat(value); if (NOT_MONEY.test(field) || DATE.test(v) || !/\d/.test(v)) return false;
  if (/^[₩]?\s*[\d,.]+\s*(억|천만|백만|십만|만|천)?\s*(원|won|krw)?( ?\(.*\))?$/i.test(v)) return MONEY_NAME.test(field) || /원|만|억|₩|won|krw|\d,\d{3}/i.test(v) || /^[1-9]\d{3,}$/.test(v);
  return MONEY_NAME.test(field) && amountsIn(v).some((a) => a.marked);
}
const amount = (v) => { const a = amountsIn(v); return a.length ? a[0].value : 0; };

const MONTHS = 'january february march april may june july august september october november december'.split(' ');
// 원문에 나온 월 · 일(연도는 없을 수 있음). month 0 = 일만 적힘
function daysIn(text) {
  const t = flat(text).toLowerCase(), out = [], add = (m, d) => { if (d >= 1 && d <= 31 && m <= 12) out.push({ m: Number(m), d: Number(d) }); };
  for (const m of t.matchAll(/\b\d{4}[-./]\s?(\d{1,2})[-./]\s?(\d{1,2})\b/g)) add(+m[1], +m[2]);
  for (const m of t.matchAll(/(\d{1,2})월\s*(\d{1,2})일/g)) add(+m[1], +m[2]);
  for (const m of t.matchAll(/(?<![\d/.-])(\d{1,2})\/(\d{1,2})(?![\d/])/g)) add(+m[1], +m[2]);
  for (const m of t.matchAll(/(?<!월\s?)(?<!\d)(\d{1,2})일(?!정|간|\s?동안)/g)) add(0, +m[1]);
  for (const m of t.matchAll(/\b([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?\b/g)) { const k = MONTHS.findIndex((x) => x.startsWith(m[1])); if (k >= 0) add(k + 1, +m[2]); }
  for (const m of t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3,9})\b/g)) { const k = MONTHS.findIndex((x) => x.startsWith(m[2])); if (k >= 0) add(k + 1, +m[1]); }
  return out;
}
// 원문에 나온 시각(분 단위, 0~1439). 오전 · 오후가 없는 12시 이하는 두 경우를 모두 넣는다
function timesIn(text) {
  const t = flat(text).toLowerCase(), out = new Set();
  const put = (h, mi, half) => { if (h > 24 || mi > 59) return; if (half === 'pm') out.add((h % 12 + 12) * 60 + mi); else if (half === 'am') out.add((h % 12) * 60 + mi); else if (half === '24') out.add(h % 24 * 60 + mi); else { out.add(h % 24 * 60 + mi); if (h < 12) out.add((h + 12) * 60 + mi); } };
  for (const m of t.matchAll(/(오전|오후|저녁|밤|새벽|아침)?\s*(\d{1,2})시(?:\s*(\d{1,2})분|\s*(반))?/g)) put(+m[2], m[4] ? 30 : +(m[3] || 0), m[1] ? (/오후|저녁|밤/.test(m[1]) ? 'pm' : 'am') : '');
  for (const m of t.matchAll(/(오전|오후)?\s*(?<!\d)(\d{1,2}):(\d{2})\s*(am|pm|a\.m|p\.m)?/g)) put(+m[2], +m[3], m[1] ? (m[1] === '오후' ? 'pm' : 'am') : m[4] ? m[4][0] + 'm' : +m[2] > 12 || m[2].length === 2 ? '24' : '');
  for (const m of t.matchAll(/(?<![\d:])(\d{1,2})\s*(am|pm|a\.m|p\.m)\b/g)) put(+m[1], 0, m[2][0] + 'm');
  return out;
}

// 새 값이 원문에서 확인되는가. 금액은 차액이나 비율로 적은 것도 인정하고, 날짜 · 시각은 바뀐 부분만 본다
function found(field, from, to, text) {
  if (isMoney(field, from) || isMoney(field, to)) {
    const a = amountsIn(text).map((x) => x.value), f = amount(from), t = amount(to);
    if (a.includes(t) || a.some((x) => x > 0 && Math.abs(f - t) === x)) return true;
    return [...flat(text).matchAll(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/g)].some((m) => [1 + m[1] / 100, 1 - m[1] / 100].some((k) => Math.round(f * k) === t));
  }
  const n = DATE.exec(flat(to)), o = DATE.exec(flat(from));
  if (n) {
    const dayMoved = !o || n.slice(1, 4).join() !== o.slice(1, 4).join(), timeMoved = n[4] && (!o || `${n[4]}${n[5]}` !== `${o[4]}${o[5]}`);
    if (dayMoved && !daysIn(text).some((x) => x.d === +n[3] && (!x.m || x.m === +n[2]))) return false;
    return !timeMoved || timesIn(text).has(+n[4] * 60 + +n[5]);
  }
  const hay = flat(text).toLowerCase(), words = flat(to).toLowerCase().split(/[\s,+·/()]+/).filter(Boolean);
  return hay.includes(flat(to).toLowerCase()) || words.every((x) => hay.includes(x));
}
// 원문의 금액 · 날짜 중 이미 아는 값(대장 · 앞서 알린 변경)에 없는 것. 침묵으로 끝내기 전에 한 번 되묻는 데 쓴다
function unknownValues(text, known) {
  const money = new Set(known.flatMap((v) => [...amountsIn(v).map((a) => a.value)])), days = known.map((v) => DATE.exec(flat(v))).filter(Boolean).map((m) => `${+m[2]}/${+m[3]}`);
  return [...new Set([...amountsIn(text).filter((a) => a.marked && a.value >= 1000 && !money.has(a.value)).map((a) => `${a.value.toLocaleString('en-US')}원`),
    ...daysIn(text).filter((x) => x.m && !days.includes(`${x.m}/${x.d}`)).map((x) => `${x.m}월 ${x.d}일`)])].slice(0, 5);
}
const emailOf = (s) => (/[^\s<>()",;:]+@[^\s<>()",;:]+\.[^\s<>()",;:]+/.exec(String(s || '')) || [''])[0].toLowerCase();

module.exports = { flat, isMoney, amount, amountsIn, daysIn, timesIn, found, unknownValues, emailOf };
