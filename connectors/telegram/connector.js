'use strict';
// Telegram — 준비 중(4단계). @BotFather 에서 만든 봇 토큰을 쓴다.
module.exports = {
  id: 'telegram',
  name: 'Telegram',
  description: '봇이 받은 메시지 읽기, 나에게 알림 보내기(승인). 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'botToken', label: '봇 토큰 (@BotFather 발급)', type: 'secret', required: true },
    { key: 'chatId', label: '알림 받을 채팅 ID', type: 'text' },
  ],
  auth: { type: 'apiKey' },
  tools: [],
};
