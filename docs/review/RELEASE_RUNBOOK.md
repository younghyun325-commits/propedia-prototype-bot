# 공개 진행서(P63-3) — 한 장

## 지금 상태(2026-11-30, P63-2d — 공개함)

**공개함.** 2026-11-30 14:47 KST에 2c3d730을 `v3-mcp` → `main` fast-forward로 push했고 운영 배포 `propedia-prototype-8su47awk1`(Ready)이 그 커밋을 낸다. 아래 "공개 기록"과 [POST_RELEASE_CHECK.md](POST_RELEASE_CHECK.md) "공개 뒤 점검 기록" 참고.
P63-2d 공개 조건 여섯 가지(지시 §4)는 모두 맞았다. 관문 7개(H-07·H-12·H-52·H-53·H-57·H-60·H-61)는 **영현 일괄 승인(프로토타입, D264)**으로 닫혔고, 막는 CSP는 이번 공개에서 쓰지 않는다(보고 전용, D263 — 막는 CSP는 P64-1).

| # | 조건(P63-2d §4) | 결과 |
|---|---|---|
| 1 | `main` = `v3-mcp` = `origin/*`, 작업 트리 깨끗, 임시 브랜치 없음 | 통과(push 전후 2c3d730, 로컬에 옛 백업 브랜치 `backup/before-coord-purge`만 — 원격에 없음, 지우지 않음) |
| 2 | 막는 관문 0(`check:release -- --preview`) | 통과 0/23("일괄 승인으로 닫힌 관문 7개") |
| 3 | `basemap:check` · `mcp:check-remote` 통과(공개 전·후) | 통과(공개 직후 · 30분 · 1시간 모두) |
| 4 | verify 3번 · 전체 화면 검사 2번 0 · 0 | 통과(verify 341.1 · 184.0 · 181.3초, 화면 검사 800단계 0 · 0 두 번) |
| 5 | 운영 보고 전용 CSP 위반 0 | 통과(capture:prod p631 1280·390, 직후 · 30분 · 1시간 모두 0건) |
| 6 | 커밋에 `_sources/`·키·`.env*`·`.vercel/` 없음, `.gitignore`에 `.vercel`·`.env*` | 통과 |

### 운영 기준 `check:release` 열린 관문(10/23) — 공개를 막지 않음(기록만)

| 관문 | 지금 | 까닭 |
|---|---|---|
| H-01 · H-02 · H-04 · H-05 · H-09 · H-10 · H-14 · H-51 | 미리보기 보류(waived_preview) | 영현 일괄 승인 범위 밖(키·돈·법적 동의처럼 영현이 실제로 할 일이 있는 관문 포함) — 정식 기준으로는 열림으로 셈 |
| H-55 · H-56 | 조건부 통과(preview_condition) | 정식 공개에는 확인 필요 — 승인 범위 밖이라 그대로 |

Claude는 일괄 승인 밖의 관문을 닫지 않았다.

P63-2b §5에서 만들었다. 운영 주소 https://propedia-prototype-mcp.vercel.app · 운영 Vercel 프로젝트 `propedia-prototype-mcp` · 운영 브랜치 `main`(push = 운영 배포, CLAUDE.md 6-1).
명령은 이 저장소에서 돌린다. **영현이 직접** 표시가 없는 단계는 영현 지시가 있을 때 Claude가 한다. 순서대로, 한 단계라도 기대 결과와 다르면 멈춘다.

