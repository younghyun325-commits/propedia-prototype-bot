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
| JS 타일 주소 틀 | 통과 | JS 160개 확인 · 브이월드 타일 주소 틀 있음 · 빈 키 박힘 없음 |  |
| /api/map-config | 통과 | HTTP 200 · 키 있음(가림…, 36자) |  |
| 타일 z12/1587/3493 | 통과 | HTTP 200 · image/png · 이미지 30921B |  |
| 3D 조건 | 통과 | HTTP 200 · 건물 목록 파일 있음 · 동 14개 → 그 동에서 3D 버튼이 켜져요(기기에 WebGL2가 있을 때) |  |
| WMS 용도지역 | 실패 | HTTP 502 · application/json; charset=utf-8 · 34B · 도메인 미등록 · no-store · region=icn1 upstream-status=200 upstream-hint=incorrect_key | 운영 주소가 키의 서비스 URL에 없어요(브이월드 인증키 관리에서 추가) |
| WMS 지구단위계획구역 | 실패 | HTTP 502 · application/json; charset=utf-8 · 34B · 도메인 미등록 · no-store · region=icn1 upstream-status=200 upstream-hint=incorrect_key | 운영 주소가 키의 서비스 URL에 없어요(브이월드 인증키 관리에서 추가) |
| WMS 지적도 | 실패 | HTTP 502 · application/json; charset=utf-8 · 34B · 도메인 미등록 · no-store · region=icn1 upstream-status=200 upstream-hint=incorrect_key | 운영 주소가 키의 서비스 URL에 없어요(브이월드 인증키 관리에서 추가) |
| WMS 거절 강남 밖 범위 | 통과 | HTTP 400 · bad_bbox |  |
| WMS 거절 허용 안 된 레이어 | 통과 | HTTP 400 · bad_layer |  |
| WMS 거절 큰 크기 | 통과 | HTTP 400 · bad_size |  |

### mcp:check-remote

| 단계 | 결과 | 내용 | 까닭(실패일 때) |
|---|---|---|---|
| initialize | 통과 | propedia-conditions 0.42.0 · origin https://propedia-prototype-mcp.vercel.app · originSource PUBLIC_ORIGIN · bundleVersion a25cafda9e0d |  |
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

- 첫 화면 JS 내용 비교(해시 정규화): 내용 같음
- gzip 기준 112.98KB → 새 112.97KB (-10바이트)
- 판정: 통과(내용이 같으면 크기 차이는 해시 글자 압축 차이)

## 4. 공개 문구·보안 요약

- [docs/review/PUBLIC_TEXT_P63.md](PUBLIC_TEXT_P63.md): 공개 문구·보안·저장소 점검(P63-0 §4·§4-1)
- [docs/review/EXTERNAL_REQUESTS.md](EXTERNAL_REQUESTS.md): 운영 응답 헤더와 바깥 요청(P63-0 §4-1)

## 5. 운영 커밋·묶음·테스트

- 운영 커밋(x-propedia-build): 825bb24
- bundleVersion: a25cafda9e0d
- 테스트: 3798개 통과 · 1개 건너뜀(verify 출력)

## 6. verify 단계별 시간

- 기기 부하: 시작 전 10초 동안 CPU 11.3코어·초(평균 1.13코어, 전체의 7.1%) · 논리 코어 16개 · node 프로세스 3개(이 verify 포함, 그중 vite 0개) · 부하 있음

| 단계 | 시간(초) | 결과 |
|---|---:|---|
| build:mcp --check | 0.6 | 통과 |
| check:eol | 1.5 | 통과 |
| lint | 2.6 | 통과 |
| test | 138.2 | 통과 |
| build | 32.7 | 통과 |
| check:dist --strict | 2.0 | 통과 |
| check:secrets | 2.2 | 통과 |
| review:expected --check | 7.0 | 통과 |
| future:check | 0.9 | 통과 |
| check:persona-rules | 0.9 | 통과 |
| check:media | 0.9 | 통과 |
| check:land-price | 0.9 | 통과 |
| check:massing | 1.6 | 통과 |
| 합계 | 192.0 | |

## 되돌리는 방법(실행하지 않음)

1. 지금 운영 커밋 825bb24. 되돌릴 커밋은 바로 앞 운영 커밋(아래 "이전 운영 커밋") — `git log --oneline origin/main`으로 확인.
2. **영현이 직접**: Vercel 프로젝트 `propedia-prototype-mcp` → Deployments → 이전 운영 커밋의 배포 → "Promote to Production"(또는 "Instant Rollback"). 저장소는 고치지 않아도 된다.
3. 확인: `curl -sI https://propedia-prototype-mcp.vercel.app/api/wms?layer=x`의 `x-propedia-build`가 그 커밋인지, `npm run mcp:check-remote -- https://propedia-prototype-mcp.vercel.app` 통과.
4. 저장소까지 되돌릴 때(영현 지시가 있을 때만): 되돌릴 커밋을 `git revert`로 새 커밋을 만들어 `v3-mcp` → `main` fast-forward push(force push 금지).

이전 운영 커밋: 9488be6
