# 영현 할 일(YOUNGHYUN_TODO)

`npm run list:my-todo`가 만든다(손으로 고치지 않음, 네트워크 없음). 관문(release-gates.yaml·GATES.md)·출처 요청(MEDIA_TODO.md)·모형 기록·공시지가·금지어 예외에서 자동으로 모은다(D235).
보고서의 "영현이 처리할 것"은 이 파일 경로와 바뀐 줄만 적는다. 순서: 미리보기 공개를 막는 것 → 다음 단계 작업을 막는 것 → 나머지.

## 미리보기 공개를 막는 것 7건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 1 | H-07 브이월드 인증키의 서비스 URL에 운영 주소 등록 + Vercel 환경 변수 확인 | 미리보기 막음(H-07, 보류 불가) | 브이월드(vworld.kr) 오픈API 인증키 관리 · Vercel 프로젝트 설정 · docs/review/GATES.md H-07 | `npm run vworld:diag -- https://propedia-prototype-mcp.vercel.app` 결과를 Claude에게 → release-gates.yaml H-07 confirmed | 30분 |
| 2 | H-12 저장소·배포 연결 결정(vercel.json 반영 포함) 확인 | 미리보기 막음(H-12, 보류 불가) | GitHub·Vercel 프로젝트 설정 · docs/review/GATES.md H-12 | release-gates.yaml H-12 confirmed(Claude에게 "H-12 확인"이라고 알려도 됨) | 30분 |
| 3 | H-52 쉬운 설명 원고 검토(용어 사전·고시 "쉽게 말하면") | 미리보기 막음(H-52) | `npm run review:glossary` → docs/review/GLOSSARY_REVIEW.md · data-src/manual/gosi-plain.yaml | 고친 곳을 Claude에게 → 검토 상태를 검토 끝으로, H-52 confirmed | 60분 |
| 4 | H-53 규제 정보 원문 대조(3건) + 12월 정부 결정 반영 | 미리보기 막음(H-53) | data-src/regulations.yaml · docs/review/GATES.md H-53 | verified·verifiedOn·verifiedBy를 채우고 `npm run build:regulations`(Claude가 대신 고쳐도 됨) | 40분 |
| 5 | H-57 목적별 규칙 순서·"내 조건에서는" 문장·근거 링크 확인 | 미리보기 막음(H-57) | data/rules/persona-rules.yaml · data/rules/type-lenses.yaml(`npm run check:persona-rules`가 확인 전 문장 목록을 출력) | 확인한 규칙을 verified: true로 → `npm run check:release -- --preview` | 60분 |
| 6 | H-60 공시지가 자료(OA-1180) 이용 조건·받은 기록 확인 | 미리보기 막음(H-60) | data-src/land-price/SOURCE.json · docs/review/GATES.md H-60 | SOURCE.json verified: true + checked_on → 원본 zip 삭제(아래 줄) | 25분 |
| 7 | H-61 계획 모형(은마) 출처 권리·겹쳐 보기·층수 출처·고시 대조·배치도 버전 확인 | 미리보기 막음(H-61) | `npm run massing:overlay -- daechi-eunma` → docs/review/massing-overlay/daechi-eunma.html · docs/review/GATES.md H-61 | daechi-eunma.yaml confirmed: true·checked_on·checked_by: 영현 → `npm run build:massing` (Claude에게 "H-61 확인"이라고 알려도 됨) | 약 35분(겹쳐 보기 20분 포함) |

## 다음 단계 작업을 막는 것 2건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 8 | 한양7차아파트 재건축 배치도(조합 공개 배치도·조감도) | P61-2 계획 모형 시작 조건(_sources/apgujeong-6-1-hanyang7/site-plan.png) | data-src/manual/massing/_sources/apgujeong-6-1-hanyang7/(git 제외) · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md | Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형 | 약 10분 |
| 9 | 도곡개포한신 재건축 구역 도형과 배치도(조합 공개 배치도·조감도) | P61-2 계획 모형 시작 조건(_sources/dogok-gaepo-hanshin/site-plan.png + 구역 도형) | data-src/manual/massing/_sources/dogok-gaepo-hanshin/(git 제외) · data-src/future/geometry/dogok-gaepo-hanshin.geojson · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md | Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형 | 약 30분 |

## 나머지 8건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 10 | 대청마을 북측 모아타운 구역 도형과 배치도(조합 공개 배치도·조감도) | 계획 모형(동별 3D) 없음 — 지금은 육면체 | data-src/manual/massing/_sources/ilwon-daecheong-north-moatown/(git 제외) · data-src/future/geometry/ilwon-daecheong-north-moatown.geojson · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md | Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형 | 약 30분 |
| 11 | H-59 조감도·평면도 출처 주소 모으기(+ Claude가 넣은 확인 전 조감도 확인) | 막지 않음(모은 만큼 화면에 보임) | docs/review/MEDIA_TODO.md(`npm run list:media-gaps`) · data-src/manual/renderings.yaml | 주소 목록을 Claude에게 → add:rendering·add:floorplan | 건당 약 1~10분 |
| 12 | daechi-eunma 고해상도 배치도(동 번호 29동 읽기용, 선택) | 막지 않음 — 지금은 "동 번호 확인 전"으로 보임 | data-src/manual/massing/_sources/daechi-eunma/(git 제외) | Claude에게 → 동마다 label | 약 10분 |
| 13 | 서울특별시고시 제2025-655호 원문 주소 | 막지 않음 — 카드·MCP 출처가 링크 없이 제목만 | data-src/manual/massing/daechi-eunma.yaml sources(notice_table) · data-src/manual/gosi-inbox.yaml url | 주소를 Claude에게 → url 채우고 build:massing | 약 5분 |
| 14 | 대표 지번 자료가 일찍 끝나는 23곳 — 대표 지번을 고칠지 정하기 | 막지 않음 — 카드에 "n년까지예요" 한 줄(D217) | docs/review/LAND_PRICE_TODO.md(`npm run list:land-price-gaps`) · data-src/complex-pnu-overrides.yaml | 정한 것을 Claude에게 | 약 20분 |
| 15 | 두 단지 위치 자료: 위치·대표 필지가 없는 2곳(강남블루지움 · 디아크리온강남 아파트) — 대표 지번(PNU) 또는 새 GIS건물통합정보 파일 | 막지 않음 — 지금은 검색에서 카드만 열리고 지도 점·걷는 시간·주변 사업은 "위치 확인 전"(D238) | data-src/complex-pnu-overrides.yaml(디아크리온강남 자곡동 지번) · 새 GIS건물통합정보 AL 파일(강남블루지움) · docs/review/LAND_PRICE_TODO.md | 정한 PNU·파일을 Claude에게 → build:gangnam·build:points | 약 10분 |
| 16 | H-58 경매 정보 쓰는 방법(지금 기본값: 법원경매정보 링크만) — 제휴·이용 조건 검토는 선택 | 막지 않음(기록만, 계획서 v5.2의 "H-56") | docs/review/GATES.md H-58 · 법원경매정보(courtauction.go.kr) 이용 조건 | 정하지 않으면 링크만 그대로 | 약 15분 |
| 17 | 공시지가 원본 zip 37개 삭제(H-60 확인 뒤) | 막지 않음 — 저장소 밖 원본(git 제외) 정리 | data-src/raw/land-price/ | 없음(다시 받으려면 `npm run fetch:land-price`) | 약 1분 |
