# P42 연결 코드 — 고치기 전 조사 (B절, 2026-11-22)

기준: P42 작업 지시, docs/plan/P41-mcp.md, docs/plan/V4_PLAN-excerpt.md(MCP ②). 결과는 docs/plan/P42-connect.md.

## 1. Upstash Redis REST를 fetch만으로 부르기

- 새 SDK(`@upstash/redis`)를 넣지 않는다. REST 하나로 충분하다.
- 요청: `POST <UPSTASH_REDIS_REST_URL>` · 머리 `Authorization: Bearer <UPSTASH_REDIS_REST_TOKEN>` · 본문 = 명령 배열(문자열) JSON.
  - 예: `["SET","pc:s:123456","<해시>","EX","600","NX"]`
- 답: `{"result": …}`(성공) 또는 `{"error": "…"}`(HTTP 400·401 등). 토큰·값은 오류 글에 넣지 않는다(`UpstashError`는 명령 이름·HTTP 상태만).
- 쓰는 명령(모두 Upstash가 지원하는 Redis 명령):

| 할 일 | 명령 | 답 |
|---|---|---|
| 세션 만들기(충돌이면 실패) | `SET pc:s:<code> <해시> EX 600 NX` | `"OK"` 또는 `null` |
| 세션 남은 시간 | `TTL pc:s:<code>` | 초(없으면 −2) |
| 조건 한 번만 넣기 | `SET pc:c:<code> <payload> EX <남은 초> NX` | `"OK"`(넣음) 또는 `null`(이미 있음 = 쓰인 코드) |
| 세션 확인 | `GET pc:s:<code>` | 해시 또는 `null` |
| 조건 받고 지우기 | `GETDEL pc:c:<code>` + `DEL pc:s:<code>` | payload 또는 `null` |
| 횟수 세기 | `INCR pc:r:<…>` + 처음이면 `EXPIRE pc:r:<…> <창 초>` | 숫자 |

- 명령 하나가 요청 하나다(파이프라인 `/pipeline`은 쓰지 않음 — 요청 수가 적어 단순한 쪽). 받기(take)는 `GET` → `GETDEL` → `DEL` 3번, 보내기(put)는 `TTL` → `SET` 2번.
- 받기는 비밀값이 맞는 앱 하나만 부르므로 `GET`과 `GETDEL` 사이 경쟁은 문제가 되지 않는다. 조건 넣기의 "한 번만"은 `SET … NX`가 보장한다.

## 2. Vercel 함수에서 요청 IP

- Vercel은 `x-forwarded-for`를 받은 그대로 두지 않고 다시 써서(클라이언트 IP가 맨 앞) 꾸밀 수 없게 한다. `x-real-ip`도 같은 값을 준다.
- 그래서 `x-forwarded-for`의 첫 값 → 없으면 `x-real-ip` → 없으면 `'unknown'`(`src/mcp/connect.ts clientIp`). 로컬 미리보기 미들웨어는 소켓 주소를 `x-forwarded-for`에 넣는다.
- 믿을 수 있는 범위: **Vercel 앞에서만**. 다른 프록시를 앞에 두면 그 값은 꾸밀 수 있다(지금 계획에 없음).
- 주의: `send_conditions`는 사용자 브라우저가 아니라 **AI 앱의 서버**가 부른다. 그 IP는 여러 사용자가 함께 쓸 수 있어, 보내기 횟수 제한(IP당 1분 10회·하루 100회)이 많은 사용자가 같은 AI 앱을 쓸 때 걸릴 수 있다. 지금 규모(프로토타입)에서는 지시 값 그대로 두고, 사용자가 늘면 다시 정한다(영현 판단 칸).

## 3. 연결 코드 탭이 들어갈 자리

| 화면 | 지금(P41) | P42 |
|---|---|---|
| '내 AI로 채우기' 시트(`components/conditions/AiFillSheet.tsx`, `ai=1`) | 1. 안내문 복사 · 2. 붙여넣기 → 미리보기 | 저장소가 켜져 있을 때만 맨 위 탭 [연결 코드](기본) · [링크·붙여넣기](P41 화면 그대로). 꺼져 있으면 탭 없이 P41 그대로 |
| 미리보기(`LinkPreview.tsx`) | variant `link`·`paste` | variant `connect`(머리 "AI가 연결 코드로 보낸 조건이에요", 적용은 링크와 같음) |
| 설정 '내 AI 연결'(`pages/settings/SettingsPage.tsx AiSettings`) | MCP 주소·두 줄·앱별 방법(접힘) | 켜져 있으면 두 줄 아래 한 줄 더 |
| 입구(내 조건 패널·'동별' 탭·S01 시작 카드·설정) | 시트를 연다 | 그대로(새 입구 없음) |

탭 내용은 따로 묶음(`ConnectCodeTab`, 지연 로드)으로 두어 꺼져 있으면 받지 않는다.

## 4. 6자리 코드 충돌

- 공간: 10⁶ = 1,000,000개. 코드는 10분만 살아 있다.
- 동시에 살아 있는 코드가 k개일 때 새 코드 하나가 겹칠 확률 = k / 10⁶. k = 100이면 0.01%, k = 1,000이면 0.1%.
- 겹치면 `SET … NX`가 실패하므로 다시 뽑는다(최대 5번). 5번 모두 겹칠 확률은 (k/10⁶)⁵ — k = 1,000이어도 10⁻¹⁵ 수준. 5번 다 겹치면 503 "잠시 뒤 다시 해 주세요".
- 뽑기는 `crypto.getRandomValues`(32비트) 값 중 10⁶의 배수 범위 안만 쓰고 넘는 값은 다시 뽑아 치우침이 없다(`randomCode`).
- 남의 코드를 맞히는 경우: 코드만 알아서는 조건을 **읽을 수 없다**(읽기 비밀값 32바이트가 같이 맞아야 함). 엉뚱한 사람이 코드를 맞혀 **보낼** 수는 있지만, 앱은 미리보기를 거치고 사용자가 [그만두기]를 누르면 끝이다. 보내기 횟수 제한(IP당 1분 10회·하루 100회)이 무작위 맞히기를 늦춘다.
