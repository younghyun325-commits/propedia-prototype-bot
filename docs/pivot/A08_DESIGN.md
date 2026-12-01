# A08 서버 설계 (코드 없음 — 문서만)

작성: 2026-12-01(A08D). 이 문서는 **설계만** 담는다. SQL·서버 코드 파일은 만들지 않았다(`supabase/`·`api/` 새 파일 없음). 아래 코드 블록은 설명용이다.
목적: 영현 님이 H-62(원칙 1 개정)·H-63(새 배포 환경)·Supabase 프로젝트·로그인 방식을 정하는 날 A08을 바로 시작할 수 있게 한다.
기준: 계획서(docs/pivot/PLAN.pdf) 10절 A08~A12·13절 표 목록·13-2 서버 함수·13-3 환경 변수, 그리고 A09a·A11a·A12a에서 정한 칸 이름.

## 목차

1. 표(칸·형식·권한·단계)
2. 서버가 그대로 쓸 순수 함수와 묶는 방법
3. API 목록(입력·출력·실패 코드)
4. 환경 변수 이름
5. 로그인 방식별 차이
6. 시작 순서 체크리스트
7. 아직 정해지지 않은 것

---

## 1. 표

공통: 모든 표 RLS 켬 · **기본 거부** · 본인 행만(`user_id = auth.uid()`) · 운영자는 `is_ops()`(ops_members에 있는 사람). 시각은 `timestamptz`, 돈은 원 단위 `bigint`(사용자 원값 돈 칸은 없음 — 예산은 1억 단위 구간 글자만).
"만드는 단계"는 그 표를 처음 쓰는 지시 번호다. 마이그레이션은 계획서대로 `0001_init.sql`(표·인덱스) → `0002_rls.sql`(권한) → `0003_audit.sql`(audit_log 추가만).

### consents — 동의 (A08)

| 칸 | 형식 | 뜻 |
|---|---|---|
| id | uuid | |
| user_id | uuid → auth.users | |
| kind | text check in (`server_store`, `call_proxy`, `contact_share`, `overseas_transfer`) | data-src/consent-texts.yaml 항목 id 그대로(canPlaceCall `REQUIRED_CONSENTS` = server_store·call_proxy) |
| text_version | text | 동의할 때 본 문구 버전(지금 `draft-2026-12b` — 법률 검토 H-70 뒤 바뀜) |
| granted_at | timestamptz | |
| revoked_at | timestamptz null | 철회(행을 지우지 않음) |

권한: 본인 읽기·쓰기(철회는 revoked_at만), 운영자 읽기. 삭제 없음.

### check_requests — 확인 요청 (A09)

| 칸 | 형식 | 뜻 |
|---|---|---|
| id | uuid | |
| user_id | uuid | |
| status | text check in (`pending_payment`, `accepted`, `calling`, `reviewing`, `published`, `cancelled`) | 계획서 A11 큐 상태(결제 대기 → 접수 → 통화 중 → 검수 → 발행) |
| budget_band | text null (`^\d{1,3}$`) | 1억 단위 내림 구간(예산 스위치와 상관없이 담음 — D326·D331) |
| move_in_by | text null (`YYYY-MM` · `any`) | |
| use | text null (`live`·`later`·`rent`) | |
| homes_band | text null (`0`·`1`·`2+`) | |
| toggles | jsonb | 말하기 스위치 8개(잠긴 4개는 늘 false) |
| questions | text[] | 질문 id |
| script_version | text | |
| contact | jsonb null | 로그인 방식이 정해지면(§5) — 지금 payload는 늘 null |
| created_at | timestamptz | |

`payloadSchema`(src/engine/check/payloadSchema.ts) 11칸 중 단지별 값(`cx_ids`·`area_band`·`script_hash`)은 check_items로 나눈다.
권한: 본인 읽기·만들기(만들기는 API만 — 아래 §3), 운영자 읽기·상태 바꾸기.

### check_items — 요청 안 단지 (A09)

