# 공개 뒤 첫 확인(P63-2 §4-3 · P64 공개 뒤 점검의 기준)

공개(P63-3) 직후 **1시간 · 1일 · 1주**에 본다. 운영 주소 https://propedia-prototype-mcp.vercel.app.
명령은 모두 이 저장소에서 돌린다(네트워크 사용, verify 밖). 설정을 바꾸지 않는다 — 이상하면 아래 "할 일"대로 하고, 운영을 되돌릴 때는 [RELEASE_REHEARSAL.md](RELEASE_REHEARSAL.md) "되돌리는 방법"(영현이 직접).

| 무엇 | 언제 | 어떻게 | 정상 범위 | 이상할 때 할 일 |
|---|---|---|---|---|
| 배경 지도·WMS·필지 조회 | 1시간 · 1일 · 1주 | `npm run basemap:check -- https://propedia-prototype-mcp.vercel.app` | 모든 줄 "통과"(WMS 3종 200 image/png, 거절 3/3, 필지 status=ok) | WMS·필지가 `incorrect_key`·`domain_not_registered`면 `npm run vworld:diag -- <운영 주소>` → 결론 문장대로(키 서비스 URL은 영현이 브이월드에서). `foreign_blocked`면 vercel.json 함수 지역 icn1 확인. 배경 타일만 실패면 브이월드 공지(점검)부터 |
| 원격 MCP | 1시간 · 1일 · 1주 | `npm run mcp:check-remote -- https://propedia-prototype-mcp.vercel.app` | 모든 줄 통과, count_matching = 로컬, bundleVersion = 배포한 커밋의 묶음(`api/_lib/mcpBundle.js` 머리 `inputs-sha256` 앞 12자리) | bundleVersion이 다르면 배포가 옛 커밋 — Vercel Deployments에서 운영 커밋 확인. 자료 실패 문장이면 `PROPEDIA_DIAG=1`로 `?diag=1`(P42e) |
| CSP 위반 수 | 1시간 · 1일 | 운영 1280·390에서 첫 화면 → 은마 카드 → 계획 보기 → 레이어 탭을 열고 브라우저 콘솔(개발자 도구)의 "Content Security Policy" 줄을 센다. 또는 `npm run capture:prod -- --scene p631`(review:screens가 위반을 모음) | 0건(P63-2 결정 C — zod jitless 뒤) | 위반 글의 지시어(script-src·img-src 등)와 주소를 적어 Claude에게. 막는 CSP로 바꾼 뒤라면 화면이 깨졌는지 먼저 보고, 깨졌으면 [CSP_ENFORCE.md](CSP_ENFORCE.md) "되돌리기" |
| 브이월드 사용량 | 1일 · 1주 | **영현이 직접**: 브이월드(vworld.kr) 로그인 → 오픈API 인증키 관리 → 키별 사용량. Claude는 볼 수 없다 | 하루 요청이 키 한도 안(한도는 키 관리 화면 값). 공개 전 하루 수백~천 건대(P59F 기록) | 한도 가까이면 WMS·필지는 CDN 캐시(`s-maxage=86400`)가 맞게 붙는지 `curl -sI <운영>/api/wms?...`로 보고, 키 종류(개발키·운영키)와 만료일 확인([GATES H-07](gates/H-07.md)) |
| 브이월드 운영키(P63-2d 영현 결정) | 공개 뒤 | **공개 뒤 신청.** 개발키 만료 2027-05-17, **만료 30일 전(2027-04-17) 알림** | — | 영현이 브이월드에서 운영키 신청 → 받으면 Vercel 환경 변수(영현) → 다시 배포 → `basemap:check`(P64-6) |
| 브이월드 키 만료 | 공개 뒤 1주 · **2027-04-17**(만료 30일 전) | **영현이 직접**: 인증키 관리 화면의 만료일. 지금 운영 키(영현 캡처 2026-11-29): **개발키**, 발급 2026-11-17, **만료 2027-05-17**, 연장 신청 0/3, 일일 제한 무제한 표시, 서비스 URL `https://propedia-prototype-mcp.vercel.app` | 만료일까지 30일 넘게 남음 | **2027-04-17까지 연장 신청 또는 운영키 전환**(운영키로 바꾸면 Vercel 환경 변수 → 다시 배포 → `basemap:check`). 만료되면 배경 지도·WMS·필지 조회가 한꺼번에 멈춘다. 운영키 조건은 공식 안내에서 찾지 못함([VWORLD_KEY.md](VWORLD_KEY.md)) |
| 오류 기록 | 1일 · 1주 | **영현이 직접**: Vercel 프로젝트 `propedia-prototype-mcp` → Logs(함수 `api/wms`·`api/parcel-at`·`api/mcp`·`api/connect/*`). 로그에는 사유 한 줄만 있다(키·좌표 없음) | 5xx가 드묾(브이월드 일시 오류의 502 몇 건은 정상) | 같은 사유가 계속되면 그 사유 이름(예: `incorrect_key`, `timeout`)을 Claude에게 |
| 응답 시간 | 1시간 · 1일 | `mcp:check-remote` 표의 시간, `curl -s -o /dev/null -w "%{time_total}\n" https://propedia-prototype-mcp.vercel.app/` 3번 | 첫 화면 문서 1초 안팎, mcp:check-remote 전체 가운데값 약 5초(P53~P54 측정 4.3~5.9초) | 두 배 넘게 느리면 Vercel 상태 페이지·함수 지역(icn1)부터. 첫 화면 JS 크기는 `npm run size:compare`(공개 커밋 기준) |
| 배지·문구 | 1일 | 운영에서 면책 "더 알아보기"·"이 기기에만 저장" 문장이 보이는지, 은마 카드에서 **일괄 승인으로 확인된 자료(공시지가·계획 모형·규제·목적별 규칙 문장)의 '확인 전' 배지는 없고** 확인 전 그대로인 규칙(rules.yaml 규제 비율 등)의 배지는 있는지(기준 화면 [RELEASE_SCREENS.md](RELEASE_SCREENS.md) — P63-2 캡처는 승인 전이라 배지 수가 다르다) | 기준 화면과 같음 | 다르면 캡처를 [docs/review/ISSUES.md](ISSUES.md)에 적는다 |

