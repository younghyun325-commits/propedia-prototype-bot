# 6자리 연결 코드 켜기 — Upstash (DS11 T2, D580)

연결 코드(`/import` 연결 탭 · MCP `send_conditions`)는 Upstash Redis가 있어야 동작해요. 지금은 꺼져 있고, 켜는 일은 영현 님이 정해요.
요금: Upstash 가격 페이지(upstash.com/pricing/redis, 2026-12-04 읽음)에 **무료 요금제가 있어요**(월 50만 명령 · 데이터 250MB · 데이터베이스 1개). **카드 등록이 필요한지는 페이지에 없어 확인 필요**예요(페이지의 카드 문장은 "카드를 넣으면 종량제로 바뀐다"는 내용뿐).

1. upstash.com에 가입하고 Redis 데이터베이스를 하나 만들어요(지역은 서울 가까운 곳, 무료 요금제 그대로).
2. 데이터베이스 화면의 "REST API" 칸에서 주소와 토큰을 복사해요(값은 어디에도 붙여 넣어 보내지 말아요).
3. Vercel 프로젝트 → Settings → Environment Variables에 이름 `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` 두 개를 Production에 넣어요.
4. Vercel에서 다시 배포(Redeploy)해요 — 환경 변수는 새 배포부터 읽어요.
5. 확인: 로컬 `.env.local`에도 같은 두 이름을 넣고 `npm run mcp:smoke` — 첫 줄이 "연결 코드 저장소: Upstash"이고 연결 코드 단계(발급 → send_conditions → 받기)가 통과하면 돼요(두 값이 없으면 메모리 저장소로 시험해요).
6. 운영 확인: `/api/connect/status`가 `{"enabled":true}`로 답하고, `/import` 연결 탭 [코드 받기]에서 6자리 코드가 나오면 끝이에요.
7. 끄려면 두 환경 변수를 지우고 다시 배포해요(저장된 코드는 10분 뒤 저절로 사라져요).
