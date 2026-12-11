'use strict';
// Google Calendar — 준비 중(3단계). Gmail 과 같은 OAuth client 를 써도 된다.
module.exports = {
  id: 'google_calendar',
  name: 'Google Calendar',
  description: '일정 조회·검색, 만들기·변경·삭제(승인). 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'clientId', label: 'OAuth client ID (Gmail 과 같은 값이어도 됨)', type: 'secret', required: true },
    { key: 'clientSecret', label: 'OAuth client secret', type: 'secret', required: true },
    { key: 'calendars', label: '볼 캘린더 ID (한 줄에 하나, 비우면 기본 캘린더)', type: 'textarea' },
  ],
  auth: { type: 'oauth2', scopes: ['https://www.googleapis.com/auth/calendar.readonly'], writeScopes: ['https://www.googleapis.com/auth/calendar.events'] },
  tools: [],
};
