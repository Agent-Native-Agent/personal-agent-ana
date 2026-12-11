'use strict';
// Slack — 준비 중(4단계). 사용자가 자기 워크스페이스에 만든 앱의 사용자 토큰(xoxp-…)을 쓴다.
module.exports = {
  id: 'slack',
  name: 'Slack',
  description: '채널·DM·스레드 검색·읽기, 메시지 보내기(승인). 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'userToken', label: '사용자 토큰 (xoxp-…)', type: 'secret', required: true },
    { key: 'notifyChannel', label: '알림 받을 채널 또는 DM ID (예: C0123456789)', type: 'text' },
  ],
  auth: { type: 'apiKey' },
  tools: [],
};
