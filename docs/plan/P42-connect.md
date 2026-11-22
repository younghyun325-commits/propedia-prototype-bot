# P42 내 AI로 채우기 ②: 6자리 연결 코드 · send_conditions

기준: P42 작업 지시, docs/plan/P41-mcp.md, docs/plan/V4_PLAN-excerpt.md(MCP ②). 고치기 전 조사: docs/plan/P42-connect-survey.md. 결정 D71(확정)·D72~D80(docs/review/DECISIONS.md).
판정(`engine/fit.ts`)·신호등·나이 기준·규칙 숫자는 바꾸지 않았다(tests/p42-counts-unchanged: 시나리오 4개 수가 P41과 같음).

## 0. 배포 뒤 확인(영현님이 push·배포한 뒤 한 줄)

```
npm run mcp:check-remote -- https://<배포 주소>
```

네트워크를 쓰므로 verify에는 넣지 않았다. 차례대로 부르고 단계마다 통과/실패와 까닭을 표로 찍는다(조건 값·코드·키는 찍지 않음).

| 단계 | 통과면 | 실패면 볼 곳 |
|---|---|---|
| initialize | 서버 이름·판(`propedia-conditions 0.42.0`) | 404 → api/ 함수가 올라갔는지 · 5xx → Vercel 함수 로그에 "Cannot find package"(zod·@modelcontextprotocol/sdk)가 있으면 A-1(dependencies) |
| tools/list | 도구 5개(= 이 저장소의 목록) | 다르면 배포가 이 커밋이 아님 |
| send_conditions(없는 코드) | "연결 코드 꺼짐 · 연결 코드 기능이 아직 켜지지 않았어요…" 또는 "연결 코드 켜짐 · 보낼 수 있는 조건이 하나도 없어요…"(조건 0개로 보내 남의 코드를 건드리지 않음) | |
| get_condition_form | 항목 21개 · 안내 6줄 | |
| build_condition_link(시나리오 1) | 채움 n개 · 링크 앞부분 = 배포 주소 | 앞부분이 운영 주소로 나오면 ALLOWED_ORIGINS 확인 |
| count_matching(강남구 전체) = 로컬 | 배포 숫자 = 이 저장소 public/data로 센 숫자 | "자료를 받지 못했어요" → **PUBLIC_ORIGIN**이 이 배포 주소인지 · 숫자가 다르면 배포 자료가 다른 커밋 |
| get_complex(은마) | 은마 · 대치동 · 준공 1979 | 위와 같음(/data/) |
| /api/connect/status | 켜짐(저장소 연결됨) 또는 꺼짐(UPSTASH 환경 변수 없음 — 앱에 탭이 안 보임) | JSON이 아니면 api/connect 함수가 없음 |

로컬 예(미리보기 + 메모리 저장소, `PROPEDIA_CONNECT_DEV=memory npx vite preview --outDir dist-review --port 4186`):

```
| initialize | 통과 | propedia-conditions 0.42.0 |
| tools/list | 통과 | 도구 5개: build_condition_link, count_matching, get_complex, get_condition_form, send_conditions |
| send_conditions(없는 코드) | 통과 | 연결 코드 켜짐 · 보낼 수 있는 조건이 하나도 없어요. 버린 항목을 확인해 주세요. |
| get_condition_form | 통과 | 항목 21개 · 안내 6줄 |
| build_condition_link(시나리오 1) | 통과 | 채움 1개 · 버림 0개 · 링크 앞부분 http://localhost:4186 |
| count_matching(강남구 전체) = 로컬 | 통과 | 배포 초록 0 · 노랑 183 · 빨강 240 · 회색 290 / 로컬 초록 0 · 노랑 183 · 빨강 240 · 회색 290 |
| get_complex(은마) | 통과 | 은마 · 대치동 · 준공 1979 |
| /api/connect/status | 통과 | 연결 코드 켜짐(저장소 연결됨) |
```

닿지 못하면: `| initialize | 실패 | fetch failed | 주소에 닿지 못했어요 → 주소 철자·배포 완료 여부 확인 |`.

## 1. 연결 코드 켜는 법(영현님이 할 일, 차례대로)

1. Upstash에서 Redis 데이터베이스를 하나 만든다(Vercel 마켓플레이스 연결 또는 Upstash 콘솔 — 어느 쪽이든 REST 주소·토큰이 나온다).
2. Vercel 프로젝트 환경 변수에 두 개를 넣는다(Production·Preview).
   - `UPSTASH_REDIS_REST_URL` — 비밀 값 아님(주소)
   - `UPSTASH_REDIS_REST_TOKEN` — **비밀 값**
3. 다시 배포한다.
4. `npm run mcp:check-remote -- https://<배포 주소>` → 마지막 줄이 "연결 코드 켜짐(저장소 연결됨)"인지 본다.

환경 변수가 없으면 기능이 **보이지 않는다**: `/api/connect/status` = `{ enabled: false }`, 시트에 탭 없음(P41 화면 그대로), 설정 줄 없음, `send_conditions` = "연결 코드 기능이 아직 켜지지 않았어요. 조건 링크(build_condition_link)를 써 주세요."