| 단계 | 누가 | 명령·할 일 | 기대 결과 |
|---|---|---|---|
| 0 | Claude | `git fetch && git status --porcelain` · `git ls-remote origin main v3-mcp` · `git branch -v` | 작업 트리 깨끗, 로컬·원격 `main`·`v3-mcp`가 같은 커밋 |
| 1-a | **영현이 직접** | 막는 관문 7개(H-07·H-12·H-52·H-53·H-57·H-60·H-61) 확인 — [YOUNGHYUN_TODO.md](YOUNGHYUN_TODO.md) 맨 위 "공개까지 남은 것", 관문마다 [gates/](gates/) 확인표. `data-src/release-gates.yaml`의 확인 칸(`status`·`confirmed_on`·`confirmed_by`)을 영현이 채움 | 관문 파일에 영현 확인 기록 |
| 1-b | Claude | `npm run check:release -- --preview` | "막는 관문 0", exit 0 |
| 2 | Claude | `npm run check:release` (운영 기준) | 열린 관문 0, dist /dev·프리셋·키 값 점검 통과, exit 0. 열린 관문이 있으면 그 번호를 영현에게(미리보기 보류 `waived_preview`는 운영에서 열림으로 셈, [RELEASE_REHEARSAL.md](RELEASE_REHEARSAL.md) 1절). **P63-2d**: 이 지시의 공개 조건(위 표)은 2번 = `--preview` 0이고, 운영 기준 열린 관문(waived_preview 9 · 조건부 H-55·H-56)은 공개를 막지 않는 기록으로 둔다(영현 승인 범위 밖 — 보고만) |
| 3-a | — | **P63-2d D263: 이번 공개는 막는 CSP로 바꾸지 않는다**(보고 전용 `Content-Security-Policy-Report-Only` 그대로). 막는 CSP는 P64-1 — 운영 보고 전용 위반 0을 7일 확인한 뒤 [CSP_ENFORCE.md](CSP_ENFORCE.md) "바꾸는 방법" | — |
| 3-b | Claude | 공개 전 확인: `npm run build:review && npm run review:screens`(2번) | 끝 줄 "단계 예외 0 · 검사 실패 0"(알려진 문제 1개는 따로 표시), [CSP_P63_1.md](CSP_P63_1.md) 위반 0 |
| 3-c | — | 막는 CSP 미리보기 시험은 공개 조건에서 뺐다(D263, P63-2c에서 Vercel 로그인 보호로 못 엶) | — |
| 4 | Claude | `git push origin v3-mcp` → `git push origin v3-mcp:main`(fast-forward만, force 금지) | 약 2~5분 뒤 `curl -s -D - -o /dev/null "https://propedia-prototype-mcp.vercel.app/api/wms?layer=x"`(GET — HEAD `-I`는 405라 이 헤더가 없다, P63-2d에서 확인)의 `x-propedia-build` = 그 커밋 |
| 5 | Claude | `curl -sI https://propedia-prototype-mcp.vercel.app/ \| grep -i content-security` | `Content-Security-Policy-Report-Only:` 한 줄(D263 — 이번 공개는 보고 전용) |
| 6 | Claude | `npm run basemap:check -- https://propedia-prototype-mcp.vercel.app` | 모든 줄 통과(타일·WMS 3종 200 image/png·거절 3/3·필지 status=ok) |
| 7 | Claude | `npm run mcp:check-remote -- https://propedia-prototype-mcp.vercel.app` | 모든 줄 통과, bundleVersion = 커밋된 `api/_lib/mcpBundle.js` 머리 `inputs-sha256` 앞 12자리, count_matching = 로컬 |
| 8 | Claude | `npm run capture:prod -- --scene p631`(1280·390) | 화면 그대로, CSP 차단("Refused to …") 0 |
| 9 | Claude(영현 지시로) | 공개 표시: `git tag release-YYYY-MM-DD <운영 커밋>` — **태그 push는 영현 지시가 있을 때만**(CLAUDE.md 6-1은 태그 push를 막아 둠, 영현이 이 태그를 허락해야 함). 운영 커밋·bundleVersion·시각을 아래 "공개 기록"과 보고서에 | 태그가 운영 커밋을 가리킴 |
| 10 | **영현이 직접** | 공개(주소를 알림). 검색 노출을 원하면 `vercel.json`의 `X-Robots-Tag: noindex, nofollow`를 뺄지 따로 결정(지금은 넣어 둠). 옛 주소 두 곳 정리는 [VERCEL_PROJECTS.md](VERCEL_PROJECTS.md) "영현 결정 선택지"(지금은 안내 한 줄만, D260) | — |
| 11 | Claude + 영현 | 공개 뒤 1시간 점검: [POST_RELEASE_CHECK.md](POST_RELEASE_CHECK.md) "1시간" 줄 전부 | 표의 정상 범위 |

