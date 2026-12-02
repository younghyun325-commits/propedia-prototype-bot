# 토스페이먼츠 결제위젯 v2 — 확인 기록과 시험 결제 순서(H-73)

확인일 2026-12-02. 공식 문서만 읽었다(코드 블록은 같은 페이지의 `.md` 원본으로 확인).

- https://docs.tosspayments.com/sdk/v2/js · https://docs.tosspayments.com/sdk/v2/js/payment-widget(.md)
- https://docs.tosspayments.com/guides/v2/payment-widget/integration(.md) · https://docs.tosspayments.com/guides/v2/get-started/environment

## 1. 확인한 사용법

| 항목 | 문서 내용 | 이 저장소 |
|---|---|---|
| SDK | npm `@tosspayments/tosspayments-sdk` → `loadTossPayments(clientKey)` (스크립트 `https://js.tosspayments.com/v2/standard`를 불러옴) | 2.10.0 고정, `src/features/pay/tossSdk.ts`가 `/pay/:id`에서만 동적 import(첫 화면 묶음에 없음 — check:dist) |
| 위젯 | `tossPayments.widgets({ customerKey })` → `setAmount({ currency: 'KRW', value })`(그리기 전에) → `renderPaymentMethods({ selector, variantKey })` · `renderAgreement({ selector, variantKey })` | `#pay-methods`(DEFAULT) · `#pay-agreement`(AGREEMENT), 금액은 서버 주문 금액 |
| 결제 요청 | `widgets.requestPayment({ orderId, orderName, successUrl, failUrl })` — 리다이렉트 방식 | 성공 `/pay/success`, 실패 `/pay/fail` |
| customerKey | 영문·숫자·`-_=.@`, 22~255자, 무작위 값 권장(비회원은 ANONYMOUS) | `cu_` + SHA-256(사용자 id) 앞 32자(D372 — 원래 id·이메일을 보내지 않음) |
| orderId | 영문·숫자·`-_=`, 6~64자, 주문마다 고유 | 서버가 `pb_` + 32자 |
| 성공 쿼리 | `paymentType`·`orderId`·`paymentKey`·`amount` — amount는 서버에서 대조 | 읽은 뒤 바로 `history.replaceState`로 지움 → `POST /api/pay/confirm`(서버가 금액 대조, AMOUNT_MISMATCH) |
| 실패 쿼리 | `code`·`message`·`orderId`(구매자 취소 PAY_PROCESS_CANCELED면 orderId 없음) | 코드(영대문자만)·메시지 100자, 요청 id는 결제 직전 sessionStorage에 둔 id |
| 승인 API | `api.tosspayments.com`은 서버에서만(시크릿 키 Basic 인증) | `src/server/pay/provider.ts`(test_ 키만, 아니면 LIVE_KEY_BLOCKED) |
| 클라이언트 키 | 결제위젯용 `test_gck_…` / `live_gck_…` | 서버가 `TOSS_CLIENT_KEY`가 `test_`일 때만 주문 응답에 넣고, 화면도 `test_`가 아니면 "결제 준비 중" |
| CSP | 문서에 지침 없음 | 보고 전용 CSP에 `https://*.tosspayments.com`을 script-src·connect-src·frame-src로(D373) — 위반 보고를 보고 좁힌다 |

## 2. 영현 님 시험 결제 순서(테스트 키를 받은 뒤)

1. 토스페이먼츠 개발자센터 → API 키 → **결제위젯 연동 키**의 테스트 키(클라이언트 `test_gck_…`, 시크릿 `test_gsk_…`).
2. `.env.local`에 `TOSS_CLIENT_KEY=test_gck_…`, `TOSS_SECRET_KEY=test_gsk_…`, `PAYMENT_PROVIDER=toss`, `SERVER_ENABLED=true`. `live_` 키는 넣지 않는다(코드가 막음).
3. `npm run env:check` → `payment_test_only` 통과.
4. `npm run dev` → `http://localhost:5183/login`(테스터 계정) → 확인 요청 하나 보내기 → `/me/requests/<id>` → **테스트 결제하기** → `/pay/<id>`에 결제 수단·약관이 보이는지.
5. 위젯에서 테스트 카드로 결제 → `/pay/success` → 주소창에 `paymentKey`가 남지 않고 곧바로 `/me/requests/<id>`로, "결제 완료 · 테스트 결제".
6. 취소해 보기 → `/pay/fail` → `PAY_PROCESS_CANCELED` 표시 → 돌아가기.
7. Vercel 미리보기·배포에 넣을 때도 같은 이름(값은 Vercel 화면에서만).

결제위젯이 그려지지 않고 `UNAUTHORIZED_KEY`면 클라이언트 키 종류, `NOT_REGISTERED_PAYMENT_WIDGET`면 상점관리자에서 결제 UI 추가가 필요하다(문서).

## 3. 이번에 자동으로 확인한 것

- 테스트 키가 없어 실제 위젯 그림은 확인하지 못했다(H-73 열린 채). 단위 시험(tests/a13/a13-3-toss)은 SDK를 가짜로 바꿔 `requestPayment` 인자·성공 쿼리 처리·쿼리 지우기·confirm 호출·`test_` 아닌 키 막음을 본다.
- 화면 검사 a13 절 `pay-not-ready`: 공급자 toss + 클라이언트 키 없음 → 위젯 없이 "결제 준비 중".
