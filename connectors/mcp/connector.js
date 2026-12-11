'use strict';
// MCP 서버(범용) — 준비 중(5단계). 사용자가 가진 MCP 서버를 주소만으로 붙인다.
module.exports = {
  id: 'mcp',
  name: 'MCP 서버',
  description: '내 MCP 서버(stdio/HTTP)의 도구를 붙입니다. 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'servers', label: '서버 목록 (한 줄에 하나: 이름 주소 또는 실행 명령)', type: 'textarea' },
    { key: 'authToken', label: '서버 인증 토큰 (필요할 때만; 서버마다 다르면 mcp.<이름> 으로 따로 등록)', type: 'secret' },
  ],
  auth: { type: 'apiKey' },
  tools: [],
};
