# 공개 진행서(P63-3) — 한 장

## 지금 공개 가능 상태(2026-11-30, P63-2c §7 점검)

**공개 대기.** P63-3 시작 조건 다섯 가지 중 2·5가 맞지 않아 공개하지 않았다(막는 CSP·태그 없음). P63-2c에서 영현 결정 블록은 모두 대괄호 그대로라 관문은 바뀌지 않았다.

| # | 조건 | 지금 | 남은 것 |
|---|---|---|---|
| 1 | `main` = `v3-mcp` = `origin/*`, 작업 트리 깨끗 | 통과(P63-2c 마지막 커밋에서) | — |
| 2 | 막는 관문 0(`check:release -- --preview`) | **아님 — 7/23**(H-07 · H-12 · H-52 · H-53 · H-57 · H-60 · H-61, 모두 영현 확인 칸) | 영현이 관문을 닫음(H-07은 검사로 충족 확인 — 닫기만 하면 됨) |
| 3 | `basemap:check` 실패 0 · `mcp:check-remote` 전부 통과 | 통과(운영, P63-2c 마지막 커밋 배포 뒤 — REPORT_P63-2c) | — |
| 4 | verify 3번 통과 · 전체 화면 검사 0 · 0 | 통과(REPORT_P63-2c 표) | — |
| 5 | [CSP_ENFORCE.md](CSP_ENFORCE.md)에 "미리보기 시험 통과" | **아님** — Vercel 로그인·연결은 됐지만 미리보기 배포가 **Vercel 로그인 보호**(302 sso-api)라 자동 검사로 열 수 없음(배포 자체는 Ready). 로컬 막는 CSP 시험은 68장면 차단 0(미리보기 대신 아님) | 영현 결정: ① 보호 우회 값(Protection Bypass for Automation)을 만들어 알려 주기 ② 조건 5를 "공개 직후 운영 확인 + 되돌리기 준비"로 바꾸기 |

**관문만 풀리면 바로 P63-3을 시작할 수 있나요? 아니요** — 관문 7개를 닫고 **조건 5의 방법(위 ① 또는 ②)**까지 정해져야 한다. ①이면 Claude가 미리보기 시험 → 이 표 다시 점검 → P63-3, ②면 이 표의 조건 5를 바꾸고 P63-3.

### 운영 기준 `check:release` 열린 관문(18/23)

| 관문 | 지금 | 원인 | 누가 | 걸리는 시간(GATES.md) |
|---|---|---|---|---|
| H-07 브이월드 주소·환경 변수 | 열림 | 영현 확인 칸 — 검사로는 충족(WMS 3/3·필지 ok) | 영현(닫기만) | 30분(키 화면 확인 포함, 닫기만은 몇 분) |
| H-12 저장소·Vercel 연결 | 열림 | 영현 확인 칸 — 프로젝트 넷 정리 판단([VERCEL_PROJECTS.md](VERCEL_PROJECTS.md)) | 영현 | 30분 |
| H-52 쉬운 설명 원고 | 열림 | 원고 검토 전 | 영현 | 60분 |
| H-53 규제 정보 원문 대조 | 열림 | 원문 대조 전 | 영현 | 40분 |
| H-55 조감도·이미지 권리 | 열림(미리보기는 조건 통과) | 정식 공개는 확인 필요 | 영현 | 건당 10분 |
| H-56 미래 건물 검토 | 열림(미리보기는 조건 통과) | 정식 공개는 확인 필요 | 영현 | 사업당 30분 |
| H-57 목적별 규칙 | 열림 | 확인 전 문장 39개 | 영현 | 60분 |
| H-60 공시지가 자료 | 열림 | SOURCE.json 확인 기록 전 | 영현 | 25분 |
| H-61 계획 모형 | 열림 | 모형 확인 기록 전(도곡 ①~③ 선택 포함) | 영현 | 약 35분(은마, 겹쳐 보기 20분 포함) + 도곡 선택 |
| H-01 · H-02 · H-04 · H-05 · H-06 · H-09 · H-10 · H-14 · H-51 | 미리보기 보류(waived_preview) | 정식 공개에는 열림으로 셈 | 영현 | 20~120분씩(GATES.md 요약 표) |

자동 진행 중 Claude는 어떤 관문도 닫지 않았다(P63-AUTO §4).