| 칸 | 형식 | 뜻 |
|---|---|---|
| id | uuid | |
| request_id | uuid → check_requests | |
| cx_id | text | 지금 단지 id(D282) |
| area_band | text null | 평형대 코드 |
| script_hash | text(64 hex) | 사용자가 승인한 대본 해시(canPlaceCall `approvedScriptHash`) |
| level | text null (`L0`~`L3`) | verifyItem 결과(발행 때 채움) |
| consistency | text null | verifyItem 결과 |
| done_reason | text null | itemProgress reason |

권한: 본인·운영자 읽기, 서버 쓰기.

### call_jobs — 통화 큐 (A09·A15)

| 칸 | 형식 | 뜻 |
|---|---|---|
| id | uuid | |
| item_id | uuid → check_items | |
| broker_reg_no | text | selectForCheck가 고른 사무소(서버에서 다시 선정) |
| channel | text (`human`·`ai`) | |
| attempt | int | 시도 차수 |
| scheduled_at | timestamptz | |
| status | text (`pending_payment`·`queued`·`blocked`·`calling`·`done`·`cancelled`) | |
| blocked_reason | text[] null | canPlaceCall `blocks` 그대로(이유를 모두 남김) |

사무소별 오늘·이번 주 횟수는 **따로 세지 않고** 이 표에서 매번 센다(계획서 13절 — 숫자가 두 곳에 있으면 어긋남) → `countCalls(시각 목록, now)`.
권한: 운영자·서버. 사용자는 볼 수 없음.

### call_results — 통화 결과 (A11)

`resultSchema`(src/engine/calls/resultSchema.ts) 칸 그대로 + 연결·검수 칸.

| 칸 | 형식 |
|---|---|
| id · job_id(→ call_jobs) · item_id · broker_reg_no | uuid · uuid · uuid · text |
| outcome | text (7가지) |
| listing_exists | text (`yes`·`no`·`unknown`) |
| listing_count_band | text null (`1`·`2-3`·`4+`) |
| asking_min · asking_max | bigint null(원) |
| asking_readback_ok | boolean |
| floor_band | text null |
| move_in_from | text null (`YYYY-MM`·`now`) |
| tenant_status | text |
| visit_slots | text null (200자) |
| contact_share_ok | boolean null |
| memo | text null (500자) |
| duration_sec | int |
| area_band | text |
| called_at | timestamptz(+09:00로 받아 저장) |
| source | text (`human`·`ai`) |
| reviewed_by · reviewed_at | uuid null · timestamptz null |

칸끼리 규칙(응답 아님이면 비움 등)은 DB check가 아니라 API가 resultSchema로 검사한다(규칙을 한 곳에). 권한: 운영자·서버, **본인은 리포트로만**(reports.snapshot).

### reports — 발행한 리포트 (A12)

| 칸 | 형식 | 뜻 |
|---|---|---|
| request_id | uuid(PK) | |
| published_at | timestamptz | |
| snapshot | jsonb | `ReportRequest`(src/app/report/reportTypes.ts) 모양 — 사무소 이름만, 대표자명·전화번호 없음 |

권한: 본인·운영자 읽기, 서버 쓰기. 화면 `/report/:id`가 이 snapshot을 ReportView에 그대로 넣는다.

### credits_ledger — 크레딧 장부 (A10)

| 칸 | 형식 | 뜻 |
|---|---|---|
| id · user_id | uuid | |
| delta | int | 적립 +, 예약 −, 환원 + |
| reason | text (`purchase`·`reserve`·`confirm`·`refund`·`auto_refund`) | 자동 환원 = verifyItem `refund: true`(응답 0곳) |
| ref_id | text | 결제 order_id 또는 check_item id(같은 ref_id·reason 두 번 금지 — 유일 인덱스) |
| created_at | timestamptz | |

잔액 = 장부 합(따로 저장하지 않음), 음수 불가(예약 전에 합 검사). 권한: 본인 읽기, 서버 쓰기.

### payments — 결제 (A10)

provider · order_id(유일) · amount(원) · status · raw(jsonb, **카드 번호 없음**) · created_at. 권한: 서버, 운영자 읽기.

### brokers — 중개사무소 (A08)

reg_no(PK) · name · phone · address · bjd_code · lon · lat · status — OA-23037 공개 범위, **대표자명 없음**(D7). 기존 `fetch:brokers` 배치가 매일 갱신. 권한: 모두 읽기, 배치 쓰기.

