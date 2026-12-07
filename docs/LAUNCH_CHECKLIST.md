# 서비스 런치 체크리스트 (2차 발표 2026-12-10)

> 목표: 발표 전날까지 `https://<공개 주소>`에서 누구나 휴대폰으로 데모 키오스크를 열고, 점주 파일럿 신청을 받을 수 있게 한다.
> 기준: [공개 배포 계획](DEPLOYMENT_PLAN.md) 1단계. 서버는 지금 쓰는 서버 + Cloudflare Tunnel (서버 공개 운영 허가 2026-12-06 확인).
>
> 이 문서의 단계는 **팀이 직접** 합니다. 비밀번호·API 키·Cloudflare 계정 정보는 이 저장소나 채팅에 붙여 넣지 않습니다.
> `kiosk.<도메인>`은 실제 도메인으로 바꿔 읽어 주세요.

## 한눈에 보기

| 언제 (KST) | 할 일 | 걸리는 시간 | 막히면 |
| --- | --- | --- | --- |
| 12/7 (월) 오전 | **A. 도메인 정하고 Cloudflare에 추가** (네임서버 전파 대기가 가장 김) | 30분 + 전파 최대 24시간 | 플랜 B (임시 주소) |
| 12/7 (월) | B. OpenAI 운영 프로젝트·지출 한도 | 15분 | 개발 키 그대로 + 앱 예산만 |
| 12/7–8 | C. 서버 업데이트·`.env`·재시작 | 20분 | 이전 커밋으로 되돌리기 |
| 네임서버 활성 후 | D. Cloudflare Tunnel 연결 | 30분 | 플랜 B |
| D 직후 | E. 공개 점검 (스모크 테스트·휴대폰 음성 주문) | 15분 | 아래 문제 해결 표 |
| 12/8 (화) | F. 백업 타이머·업타임 감시 | 20분 | 발표 후로 미뤄도 됨 |
| 12/8 (화) | G. 발표용 시연 매장 계정 만들기 | 5분 | — |
| 12/9 (수) | H. 리허설 (발표장과 비슷한 네트워크에서) | 30분 | — |
| 12/10 (목) | I. 발표 당일 점검 | 10분 | 플랜 B·녹화 영상 |

## A. 도메인 (12/7 오전에 시작)

1. 도메인을 정합니다. "Open Kiosk"는 상표 확인 전 가칭이므로 팀이 이미 가진 도메인의 서브도메인(`kiosk.<팀도메인>`)이나 중립적인 새 도메인을 씁니다.
   - 새로 산다면 Cloudflare 대시보드 → **Domain Registration → Register Domains**에서 사면 네임서버가 처음부터 Cloudflare라 전파 대기가 없습니다.
2. 이미 가진 도메인이면 Cloudflare 대시보드 → **Add a domain** → Free 요금제 → 안내되는 네임서버 2개를 도메인 등록 업체(가비아 등)의 네임서버 설정에 입력합니다.
3. Cloudflare 화면에서 도메인 상태가 **Active**가 되면 D로 갑니다. (보통 수 분~수 시간, 최대 24시간)
4. **SSL/TLS → Edge Certificates → Always Use HTTPS**를 켭니다.

## B. OpenAI 운영 프로젝트 (서버에 넣을 키)

1. https://platform.openai.com → 프로젝트 새로 만들기: `open-kiosk-prod`.
2. 그 프로젝트의 **Limits**에서 월 지출 한도(예: $30)와 알림(50%, 80%)을 설정합니다.
3. 그 프로젝트에서 API 키를 만들고 **서버의 `.env`에만** 넣습니다(C 단계). 개발용 키와 섞지 않습니다.

> 한도에 닿으면 OpenAI가 요청을 거부하고, 키오스크는 자동으로 "화면으로 주문" 안내로 바뀝니다. 앱 안에도 하루 $5(공개 데모 $1) 예산이 따로 있습니다.

## C. 서버 업데이트와 설정

서버에 SSH로 접속한 뒤:

```sh
cd ~/open-kiosk
node scripts/backup.mjs                      # 바꾸기 전 스냅샷
git fetch origin && git checkout main && git pull --ff-only
node -v                                      # v24.13 이상인지 확인 (22에서도 테스트는 통과)
npm run check && npm test                    # 전부 통과해야 다음 단계
```

`.env`를 엽니다 (`nano .env`). 아래 값을 넣거나 고칩니다. 키 값은 화면 공유 중에 열지 마세요.

```sh
OPENAI_API_KEY=<B에서 만든 운영 프로젝트 키>
OPENAI_MODEL=gpt-5-mini
OPEN_KIOSK_HOST=127.0.0.1
PORT=4188
OPEN_KIOSK_PUBLIC_HOSTS=kiosk.<도메인>
OPEN_KIOSK_TRUST_PROXY=cloudflare
OPEN_KIOSK_SECURE_COOKIES=1
```

```sh
chmod 600 .env
systemctl --user restart open-kiosk.service
systemctl --user is-active open-kiosk.service          # active
curl -s http://127.0.0.1:4188/api/health; echo         # "ok":true, "commit"이 방금 pull한 커밋인지 확인
```

