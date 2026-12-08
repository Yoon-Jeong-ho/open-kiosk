# Open Kiosk 발표 자료

**말하면 화면이 바뀌는 AI 음성 키오스크**

[![Open Kiosk 2차 투자 발표 표지](files/cover.png)](files/Open-Kiosk-IR.pdf)

## 2차 투자 발표

본문 18장(구간 표지 4장 포함)과 질의응답용 부록 6장입니다. 두 사람이 약 7분 동안 발표하며, 31초 시연 영상은 별도로 재생합니다. 흐름은 문제 → 1차·2차 연결 → 서비스 고도화 → 사용자 테스트 → 창업 전략·BM → 서비스 런치·투자 제안 순서이고, 디자인은 1차 발표 자료를 따릅니다. 덱은 [generator/](generator/) 스크립트로 다시 만들 수 있습니다.

| 자료 | 용도 |
| --- | --- |
| [PDF 바로 보기](files/Open-Kiosk-IR.pdf) | 설치 없이 슬라이드 24장을 봅니다. |
| [PowerPoint 내려받기](https://github.com/Yoon-Jeong-ho/open-kiosk/raw/refs/heads/main/docs/pitch-deck/files/Open-Kiosk-IR.pptx) | 슬라이드를 편집하고 페이지별 발표자 노트와 출처를 확인합니다. |
| [예상 질의응답](QNA.md) | 심사위원·투자자가 물을 만한 질문과 30초 답변, 발표 직전에 볼 한 줄 요약 카드입니다. |
| [두 사람의 대본 읽기](speaker-notes.md) | GitHub에서 페이지별 멘트와 발표 시간, 계산 근거를 봅니다. |
| [영상이 들어 있는 대본 내려받기](https://github.com/Yoon-Jeong-ho/open-kiosk/raw/refs/heads/main/docs/pitch-deck/files/Open-Kiosk-speaker-notes.html) | HTML 파일을 저장한 뒤 브라우저로 엽니다. 5쪽에서 합성 음성 시연을 재생할 수 있습니다. 슬라이드와 영상은 오프라인에서도 열립니다. |
| [시연 영상 MP4](../../public/media/voice-order-demo.mp4) · [한국어 자막 VTT](../../public/media/voice-order-demo.vtt) | 글자와 사진을 키운 뒤 주문을 고치고 옵션을 더하는 과정을 보여 줍니다. |

### 발표 순서와 근거

- [1~9쪽 · 발표자 A](speaker-notes.md#part-a) — 손님과 사장님의 문제, 1차에서 2차로 이어지는 질문, 말로 바뀌는 메뉴판과 주방 접수, 가상 사용자 점검, [실제 사용자 테스트 23명](../user-test/RESULTS_2026-12-07.md)
- [10~18쪽 · 발표자 B](speaker-notes.md#part-b) — 첫 고객, 경쟁 비교와 [특허 후보](speaker-notes.md#patent), 요금과 도입 비용, [기여이익과 손익분기점](../BUSINESS_MODEL.md), [12주 런치 계획](../pilot/PILOT_PROPOSAL.md)과 투자 제안
- [19~24쪽 · 부록](speaker-notes.md#qa) — 점주 보고서 예시, 음성 사용량 가정, 요금 산정, 장비 선택지, [선행문헌 4건과 청구항](speaker-notes.md#prior-art)

실제 이용자 시험은 12월 7일 23명으로 1차를 마쳤고([결과](../user-test/RESULTS_2026-12-07.md)), 유료 계약은 계획 단계입니다. [기능 검증 기록](../VALIDATION.md)과 [AI 가상 사용자 점검](../user-test/BLIND_TEST_2026-12-06.md)을 구분해 확인할 수 있습니다. 12쪽의 재질문 횟수는 미리 구성한 12개 상황을 비교한 결과입니다. 특허는 출원 검토 단계입니다.

## 버전 기록

| 버전 | 날짜 | 바뀐 점 |
| --- | --- | --- |
| v8 (현재) | 2026-12-08 | 흐름과 디자인을 새로 짰습니다. 기능부터 보여 주던 순서를 문제(손님은 막히고 사장님은 일손을 놓음) → 1차·2차 연결 → 서비스 고도화 → 사용자 테스트 → 창업 전략·BM → 런치·투자 순서로 바꾸고, 2차 발표 범위에 맞춘 구간 표지 4장을 넣었습니다. 디자인은 1차 발표 자료(진한 녹색·라임)를 따릅니다. 점주 보고서는 부록으로 옮겼고, 요금과 도입 비용, 기여이익과 손익분기는 각각 한 장으로 합쳤습니다. 숫자는 v7과 같습니다. 덱은 `generator/` 스크립트로 만들고, 대본 md와 HTML도 발표자 노트에서 다시 만들었습니다. [예상 질의응답](QNA.md)의 쪽 번호도 맞췄습니다. |
| v7 | 2026-12-07 | 7쪽을 실제 사용자 테스트 1차 결과(23명)로 바꿨습니다. 터치 70% → 음성 91%, 60세 이상은 터치 0명 → 음성 2명입니다. 소규모라 일반화할 수 없다는 점도 함께 표시했습니다. 5쪽 각주와 7쪽 대본, 예상 질의응답 Q1도 고쳤습니다. [PDF](files/versions/Open-Kiosk-IR-v7.pdf) · [PowerPoint](files/versions/Open-Kiosk-IR-v7.pptx) |
| v6 | 2026-12-07 | 최종 점검(8.5/10, 발표 가능)에서 나온 사소한 지적을 반영했습니다. 12쪽 남는 금액을 약 109만 원으로 바로잡았고, 18쪽 선납안에 "(2년치)" 표시를 넣었으며, 6쪽 대본에서 현재 방식을 사실대로 고쳤습니다. [PDF](files/versions/Open-Kiosk-IR-v6.pdf) · [PowerPoint](files/versions/Open-Kiosk-IR-v6.pptx) |
| v5 | 2026-12-07 | 2차 평가를 반영했습니다. 근거보다 앞서 단정한 표현을 고쳤습니다(1쪽 대본, 8쪽 "점주가 겪는 일"). 슬라이드와 노트가 어긋난 곳을 맞췄습니다(2쪽 촬영 방식, 4쪽 "미리 쓴 제안 문구", 20쪽 특허 범위). 17쪽 제목에 "월 600건 기준" 조건을, 12쪽에 "200곳은 전국의 약 0.2%"를 넣었습니다. 15쪽 문구는 빈 장바구니 화면에 맞췄고, 8쪽 차별점 글씨를 키웠습니다. 3쪽과 9쪽 대본도 다듬었습니다. [PDF](files/versions/Open-Kiosk-IR-v5.pdf) · [PowerPoint](files/versions/Open-Kiosk-IR-v5.pptx) |
| v4 | 2026-12-07 | 심사위원·투자자·디자인 관점 평가를 반영했습니다. 1쪽 대본에 문제 제기를 넣었고, 8쪽에 경쟁 대비 차별점 한 줄과 "점주 인터뷰 전 가설" 표시를 넣었습니다. 8쪽과 14쪽의 핵심 지표는 세 개(응대 시간, 혼자 주문 완료율, 유료 매장 수)로 맞췄습니다. 14쪽 인건비는 "팀 인건비 (2명 × 3개월)"로, 13쪽은 "공개 주소 준비 중"으로 사실에 맞게 고쳤습니다. 12쪽에는 평균 회수 기간 8.7개월을 넣었습니다. 3쪽에는 "차갑게 1잔 + 따뜻하게 1잔" 라벨을 달았고, 4쪽의 작은 중복 그림은 지표 한 줄로 바꿨습니다. 그 밖에 2, 6, 7, 19쪽의 문구와 2, 4, 10쪽 대본을 다듬었습니다. [PDF](files/versions/Open-Kiosk-IR-v4.pdf) · [PowerPoint](files/versions/Open-Kiosk-IR-v4.pptx) |
| v3 | 2026-12-07 | 숫자가 몰린 네 장(6, 11, 12, 14쪽)의 대본을 말하듯 풀었습니다. 슬라이드 화면은 v2와 같습니다. [PDF](files/versions/Open-Kiosk-IR-v3.pdf) · [PowerPoint](files/versions/Open-Kiosk-IR-v3.pptx) |
| v2 | 2026-12-07 | 화면 글을 줄이고 말투를 부드럽게 다듬었습니다. 제목은 한 문장으로 짧게, 큰 숫자는 어림값으로(예: 34,566원 → 약 3만 5천 원), 장마다 붙던 단서 문장은 짧은 꼬리표로 줄였습니다. 자세한 계산과 단서는 발표자 노트와 부록에 그대로 있습니다. 구성(본문 15장, 부록 5장)과 숫자 자체는 바꾸지 않았습니다. [PDF](files/versions/Open-Kiosk-IR-v2.pdf) · [PowerPoint](files/versions/Open-Kiosk-IR-v2.pptx) |
| v1 | 2026-12-07 | 첫 최종본. [PDF](files/versions/Open-Kiosk-IR-v1.pdf) · [PowerPoint](files/versions/Open-Kiosk-IR-v1.pptx) |

## 이전 발표 자료

- [1차 발표 원본 PowerPoint 28장](files/versions/Open-Kiosk-1차발표.pptx) — 1차 발표에 쓴 편집용 원본(발표자 노트 포함). v8 디자인의 기준입니다.
- [1차 발표 PDF 38장](files/Open-Kiosk-midterm.pdf) · [시연 흐름](../FIRST_PRESENTATION.md) — 당시의 사업 가정과 가상 사용자 예시를 담은 기록입니다. 공유본은 작성자 정보를 지우고 마지막 장의 발표용 로컬 링크를 비활성화했습니다.
- [2차 발표 초기 HTML 17장](slides/) · [순서](deck.json) · [스타일](deck.css) — 수정 전 자료입니다. 최종 발표는 위의 20장 버전을 사용합니다.