## 되돌리기 조건(하나라도 보이면 되돌린다)

- 운영 첫 화면이 비거나 지도가 뜨지 않음, 단지 카드가 안 열림(1280 또는 390).
- 콘솔에 CSP "Refused to …"가 나와 기능이 막힘(배경 타일·WMS·필지·자료 JSON).
- `basemap:check`에서 배경 타일 실패(브이월드 공지·점검이 아닐 때), 또는 배포 전에는 통과였던 WMS·필지가 실패.
- `mcp:check-remote`의 count_matching ≠ 로컬, 또는 도구 목록이 5개가 아님.
- 사용자 입력이 바깥으로 나가는 요청이 보임(원칙 1 — 개발자 도구 네트워크 탭에 같은 출처·`api.vworld.kr` 밖 요청).

## 되돌리는 절차

1. CSP만 문제면: [CSP_ENFORCE.md](CSP_ENFORCE.md) "되돌리는 방법"(키 이름을 다시 Report-Only로 → verify → push).
2. 기다릴 수 없거나 CSP 밖 문제면 **영현이 직접**: Vercel → `propedia-prototype-mcp` → Deployments → 공개 직전 운영 배포 → ⋯ → "Promote to Production"(Instant Rollback). 저장소는 고치지 않아도 된다.
   - CLI로 할 경우(영현 로그인에서 영현이): `npx vercel rollback <직전 운영 배포 주소>` — Claude는 이 명령을 돌리지 않는다(P63-2b §1 금지 목록).
   - 직전 운영 배포 주소는 공개 직전에 아래 "공개 기록"에 적는다. Vercel 로그인이 없으면 GitHub 커밋 상태 `gh api repos/<저장소>/commits/<커밋>/statuses`의 `Vercel – propedia-prototype-mcp` 주소([RELEASE_REHEARSAL.md](RELEASE_REHEARSAL.md) "되돌리는 방법").
   - **P63-2b §2-2(`vercel inspect`로 직전 배포가 되돌릴 수 있는 상태인지)는 Vercel 로그인이 없어 하지 못했다** — 확인한 것은 GitHub 상태 기록에 성공 배포가 있다는 것까지.
3. 되돌린 뒤 확인: `curl -s -D - -o /dev/null "https://propedia-prototype-mcp.vercel.app/api/wms?layer=x"`(GET)의 `x-propedia-build` = 되돌린 커밋, `npm run basemap:check -- <운영>`·`npm run mcp:check-remote -- <운영>` 통과.
4. 저장소까지 되돌릴 때(영현 지시가 있을 때만): `git revert`로 새 커밋 → `v3-mcp` → `main` fast-forward push(force 금지). 고칠 때까지 `main`에 새 push를 하지 않는다.

## 공개 기록(공개할 때 채움)

| 항목 | 값 |
|---|---|
| 공개한 날·시각 | 2026-11-30 14:47 KST(push 14:47:11 · 운영 배포 Ready 14:47 생성, 빌드 약 2분) |
| 운영 커밋 | 2c3d730 |
| bundleVersion | e31d2cb79e10 |
| 공개 직전 운영 배포(되돌릴 대상) | c96e6a1 · https://propedia-prototype-a7m2vwk4c-klowyh.vercel.app(Production, Ready) |
| 태그 | 없음(태그 push는 영현 지시가 있을 때만 — 단계 9) |
