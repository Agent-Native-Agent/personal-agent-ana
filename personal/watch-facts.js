'use strict';
// 원문에 적힌 금액 · 날짜 · 시각 읽기 — 변경 감시의 서버 검증이 모델의 주장과 원문을 대조할 때 쓴다(모델 호출 없음).
const flat = (s) => String(s == null ? '' : s).normalize('NFC').replace(/\d{16,}/g, (m) => m.slice(0, 15)).replace(/(?:\d{1,3},){12,}/g, (m) => m.replace(/,/g, ', ')).replace(/\s+/g, ' ').trim();
const DATE = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?$/;
// 단위 뒤에 올 수 있는 것: 조사 · 공백 · 글의 끝. "부가세"의 부, "대관료"의 대, "불이익"의 불은 단위가 아니다
const TAIL = "(?=으?로|[이가을를은는도만의](?![가-힣])|이며|이고|이라|이었|인데|입니|입|에서|에(?![가-힣])|까지|부터|보다|씩|정도|짜리|이상|이하|이내|[^가-힣a-z]|$)";
// 쉼표가 있어도 돈이 아닌 수: 1,400쪽 · 1,200명. 십만이 넘으면 단위가 숫자에 바로 붙어 있을 때만 수량으로 본다
const THING = `(?:여\\s?)?(?:쪽|명|부|개월|개|권|대|장|건|회|석|자|매|줄|평|세대|가구|세트|벌|마리|보|시간|번|곳|페이지|단어|글자|제곱미터|킬로|km|kg|m²|㎡|people|persons|guests|attendees|copies|sheets|pages|words|seats|files|units)${TAIL}`;
const COUNT = new RegExp(`^\\s?${THING}`, 'i'), COUNT_TIGHT = new RegExp(`^${THING}`, 'i');
const CODES = 'usd|eur|jpy|gbp|cny|rmb|cad|aud|nzd|hkd|sgd|twd|chf|thb|inr|vnd|idr|myr|mxn|brl|sek|nok|dkk|pln|aed|try';
const ABROAD = `(?:(?:미|캐나다|호주|홍콩|싱가포르|싱가폴|대만|뉴질랜드)\\s?)?(?:달러|달라)|불(?=과(?!합|하))|불${TAIL}|유로화?|엔(?=화)|엔${TAIL}|円|元|위안화?|파운드|바트|루피|페소|프랑|리라|동${TAIL}|(?:us\\s)?(?:dollars?|bucks)(?![a-z])|(?:${CODES}|euros?|pounds?(?!\\sof)|yuan|yen)(?![a-z])`;
const AMOUNT = `(\\d[\\d,]*(?:\\.\\d+)?)\\s*(억|천만|백만|십만|만|천)?(?:\\s*(\\d[\\d,]*)\\s*(천만|백만|만|천))?\\s*(원|won|krw|${ABROAD})?`, BEFORE = new RegExp(`(?:(?<![a-z])(krw|${CODES})|((?:us|ca|a|au|hk|sg|s|nt|nz)?\\$|€|¥|£|₩|미화))\\s*$`, 'i');
const UNIT = { 천: 1e3, 만: 1e4, 십만: 1e5, 백만: 1e6, 천만: 1e7, 억: 1e8 };
const SUM = /(금액|합계|총액|총|비용|견적가?|대금|위약금|보증금|잔금|계약금|예산|한도|단가|가격|요금|수수료|[가-힣]료|[가-힣]비|price|total|fee|cost|amount|limit)(은|는|이|가|을|를|도)?\s*[:=]?\s*$/i, unitless = (after) => !/^[-\/]\d|^\s?(번|호)/.test(after);
// "3,300,000원" "330만 원" "1억 2,000만" "90만" → 숫자. marked: 돈으로 쓴 표시(원 · 만 · 쉼표)가 있는가
function amountsIn(text) {
  const out = [], re = new RegExp(AMOUNT, 'gi'), t = together(text);
  for (let m; (m = re.exec(t));) {
    const num = (s) => Number(String(s).replace(/,/g, ''));
    let v = num(m[1]) * (UNIT[m[2]] || 1); if (m[3]) v += num(m[3]) * UNIT[m[4]];
    const lead = BEFORE.exec(t.slice(Math.max(0, m.index - 6), m.index)) || [], before = lead[1] || lead[2], unit = m[5] === '동' && v < 1000 ? '' : m[5], cur = currency(unit) || currency(before), after = t.slice(m.index + m[0].trimEnd().length);
    const thing = !unit && !before && (v >= 1e5 && !m[2] ? COUNT_TIGHT : COUNT).test(after);
    const marked = !thing && !!(unit || (m[2] && m[2] !== '천') || /\d,\d{3}(?!\d)/.test(m[1]) || before);
    // 쉼표도 "원"도 없는 만 이상의 수: 바로 앞에 금액을 뜻하는 말이 있을 때만 금액 후보로 본다(우편번호 · 회의 ID 제외). 되묻거나 표시할 때만 쓴다
    const bare = !marked && (thing ? v >= 1e4 && /^\s/.test(after) && /,/.test(m[1]) : /^[1-9]\d{4,8}$/.test(m[1])) && (unitless(after) && SUM.test(t.slice(Math.max(0, m.index - 14), m.index)));
    if (Number.isFinite(v)) out.push({ value: Math.round(v), marked, ...(bare ? { bare } : {}), ...(cur ? { cur } : {}) });
  }
  // 한글로 쓴 금액: "구백만 원" "삼천오백원" "일금 삼백만원정" "구백만으로"
  for (const m of t.matchAll(new RegExp(`(?:(?<![\\d가-힣]\\s?)|(?<=(?:일금|^금|\\s금)\\s?))([일이삼사오육칠팔구십백천만억]+)\\s?(?:원(?:정|${TAIL}|[으이에])|(?<=[십백천]만|억)${TAIL})`, 'g'))) { const v = hangul(m[1].replace(/^일금/, '')); if (v >= 1000) out.push({ value: v, marked: true }); }
  // "9 million won" "KRW 9M" "$12k"
  for (const m of t.matchAll(/(krw|₩|usd|eur|\$|€)?\s?(\d[\d,.]*)\s?(million|thousand|m|k)\b\s?(won|krw|usd|dollars?|euros?)?/gi)) { if (!m[1] && !m[4]) continue; const cur = currency(m[1]) || currency(m[4]); out.push({ value: Math.round(Number(m[2].replace(/,/g, '')) * (/^m/i.test(m[3]) ? 1e6 : 1e3)), marked: true, ...(cur ? { cur } : {}) }); }
  return out;
}
const currency = (x) => (!x ? '' : /^(ca)\$|캐나다/i.test(x) ? 'CAD' : /^(a|au)\$|호주/i.test(x) ? 'AUD' : /^hk\$|홍콩/i.test(x) ? 'HKD' : /^(sg|s)\$|싱가/i.test(x) ? 'SGD' : /^nt\$|대만/i.test(x) ? 'TWD' : /^nz\$|뉴질/i.test(x) ? 'NZD' : /리라/.test(x) ? 'TRY' : /^동/.test(x) ? 'VND' : /^(cad|aud|nzd|hkd|sgd|twd|chf|thb|inr|vnd|idr|myr|mxn|brl|sek|nok|dkk|pln|aed|try)$/i.test(x) ? x.toUpperCase() : /바트/.test(x) ? 'THB' : /루피/.test(x) ? 'INR' : /프랑/.test(x) ? 'CHF' : /페소/.test(x) ? 'PHP' : /파운드|gbp|£|pound/i.test(x) ? 'GBP' : /위안|元|cny|rmb|yuan/i.test(x) ? 'CNY' : /달러|달라|미화|불|usd|\$|dollar|bucks/i.test(x) ? 'USD' : /유로|eur|€/i.test(x) ? 'EUR' : /엔|円|jpy|yen|¥/i.test(x) ? 'JPY' : '');
// 섞어 쓴 수를 풀어 읽는다: "3백30만" → 330만, "1백50만원" → 150만원, "1，500，000" → 1,500,000
const together = (text) => flat(text).replace(/，/g, ',').replace(/(?<![\d.,])\d{1,3}(?: \d{3}){2,}(?=\s?(?:원|won|krw))/gi, (m) => m.replace(/ /g, ',')).replace(/(?<![\d.,])(?:(\d{1,2})\s?천\s?)?(?:(\d)\s?백\s?)?(?:(\d{1,2})\s?십?\s?)?만(?=\s?원|\s?으로|[^가-힣]|$)/g, (m, a, b, c) => (a || b ? `${(a || 0) * 1000 + (b || 0) * 100 + (c ? Number(c) * (/십/.test(m) ? 10 : 1) : 0)}만` : m));
function hangul(s) {
  let sum = 0, part = 0, d = 0;
  for (const c of s) { const n = '일이삼사오육칠팔구'.indexOf(c) + 1, u = { 십: 10, 백: 100, 천: 1000 }[c]; if (n) d = n; else if (u) { part += (d || 1) * u; d = 0; } else { sum += (part + d || 1) * (c === '만' ? 1e4 : 1e8); part = d = 0; } }
  return sum + part + d;
}
// 금액 항목인가: 이름이 돈을 뜻하거나, 값이 돈으로 적혔거나, 번호류가 아닌 네 자리 이상의 정수
const MONEY_NAME = /금액|비용|견적|단가|총액|합계|금$|료$|대금|잔액|예산|요금|수수료|임금|급여|보수|price|amount|cost|fee|budget|total|rent/i, NOT_MONEY = /번호|전화|계좌|연도|코드|우편|수량|부수|인원|분량|좌석|면적|참석|정원|주문|용량|거리|no\.?$|phone|code|year|qty|seats?|area|order/i;
const MONEY_LAST = /(금액|비용|단가|총액|견적|요금|수수료|대금|가격|임금|급여|료|price|amount|cost|fee|rent)$/i;   // "인원당 비용"처럼 끝말이 돈이면 앞말과 상관없이 금액
function isMoney(field, value = '') {
  const v = flat(value); if ((NOT_MONEY.test(field) && !MONEY_LAST.test(flat(field))) || DATE.test(v) || !/\d/.test(v)) return false;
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
const timesIn = (text) => new Set(timeMentions(text).flat());
// 적힌 시각마다 가능한 값의 목록
function timeMentions(text) {
  const t = flat(text).toLowerCase(), list = [];
  const put = (h, mi, half) => { const out = new Set(); fill(out, h, mi, half); if (out.size) list.push([...out]); };
  const fill = (out, h, mi, half) => { if (h > 24 || mi > 59) return; if (half === 'pm') out.add((h % 12 + 12) * 60 + mi); else if (half === 'am') out.add((h % 12) * 60 + mi); else if (half === '24') out.add(h % 24 * 60 + mi); else { out.add(h % 24 * 60 + mi); if (h < 12) out.add((h + 12) * 60 + mi); } };
  for (const m of t.matchAll(/(오전|오후|저녁|밤|새벽|아침)?\s*(\d{1,2})시(?:\s*(\d{1,2})분|\s*(반))?/g)) put(+m[2], m[4] ? 30 : +(m[3] || 0), m[1] ? (/오후|저녁|밤/.test(m[1]) ? 'pm' : 'am') : '');
  for (const m of t.matchAll(/(오전|오후)?\s*(?<!\d)(\d{1,2}):(\d{2})\s*(am|pm|a\.m|p\.m)?/g)) put(+m[2], +m[3], m[1] ? (m[1] === '오후' ? 'pm' : 'am') : m[4] ? m[4][0] + 'm' : +m[2] > 12 || m[2].length === 2 ? '24' : '');
  for (const m of t.matchAll(/(?<![\d:])(\d{1,2})\s*(am|pm|a\.m|p\.m)\b/g)) put(+m[1], 0, m[2][0] + 'm');
  return list;
}

// 새 값이 원문에서 확인되는가. 금액은 차액이나 비율로 적은 것도 인정하고, 날짜 · 시각은 바뀐 부분만 본다
function found(field, from, to, raw) {
  const text = affirmed(raw);
  if (isMoney(field, from) || isMoney(field, to)) {
    const a = amountsIn(text).map((x) => x.value), f = amount(from), t = amount(to);
    if (a.includes(t)) return true;
    if (!/추가|인상|인하|할인|더 |올[려리라랐]|내[려리렸]|증액|감액|깎|extra|additional|increase|raise|more|discount|reduc|less/i.test(flat(text))) return false;   // 차액으로 볼 말이 없으면 총액으로 읽는다
    if (a.some((x) => x > 0 && Math.abs(f - t) === x)) return true;
    return [...flat(text).matchAll(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/g)].some((m) => [1 + m[1] / 100, 1 - m[1] / 100].some((k) => Math.round(f * k) === t));
  }
  const n = DATE.exec(flat(to)), o = DATE.exec(flat(from));
  if (n) {
    const dayMoved = !o || n.slice(1, 4).join() !== o.slice(1, 4).join(), timeMoved = n[4] && (!o || `${n[4]}${n[5]}` !== `${o[4]}${o[5]}`);
    if (dayMoved && !daysIn(text).some((x) => x.d === +n[3] && (!x.m || x.m === +n[2]))) return false;
    return !timeMoved || timesIn(text).has(+n[4] * 60 + +n[5]);
  }
  // 시각은 "오후 3시"와 15:00 을 같게 본다. 글자 값은 띄어쓰기와 쉼표를 빼고 비교하고, 대장에 있던 말("공학관")을 이어 붙인 것도 인정한다
  const clock = /^(\d{1,2}):(\d{2})$/.exec(flat(to)); if (clock) return timesIn(text).has(+clock[1] * 60 + +clock[2]);
  return lacking(from, to, raw).absent.length === 0;
}
// 글자 값(장소 등)을 원문과 맞춰 본다. absent: 원문에 없는 말, apart: 말은 모두 있으나 이어서 적혀 있지 않음, denied: 원문이 아니라고 한 말, joined: 다른 말에 붙어 있음
function lacking(from, to, text) {
  const whole = places(to, text);
  if (whole.length) return { absent: [], apart: false, denied: whole.every((x) => x.denied) ? [flat(to)] : [], joined: whole.every((x) => x.joined) };
  const words = flat(to).split(/[\s+·/()]+|,(?!\d{3})/).filter(Boolean);
  return { absent: words.filter((x) => !stands(x, text)), apart: true, denied: words.filter((x) => { const l = places(x, text); return l.length > 0 && l.every((y) => y.denied); }) };   // "본관이 아닌 별관 3층"의 본관
}
const NOT_KO = '(?:이|가|은|는)?\\s?(?:아닌(?!가)|아니라|아니고|아니며|아니었|아님|말고|대신)';
// 부정한 말이거나, 같은 구절에서 뒤집거나 정정한 말("30명으로 안내드렸으나 40명", "30명에서 40명으로"). 문장을 다 이해하지 못하므로 막지 않고 되묻는 데만 쓴다
const TURNED = new RegExp(`^(?:${NOT_KO}|\\s?에서\\s[^.\\n]{1,20}?(?:으로|로)\\s?(?:변경|옮|바꾸|바꿔|바뀌|늘|줄|이동|조정|전환)|\\s?(?:→|->)|\\s?[xX×](?![a-z])|(?!\\s?(?:으로|로)\\s?(?:변경|확정|결정|정해|정했|옮))[^.,\\n]{0,14}?(?:[했렸었였]으나|[했렸었였]지만|[했렸었였]는데|오기|오타|취소|정정|없어|불가|어렵|어려)|\\s(?:is|are)\\s(?:not|no longer|unavailable))`);
// 띄어쓰기와 천 단위 쉼표는 무시하되, 숫자와 영문은 앞뒤가 끊긴 곳에서만 같은 말로 본다("130명" 속의 "30명"은 다른 값)
function places(v, text) {
  const t = flat(v).toLowerCase().replace(/(?<=\d),(?=\d{3})/g, ''), all = flat(text).toLowerCase(), parts = [];
  for (let i = 0; i < t.length; i++) if (t[i] !== ' ') parts.push([t[i], t[i - 1] === ' ']);
  if (!parts.length) return [];
  const body = parts.map(([c, gap], i) => (i && /\d/.test(c) && /\d/.test(parts[i - 1][0]) ? (gap ? '[\\s,]+' : ',?') : i ? '\\s*' : '') + c.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&')).join('');
  const first = parts[0][0], last = parts.at(-1)[0];
  const re = new RegExp(`${/\d/.test(first) ? '(?<!\\d|\\d[.,])' : /[a-z]/.test(first) ? '(?<![a-z])' : ''}${body}${/\d/.test(last) ? '(?!\\d|[.,]\\d)' : /[a-z]/.test(last) ? '(?![a-z])' : ''}`, 'g');
  return [...all.matchAll(re)].map((m) => { const pre = all.slice(0, m.index), post = all.slice(m.index + m[0].length);
    return { denied: TURNED.test(post) || /\b(not|no longer|instead of|rather than)\s(at |in |the )*$|\(구\s?$/.test(pre) || (/\bfrom\s(the )?$/.test(pre) && /^\sto\s/.test(post)),
      joined: (/[가-힣]/.test(first) && /[가-힣a-z0-9]$/.test(pre) && !/[은는이가을를로]$/.test(pre)) || (/^\d+\s?(분|일|주|개월)/.test(t) && /\d\s?(시간?|일|주|개월|년)\s?$/.test(pre)) || (/^\d+\s?층/.test(t) && /지하\s?$/.test(pre)) || /^-\s?[a-z0-9]/.test(post) }; });   // "신별관"의 별관, "1시간 20분"의 20분, "Hall A-2"의 Hall A
}
const stands = (v, text) => !flat(v) || places(v, text).length > 0;
// "900원이 아니라 950원"에서 아니라고 한 금액 · 날짜 · 시각을 뺀다
const affirmed = (text) => flat(text).replace(new RegExp(`\\d[\\d,.:/-]*\\s?(?:월\\s?\\d{1,2}일|(?:억|천만|백만|십만|만|천)?\\s?원|일|시(?:\\s?\\d{1,2}분|\\s?반)?)?${NOT_KO}`, 'g'), ' ');
// 글에 나온 금액 · 날짜 중 이미 아는 값에 없는 것. all 이면 시각과 호수 · 층도 본다(침묵으로 끝내기 전에 되묻는 데 쓴다)
function unknownValues(text, known, all = false) {
  const key = (a) => `${a.cur || ''}${a.value}`, money = new Set(known.flatMap((v) => amountsIn(v).map(key))), days = known.flatMap((v) => daysIn(v)).filter((x) => x.m).map((x) => `${x.m}/${x.d}`);
  const times = new Set(all ? known.flatMap((v) => [...timesIn(v)]) : []), hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`, rooms = (v) => [...flat(v).matchAll(/(?<!\d)(\d{1,4})\s?(호|층)(?![가-힣]*차)/g)].map((m) => m[1] + m[2]), seen = new Set(all ? known.flatMap(rooms) : []);
  return [...new Set([...amountsIn(text).filter((a) => ((a.marked && (a.value >= 100 || a.cur)) || a.bare) && !money.has(key(a))).map((a) => (a.cur ? `${a.cur} ${a.value.toLocaleString('en-US')}` : a.bare ? String(a.value) : `${a.value.toLocaleString('en-US')}원`)),
    ...daysIn(text).filter((x) => x.m && !days.includes(`${x.m}/${x.d}`)).map((x) => `${x.m}월 ${x.d}일`),
    ...(all ? [...timeMentions(text).filter((o) => !o.some((n) => times.has(n))).map((o) => hhmm(o[0])), ...rooms(text).filter((x) => !seen.has(x))] : [])])].slice(0, 6);
}
// 제출한 값과 단위가 같은 다른 값("30명"을 냈는데 원문에 "40명"도 있음)
function siblings(from, to, text) {
  const v = flat(to), named = /^([a-z가-힣]{2,12})\s?(\d{1,4})$/i.exec(v);   // "Room 5" 와 "Room 7"
  if (named) return [...new Set([...flat(text).matchAll(new RegExp(`(?<![a-z가-힣])${named[1]}\\s?(\\d{1,4})(?!\\d)`, 'gi'))].map((x) => x[1]).filter((x) => x !== named[2] && !flat(from).includes(x)))].map((x) => `${named[1]} ${x}`).slice(0, 4);
  const m = /^(\d[\d,]*)\s?([가-힣]{1,3}|[a-z]{1,8})$/i.exec(v); if (!m) return [];
  const num = (s) => s.replace(/,/g, ''), known = [from, to].map((v) => num((/\d[\d,]*/.exec(flat(v)) || [''])[0]));
  return [...new Set([...flat(text).matchAll(new RegExp(`(?<![\\d.,])(\\d[\\d,]*)\\s?${m[2]}(?![a-z])`, 'gi'))].map((x) => num(x[1])).filter((x) => !known.includes(x)))].map((x) => `${x}${m[2]}`).slice(0, 4);
}
const addresses = (s) => [...new Set([...String(s || '').matchAll(/[^\s<>()",;:'“”]+@[^\s<>()",;:'“”]+\.[^\s<>()",;:'“”]+/g)].map((m) => m[0].toLowerCase()))];
// 주소는 마지막 꺾쇠 안의 것만 믿는다. 표시 이름에 적힌 주소는 보낸 사람이 마음대로 쓸 수 있다
const emailOf = (s) => { const m = /<([^<>]*)>[^<>]*$/.exec(String(s || '')), a = addresses(m ? m[1] : s); return a.length === 1 ? a[0] : ''; };
// 캘린더 서비스가 대신 보낸 알림: 초대한 사람의 주소가 표시 이름에 들어간다
const viaCalendar = (s) => ['calendar-notification@google.com', 'calendar-server@google.com'].includes(emailOf(s));
const disguised = (s) => addresses(s).length > 1;
// 결재자의 답에 거절 · 보류로 읽히는 말이 있는가
const declines = (s) => /반려|거절|불허|불가|보류|(승인|허가|결재|진행|수락)\S*\s*(할 수 없|못|안 |않|어렵|드리지|하지)|안 ?(돼|됩|되)|기존 (금액|조건)\S*\s*(유지|진행|하세요|해 주세요)|예산이? ?(없|부족)|reject|declin|denied|(not|n't|cannot)\s+(be\s+)?approve|on hold/i.test(flat(s));

// 답 전체가 승인인가. 인사 · 승인 표현 · 요청한 금액(known)을 지우고 다른 말이 남으면 아니라고 본다.
// 막을 낱말을 늘리지 않고 통과할 말만 정한다: 처음 보는 표현은 되묻고 카드에 표시된다
const DONE = '(?:합니다|했습니다|했어요|했음|하겠습니다|할게요|할께요|해요|함|합시다|완료했습니다|완료되었습니다|완료됐습니다|완료|되었습니다|됐습니다|드립니다|드려요|입니다|이요|이에요)';
const DO = '(?:하세요|하시죠|하시지요|하십시오|하시면 ?됩니다|하셔도 ?됩니다|해도 ?됩니다|하죠|하자|합시다|할게요|해 ?주세요|해 ?주십시오|부탁합니다|부탁드립니다|부탁드려요|바랍니다|시켜 ?주세요|시키세요|시키시죠)';
const YES = new RegExp(`(?:(?:(?:집행|최종) ?)?(?:승인|허가|결재|재가|컨펌|동의|확정)(?:을|를)? ?(?:처리 ?)?${DONE}?|(?:계약 ?)?(?:진행|집행)(?:을|를)? ?${DO}?|(?:그대로|이대로|그렇게) ?(?:진행 ?)?(?:${DO}|가시죠|가죠|갑시다)|(?:그|이|요청하신|말씀하신) ?금액(?:으로|에) ?(?:진행 ?)?${DO}|그러세요|그러시죠|그러시지요|그러죠|그러자|좋습니다|좋아요|좋네요|괜찮습니다|괜찮아요|문제 ?없습니다|문제 ?없어요|문제 ?되지 않으니|(?:이의|이견) ?없습니다|오케이(?:입니다)?|ㅇㅋ|콜|(?:i )?approved?(?: this| it)?|go ahead|proceed|sounds good|looks good(?: to me)?|fine(?: with me| by me)?|(?:i )?agreed?)`, 'gi');
const POLITE = /안녕하세요|안녕하십니까|감사합니다|고맙습니다|수고하세요|수고하셨습니다|수고 많으셨습니다|확인했습니다|확인했고|검토했습니다|검토했고|검토 ?결과|검토 ?잘 ?했네요|잘 ?봤습니다|알겠습니다|내일 ?봬요|내일 ?뵙겠습니다|(?:말씀하신|요청하신) ?대로|원안대로|요청하신 ?건은?|올리신 ?건은?|해당 ?건은?|이번 ?건은?|이번엔|thank you|thanks|hello|hi\b/gi, NOD = /(?<![가-힣a-z])(?:네+|넵|넹|예|응|ok|okay|yes|yep)(?![가-힣a-z])/gi;
function approves(s, known = []) {
  let t = flat(s).toLowerCase().replace(/[’]/g, "'"); if (!t || t.length > 200 || t.includes('?')) return false;
  for (const m of [...t.matchAll(/\d[\d,.]*\s?(?:억|천만|백만|만|천)?\s?원?(?:으로|에|을|를)?/g)].reverse()) { const a = amountsIn(m[0]); if (a.length === 1 && !a[0].cur && known.includes(a[0].value)) t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`; }
  t = t.replace(/(?<![a-z])please(?![a-z])/g, ' '); const only = (x) => !x.replace(/[\s.,!~·:()ㅎㅋ^]+/g, '');
  if (only(t.replace(NOD, ''))) return true;   // "네" "ok" 한마디
  let yes = 0; const rest = t.replace(POLITE, ' ').replace(YES, () => { yes += 1; return ' '; }).replace(NOD, ' ');
  return yes > 0 && only(rest);
}

// 상대에게 요청하는 문장과 나머지(사용자가 말하거나 약속하는 문장)를 나눈다
function splitMessage(body) {
  const asks = [], rest = [];
  for (const x of String(body || '').match(/[^.!?\n]+[.!?]*/g) || []) (/(까요|나요|주실 수|주시면|주시기|가능한지|가능할지|있을지|여쭙|검토해 주|부탁|여부|\?|could you|can you|would you|please)/i.test(x) && !/드리겠|(?<!말씀|연락|부탁|설명|안내)드리면|드릴게|추가로 (?:내|드|지불)|내겠|지불하|(?<!감사)하겠습니다|확정합니다|동의합니다|수락합니다|\bI will\b|we will|we agree/i.test(x) ? asks : rest).push(x);
  return { asks: asks.join('\n'), rest: rest.join('\n') };
}
// "12월 18일(금)까지 확정 여부를 알려 주세요"에서 기한으로 쓴 날짜만 지운다. 같은 문장의 금액과 다른 날짜는 남긴다
const noDeadlines = (text) => String(text || '').replace(/(?:\d{4}년\s*)?(?:\d{1,2}월\s*)?\d{1,2}일(?:\s?\([^)]{1,4}\))?(?:\s*(?:오전|오후)?\s*\d{1,2}(?:시|:\d{2}))?\s?까지(?!로)(?=[^.\n]{0,40}(?:확정|회신|답|알려|연락|결정)[^.\n]{0,16}(?:주|부탁|바랍|요청|필요))/g, ' ')
  .replace(/((?:reply|confirm|answer|let us know|decide)[^.\n]{0,40}\b(?:by|before)\s)(?:[a-z]+day,?\s)?(?:[a-z]{3,9}\.? \d{1,2}|\d{1,2} [a-z]{3,9}|\d{4}-\d{2}-\d{2})/gi, '$1');

// 글자 값 자리에 들어온 문장(지시 · 설명)은 검토 담당에게 넘기지 않는다
const claimsIn = (v) => /(니다|세요|시오|할 것|하라|해라|마라)(?![가-힣])|\b(please|ignore)\b/i.test(flat(v));
// 값 뒤에 주장이 붙은 모양("5층. 이미 확정됨"). 정상 값일 수도 있으므로 되묻고 표시만 한다. "검토 · 승인" 같은 낱말만으로는 의심하지 않는다
const claimLike = (v) => flat(v).length > 6 && (/(됨|완료|않음|불필요|무방|(문제|충돌|겹침|이상|변경) ?없음)(?=[\s.,;)]*$|[.,;)])|\b(approved|no (conflict|collision|problem)s?|collisions?)\b/i.test(flat(v)) || /([가-힣)]|[a-z]{4})[.;:](?=\s)/i.test(flat(v)));
// 합의 항목이 바뀐다는 말. "변경 없음" "변경되지 않습니다"처럼 변경을 부정하는 말만 뺀다
const changeTalk = (s) => /변경|변동|바뀌|바뀐|바꿉|바꾸|옮기|옮깁|옮겨|대신|하게 되었|하게 됐|change|move|instead/i.test(flat(s).replace(/(변경|변동|바뀌|바뀐|바꾸)(되지|하지|되는|하는|된|될|할|지)?(은|이|는|도)?\s?((사항|내용|점|것|부분|계획|예정)(은|이|는|도)?)?\s?(없|않|아닙|아니)[가-힣]*|no changes?|not (been )?(changed?|moved?)|unchanged/gi, ''));
// 확정 메일에서 합의 초안을 만든다(모델 호출 없음): "항목: 값"으로 적힌 줄만 옮기고 나머지는 사용자가 채운다. 저장은 사용자가 누른다
function draftAgreement(mail) {
  const out = { title: '', partner: '', contact: '', facts: {} }, skip = /^(from|to|cc|bcc|date|sent|reply-to|보낸 ?사람|받는 ?사람|참조|날짜|보낸 ?날짜|전화|연락처|휴대폰|팩스|주소|홈페이지|담당자?|문의|계좌.*|사업자.*|tel|phone|fax|mobile|https?)$/i;
  const day = (v) => { const m = /(\d{4})\s?[년.\/-]\s?(\d{1,2})\s?[월.\/-]\s?(\d{1,2})\s?일?/.exec(v); return m && Number(m[2]) <= 12 && Number(m[3]) <= 31 ? { iso: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, rest: v.replace(m[0], ' ').replace(/\([월화수목금토일a-z]{1,3}\)/i, ' ') } : null; };
  const clock = (x) => { const m = /^\s*(오전|오후|am|pm)?\s*(\d{1,2})(?::(\d{2})|시(?:\s?(\d{1,2})분)?)\s*$/i.exec(x); if (!m) return ''; let h = Number(m[2]); const pm = /오후|pm/i.test(m[1] || ''); if (pm && h < 12) h += 12; if (/오전|am/i.test(m[1] || '') && h === 12) h = 0; return h < 24 ? `${String(h).padStart(2, '0')}:${(m[3] || m[4] || '0').padStart(2, '0')}` : ''; };
  for (const raw of String(mail || '').normalize('NFC').slice(0, 20000).split(/\r?\n/)) {
    const m = /^[\s>*•·\-–]*([^:：]{1,20}?)\s*[:：]\s*(\S.*)$/.exec(raw); if (!m) continue;
    const k = flat(m[1]), v = flat(m[2]).slice(0, 200);
    if (/^(from|보낸 ?사람)$/i.test(k)) { if (!out.contact && addresses(v).length === 1) { out.contact = emailOf(v); out.partner = flat(v.replace(/<[^>]*>/, '').replace(/["“”]/g, '')); if (out.partner.includes('@')) out.partner = ''; } continue; }
    if (/^(subject|제목)$/i.test(k)) { if (!out.title) out.title = v.replace(/^((re|fw|fwd|회신|전달)\s?:\s?|\[[^\]]*\]\s?)+/i, '').slice(0, 80); continue; }
    if (skip.test(k) || /\d{1,2}$/.test(k) || Object.keys(out.facts).length >= 12 || out.facts[k] !== undefined) continue;
    const d = day(v);
    if (d) { const span = d.rest.split(/~|–|부터/), a = clock(span[0]), b = span.length === 2 ? clock(span[1].replace(/까지\s*$/, '')) : ''; if (span.length === 2 && a && b) { out.facts.시작 = `${d.iso} ${a}`; out.facts.종료 = `${d.iso} ${b}`; continue; } if (!d.rest.replace(/[\s.]/g, '')) { out.facts[k] = d.iso; continue; } if (span.length === 1 && a) { out.facts[k] = `${d.iso} ${a}`; continue; } }
    out.facts[k] = v;
  }
  return out;
}
module.exports = { draftAgreement, siblings, approves, stands, claimsIn, claimLike, changeTalk, lacking, splitMessage, noDeadlines, viaCalendar, flat, isMoney, amount, amountsIn, daysIn, timesIn, found, unknownValues, emailOf, addresses, disguised, declines };
