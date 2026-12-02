# A13 내부 관문 점검(GATE_A13)

`npm run report:gate-p0`가 만든 파일(손으로 고치지 않음). 판정: ✅ 통과 · ❌ 실패 · 대기(사람 할 일·자료 대기). 값(이메일·키·주소)은 적지 않는다.

| # | 항목 | 판정 | 근거 명령 | 메모 |
|---|---|---|---|---|
| 1 | 저장소 비공개 | ✅ | `gh repo view --json visibility` | PRIVATE |
| 2 | 비밀 값 추적 없음 | ✅ | `git ls-files · npm run check:secrets` |  |
| 3 | H62B_APPROVED === false | ✅ | `vitest tests/a08/gates-lock` |  |
| 4 | 실결제 가드(test_ 키만·LIVE_KEY_BLOCKED·화면도 막음) | ✅ | `vitest tests/a10/pay-provider tests/a13/a13-3-toss` |  |
| 5 | DB 표·RLS 적용 | 대기 | `npm run db:verify` | 0003·0004 표(feedback·test_events·invites) 중 없는 것 있음 — SQL Editor에서 all.sql 다시 Run |
| 6 | 테스터·운영자 1명 이상 | ✅ | `npm run db:verify(6번 — 개수만)` | 테스터 2 · 운영자 2 |
| 7 | 서버 흐름(요청→결제→결과→리포트→환불) | ✅ | `npm run smoke:server` |  |
| 8 | 전체 화면 검사 0·0 | ✅ | `npm run review:screens(전체) → 태그 review-full-a13` | 태그 있음 |
| 9 | 점수·순위·추천 없음 · 대표자명 없음 · 새 화면 tel: 링크 없음 | ✅ | `vitest tests/pivot/no-score tests/a08/schema-pglite · git grep tel:` |  |
| 10 | 크기 상한(첫 화면 102.8KB·화면별) | ✅ | `npm run build → check:dist --strict` | 첫 화면 102.3KB |
| 11 | 공시가격 공개 규칙(H-67) | ✅ | `vitest tests/a13/p1-pubprice-publish` |  |
| 12 | Vercel 새 프로젝트(배포 점검) | 대기 | `수동(영현 님) — docs/pivot/DEPLOY_URL.txt에 주소 → npm run check:deploy` | VERCEL_SETUP.md 순서, 배포는 영현 님이 Vercel 화면에서 |
| 13 | 팀원 안내서·의견 보내기·시연 자료 | ✅ | `TEAM_TEST_GUIDE.md · /api/feedback · seed:demo` |  |

통과 11 · 실패 0 · 대기 2 (전체 13)
