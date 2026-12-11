'use strict';
// 카카오톡 알림 — 준비 중(5단계). 사용자 자신의 카카오 개발자 앱으로 "나에게 보내기"만 한다.
module.exports = {
  id: 'kakao',
  name: '카카오톡 알림',
  description: '카카오톡 "나에게 보내기"로 알림 받기. 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'restApiKey', label: '카카오 앱 REST API 키', type: 'secret', required: true },
    { key: 'clientSecret', label: '카카오 앱 Client Secret (켠 경우만)', type: 'secret' },
  ],
  auth: { type: 'oauth2' },
  tools: [],
};