1주 점검이 끝나면 결과를 P64 보고서에 표로 남긴다(측정한 날·명령·결과).

## 공개 뒤 점검 기록(P63-2d)

공개: 2026-11-30 14:47 KST · 운영 커밋 2c3d730 · 배포 `propedia-prototype-8su47awk1` · bundleVersion e31d2cb79e10. 빌드 확인은 GET(`curl -s -D - -o /dev/null "<운영>/api/wms?layer=x"`) — HEAD는 405라 `x-propedia-build`가 없다.

| 언제 | x-propedia-build | basemap:check | mcp:check-remote | CSP 위반(capture:prod p631, 1280·390) | 첫 화면 문서(초, 3번) |
|---|---|---|---|---|---|
| 직후(약 15:10) | 2c3d730 | 실패 0(타일·WMS 3/3·거절 3/3·필지 ok, icn1) | 실패 0(count_matching 0·183·240·290 = 로컬, land_price verified true = 로컬) | 0건(단계 2 · 0 · 0) | 0.032 · 0.042 · 0.036 |
| 30분(15:20) | 2c3d730 | 실패 0 | 실패 0 | 0건(단계 2 · 0 · 0) | 0.033 · 0.032 · 0.030 |
| 1시간(15:50) | 2c3d730 | 실패 0 | 실패 0 | 0건(단계 2 · 0 · 0) | 0.037 · 0.030 · 0.055 |

되돌리기 조건(RELEASE_RUNBOOK)에 걸린 것 없음 — 되돌리지 않았다. 1일·1주 점검과 브이월드 사용량·Vercel 로그(영현이 직접)는 아직이다(P64).
