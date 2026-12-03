# DS8 지운 시험과 지켜야 할 규칙 (D516)

옛 화면(`/pro`·옛 리스트·옛 상세·옛 요청·결제·내 결과)만 그리던 시험 파일 약 265개를 화면과 함께 지웠다. 아래는 지켜야 할 규칙마다 **지금 남은 시험**이다.

| 규칙 | 지우기 전(파일 수) | 지금(파일 수) | 대표 시험 |
|---|---:|---:|---|
| 금지어(forbiddenIn — 추천·유망·순위 등) | 44 | 35 | tests/copy/plain · tests/ds1/components · tests/a10/a12b-report(새 리포트) · tests/a13d/p1-tel-guard · tests/engine/calls/canPlaceCall · tests/p58-words |
| 대표자명 비노출 | 8 | 11 | tests/a13d/p1-tel-guard(새 상세 근처 중개사무소 상자 — 코드·brokers.json·brokers-detail.json) · tests/ds5-5/detail-brokers-ai · tests/a08/ops · tests/complexes/facts |
| 개인 돈 값이 밖으로 나가지 않음 | 22 | 12 | tests/privacy/no-raw-money(**DS8에 "새 화면 주소·로그·MCP에 돈 없음" 묶음 더함**) · tests/p41-mcp-tools · tests/p42-send-conditions · tests/p42d-basis-why · tests/p31-share |
| H-67 공시가격(호별 값 공개 안 함) | 8 | 9 | tests/a13/p1-pubprice-publish · tests/engine/facts/pubprice · tests/complexes/master · tests/complexes/facts |
| '확인 전' 표시 | 37 | 50 | tests/ds3/import · tests/ds3/profile · tests/ds5/ds5-1-detail · tests/ds5-2/detailUi · tests/complexes/master · tests/build-rules |

## 새 화면으로 옮긴 시험

| 시험 | 옛 화면 | 새 화면 |
|---|---|---|
| tests/a13/a13-3-toss | 옛 결제(PayPage·PayResultPage) | `/pay/*`(PayV2) — test_ 키만 · live·빈 키면 SDK를 부르지 않음 · customerKey 해시 · 요청에 사용자 id 없음 · 성공 쿼리 즉시 지움 · 결제 키 화면 없음 |
| tests/a10/a12b-report | 옛 `/me/requests/:id/report` | `/report/:id`(ReportV2) — 미결제면 항목을 읽지 않음 · 남의 요청 · 로그인 안내 · 금지어 |
| tests/a08/login-page · tests/a13/p00-auth-ui | 옛 로그인·내 계정 | LoginV2·MeV2 — 서버 연결 전 안내 · 오류 원문·이메일 화면 없음 · 60초 다시 받기 |
| tests/a13d/p1-tel-guard | 옛 상세 주변 중개사무소 | 새 상세 근처 중개사무소(BrokersBody·brokerBox) |
| tests/a13d/test-tools(이벤트 이름) | 옛 화면 11개 파일 | src/app 전부 + 의견 버튼 — 부르는 이름이 모두 허용 목록 안(D519: 새 화면이 남기는 이름은 6가지) |

## 되살린 자료 회귀 시험

tests/p43-eunma-demolish-48(은마 철거 48동)·tests/p61-2-dogok(도곡 구역·모형·MCP)은 자료 값을 보는 시험이라 되살리고 옛 3D 레이어 식·카드 문구 부분만 뺐다.