### broker_prefs — 수신 거부 (A11)

reg_no(PK) · opt_out(boolean) · opt_out_at · opt_out_via(`call`·`web`·`ops`) · channel. outcome이 `opt_out`이면 바로 true. canPlaceCall `optOut` 집합의 원천. 권한: 서버·운영자.

### audit_log — 감사 기록 (A08)

actor · action · target · at — **추가만**(UPDATE·DELETE 권한 없음, 트리거로도 막음). 대본 승인·발신·검수·삭제·비상 정지·설정 변경. 권한: 운영자 읽기, 서버 추가.

### ops_members — 운영자 (A08)

user_id(PK) · role(`admin`·`operator`). `is_ops()` = 이 표에 있음. 권한: 관리자.

### (A15 이후) settings

calls_enabled · allowlist_only — 계획서 13절. P0은 환경 변수(`CALLS_ENABLED`·`CALL_ALLOWLIST_ONLY`)로 시작하고, 표로 옮기면 바꾼 기록을 audit_log에. **바꾸는 것은 영현 님 지시로만**(새 원칙 6).

---

## 2. 서버가 그대로 쓸 순수 함수

| 함수 | 파일 | 서버에서 쓰는 곳 |
|---|---|---|
| `CheckPayloadSchema` | src/engine/check/payloadSchema.ts | create API — 모르는 칸 거부 |
| `selectForCheck` | src/engine/brokers/selectForCheck.ts | create API — 사무소를 서버에서 다시 선정(brokers·broker_prefs·call_jobs 횟수) |
| `buildCheckScript`·`scriptHash` | src/engine/check/script.ts | create API — 받은 script_hash가 서버가 만든 대본과 같은지 |
| `CallResultSchema` | src/engine/calls/resultSchema.ts | ops 결과 저장·A15 AI 추출 |
| `canPlaceCall`·`countCalls` | src/engine/calls/canPlaceCall.ts | ops 통화 화면 띠·A15 dispatch |
| `loadHolidaySource` | src/engine/calls/holidaySet.ts | canPlaceCall 공휴일(API 목록 또는 확인된 수동 목록 H-71) |
| `itemProgress` | src/engine/calls/itemProgress.ts | 다음 사무소·단지 끝 |
| `verifyItem` | src/engine/verification/level.ts | 발행 — check_items.level·자동 환원 |
| `callMetrics` | src/engine/calls/metrics.ts | ops 지표 패널·A13 관문 보고 |

**묶는 방법**: Vercel은 `api/*.ts`를 파일마다 따로 바꿔 실행해 `src/`를 import할 수 없다(P41 기록). MCP처럼 **esbuild로 한 파일에 묶어 저장소에 넣는다** — 예 `npm run build:server` → `api/_lib/serverBundle.js`
(입구 `src/server/entry.ts`가 위 함수만 다시 내보냄), `build:mcp --check`처럼 verify에 `--check` 단계. 주의:
- zod·Supabase SDK는 묶지 않고 `dependencies`(P42 A-1 — 묶으면 1MB 넘음).
- 묶음에 브라우저 전용 코드(store·React·`window`)가 들어가면 실패하게(P41 bundle 검사와 같게). 위 함수는 모두 순수이고 JSON(공휴일·check 문구)만 import한다.
- `canPlaceCall`은 selectForCheck → brokersNear를 끌어온다(작음). `verifyItem`은 타입만 import.
- 서버 시각은 UTC — 위 함수는 서울 시각을 스스로 계산하므로(`seoulParts`) 그대로 쓴다.
- zod는 브라우저에서 jitless(D258)지만 서버는 상관없음.

---

## 3. API 목록

모든 API: POST · JSON · 본문 크기 상한(8KB) · `Authorization: Bearer <Supabase 세션>` · 서비스 키는 서버 함수 안에서만 · 로그는 경로·상태·시간만(본문·조건 값 없음, P42 규칙).

### api/check-requests/create.ts (A09)

