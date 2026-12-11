'use strict';
// 다른 ANA / 에이전트(A2A) — 준비 중(5단계). 상대가 발급한 토큰으로 질의한다.
module.exports = {
  id: 'a2a',
  name: '다른 에이전트 (A2A)',
  description: '다른 ANA·에이전트에 묻고 알림 받기. 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'peers', label: '상대 목록 (한 줄에 하나: 이름 주소)', type: 'textarea' },
    { key: 'token', label: '상대가 발급한 토큰 (상대마다 다르면 a2a.<이름> 으로 따로 등록)', type: 'secret' },
  ],
  auth: { type: 'apiKey' },
  tools: [],
};
