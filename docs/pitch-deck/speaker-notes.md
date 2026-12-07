# Open Kiosk 2차 발표 대본

대화에 맞춰 화면이 바뀌는 AI 음성 키오스크

[발표 자료 모음](README.md) · [슬라이드 PDF](files/Open-Kiosk-IR.pdf) · [시연 영상](../../public/media/voice-order-demo.mp4)

발표자 A가 1~7쪽을 약 3분 25초 동안, 발표자 B가 8~15쪽을 약 3분 33초 동안 설명합니다. 16~20쪽은 질의응답용입니다.

[제품과 사용자 시험](#part-a) · [매장 도입과 투자 제안](#part-b) · [질의응답](#qa) · [예상 질의응답](QNA.md) · [특허 후보](#patent) · [선행기술](#prior-art)

<a name="part-a"></a>

## 발표자 A · 음성에 맞춰 바뀌는 화면과 사용자 시험

### 1. 대화에 맞춰 화면이 바뀌는 AI 음성 키오스크

**발표자 A · 약 23초**

“글씨가 작아요. 사진도 키워 줘요.” 이렇게 말하면 오른쪽처럼 메뉴판이 커집니다. 키오스크 앞에서 막힌 손님을 도우려고 사장님이 만들던 음료를 내려놓는 장면, 카페에서 자주 보셨을 겁니다. 저희는 손님이 말만 하면 화면이 맞춰 바뀌는, 개인 카페와 음식점용 AI 음성 키오스크를 만들었습니다.

<details>
<summary>참고 설명과 출처</summary>

도입부는 제품 이용 예시입니다. 합성 음성으로 글자와 사진이 함께 커지는 동작을 검증했고, 최신 로컬 화면은 같은 요청 문장을 입력해 재현했습니다. 현장 이용자의 발화나 사용성 결과는 아닙니다.

[Open Kiosk · VALIDATION.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/VALIDATION.md) · [Open Kiosk · presentation.js](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/public/js/presentation.js)

</details>

### 2. “글씨 좀 키워 줘요” 한마디면 됩니다

**발표자 A · 약 30초**

맨 위에는 음료 세 가지가 보입니다. 글씨와 사진이 작다고 말하니 두 번째 화면처럼 한 줄에 두 가지씩 크게 보이죠. 이어서 “배고픈데요”라고 하면 크기는 그대로 두고 메뉴만 브런치로 바뀝니다. 손님은 편한 순간에 화면을 눌러서 그대로 주문하면 됩니다.

[31초 합성 음성 시연 영상](../../public/media/voice-order-demo.mp4) · [한국어 자막](../../public/media/voice-order-demo.vtt) · 영상 재생 시간은 위의 발표 시간에서 제외했습니다.

<details>
<summary>참고 설명과 출처</summary>

1차 발표에서 보여 드린 음성 주문을 바탕으로 화면 설정과 메뉴 탐색, 터치 주문이 어떻게 이어지는지 설명합니다. 실제 합성 음성 시연 기록에서 “나 배고픈데”와 “달달한 거 먹고 싶은데”는 각각 브런치와 디저트를 열었고, 글자와 사진은 140%로 유지됐습니다. 12월 7일 최신 기기 화면에서는 같은 문장을 키보드로 넣어 앱의 화면 변경 동작을 재현했습니다. 화면 전환만으로 상품을 담지 않습니다. 원산지는 매장 등록 정보 안에서 안내합니다.

[Open Kiosk · VALIDATION.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/VALIDATION.md) · [Open Kiosk · presentation.js](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/public/js/presentation.js) · [Open Kiosk · menu-intent.js](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/public/js/menu-intent.js)

</details>

### 3. 말로 담고 손으로 고쳐도, 주방엔 그대로 갑니다

**발표자 A · 약 27초**

화면이 바뀌어도 주문은 하나로 이어집니다. 예를 들어 말로 아이스 아메리카노 두 잔을 담고, 화면에서 한 잔만 따뜻하게 바꿔 볼게요. 카운터에서 7천 원 결제를 확인하면 보시는 것처럼 주방에는 온도별로 한 잔씩 뜹니다. 결제는 쓰던 단말기로 받으니, 저희가 줄이려는 건 메뉴 찾기와 주문 수정을 돕는 시간입니다. 주문이 쌓이면 점주는 이 기록을 어떻게 쓸 수 있을까요?

<details>
<summary>참고 설명과 출처</summary>

12월 7일 임시 매장, 360×740 화면에서 수정 후 접수 상태와 결제 확인액을 대조했습니다. 이후 미결제 추천 조합 9,500원을 취소하자 주문 합계와 확인액이 모두 7,000원으로 맞았습니다. 토스플레이스는 외부 주문 생성에 별도 승인을 요구합니다.

[Open Kiosk · VALIDATION.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/VALIDATION.md) · [토스플레이스 주문 생성 요건](https://docs.tossplace.com/guide/pos-integration/open-api/intro.html) · [Open Kiosk · merchant.js](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/public/js/merchant.js)

</details>

### 4. 추천한 메뉴가 주문까지 이어졌는지, 점주가 바로 봅니다

**발표자 A · 약 28초**

예시 보고서를 보면 아메리카노에 에그 토스트를 함께 추천한 195번 중 52번은 장바구니에 담겼고, 끝까지 둘 다 주문된 건 27번입니다. 보고서는 이걸 보고 다음 달에 시험해 볼 한 가지를 제안합니다. 예를 들어 가격은 그대로 두고 평일 점심에 토스트를 먼저 보여 주고, 토스트 판매량과 전체 주문 수로 효과를 확인하는 식입니다. 화면의 제안 문구는 예시로 미리 써 둔 것입니다. 이 기능들을 만들면서, 손님이 막히는 곳부터 먼저 고쳤습니다.

<details>
<summary>참고 설명과 출처</summary>

추천 195회 중 27회가 주문에 포함돼 비율은 13.8%입니다. 카드 노출은 방문객 수가 아니며, 주문 확정과 결제 확인을 구분합니다. 실제 추천은 예산과 품절 조건을 우선합니다. 예시 보고서의 제안문은 미리 작성한 내용입니다.

[Open Kiosk · report-examples.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/report-examples.mjs) · [Open Kiosk · VALIDATION.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/VALIDATION.md)

</details>

### 5. 가상 사용자가 막힌 네 곳을 먼저 고쳤습니다

**발표자 A · 약 30초**

예를 들어 글자를 키웠더니 정작 주문 버튼이 화면 밖으로 밀렸습니다. 그래서 메뉴를 끝까지 스크롤해도 주문 버튼이 아래에 남게 했습니다. 주방에선 새 주문이 들어와도 먼저 접수한 주문이 위에 남도록 바꿨습니다. 이런 동작은 프로그램으로 확인할 수 있습니다. 그런데 손님이 대답하기 전에 장바구니가 바뀐다면 어떨까요?

<details>
<summary>참고 설명과 출처</summary>

가상 사용자는 첫 6개 과제 중 4개, 재점검 4개 중 4개를 마쳤습니다. 과제와 조건이 달라 개선율을 산출하지 않았습니다. 최신 버전에서 114개 테스트를 다시 실행했습니다. 320, 360, 768, 1,280픽셀로 9개 경로를 열었을 때 페이지 실행 오류는 없었습니다. 마이크 인식률 자료가 아닙니다.

[Open Kiosk · VALIDATION.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/VALIDATION.md) · [Open Kiosk · BLIND_TEST_2026-12-06.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/user-test/BLIND_TEST_2026-12-06.md)

</details>

<a name="patent"></a>

### 6. 말하는 사이에 화면을 누르면 언제 다시 물어야 할까요?

**발표자 A · 약 34초**

손님이 말하는 사이에 화면을 누르면, AI가 대답할 때쯤엔 주문이 이미 바뀌어 있을 수 있죠. 지금은 장바구니가 조금이라도 바뀌면 다시 묻습니다. 저희는 고치려던 커피가 그대로면 대화를 이어 가고, 비슷한 커피가 새로 담겨 헷갈릴 때만 다시 묻는 방식을 시험했습니다. 모의 상황 열두 개에서 질문이 세 번 줄었고, 엉뚱한 잔을 고친 적은 없었습니다. 이 부분은 특허 출원을 검토하고 있습니다.

<details>
<summary>참고 설명과 출처</summary>

말과 터치가 같은 주문을 고칩니다. 기본 방식은 장바구니 전체의 변경 번호를 검사합니다. 별도 비교 코드는 질문 시점에 가능한 품목을 기억하고, 답을 받을 때 후보가 바뀌었는지 대조합니다. 두 방식의 재질문 횟수는 10회와 7회입니다. 지난 주문 정보가 잘못 반영되는 동시 처리 상황까지는 검증하지 않았습니다. 관련 문헌 네 건을 부록 20쪽에 정리했습니다.

[Open Kiosk · server.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/server.mjs) · [Open Kiosk · ai.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/ai.mjs) · [US11355120B1 청구항](https://patents.google.com/patent/US11355120B1/en#claims) · [US8396831B2 청구항](https://patents.google.com/patent/US8396831B2/en#claims)

</details>

### 7. 터치로 못 끝낸 어르신 3명 중 2명이 말로는 주문을 마쳤습니다

**발표자 A · 약 33초**

드디어 실제 사람에게 시험해 봤습니다. 23명이 터치와 음성으로 각각 주문해 봤는데, 20~30세는 두 방식 모두 전원 성공했습니다. 40~60세는 터치로 6명, 음성으로 9명이 마쳤습니다. 60세가 넘는 세 분은 터치로는 아무도 주문을 마치지 못했지만, 말로는 두 분이 마쳤습니다. 아직 23명이고 어르신은 세 분뿐이라 일반화할 수는 없습니다. 그래서 세 매장 120명으로 넓혀 확인하겠습니다. 이제 점주 입장에서 도입할 이유를 보겠습니다.

<details>
<summary>참고 설명과 출처</summary>

12월 7일 1차 시험 결과는 팀이 집계한 나이대별 성공률입니다(docs/user-test/RESULTS_2026-12-07.md). 인원으로 환산하면 터치 16/23, 음성 21/23, 60세 이상은 터치 0/3, 음성 2/3입니다. 표본이 작고 방식 순서를 바꿨는지 기록되지 않아 통계적 차이는 주장하지 않습니다. 다음 시험은 매장당 40명, 일반 주문 200건을 계획합니다.

[Open Kiosk · tasks.csv](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/user-test/tasks.csv) · [Open Kiosk · usertest.html](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/pitch-deck/slides/usertest.html) · [Open Kiosk · PILOT_PROPOSAL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/pilot/PILOT_PROPOSAL.md)

</details>

> 발표자 B에게 넘깁니다.

<a name="part-b"></a>

## 발표자 B · 매장 도입과 투자 제안

### 8. 손님 도우러 가느라 음료를 내려놓는 사장님이 첫 고객입니다

**발표자 B · 약 29초**

저희가 먼저 만나려는 분은 주문도 받고 커피도 직접 내리는 개인 카페 사장님입니다. 음성 주문 키오스크는 아임유처럼 이미 있습니다. 저희는 손님이 말로 화면을 키우고 메뉴를 찾게 해서, 사장님이 일을 멈추고 도우러 가는 시간을 줄입니다. 결제 확인과 POS 재입력 시간까지 합쳐서 도입 전후를 재 보겠습니다. 하루에 몇 분이 줄어야 구독료를 낼 만할까요?

<details>
<summary>참고 설명과 출처</summary>

첫 고객상은 아직 인터뷰로 확인하기 전의 가설입니다. 전국 커피음료점 수는 시장의 범위를 보여 주는 참고치입니다. 모든 사업장이 구매할 수 있다는 가정으로 해석하지 않습니다. 아임유도 다국어와 여러 품목·토핑 인식을 안내합니다. 저희는 주문 도중 입력 수단을 바꾸고 일부 수량만 고치는 과정에서 필요한 개입 시간을 비교합니다.

[Open Kiosk · PILOT_PROPOSAL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/pilot/PILOT_PROPOSAL.md) · [국세청 커피음료점 집계 보도](https://www.jayupress.com/news/articleView.html?idxno=51435) · [아임유 음성 키오스크 제품 안내](https://imupos.com/kr/sub/ai/voice-kiosk/)

</details>

### 9. Plus 월 5만 9천 원은 하루 12분 값입니다

**발표자 B · 약 28초**

한 시간에 만 이천 원이면 1분에 200원입니다. 한 달에 25일 문을 열 때 하루 6분이면 기본형, 12분이면 플러스 요금과 비슷합니다. 사장님이 직접 일하는 매장이라면 12분이 줄어도 인건비가 바로 줄지는 않습니다. 대신 그 시간에 음료를 더 만들고 다음 손님을 받을 수 있느냐가 중요합니다. 저희는 사용 원가도 감당할 수 있게 두 가격을 정했습니다.

<details>
<summary>참고 설명과 출처</summary>

월 구독료를 25일과 분당 200원으로 나눴습니다. 12,000원은 비교용 시간 가치이며 법정 임금이나 조사 평균이 아닙니다. 높은 음성 원가에서도 매장별 기여이익률 25%와 45%를 확보한다는 자체 기준을 추가해 제안가를 역산했습니다. 계산은 17쪽에 있습니다. 견적 화면은 체험용이며 실제 요금제별 권한과 청구 조건은 출시 전 확정합니다.

[Open Kiosk · catalog.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/catalog.mjs) · [Open Kiosk · BUSINESS_MODEL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/BUSINESS_MODEL.md)

</details>

### 10. 태블릿이 있으면 구독료만 냅니다

**발표자 B · 약 25초**

플러스를 1년 쓴다고 해 보겠습니다. 태블릿이 있으면 70만 8천 원입니다. 장비가 없으면 74만 8천 원에 설치까지 해 드리고 첫 달 구독료는 반값이라, 첫해 총액은 142만 6천5백 원입니다. 카드 단말기는 새로 살 필요가 없습니다. 이제 이 중 저희에게 얼마가 남는지 보겠습니다.

<details>
<summary>참고 설명과 출처</summary>

장비가 포함된 첫 납부액은 Essential 762,500원, Plus 777,500원입니다. 여기에 정상 요금 11개월을 더했습니다. 장비는 한 번만 구매합니다. 2년 차에 같은 요금제를 유지하면 구독료만 냅니다. 월납이나 2년 선납은 아직 견적 화면에 없는 별도 제안입니다.

[Open Kiosk · catalog.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/catalog.mjs) · [Open Kiosk · README.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/README.md)

</details>

### 11. Plus 매장 한 곳에서 매달 약 3만 5천 원이 남습니다

**발표자 B · 약 29초**

플러스 5만 9천 원에서 부가세를 빼면 약 5만 4천 원입니다. 여기서 결제 수수료, 음성 처리비, 서버와 문의 응대 비용을 빼면 한 달에 3만 5천 원 정도가 남습니다. 매장 한 곳이 저희에게 남겨 주는 돈이죠. 그럼 저희 두 사람 월급까지 내려면 몇 곳이 필요할까요?

<details>
<summary>참고 설명과 출처</summary>

가정은 두 요금제 모두 결제액의 3%를 수수료로 지급하고 서버에 월 1천 원, 지원 인력에 시간당 2만 원을 지급하는 것입니다. 월 구독 매출을 원 단위로 반올림했습니다. 표의 금액은 보유 기기 기준 정상 월이며 순이익은 아닙니다. Plus 600건을 처리하려면 비용 한도 조정이 필요합니다. 17쪽에서 한도와 원가 위험을 설명합니다.

[Open Kiosk · BUSINESS_MODEL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/BUSINESS_MODEL.md) · [Open Kiosk · ai-budget.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/ai-budget.mjs)

</details>

### 12. 유료 매장 200곳이면 손익분기를 넘습니다

**발표자 B · 약 29초**

두 사람이 월 200만 원씩 받고 관리비까지 더하면 1년에 5천4백만 원이 듭니다. 두 요금제를 반씩 판다고 치면, 약 200곳이 1년 내내 써 주셔야 합니다. 새 매장 한 곳을 데려오는 데는 20만 원 정도 드는데, 플러스라면 여섯 달 안에 돌려받습니다.

<details>
<summary>참고 설명과 출처</summary>

월평균 기여이익은 22,955원입니다. 54,000,000원을 275,460원으로 나눈 뒤 올리면 197입니다. 200곳에서는 55,092,000원에서 54,000,000원을 뺍니다. 유치비는 보유 장비 매장 기준으로 영업 3회와 설치 1회에 팀원 합계 8시간, 시간당 2만 원과 교통·자료비 4만 원을 가정합니다. 급여에 포함된 팀 노동과 외주 지원비를 중복 공제하지 않도록 유치비 회수는 별도 지표로 봅니다.

[Open Kiosk · BUSINESS_MODEL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/BUSINESS_MODEL.md)

</details>

### 13. 12주 안에 돈을 내는 첫 매장 두 곳

**발표자 B · 약 31초**

지금 체험판에서는 매장 신청부터 주방 접수까지 해 볼 수 있습니다. 첫 카페에는 직접 찾아가 4주 무료 체험을 제안합니다. 설치 자체는 방문 한 번에 두 시간 안으로 끝내는 게 목표입니다. 다음 네 주에 음식점까지 세 곳으로 넓히고, 마지막 네 주에는 매장별 결과와 견적을 드립니다. 써 보겠다는 답과 첫 납부를 따로 기록하겠습니다.

<details>
<summary>참고 설명과 출처</summary>

12주는 설치 기간이 아니라 영업과 검증 기간입니다. 로컬 체험 경로는 /pilot, /kiosk, /kitchen, /dashboard입니다. 공개 HTTPS 배포와 매장 마이크 점검이 첫 현장 사용의 선행 조건이고, 유료 단계 전 실제 구독료 수납 수단과 약정이 필요합니다. 현재 실운영 매장과 납부 실적은 없습니다.

[Open Kiosk · PILOT_PROPOSAL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/pilot/PILOT_PROPOSAL.md) · [Open Kiosk · DEPLOYMENT_PLAN.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/DEPLOYMENT_PLAN.md) · [Open Kiosk · gtm.html](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/pitch-deck/slides/gtm.html)

</details>

### 14. 12주 매장 시험에 3,000만 원이 필요합니다

**발표자 B · 약 29초**

12주 동안 쓸 3천만 원을 요청드립니다. 1천2백만 원은 저희 두 사람 인건비이고, 나머지는 기기와 매장 연동, 그리고 현장 시험에 씁니다. 12주 뒤에는 숫자 세 개로 답하겠습니다. 하루에 줄어든 응대 시간, 손님이 혼자 주문을 마친 비율, 그리고 실제로 돈을 낸 매장 수입니다.

<details>
<summary>참고 설명과 출처</summary>

두 사람의 월 보수 각 200만 원에 3개월을 적용했습니다. 개발 담당은 음성 명령과 화면 전환, 장바구니 검증을, 운영 담당은 장비 호환과 영업을 맡습니다. 연간 운영비 예시의 인건비와 투자금의 인건비가 겹치는 기간에는 중복 합산하지 않습니다. 제휴사 승인이나 특허 등록을 투자 성과로 전제하지 않습니다.

[Open Kiosk · BUSINESS_MODEL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/BUSINESS_MODEL.md) · [Open Kiosk · ask.html](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/pitch-deck/slides/ask.html)

</details>

### 15. 감사합니다

**발표자 B · 약 13초**

메뉴를 크게 보고 싶을 때도, 뭘 먹을지 고를 때도 손님이 말하면 화면이 바뀌고, 주문은 손으로 이어 가면 됩니다. 누구나 자기에게 편한 방식으로 주문을 끝낼 수 있게 만드는 게 저희 목표입니다. 감사합니다.

> 이 화면에서 본 발표를 마치고 질문을 받습니다.

<a name="qa"></a>

## 질문이 나올 때 참고할 부록

### 16. 카페 주문 100건 중 약 15건을 음성으로 잡은 이유

**발표자 A · 질의응답**

서울시 자료에서 카페 거래 100건 중 60대 이상에 해당하는 건 약 11건입니다. 이 연령대의 키오스크 선호율 38%를 적용하면 약 네 건이고, 그중 4분의 1이 음성을 쓴다고 놓으면 한 건입니다. 다른 연령대까지 합친 약 15건은 예산을 계산하기 위한 가정입니다. 매장 세 곳에서 실제 선택을 관찰해 이 값을 바꾸겠습니다.

<details>
<summary>참고 설명과 출처</summary>

서울시 골목상권 커피·음료 20대 이상 추정 거래 14,693,190건을 썼습니다. 배달과 프랜차이즈가 포함될 수 있습니다. 한국소비자원은 키오스크 경험자 500명에게 직원과 키오스크 중 무엇을 선호하는지 물었습니다. 20대부터 60대 이상까지 선호율은 75%, 60%, 62%, 53%, 38%입니다. 한식은 같은 방식으로 100건 중 약 13.7건이 나옵니다. 현장 음성 선택률은 조사에 없습니다. 카페의 기준 비율을 15%로 반올림하면 전체 월 2천 건과 4천 건에서 음성 300건과 600건이 됩니다.

[서울시 추정매출 원자료](https://data.seoul.go.kr/dataList/OA-15572/F/1/datasetView.do) · [한국소비자원 키오스크 이용 실태조사 25쪽](https://clik.nanet.go.kr/clikr-collection/policyinfo/207/1037/2022/CLIKC6337614063940252_attach_1.pdf#page=25)

</details>

### 17. 월 600건 기준, 음성 원가가 2.5배여도 Plus는 남습니다

**발표자 B · 질의응답**

보수적으로 계산하면 음성 한 건에 26.1원이 듭니다. 이때도 기본형에서 25%, 플러스에서 45%를 남기려면 각각 약 2만 9천 원과 5만 7천 원을 받아야 합니다. 플러스에서 더 긴 대화나 지원 요청이 생길 여유를 두고 5만 9천 원을 제안했습니다. 실제 청구액은 첫 매장에서 확인합니다.

<details>
<summary>참고 설명과 출처</summary>

최소 요금은 수수료 전 직접비를 [(1−목표 기여이익률)÷1.1−0.03]으로 나눈 값입니다. 18,830원과 26,660원을 대입하면 각각 28,888원과 56,723원입니다. 목표 이익률은 이번 가격 검토를 위한 자체 기준입니다. 주문당 예약액은 전사 3회×0.002달러, 해석 3회×0.002달러, 안내 2회×0.003달러로 0.018달러입니다. 환율 1,450원을 가정했습니다. 월 600건에 10.80달러가 필요합니다. 월 10달러는 다른 사용이 없어도 약 555건입니다. Plus 설계치인 1,500건은 27달러가 필요하며 이 경우 기여이익은 1,716원입니다. 월 한도와 공용 일일 한도 조정 전에는 제공량을 보장할 수 없습니다.

[Open Kiosk · BUSINESS_MODEL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/BUSINESS_MODEL.md) · [Open Kiosk · ai-budget.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/ai-budget.mjs) · [Open Kiosk · DEPLOYMENT_PLAN.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/DEPLOYMENT_PLAN.md)

</details>

### 18. 초기 부담을 줄이는 월납과 2년치를 한 번에 내는 선납

**발표자 B · 질의응답**

목돈이 부담스러운 매장에는 장비값을 24번에 나눠 내는 방식을 검토했습니다. 회사가 설치비와 장비값을 회수하는 데 약 20개월이 걸려 24개월로 잡았습니다. 2년치를 한 번에 내면 장비 정상가와 구독료 합계에서 6만 4천 원을 빼고, 2년 차에는 더 청구하지 않는 안입니다.

<details>
<summary>참고 설명과 출처</summary>

장비 월납 24회는 792,000원입니다. 월 구독료까지 더하면 매월 62,000원과 92,000원이며 두 해 합계는 1,488,000원과 2,208,000원입니다. 24개월 선납 가격에는 두 해 서비스 요금이 포함됩니다. 25개월부터는 구독 연장을 선택합니다. 일시 구매와 선납은 점주 소유, 월납은 완납 전 회사 소유로 제안합니다.

[Open Kiosk · catalog.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/catalog.mjs) · [Open Kiosk · BUSINESS_MODEL.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/docs/BUSINESS_MODEL.md)

</details>

### 19. 장비 한 세트를 팔면 약 7만 8천 원이 남습니다

**발표자 B · 질의응답**

장비 한 세트가 남기는 금액은 약 7만 8천 원입니다. 첫 달 구독료 할인까지 고려하면 플러스 기준으로는 보유 기기를 쓸 때보다 약 5만 2천 원이 더 남습니다. 월납형은 장비가 돌아오므로 회수한 장비의 가치까지 빼고 남은 손실만 한도 안에서 정산하는 안입니다.

<details>
<summary>참고 설명과 출처</summary>

부품 소매가 예산 511,150원을 1.1로 나눠 반올림했습니다. 장비 원가 합계 579,682원에 수수료 22,440원을 더해 차감합니다. 첫 달 할인 후 장비 도입의 추가 기여는 77,878−할인액÷1.1+할인액×3%로 Essential 약 65,131원, Plus 약 51,945원입니다. 월납 회수액은 33,000÷1.1−990=29,010원으로 20회째 장비 원가를 넘습니다. 6회 해지 예시는 매입과 설치 534,682원+회수 20,000원−수납한 장비 공급가 180,000원−회수품 가치 330,000원=44,682원입니다. 상한은 33,000원×18회×10%=59,400원입니다. 10%는 팀 제안이며 법정 요율이 아닙니다. 회사 귀책 시 청구하지 않는 조건으로 계약 검토가 필요합니다.

[Open Kiosk · catalog.mjs](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/1f7cbf1b802b0e5bd230c94b8bfdc871d0b8b19f/src/catalog.mjs)

</details>

<a name="prior-art"></a>

### 20. 음성으로 주문을 수정하는 기술은 이미 공개됐습니다

**발표자 A · 질의응답**

네 문헌을 보시면 음성으로 주문을 바꾸는 기능도, 데이터가 달라졌는지 확인하는 방법도 앞선 사례가 있습니다. 그래서 저희는 손님의 답을 기다리는 사이 바꿀 음료 후보가 달라졌는지 확인하고, 그때만 다시 묻는 부분으로 범위를 좁혔습니다. 기존 기술을 쉽게 결합할 수 있는지, 저희가 앞서 공개한 코드가 어떤 영향을 주는지 검토한 뒤 출원 여부를 결정하겠습니다.

<details>
<summary>참고 설명과 출처</summary>

표는 공개공보와 등록공보에서 추린 네 건입니다. US20220277282A1은 공개 당시 청구항이며 등록공보 US12340358B2의 청구항과 다릅니다. 팀은 11월 19일 변경된 품목을 다시 확인하는 방향을 공개 저장소에 기술했습니다. 추가 검토 대상은 국가별 청구항, 권리 상태, 최초 공개 범위, 후보가 새로 생긴 경우의 처리와 재확인 직후 동시 변경입니다. 사전 모의 시험은 특허성 판단의 근거가 될 수 없습니다.

[KR102923919B1 청구항](https://patents.google.com/patent/KR102923919B1/ko#claims) · [US11355120B1 청구항](https://patents.google.com/patent/US11355120B1/en#claims) · [US20220277282A1 청구항](https://patents.google.com/patent/US20220277282A1/en#claims) · [US8396831B2 청구항](https://patents.google.com/patent/US8396831B2/en#claims) · [Open Kiosk · PROJECT_BRIEF.md](https://github.com/Yoon-Jeong-ho/open-kiosk/blob/041a9ba986d453dddf453e1d393abe752f37bbd0/docs/PROJECT_BRIEF.md)

</details>