| | |
|---|---|
| 입력 | `CheckPayload` + `consents: string[]` |
| 처리 | ① 로그인 확인 ② `CheckPayloadSchema.parse` ③ 필수 동의(server_store·call_proxy)를 consents에 기록 ④ 단지마다 서버가 대본을 다시 만들어 해시 비교 ⑤ selectForCheck로 사무소 재선정 ⑥ check_requests·check_items·call_jobs(`pending_payment`) 만들기 ⑦ audit_log |
| 출력 | `{ request_id, items: [{ cx_id, brokers: n }] }` |
| 실패 | 401 `not_logged_in` · 400 `bad_payload`(zod 칸 경로) · 400 `script_hash_mismatch` · 409 `no_brokers`(단지 하나라도 0곳) · 403 `consent_missing` · 429 `too_many` |

### api/payments/confirm.ts · webhook.ts (A10)

| | confirm | webhook |
|---|---|---|
| 입력 | `{ order_id, payment_key, amount }` | 결제사 알림(서명 헤더) |
| 처리 | 결제사 승인 확인 → payments·credits_ledger(+) → 예약(−) → call_jobs `queued` | 서명 확인 → 같은 order_id면 무시(한 번만 적립) |
| 실패 | 400 `amount_mismatch` · 402 `not_approved` · 409 `already_confirmed` | 401 `bad_signature` · 200(중복은 성공으로 답하고 무시) |

방식 B(계좌이체)면 confirm 대신 `api/ops/manual-payment.ts`(운영자가 '입금 확인').

### api/ops/* (A11, ops_members만)

| 함수 | 입력 | 처리 | 실패 |
|---|---|---|---|
| ops/queue.ts | `{ status? }` | 요청 큐 목록 | 403 `not_ops` |
| ops/can-call.ts | `{ job_id }` | canPlaceCall(서버 시각·call_jobs 횟수·broker_prefs·공휴일·플래그) → 띠 | 404 `no_job` |
| ops/result.ts | `{ job_id, result }` | `CallResultSchema` → call_results · opt_out이면 broker_prefs · itemProgress → 다음 사무소 call_jobs | 400 `bad_result`(칸 경로·문구) · 409 `item_done` |
| ops/publish.ts | `{ request_id }` | 단지마다 verifyItem → check_items · reports.snapshot · 응답 0곳이면 credits_ledger auto_refund · 상태 published | 409 `not_reviewed` |
| ops/stop.ts | `{}` | 비상 정지(calls_enabled false) + audit_log | 403 `not_admin` |

---

## 4. 환경 변수 이름 (값은 적지 않음)

| 이름 | 어디서 | 비고 |
|---|---|---|
| `SUPABASE_URL` · `SUPABASE_ANON_KEY` | 브라우저·서버 | 브라우저는 `VITE_` 접두사판으로(공개해도 되는 키 — RLS가 지킴) |
| `SUPABASE_SERVICE_ROLE_KEY` | **서버만** | check:secrets에 이미 있음: 값 모양(service_role JWT·`sb_secret_…`)과 이름(`SERVER_ONLY_SECRET_NAMES`)이 dist에 있으면 실패 |
| `TOSS_CLIENT_KEY` / `TOSS_SECRET_KEY` | 브라우저 / 서버 | 비밀 키 모양(`test_sk_`·`live_sk_`·`…gsk_`)은 check:secrets에 있음. 테스트 키부터 |
| `CALLS_ENABLED` · `CALL_ALLOWLIST_ONLY` · `CALL_ALLOWLIST` | 서버만 | 기본 = 꺼짐·허용 번호만(`DEFAULT_CALL_FLAGS`). **바꾸는 것은 영현 님 지시로만** |
| `CRON_SECRET` | 서버만 | A15 pg_cron → dispatch |
| `ANTHROPIC_API_KEY` · `VOICE_API_KEY` · `VOICE_WEBHOOK_SECRET` | 서버만 | A06 2단계·A15(A08 범위 밖) |

기준 주소는 지금처럼 `PUBLIC_SITE_URL`·`VITE_PUBLIC_SITE_URL` 한 곳(D269).

---

## 5. 로그인 방식별 차이

로그인은 **확인 요청 때만** 필요하다(리스트업·상세는 로그인 없이). `check_requests.contact`(사무소에 전할 연락처 — 사용자가 `contact_share`에 동의했을 때만)를 어디서 채우는지가 방식마다 다르다.

