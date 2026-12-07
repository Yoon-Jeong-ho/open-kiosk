# 블라인드 테스트 도구

AI 에이전트(또는 사람)가 코드 없이 화면만으로 과업을 하게 하는 도구입니다. 결과 예: [docs/user-test/BLIND_TEST_2026-12-06.md](../../docs/user-test/BLIND_TEST_2026-12-06.md).
Playwright가 필요합니다(저장소 의존성에는 넣지 않았습니다): `npm i -g playwright` 후 `NODE_PATH=$(npm root -g)` 또는 이 폴더에 `node_modules` 링크.

1. 서버를 띄우고 시연 매장을 만듭니다: `node scripts/seed-demo.mjs tester@example.com`
2. `OWNER_EMAIL=... OWNER_PASSWORD=... node setup.mjs kiosk-p1 kiosk-p2 kiosk-env` → 이 스크립트가 있는 폴더 아래 `.blind-test/`에 점주 세션(`owner.json`)과 키오스크 세션(`kiosk-*.json`)을 저장합니다. 해당 폴더는 소유자만 읽을 수 있으며 Git에서 제외됩니다. 결제 방식을 카운터로, 샌드위치 원산지·재료를 입력합니다.
3. 페르소나 설정 JSON(뷰포트, 터치, 로캘, 강제 색상, 흐림, 키보드 전용, 스크린샷 금지, 느린 망)을 만들고 `node driver.mjs p1.json 5211` 로 드라이버를 띄웁니다. 설정 예는 BLIND_TEST 문서의 참여자 표를 보세요.
4. 참여자에게 `BRIEF.md`와 드라이버 포트, 페르소나, 과업 카드만 줍니다.
5. 환경 매트릭스: `BASE=http://127.0.0.1:4310 node matrix.mjs` (준비 단계에서 만든 `owner.json`, `kiosk-env.json` 사용) → `matrix.json`과 요약 표.
