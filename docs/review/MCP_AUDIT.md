# MCP 진단 (DS10 S0, 2026-12-04, 읽기만)

운영 주소 https://propedia-prototype-bot.vercel.app/api/mcp (build d09f945). 코드 src/mcp/(server.ts·tools.ts·connect.ts) → `npm run build:mcp` 묶음 api/_lib/mcpBundle.js(277KB, bundleVersion dfe10e2dbd6e).

## 1. 한눈에

| 항목 | 지금 | DS10에서 할 일 |
|---|---|---|
| SDK | `@modelcontextprotocol/sdk` 1.32.2(npm 최신과 같음) — 아는 규격 2025-11-25 · 2025-06-18 · 2025-03-26 · 2024-11-05 · 2024-10-07 | S3 2026-07-28 지원은 SDK에 없어 직접 처리 |
| 연결 방식 | Streamable HTTP, 상태 없음(`sessionIdGenerator: undefined`), JSON 응답(`enableJsonResponse`) | 그대로 |
| 규격 버전 확인 | **없음** — `MCP-Protocol-Version: 2026-07-28`로 보낸 `tools/list`도 200 | S3: 요청마다 확인, 모르는 버전 400 UnsupportedProtocolVersion |
| `server/discover` | **없음**(-32601 Method not found) | S3 |
| Origin 확인 | **없음** — `Origin: https://evil.example`도 200(CORS는 열림, 인증 정보 없음) | S3: 허용 목록 밖 Origin 거절(브라우저 아닌 클라이언트는 Origin 없음 → 받음) |
| 본문 크기 | 32KB 제한(413) | 그대로 |
| 도구 시간 제한 | 따로 없음(자료 받기만 파일당 5초) | S3: 도구 8초 |
| 읽기 전용 표시 | 5개 중 4개 `readOnlyHint: true`, `send_conditions`만 false(연결 코드 저장소에 씀) | S3: 그대로 두되 도구마다 표시 확인 |
| 함수 수 | 8개(한도 12, check:functions 10 넘으면 실패) — MCP는 `api/mcp.ts` 하나 | S3 늘리지 않음 |

## 2. 도구 5개

| 도구 | 입력 | 응답(운영 측정) | 읽기 전용 |
|---|---|---|---|
| get_condition_form | 없음 | 조건 양식(21칸) | 예 |
| build_condition_link | fields, purpose | 조건 링크 `/import#c=2.…` | 예 |
| count_matching | fields, dong | 색별 개수(돈 없음 → 예산 노랑), 1,648B · 0.27초 | 예 |
| get_complex | id(`kapt:`·`aptseq:`·`OF-` 형식), fields, purpose, answers | 기본 사실 + facts_for_ai(좋은 점·아쉬운 점·규칙·계획·평형·역·공시지가 유무·목적별), 은마 9,184B · 0.34~0.60초 · 100곳 평균 2,651B · 최대 6,540B | 예 |
| send_conditions | code, fields | 연결 코드로 조건 보내기 | 아니오 |

`tools/list` 응답 11,255B. initialize 첫 요청 1.81초(차가운 시작), 두 번째 0.47초.

## 3. 사이트와 같은 답을 주는가 — 아니요

단지 100곳(마스터 아파트 앞 100곳), 기준일 2026-12-01, 비교 스크립트는 저장소 밖(읽기만).

| 비교 | 결과 |
|---|---|
| 판정 함수 | 사이트 `/list` = 리스트업 엔진(src/engine/listup — `listupRun` + `toFitColor`, 1억 단위 돈 구간). MCP = `/pro` 신호등 엔진(src/engine/fit.ts `classifyAll`, 돈 칸 없음). **서로 다른 함수** |
| 색(돈 없이, 사이트는 N2c 조건 · MCP는 조건 없음) | 같음 63 · 다름 37(사이트 노랑 → MCP 빨강 19, 사이트 회색 → MCP 노랑 12, 회색 → 빨강 5 …) |
| 색(사이트에 N2c 예산 구간) | 같음 43 · 다름 57(사이트 초록 → MCP 빨강 8, 사이트 빨강 → MCP 노랑 19 …) — MCP는 돈을 받지 않아 예산 판정을 못 함 |
| n/m | 사이트 100곳 모두 있음 · **MCP get_complex에는 없음**(맞음·아쉬움 줄만) |
| 최근 실거래가 | 사이트 카드·마스터 `trade_recent` · **MCP get_complex에는 없음**(응답 칸: id·name·dong·dongCode·kind·builtYear·builtYearBasis·households·buildings·sources·facts_for_ai·dropped) |
| 자료 원천 | 사이트 = 단지 마스터·단지별 사실 파일(D283 buildComplexFacts). MCP = public/data 원본 16~18개 파일을 따로 읽어 다시 계산 |

→ S4에서 MCP를 사이트와 같은 사실 파일·같은 판정 함수(listupRun·toFitColor·정렬)로 옮기고, 전 단지 색·n/m·최근 가격 일치 테스트를 verify에 넣는다.
MCP는 돈 값을 받지 않으므로(원칙) 비교 기준은 "같은 조건 · 돈 없음"으로 맞춘다.

## 4. DS5에서 더한 사실 중 MCP에 없는 것

가격 흐름(연도별) · 전월세 · 생활 시설(버스·마트·병원·공원) · 2km 안 역 목록 · 개발 계획 단계(정비사업 배지) · 채운 위치 60곳(D521 — complex-points.json은 같이 읽음) · 최근 실거래가 · n/m. → S4.

## 5. 측정 방법

```
curl -H Content-Type:application/json -H "Accept:application/json,text/event-stream" -H MCP-Protocol-Version:2025-11-25 \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize",...}' <운영>/api/mcp
```
버전 확인은 같은 요청에 `MCP-Protocol-Version: 2026-07-28`, Origin 확인은 `Origin: https://evil.example`.