P63-2b §5에서 만들었다. 운영 주소 https://propedia-prototype-mcp.vercel.app · 운영 Vercel 프로젝트 `propedia-prototype-mcp` · 운영 브랜치 `main`(push = 운영 배포, CLAUDE.md 6-1).
명령은 이 저장소에서 돌린다. **영현이 직접** 표시가 없는 단계는 영현 지시가 있을 때 Claude가 한다. 순서대로, 한 단계라도 기대 결과와 다르면 멈춘다.

| 단계 | 누가 | 명령·할 일 | 기대 결과 |
|---|---|---|---|
| 0 | Claude | `git fetch && git status --porcelain` · `git ls-remote origin main v3-mcp` · `git branch -v` | 작업 트리 깨끗, 로컬·원격 `main`·`v3-mcp`가 같은 커밋 |
| 1-a | **영현이 직접** | 막는 관문 7개(H-07·H-12·H-52·H-53·H-57·H-60·H-61) 확인 — [YOUNGHYUN_TODO.md](YOUNGHYUN_TODO.md) 맨 위 "공개까지 남은 것", 관문마다 [gates/](gates/) 확인표. `data-src/release-gates.yaml`의 확인 칸(`status`·`confirmed_on`·`confirmed_by`)을 영현이 채움 | 관문 파일에 영현 확인 기록 |
| 1-b | Claude | `npm run check:release -- --preview` | "막는 관문 0", exit 0 |
| 2 | Claude | `npm run check:release` (운영 기준) | 열린 관문 0, dist /dev·프리셋·키 값 점검 통과, exit 0. 열린 관문이 있으면 그 번호를 영현에게(미리보기 보류 `waived_preview`는 운영에서 열림으로 셈 — 지금 18/23 열림, [RELEASE_REHEARSAL.md](RELEASE_REHEARSAL.md) 1절) |
| 3-a | Claude | 막는 CSP 전환: [CSP_ENFORCE.md](CSP_ENFORCE.md) "바꾸는 방법" 1~3(루트 `vercel.json`의 키 이름 `Content-Security-Policy-Report-Only` → `Content-Security-Policy`, `scripts/review/screens.ts`의 `CSP_REPORT_ONLY`도) | `npm run verify` 통과 |
| 3-b | Claude | 전환 전 확인: `npm run build:review && npm run review:screens` | 끝 줄 "단계 예외 0 · 검사 실패 0", [CSP_P63_1.md](CSP_P63_1.md) 위반 0 |
| 3-c | 주의 | **막는 CSP의 미리보기 시험은 아직 못 했다** — P63-2c에서 미리보기를 배포했지만(Ready) Vercel 로그인 보호로 열 수 없었다([CSP_ENFORCE.md](CSP_ENFORCE.md) "P63-2c 다시 시도"). 영현이 보호 우회 값을 주면 Claude가 임시 브랜치 미리보기로 시험한다([P63-2b 지시](../plan/briefs/P63-2b.md) §2-3 절차). 조건 5를 바꾸기로 정하면 5~8의 배포 직후 확인으로 대신한다 | — |
| 4 | Claude | `git push origin v3-mcp` → `git push origin v3-mcp:main`(fast-forward만, force 금지) | 약 5~7분 뒤 `curl -sI "https://propedia-prototype-mcp.vercel.app/api/wms?layer=x"`의 `x-propedia-build` = 그 커밋 |
| 5 | Claude | `curl -sI https://propedia-prototype-mcp.vercel.app/ \| grep -i content-security` | `Content-Security-Policy:` 한 줄(Report-Only 아님) |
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
3. 되돌린 뒤 확인: `curl -sI "https://propedia-prototype-mcp.vercel.app/api/wms?layer=x"`의 `x-propedia-build` = 되돌린 커밋, `npm run basemap:check -- <운영>`·`npm run mcp:check-remote -- <운영>` 통과.
4. 저장소까지 되돌릴 때(영현 지시가 있을 때만): `git revert`로 새 커밋 → `v3-mcp` → `main` fast-forward push(force 금지). 고칠 때까지 `main`에 새 push를 하지 않는다.

## 공개 기록(공개할 때 채움)

| 항목 | 값 |
|---|---|
| 공개한 날·시각 | |
| 운영 커밋 | |
| bundleVersion | |
| 공개 직전 운영 배포(되돌릴 대상) | |
| 태그 | |