- `OPENAI_MODEL=gpt-5-mini`로 바꾼 뒤에는 SSH 터널(`ssh -N -L 8418:127.0.0.1:4188 <서버>` → http://localhost:8418/kiosk)로 음성 주문(담기·수정·추천·확정)을 한 번 해 보고, 눈에 띄게 느리면 `.env`의 모델을 원래 값으로 되돌리고 재시작합니다.
- `open-kiosk.service`를 아직 등록하지 않았다면 [실행 문서](OPERATIONS.md)의 "사용자 서비스"를 먼저 합니다.

## D. Cloudflare Tunnel 연결

`cloudflared` 설치 (sudo가 있으면 1번, 없으면 2번):

```sh
# 1) sudo 가능: 서비스 파일 경로(/usr/local/bin)와 맞음
sudo curl -L -o /usr/local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
sudo chmod +x /usr/local/bin/cloudflared

# 2) sudo 없음: 내 홈에 설치하고 서비스 파일 경로를 바꿈
mkdir -p ~/.local/bin
curl -L -o ~/.local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
chmod +x ~/.local/bin/cloudflared
sed -i 's#/usr/local/bin/cloudflared#%h/.local/bin/cloudflared#' scripts/cloudflared.service

cloudflared --version
```

(서버가 ARM이면 `cloudflared-linux-arm64`. `uname -m`으로 확인.)

터널 만들기:

```sh
cloudflared tunnel login                                   # 출력된 URL을 내 브라우저에서 열고 도메인 선택
cloudflared tunnel create open-kiosk                       # ~/.cloudflared/<TUNNEL_ID>.json 생성 (이 파일은 비밀)
cloudflared tunnel route dns open-kiosk kiosk.<도메인>
cp scripts/cloudflared-config.example.yml ~/.cloudflared/config.yml
nano ~/.cloudflared/config.yml     # hostname: kiosk.<도메인>, credentials-file: /home/<내계정>/.cloudflared/<TUNNEL_ID>.json
cloudflared tunnel --config ~/.cloudflared/config.yml ingress validate
```

상시 실행으로 등록:

```sh
cp scripts/cloudflared.service ~/.config/systemd/user/cloudflared.service
systemctl --user daemon-reload
systemctl --user enable --now cloudflared.service
systemctl --user is-active cloudflared.service             # active
loginctl enable-linger "$USER"                              # 로그아웃해도 계속 실행
```

## E. 공개 점검

내 노트북(서버 아님)에서:

```sh
node scripts/smoke.mjs https://kiosk.<도메인>
```

`All checks passed.`가 나와야 합니다. 그다음 **휴대폰 LTE(와이파이 끔)**로:

1. `https://kiosk.<도메인>/kiosk` → 마이크 허용 → "아메리카노 두 잔 주세요" → 주문 확정까지.
2. `https://kiosk.<도메인>/pilot` → 팀원 이름으로 신청 1건 → 서버에서 `node scripts/pilot-requests.mjs`로 보이는지 확인 → `node scripts/pilot-requests.mjs --delete <id>`로 지우기.

| 증상 | 원인과 조치 |
| --- | --- |
| `허용되지 않은 서비스 주소예요` (403) | `.env`의 `OPEN_KIOSK_PUBLIC_HOSTS`가 실제 주소와 다름. 고치고 재시작 |
| Cloudflare 502/1033 | `cloudflared`나 `open-kiosk` 서비스가 멈춤. `systemctl --user status cloudflared open-kiosk`, `journalctl --user -u cloudflared -n 50` |
| 스모크 테스트 `no HSTS` / 쿠키 `Secure` 아님 | `OPEN_KIOSK_SECURE_COOKIES=1` 빠짐 |
| `plain HTTP redirects` 실패 | Cloudflare **Always Use HTTPS** 꺼짐 |
| 마이크 버튼 반응 없음 | `http://`로 열었거나 브라우저 마이크 권한 거부. 주소창 자물쇠 → 권한 |
| "AI 연결이 준비 중" | `.env`의 `OPENAI_API_KEY` 비어 있음, 또는 헬스의 `ai_budget`이 `exhausted` (하루 예산 소진) |
| 가입·주문이 여러 사람에게 동시에 "잠시 쉬었다가" | `OPEN_KIOSK_TRUST_PROXY=cloudflare` 빠져서 모든 방문자가 한 명으로 계산됨 |

## F. 백업과 감시

```sh
cp scripts/open-kiosk-backup.service scripts/open-kiosk-backup.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now open-kiosk-backup.timer
systemctl --user list-timers | grep open-kiosk             # 다음 실행 04:10
```

업타임 감시: UptimeRobot 등 무료 서비스에서 **HTTP(s) – Keyword** 모니터를 만듭니다.
URL `https://kiosk.<도메인>/api/health`, 키워드 `"ok":true`, 간격 5분, 알림은 팀 메신저나 메일. 헬스는 DB가 응답하지 않으면 503을 돌려줍니다.

## G. 발표용 시연 매장 (점주 화면에 9주치 주문)

서버에서:

```sh
node scripts/seed-demo.mjs showcase@<도메인>      # 비밀번호 입력(10자 이상). 팀 비밀번호 관리 도구에만 보관
```

- `https://kiosk.<도메인>/login`에서 그 계정으로 로그인하면 주간·월간 리포트, 추천 전환, 피크 시간대가 채워져 있습니다. 주문은 모두 가상 데이터이며 발표에서 그렇게 말합니다.
- 다시 실행하면 오늘 날짜 기준으로 새로 채웁니다. 실제 주문이 섞인 매장은 스크립트가 거부합니다(실제 파일럿 매장 보호). 발표 중 이 매장에서 실시간 주문을 시연하면 그 뒤 재실행이 거부되므로, 실시간 주문 시연은 공개 데모 매장(`/kiosk`)으로 합니다.
- AI 보고서 생성 시 매장과 서버 예산에서 호출당 $0.01을 예약합니다. 월간 기본 요약은 별도 호출 없이 표시됩니다. [요금제별 예산 기준](DEPLOYMENT_PLAN.md)

## H. 리허설 (12/9)

- [ ] 발표 슬라이드에 `https://kiosk.<도메인>/kiosk` QR 코드 넣기 (청중이 직접 주문해 보게)
- [ ] 청중 30명이 동시에 열어도 되는지: 공개 데모 AI 예산은 하루 $1입니다. 발표 당일만 `.env`에 `OPEN_KIOSK_DEMO_DAILY_USD=3`, `OPEN_KIOSK_DAILY_AI_LIMIT=600`으로 올리고 재시작, 다음 날 원래대로
- [ ] 발표용 노트북: 시연 매장 로그인 탭, 공개 키오스크 탭, 파일럿 신청 탭을 미리 열어 둠
- [ ] 마이크 소리: 발표장 스피커 TTS가 키오스크 마이크로 다시 들어가지 않는지 확인
- [ ] 플랜 C: 네트워크가 안 되면 랜딩의 시연 영상(`/#voice-demo`)과 로컬 SSH 터널 화면으로 진행

## I. 발표 당일 (12/10)

```sh
node scripts/smoke.mjs https://kiosk.<도메인>          # 발표 1시간 전
```

- [ ] 업타임 감시 초록색
- [ ] 휴대폰으로 음성 주문 1건
- [ ] `node scripts/pilot-requests.mjs | wc -l` → 발표 후 신청 수를 "런치 지표"로 공유 (신청 내용 자체는 공개하지 않음)

## 플랜 B: 도메인이 늦을 때 (임시 HTTPS 주소)

Cloudflare 계정 없이도 임시 `https://<무작위>.trycloudflare.com` 주소를 받을 수 있습니다. 발표 시연용으로만 씁니다.

```sh
cloudflared tunnel --url http://127.0.0.1:4188        # 출력된 https://xxxx.trycloudflare.com 을 복사
```

다른 SSH 창에서 `.env`의 `OPEN_KIOSK_PUBLIC_HOSTS=xxxx.trycloudflare.com`, `OPEN_KIOSK_TRUST_PROXY=cloudflare`, `OPEN_KIOSK_SECURE_COOKIES=1`로 바꾸고 `systemctl --user restart open-kiosk.service`.

제약 (Cloudflare 공식 문서): 다시 실행할 때마다 주소가 바뀜, 가동 보장 없음, 동시 요청 200개, **Server-Sent Events 미지원** → 주방 화면 실시간 알림은 몇 초 간격의 자동 새로고침으로 대신 동작합니다. 파일럿 매장 운영에는 쓰지 않습니다.

## 되돌리기

```sh
cd ~/open-kiosk
git log --oneline -5
git checkout <이전 커밋>                       # 문제가 생기기 전 커밋
systemctl --user restart open-kiosk.service
curl -s http://127.0.0.1:4188/api/health; echo
```

DB가 손상됐으면 서비스를 멈추고 `.backups/`의 최신 스냅샷을 `.data/open-kiosk.sqlite`로 복사한 뒤 다시 시작합니다(WAL·SHM 파일은 지움).

## 이번 런치에서 새로 생긴 것 (코드)

| 무엇 | 어디 |
| --- | --- |
| 헬스체크: DB 응답·버전·커밋·가동 시간·AI 예산 상태, HEAD 지원, DB 이상 시 503 | `GET /api/health` |
| 점주 파일럿 신청 페이지와 랜딩 모집 섹션 (봇 차단·IP별 시간당 5건·하루 전체 200건, 1년 뒤 자동 삭제) | `/pilot`, `POST /api/pilot-requests` |
| 신청 목록(CSV)·삭제 | `scripts/pilot-requests.mjs` |
| 발표용 시연 매장 시드 (9주치 가상 주문·추천 기록) | `scripts/seed-demo.mjs` |
| 공개 주소 스모크 테스트 | `scripts/smoke.mjs` |
| 검색엔진 안내 (`/api/`, 점주 화면 제외) | `/robots.txt` |

참고: [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), [cloudflared 다운로드](https://developers.cloudflare.com/tunnel/downloads/), [OpenAI 지출 한도](https://developers.openai.com/api/docs/guides/spend-limits)