### 환경 변수 전체(서버 함수)

| 이름 | 어디에 | 비밀 값 | 없으면 |
|---|---|---|---|
| `UPSTASH_REDIS_REST_URL` | Vercel 서버 | 아니요 | 연결 코드 꺼짐 |
| `UPSTASH_REDIS_REST_TOKEN` | Vercel 서버 | **예** | 연결 코드 꺼짐 |
| `PUBLIC_ORIGIN` | Vercel 서버 | 아니요 | (P42e·P42f 뒤) 자료는 함수 안 파일을 먼저 읽고, 링크 앞부분은 `getPublicOrigin` 순서(VERCEL_PROJECT_PRODUCTION_URL → VERCEL_URL → 운영 주소 `https://propedia-prototype-mcp.vercel.app`) |
| `ALLOWED_ORIGINS` | Vercel 서버 | 아니요 | 링크 앞부분·연결 코드 CORS = 운영 주소와 localhost |
| `VITE_PUBLIC_ORIGIN` | 빌드(앱) | 아니요 | 설정 '내 AI 연결'의 MCP 주소 = 지금 창 origin |
| `VWORLD_WMTS_KEY`·`VWORLD_API_KEY`·`VWORLD_DOMAIN` | Vercel 서버(P26) | 키는 예 | 배경 지도·필지 조회 없음(이번에 바꾸지 않음) |
| `PROPEDIA_CONNECT_DEV=memory` | **로컬 개발·미리보기만** | 아니요 | 로컬 /api/mcp·/api/connect* 없음(운영과 상관없음) |

## 2. 흐름

```
앱(브라우저)                         서버 함수(Vercel)                          사용자의 AI 앱
────────────────────────────────────────────────────────────────────────────────────────────────
시트 열기 ── GET /api/connect/status ──▶ { enabled }                     (꺼져 있으면 탭 없음)
[코드 받기] ── POST /api/connect ───────▶ 코드 6자리 + 비밀값 32바이트
            ◀── { code, secret, expiresAt } (비밀값은 해시만 저장, 10분)
"AI에게 '프로피디아 연결 코드 123456으로 내 조건 보내 줘'"  ── 사용자가 말함 ──▶
                                          ◀── MCP send_conditions(code, fields) ── AI가 부름
                                          같은 검사(fieldsToEntries: 돈·대출·모르는 키 버림)
                                          조건 값·출처만 한 번 넣음(10분, 첫 보내기만)
                                          ──▶ "보냈어요. 앱 화면에서 '받은 조건 보기'를…"
3초마다 POST /api/connect/take {code, secret} ──▶ waiting | ready | gone (ready면 서버에서 바로 지움)
"조건이 왔어요" [받은 조건 보기] → 미리보기("AI가 연결 코드로 보낸 조건이에요")
[빈 칸만 채우기](기본) · [받은 조건으로 바꾸기] · [그만두기] → 규칙표 → 빈 칸 팝업 → 10초 [되돌리기]
```

## 3. 저장하는 것·지우는 때·횟수 제한

| 무엇 | 어디에 | 지우는 때 |
|---|---|---|
| 세션 `pc:s:<코드>` = 읽기 비밀값의 SHA-256 해시 | 저장소(Upstash·로컬은 메모리) | 앱이 받아 간 즉시 · 아니면 10분 뒤 |
| 조건 `pc:c:<코드>` = v2 링크 payload(조건 값과 출처 said·llm, P42d부터 AI 추론 까닭 why 60자 — 링크 1,500자 상한 안이라 8KB를 넘지 않음) | 〃 | 앱이 받아 간 즉시 · 아니면 세션과 같이(남은 시간만큼) |
| 횟수 `pc:r:<IP>:…` = 숫자 | 〃 | 창(1분·하루) 끝 |
| 코드·비밀값(앱) | 시트 화면 상태 | 시트를 닫거나 새로 고침하면 사라짐(localStorage·주소에 안 남김) |
| 요청 본문·조건 값·why·코드·비밀값 | **어디에도 안 남김** | 로그는 `mcp tool=<이름> ms=<시간>` · `connect route=<경로> status=<상태> ms=<시간>`만 |

| 횟수 제한 | 값 | 넘으면 |
|---|---|---|
| 코드 발급(POST /api/connect) | IP당 1분 5회 | 429 → 앱은 조용히 세 번 다시, 그래도 안 되면 "연결이 잠시 안 돼요…" |
| 보내기(send_conditions, 맞든 틀리든) | IP당 1분 60회 · 하루 2,000회(P42d D84 — 2026-11-22, 전에는 10회·100회) | "잠시 뒤 다시 해 주세요." |

