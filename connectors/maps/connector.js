'use strict';
// 지도·장소 — 준비 중(5단계). 쓰는 공급자의 키만 넣으면 된다.
module.exports = {
  id: 'maps',
  name: '지도·장소',
  description: '장소 검색·이동 시간. 준비 중 — 설정만 미리 넣어 둘 수 있습니다.',
  version: '0.0.0',
  planned: true,
  config: [
    { key: 'kakaoRestKey', label: '카카오 REST API 키', type: 'secret' },
    { key: 'naverClientId', label: '네이버 지도 Client ID', type: 'secret' },
    { key: 'naverClientSecret', label: '네이버 지도 Client Secret', type: 'secret' },
    { key: 'googleApiKey', label: 'Google Maps API 키', type: 'secret' },
  ],
  auth: { type: 'apiKey' },
  tools: [],
};
