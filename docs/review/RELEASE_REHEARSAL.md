# 공개 리허설(release:rehearse)

> `npm run release:rehearse`가 만든 글이다. 배포·설정 변경은 하지 않았다. 운영 주소 https://propedia-prototype-mcp.vercel.app.

## 1. 배포 관문

- 미리보기: 미리보기에서 막는 관문 7/23 — 막음 H-07 · H-12 · H-52 · H-53 · H-57 · H-60 · H-61
- 운영(정식): 열린 관문 18/23 — 막음 H-01 · H-02 · H-04 · H-05 · H-06 · H-07 · H-09 · H-10 · H-12 · H-14 · H-51 · H-52 · H-53 · H-55 · H-56 · H-57 · H-60 · H-61

## 2. 운영 점검

### basemap:check

| 단계 | 결과 | 내용 | 까닭 |
| --- | --- | --- | --- |
| index.html | 통과 | HTTP 200 · JS 1개 |  |
| JS 타일 주소 틀 | 통과 | JS 162개 확인 · 브이월드 타일 주소 틀 있음 · 빈 키 박힘 없음 |  |
| /api/map-config | 통과 | HTTP 200 · 키 있음(가림…, 36자) |  |
| 타일 z12/1587/3493 | 통과 | HTTP 200 · image/png · 이미지 30921B |  |
| 3D 조건 | 통과 | HTTP 200 · 3D 버튼은 언제나 켜짐, 건물 자료 있는 동 14개 |  |
| WMS 용도지역 | 통과 | HTTP 200 · image/png · 10538B · 통과 · public · region=icn1 |  |
| WMS 지구단위계획구역 | 통과 | HTTP 200 · image/png · 2798B · 통과 · public · region=icn1 |  |
| WMS 지적도 | 통과 | HTTP 200 · image/png · 1784B · 통과 · public · region=icn1 |  |
| WMS 거절 강남 밖 범위 | 통과 | HTTP 400 · bad_bbox |  |
| WMS 거절 허용 안 된 레이어 | 통과 | HTTP 400 · bad_layer |  |
| WMS 거절 큰 크기 | 통과 | HTTP 400 · bad_size |  |
| 필지 조회 | 통과 | HTTP 200 · status=ok · region=icn1 |  |

### mcp:check-remote

| 단계 | 결과 | 내용 | 까닭(실패일 때) |
|---|---|---|---|
| initialize | 통과 | propedia-conditions 0.42.0 · origin https://propedia-prototype-mcp.vercel.app · originSource PUBLIC_ORIGIN · bundleVersion e31d2cb79e10 |  |
| tools/list | 통과 | 도구 5개: build_condition_link, count_matching, get_complex, get_condition_form, send_conditions |  |
| send_conditions(없는 코드) | 통과 | 연결 코드 켜짐 · 보낼 수 있는 조건이 하나도 없어요. 버린 항목을 확인해 주세요. |  |
| get_condition_form | 통과 | 항목 24개 · 안내 7줄 |  |
| build_condition_link(시나리오 1) | 통과 | 채움 1개 · 버림 0개 · 링크 앞부분 https://propedia-prototype-mcp.vercel.app |  |
| build_condition_link(목적 원정 투자자) | 통과 | 링크에 purpose=remote_investor 있음 |  |
| count_matching(강남구 전체) = 로컬 | 통과 | 배포 초록 0 · 노랑 183 · 빨강 240 · 회색 290 / 로컬 초록 0 · 노랑 183 · 빨강 240 · 회색 290 |  |
| get_complex(은마) | 통과 | 은마 · 대치동 · 준공 1979 · facts_for_ai 있음 |  |
| count_matching(오피스텔 칩) = 로컬 | 통과 | 배포 빨강 아님 163 · 빨강 768 / 로컬 빨강 아님 163 · 빨강 768 / 오피스텔만 판정 218곳(오피스텔 218곳) |  |
| get_complex(은마, 목적 원정 투자자) | 통과 | 배포 첫 규칙 reg_land_permit / 로컬 reg_land_permit |  |
| get_complex(은마, 원정 투자자, 답 집 1채) | 통과 | tax_acquisition_count variant_applied true |  |
| get_complex(은마) media | 통과 | nearby_renderings 배포 1 / 로컬 1 · floorplans 0 |  |
| get_complex(은마) land_price | 통과 | 배포 available true · 1990~2026 · verified false / 로컬 available true · 값 칸 없음 |  |
| /api/connect/status | 통과 | 연결 코드 켜짐(저장소 연결됨) |  |

## 3. 첫 화면(size:compare)

- 기준선: 커밋 2f35cdd(D262)
- 첫 화면 JS 내용 비교(해시 정규화): 내용 같음
- gzip 기준 113.66KB → 새 113.66KB (+0바이트)
- 판정: 통과(내용이 같으면 크기 차이는 해시 글자 압축 차이)