P42d(D84): send_conditions는 사용자의 AI 앱 서버가 부르고 여러 사용자가 같은 서버 IP를 함께 써서 1분 10회는 너무 빡빡했다. 코드 발급(사용자 브라우저가 부름)은 그대로 둔다.
무작위로 코드를 맞히는 위험은 낮다 — 코드는 한 번만 쓰이고(첫 보내기에서 잠김), 읽으려면 앱이 가진 비밀값이 필요하고, 사용자가 미리보기에서 받아들여야 들어간다.
| 코드 충돌 | NX로 다시 뽑기 최대 5번 | 503 "잠시 뒤 다시 해 주세요" |
| 본문 | /api/connect* 8KB · /api/mcp 32KB | 413 |

CORS: `/api/connect*`는 앱 origin만(ALLOWED_ORIGINS, 없으면 운영 주소와 localhost — 그 밖은 403), `/api/mcp`는 P41처럼 모든 출처(인증 정보 없음). 모든 응답 `Cache-Control: no-store`.

## 4. send_conditions 결과 문장(전부)

| 경우 | status | 문장 |
|---|---|---|
| 성공 | ok | 보냈어요. 앱 화면에서 '받은 조건 보기'를 눌러 확인해 주세요. 채운 항목 n개(AI가 추론한 항목 k개), 버린 항목 m개. (+ 버린 목록: 항목·까닭) — P42d에 추론 수를 더함 |
| 코드 없음·만료·형식 아님 | not_found | 코드를 찾지 못했어요. 앱에서 새 코드를 받아 다시 알려 주세요. |
| 이미 사용됨 | used | 이 코드는 이미 쓰였어요. 앱에서 새 코드를 받아 주세요. |
| 횟수 초과 | rate_limited | 잠시 뒤 다시 해 주세요. |
| 저장소 없음 | disabled | 연결 코드 기능이 아직 켜지지 않았어요. 조건 링크(build_condition_link)를 써 주세요. |
| 넣을 조건이 0개 | empty | 보낼 수 있는 조건이 하나도 없어요. 버린 항목을 확인해 주세요. (코드를 쓰지 않음) |

도구 설명: "사용자가 앱에서 받은 6자리 코드를 직접 말했을 때만 쓰세요. 코드를 짐작하지 마세요. 앱에 바로 들어가지 않고, 사용자가 앱에서 확인해야 들어가요. 보낸 조건은 10분 뒤 지워지고 돈 정보는 받지 않아요." 읽기 전용 표시가 아닌 도구는 이것 하나.
`get_condition_form` 안내 6번째 줄: "사용자가 6자리 연결 코드를 주면 send_conditions로, 없으면 build_condition_link로 링크를 주세요."
`count_matching` 결과 맨 앞 `message`: "돈 정보는 앱에서 직접 넣어야 해서, 지금은 예산을 모르는 단지가 '확인이 필요해요'로 나와요. 앱에서 보유 자산·대출을 넣으면 달라져요. 빈 칸 때문에 노랑이 된 수: n곳."(D72)

## 5. P41 후속 정리(A절)

- **A-0 은마**: D71 확정. 고시 8쪽(계 31동·존치 0·철거 후 신축 31동) 근거로 철거 후보 59개 중 바닥 면적 50% 이상이 구역 안인 35개(은마아파트 28동 + 같은 필지 부속·상가 7)를 `demolish`에, 근거 `demolish_basis: { source: s1(seoul-2025-655), page: 8 }`(새 칸 — 사업 파일 스키마·결과 파일에 더함, D73).
- **A-1 의존성**: SDK·zod를 묶으면 1.68MB(1MB 넘음) → zod를 `dependencies`로 옮김(SDK는 이미 dependencies). 묶음은 그대로 SDK·zod 제외.
- **A-2 자료 받기**: origin = PUBLIC_ORIGIN만, 파일마다 5초·한 번 다시, 받는 중 동시 요청은 같은 받기, 모양 검사(zod) 실패면 "자료를 받지 못했어요. 잠시 뒤 다시 해 주세요."(isError, 계산 안 함). initialize·tools/list·get_condition_form·build_condition_link·send_conditions는 자료 없이.
- **A-4 동 이름 표** `src/domain/dongNames.ts`(동 경계 자료와 같은 14개): "역삼동"·"역삼"·"역삼 1동"·"일원본동"·"강남구 압구정동"·"서울 강남구 세곡"·코드. 강남구 밖("서초동"·"송파구 잠실동"·11680 밖 코드)은 버린 목록 "강남구 동이 아니에요". 붙여넣기·링크·MCP·연결 코드·내 조건 패널·옛 흐름 칩 편집 창이 같은 표.
- **A-5 조사** `src/lib/josa.ts`(받침·따옴표 안·괄호 앞·숫자 읽는 소리·영문 받침 없음).
- **A-6 테스트 시간**: 묶음 일치 테스트가 매번 esbuild로 다시 묶었다(약 60ms) — 원인은 아니었다(P41 파일 합계 5.6파일·초 / 전체 334). 머리 해시 비교로 바꾸고 다시 묶기 비교는 verify의 `build:mcp --check` 단계로.
- **A-7 크기**: `npm run size:report`(gzip -9, 1KB = 1,000바이트).