| 방식 | Supabase 설정 | 영현 님이 준비할 것 | contact 채우는 곳 |
|---|---|---|---|
| 카카오 | Auth → Providers → Kakao 켬(REST API 키·Client Secret), Redirect URL에 Supabase 콜백 | 카카오 개발자 앱(사업자 정보·로고), 동의 항목(닉네임·이메일/전화 — 전화는 비즈 앱 심사), Redirect URI 등록 | 카카오 동의 항목에 전화번호가 있으면 그 값, 없으면 확인 요청 5단계에서 따로 입력 |
| 이메일 일회용 코드 | Auth → Email(OTP) 켬, SMTP 설정(Supabase 기본 SMTP는 시간당 몇 통 한도) | 발신 이메일 도메인·SMTP 서비스(SPF·DKIM), 메일 문구 | 이메일만 알게 됨 → 전화 연락을 원하면 5단계에서 입력 |
| 문자(휴대폰 OTP) | Auth → Phone 켬 + SMS 사업자(Twilio 등) 연결 | SMS 발신 번호 등록(국내 발신번호 사전 등록제), 문자 비용 | 로그인한 전화번호 그대로(가장 단순) |

어느 방식이든 `contact`는 **동의(contact_share)가 있을 때만** 저장하고 리포트 화면에서도 그때만 보인다(지금 리포트는 전화번호 칸이 없음).

---

## 6. 시작 순서 체크리스트

1. [ ] **H-62** 원칙 1 개정 승인(서버 저장 항목 — 이 문서 §1 표가 그 목록과 같은지 같이 확인)
2. [ ] **H-63** 새 배포 환경(Vercel 프로젝트·도메인) — `deploy:guard` 잠금 풀기는 그 뒤
3. [ ] 로그인 방식 결정(§5) · 결제 방식 결정(토스 결제위젯 / 계좌이체)
4. [ ] Supabase 프로젝트 만들기(지역 — 국외면 동의 항목 overseas_transfer가 P0부터 필요)
5. [ ] `.env.local`·Vercel 환경 변수(§4) — 서비스 키는 서버 함수 환경에만
6. [ ] 마이그레이션 `0001_init.sql` → `0002_rls.sql` → `0003_audit.sql`
7. [ ] RLS 테스트 `npm run test:db`(Supabase 로컬 Docker, 선택 실행 — verify에는 넣지 않음): 다른 사용자 행 읽기 거부 · 운영자만 전체 읽기 · audit_log 수정·삭제 거부
8. [ ] 서버 묶음 `build:server`(§2)와 verify `--check` 단계
9. [ ] `api/check-requests/create.ts`(§3)
10. [ ] `/check/new` 5단계 [확인 요청 보내기] 켜기 — **H-70 동의 문구 법률 검토**가 끝나 `consent-texts.yaml status: approved`일 때만(지금은 draft라 늘 비활성)
11. [ ] 이어서 A10(결제)·A11(운영 콘솔 — `CallResultForm`을 `/ops` 통화 화면에 넣고 check:dist의 `call-result-form` 막는 줄을 뺌)·A12(리포트 snapshot)

---

## 7. 아직 정해지지 않은 것

- 로그인 방식(카카오 / 이메일 코드 / 문자) — 결정 ⑦
- 결제 방식(토스페이먼츠 결제위젯 / 계좌이체 임시) — 결정 ⑥, PG 계약 승인 시점
- 통화 녹음 여부(계획서 권장: P0은 녹음 없이 콘솔에 바로 입력 — 결정 ⑧) · 녹음하면 보관 기간(30일)·고지 문구
- 동의 문구 확정(H-70 법률 검토 — 지금 draft-2026-12b)
- Supabase 지역(국내 / 국외 — 국외면 국외 이전 동의를 P0부터)
- 공휴일 수동 목록 확인(H-71) — 실제 통화 전 필요
- 크레딧 가격(계획서 P0 가격 테스트: 1단지 3,900원·3단지 9,900원)과 미사용 크레딧 환불 규정·약관
- 운영자 명단(ops_members)과 비상 정지 권한(관리자만?)