## 4. 공개 문구·보안 요약

- [docs/review/PUBLIC_TEXT_P63.md](PUBLIC_TEXT_P63.md): 공개 문구·보안·저장소 점검(P63-0 §4·§4-1)
- [docs/review/EXTERNAL_REQUESTS.md](EXTERNAL_REQUESTS.md): 운영 응답 헤더와 바깥 요청(P63-0 §4-1)

## 5. 운영 커밋·묶음·테스트

- 운영 커밋(x-propedia-build): 716b925
- bundleVersion: e31d2cb79e10
- 테스트: 3902개 통과 · 1개 건너뜀(verify 출력)

## 6. verify 단계별 시간

- 기기 부하: 시작 전 10초 동안 CPU 12.8코어·초(평균 1.28코어, 전체의 8.0%) · 논리 코어 16개 · node 프로세스 3개(이 verify 포함, 그중 vite 0개) · 부하 있음

| 단계 | 시간(초) | 결과 |
|---|---:|---|
| build:mcp --check | 0.7 | 통과 |
| check:eol | 1.9 | 통과 |
| lint | 4.4 | 통과 |
| test | 136.1 | 통과 |
| build | 33.6 | 통과 |
| check:dist --strict | 2.2 | 통과 |
| check:secrets | 2.2 | 통과 |
| review:expected --check | 7.0 | 통과 |
| future:check | 0.9 | 통과 |
| check:persona-rules | 0.9 | 통과 |
| check:media | 0.9 | 통과 |
| check:land-price | 0.9 | 통과 |
| check:massing | 1.6 | 통과 |
| 합계 | 193.3 | |

## 되돌리는 방법(실행하지 않음)

1. 지금 운영 커밋 716b925. 되돌릴 커밋은 바로 앞 운영 커밋(아래 "이전 운영 커밋") — `git log --oneline origin/main`으로 확인.
2. **영현이 직접**: Vercel 프로젝트 `propedia-prototype-mcp` → Deployments → 이전 운영 커밋의 배포 → "Promote to Production"(또는 "Instant Rollback"). 저장소는 고치지 않아도 된다.
3. 확인: `curl -sI https://propedia-prototype-mcp.vercel.app/api/wms?layer=x`의 `x-propedia-build`가 그 커밋인지, `npm run mcp:check-remote -- https://propedia-prototype-mcp.vercel.app`·`npm run basemap:check -- https://propedia-prototype-mcp.vercel.app` 통과, bundleVersion이 그 커밋의 묶음(`git show <커밋>:api/_lib/mcpBundle.js`의 `inputs-sha256` 앞 12자리)과 같은지.
4. 저장소까지 되돌릴 때(영현 지시가 있을 때만): 되돌릴 커밋을 `git revert`로 새 커밋을 만들어 `v3-mcp` → `main` fast-forward push(force push 금지).
5. 되돌린 뒤에는 같은 커밋이 다시 운영으로 가지 않게, 고친 커밋을 push하기 전까지 `main`에 새 push를 하지 않는다(push마다 운영 배포).

**P63-2 §4-2 점검(문서·기록으로만 — 운영·Vercel 설정은 건드리지 않음)**: Vercel CLI·로그인이 없어 미리보기 배포를 승격해 보는 시험은 하지 않았다. 대신 GitHub 커밋 상태 기록(`gh api repos/<저장소>/commits/<커밋>/statuses`)으로
"되돌릴 배포가 실제로 있는지"를 확인했다 — 이전 운영 커밋에 `Vercel – propedia-prototype-mcp` 상태 success와 그 배포 화면 주소가 있으면 2의 Promote 대상이 있다는 뜻이다.

이전 운영 커밋: 2f35cdd

**P63-2c §2-1 Vercel CLI 확인(읽기만 — `vercel ls -m githubCommitSha=…`·`vercel inspect`)**

- 지금 운영 배포: https://propedia-prototype-6lfjhrc8c-klowyh.vercel.app (716b925)
- 되돌릴 대상(이전 운영 커밋의 Production 배포, 상태 Ready): https://propedia-prototype-h1zvo0euv-klowyh.vercel.app
- Vercel 화면: `propedia-prototype-mcp` → Deployments → 위 주소의 배포 → ⋯ → "Promote to Production"(Instant Rollback). **영현이 직접.**
- CLI로 할 경우(영현이 직접 — Claude는 이 명령을 돌리지 않는다): `npx vercel rollback https://propedia-prototype-h1zvo0euv-klowyh.vercel.app`
- 되돌린 뒤 확인: 위 3의 명령 그대로(`x-propedia-build`가 이전 운영 커밋인지 · mcp:check-remote · basemap:check).
