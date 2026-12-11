'use strict';
// Gmail — 준비 중(3단계). 설정 칸만 먼저 둔다. OAuth client 는 사용자가 자기 Google Cloud 프로젝트에서 만든다.
module.exports = {
  id: 'gmail',
  name: 'Gmail',
  description: '메일 검색·읽기, 초안·발송(승인). 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'clientId', label: 'OAuth client ID', type: 'secret', required: true },
    { key: 'clientSecret', label: 'OAuth client secret', type: 'secret', required: true },
    { key: 'account', label: '연결할 메일 주소 (예: user@example.com)', type: 'text' },
  ],
  auth: { type: 'oauth2', scopes: ['https://www.googleapis.com/auth/gmail.readonly'], writeScopes: ['https://www.googleapis.com/auth/gmail.send', 'https://www.googleapis.com/auth/gmail.compose'] },
  tools: [],
};
