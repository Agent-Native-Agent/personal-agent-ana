'use strict';
// 웹 검색 — Claude API 가 제공하는 검색 도구를 켠다. 따로 키가 필요 없고, 검색은 모델 서버 쪽에서 돈다
// (검색 1,000회에 약 $10 이 API 계정에 과금된다). 결과에는 출처가 붙어 답변 아래에 표시된다.
module.exports = {
  id: 'search',
  name: '웹 검색',
  description: '최신 정보가 필요할 때 웹을 검색하고 출처를 붙여 답합니다. (Claude API 의 검색 — 검색 횟수만큼 과금)',
  version: '0.1.0',
  config: [],
  auth: { type: 'none' },
  tools: [],
  // 모델 서버가 실행하는 도구: 엔진은 정의만 넘기고, 실행·결과는 응답 안에 담겨 온다.
  serverTools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }],
  status: async () => ({ ok: true, checkedAt: Date.now() }),
};
