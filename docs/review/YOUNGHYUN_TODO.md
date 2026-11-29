# 영현 할 일(YOUNGHYUN_TODO)

`npm run list:my-todo`가 만든다(손으로 고치지 않음, 네트워크 없음). 관문(release-gates.yaml·GATES.md)·출처 요청(MEDIA_TODO.md)·모형 기록·공시지가·금지어 예외에서 자동으로 모은다(D235).
보고서의 "영현이 처리할 것"은 이 파일 경로와 바뀐 줄만 적는다. 순서: 미리보기 공개를 막는 것 → 다음 단계 작업을 막는 것 → 나머지.

## 공개까지 남은 것

- 관문 7개(미리보기를 막는 영현 확인 칸) — H-07 · H-12 · H-52 · H-53 · H-57 · H-60 · H-61
- 결정 2개 — 막는 CSP 미리보기 시험 방법 · H-06
- 신청 0개

## 미리보기 공개를 막는 것 7건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 1 | H-07 브이월드 인증키의 서비스 URL에 운영 주소 등록 + Vercel 환경 변수 확인 — 2026-11-29 basemap:check WMS 3/3·필지 통과(K1 0건), **닫기만 하면 됨**(영현 확인 칸) · 키 종류(개발키·운영키)·만료일도 함께 확인 | 미리보기 막음(H-07, 보류 불가) | 확인표 docs/review/gates/H-07.md · 브이월드(vworld.kr) 오픈API 인증키 관리 · Vercel 프로젝트 설정 · docs/review/GATES.md H-07 · docs/review/VWORLD_KEY.md | release-gates.yaml H-07 `status: confirmed`·`confirmed_on`·`confirmed_by: "영현"`(Claude에게 "H-07 확인"이라고 알려도 됨) | 30분 |
| 2 | H-12 저장소·배포 연결 결정(vercel.json 반영 포함) 확인 | 미리보기 막음(H-12, 보류 불가) | 확인표 docs/review/gates/H-12-H-53-H-52.md · GitHub·Vercel 프로젝트 설정 · docs/review/GATES.md H-12 | release-gates.yaml H-12 confirmed(Claude에게 "H-12 확인"이라고 알려도 됨) | 30분 |
| 3 | H-52 쉬운 설명 원고 검토(용어 사전·고시 "쉽게 말하면") | 미리보기 막음(H-52) | 확인표 docs/review/gates/H-12-H-53-H-52.md · `npm run review:glossary` → docs/review/GLOSSARY_REVIEW.md · data-src/manual/gosi-plain.yaml | 고친 곳을 Claude에게 → 검토 상태를 검토 끝으로, H-52 confirmed | 60분 |
| 4 | H-53 규제 정보 원문 대조(3건) + 12월 정부 결정 반영 | 미리보기 막음(H-53) | 확인표 docs/review/gates/H-12-H-53-H-52.md · data-src/regulations.yaml · docs/review/GATES.md H-53 | verified·verifiedOn·verifiedBy를 채우고 `npm run build:regulations`(Claude가 대신 고쳐도 됨) | 40분 |
| 5 | H-57 목적별 규칙 순서·"내 조건에서는" 문장·근거 링크 확인 | 미리보기 막음(H-57) | 확인표 docs/review/gates/H-57.md · data/rules/persona-rules.yaml · data/rules/type-lenses.yaml(`npm run check:persona-rules`가 확인 전 문장 목록을 출력) | 확인한 규칙을 verified: true로 → `npm run check:release -- --preview` | 60분 |
| 6 | H-60 공시지가 자료(OA-1180) 이용 조건·받은 기록 확인 | 미리보기 막음(H-60) | 확인표 docs/review/gates/H-60.md · data-src/land-price/SOURCE.json · docs/review/GATES.md H-60 | SOURCE.json verified: true + checked_on → 원본 zip 삭제(아래 줄) | 25분 |
| 7 | H-61 계획 모형(은마·도곡개포한신) 출처 권리·겹쳐 보기·층수 출처·고시 대조·배치도 버전 + 도곡개포한신 구역 도형 확인 | 미리보기 막음(H-61) | 확인표 docs/review/gates/H-61.md · `npm run massing:overlay -- daechi-eunma` · `npm run massing:overlay -- dogok-gaepo-hanshin` → docs/review/massing-overlay/ · docs/review/GATES.md H-61(사업별 줄) | 사업마다 <id>.yaml confirmed: true·checked_on·checked_by: 영현 → `npm run build:massing` (Claude에게 "H-61 확인"이라고 알려도 됨) | 약 35분(겹쳐 보기 20분 포함) |

## 다음 단계 작업을 막는 것 2건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 8 | 한양7차아파트 재건축 배치도(조합 공개 배치도·조감도) | P61-2 계획 모형 시작 조건(_sources/apgujeong-6-1-hanyang7/site-plan.png) | data-src/manual/massing/_sources/apgujeong-6-1-hanyang7/(git 제외) · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md | Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형 | 약 10분 |
| 9 | 결정 필요 막는 CSP 미리보기 시험 방법: 미리보기 배포가 Vercel 로그인 보호로 열리지 않음 — ① 보호 우회 값(Protection Bypass for Automation)을 만들어 알려 주기 ② 미리보기 시험 대신 공개 직후 운영 확인 + 되돌리기 준비로 조건 5 바꾸기 | P63-3 시작 조건 5("미리보기 시험 통과")를 맞추는 방법 — 관문을 다 닫아도 이것이 정해지지 않으면 P63-3을 시작하지 않음 | Vercel → propedia-prototype-mcp → Settings → Deployment Protection · docs/review/CSP_ENFORCE.md "P63-2c 다시 시도" | ① 값을 받으면 Claude가 미리보기에서 시험(배경 3종은 미리보기에 키가 없어 못 봄) ② 정하면 RELEASE_RUNBOOK 조건 5를 바꿈 | 약 5분 |

## 나머지 10건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 10 | 대청마을 북측 모아타운 구역 도형과 배치도(조합 공개 배치도·조감도) | 계획 모형(동별 3D) 없음 — 지금은 육면체 | data-src/manual/massing/_sources/ilwon-daecheong-north-moatown/(git 제외) · data-src/future/geometry/ilwon-daecheong-north-moatown.geojson · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md | Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형 | 약 30분 |
| 11 | 한양7차 강남구 공고 제2026-2347호 원문 PDF(공식 출처 확인용) — 고시 모음 사이트가 403으로 막음 | 선택(낮은 우선순위, P63-0 §7-3) — 막지 않음. 저장소 값은 영현이 넣은 사본(data-src/raw/gosi/)과 같음(P61-2 4절), 공식 첨부인지만 확인 | 강남구청 누리집 고시·공고(또는 https://jaegebal.com/gnotices/gn-gg-2026-2347) → data-src/manual/massing/_sources/apgujeong-6-1-hanyang7/gn-gg-2026-2347.pdf(git 제외) | Claude에게 "넣었어" → 표지·발행기관 확인 | 약 5분 |
| 12 | H-59 조감도·평면도 출처 주소 모으기(+ Claude가 넣은 확인 전 조감도 확인) | 막지 않음(모은 만큼 화면에 보임) | 확인표 docs/review/gates/H-59.md · docs/review/MEDIA_TODO.md(`npm run list:media-gaps`) · data-src/manual/renderings.yaml | 주소 목록을 Claude에게 → add:rendering·add:floorplan | 건당 약 1~10분 |
| 13 | dogok-gaepo-hanshin 배치도의 계획 단계 확인(사업시행인가 단계 자료인지) | 막지 않음 — 지금은 카드에 "계획 단계를 확인하지 못했어요." | data-src/manual/massing/_sources/dogok-gaepo-hanshin/source.txt(git 제외) · 정비사업 정보몽땅 조합 게시판 | source.txt에 단계를 적고 Claude에게 → 사업시행인가 단계면 plan_stage: approved | 약 5분 |
| 14 | 대표 지번 자료가 일찍 끝나는 23곳 — 대표 지번을 고칠지 정하기 | 막지 않음 — 카드에 "n년까지예요" 한 줄(D217) | docs/review/LAND_PRICE_TODO.md(`npm run list:land-price-gaps`) · data-src/complex-pnu-overrides.yaml | 정한 것을 Claude에게 | 약 20분 |
| 15 | 두 단지 위치 자료: 위치·대표 필지가 없는 2곳(강남블루지움 · 디아크리온강남 아파트) — 비공식 지번(zippoom: 디아크리온강남 자곡동 347-5, 강남블루지움 자곡동 669 또는 447-16)을 공식으로 확인 | 선택(낮은 우선순위, P63-0 §7-1) — 막지 않음. 지금은 검색에서 카드만 열리고 지도 점·걷는 시간·주변 사업은 "위치 확인 전"(D238). 위치가 없는 까닭은 지번이 아니라 건물 자료 부재(P61-2 6절) | 토지이음(eum.go.kr) 도로명 주소 검색(자곡로11길 11 · 밤고개로 219) 또는 정부24 건축물대장 열람 · docs/screens/review/REPORT_P61-2.md 9절 | 확인한 지번을 Claude에게 → complex-pnu-overrides.yaml·build:gangnam·build:points | 약 10분 |
| 16 | 결정 필요: H-06 서울시 참고 레이어 2종(도시계획사업 현황 OA-22712 · 의제처리구역 15082965)을 켤지 — 원문 이용 조건 "공공누리 4유형(출처표시·상업적 이용금지·변경금지)", 판단에 필요한 것: 사이트 성격(무료 정보 서비스인지), 광고·유료 기능·B2B 이용 계획 여부, 좌표 변환·강남구만 고르기가 "변경"인지 | 정식 공개 전 필요(미리보기는 waived_preview) — 지금은 레이어 탭에 "이용 조건 확인 중이에요" | 판단 자료 docs/review/H06_KOGL4.md(P63-2) · https://data.seoul.go.kr/dataList/OA-22712/S/1/datasetView.do · 공공데이터포털(data.go.kr)에서 "15082965 의제처리구역" 검색 · docs/review/GATES.md H-06 · src/config/features.ts refLayers | 켜기로 정하면 Claude에게 → FEATURES.refLayers true + 가공 없는 원본으로 다시 만들기(P26 B-3) / 빼기로 정하면 H-06 confirmed "빼고 배포" | 약 20분 |
| 17 | H-58 경매 정보 쓰는 방법(지금 기본값: 법원경매정보 링크만) — 제휴·이용 조건 검토는 선택 | 막지 않음(기록만, 계획서 v5.2의 "H-56") | docs/review/GATES.md H-58 · 법원경매정보(courtauction.go.kr) 이용 조건 | 정하지 않으면 링크만 그대로 | 약 15분 |
| 18 | 공시지가 원본 zip 37개 삭제(H-60 확인 뒤) | 막지 않음 — 저장소 밖 원본(git 제외) 정리 | data-src/raw/land-price/ | 없음(다시 받으려면 `npm run fetch:land-price`) | 약 1분 |
| 19 | 브이월드 운영키 신청 여부 결정(지금 운영 키는 개발키 · 발급 2026-11-17 · 만료 2027-05-17 · 연장 0/3) | 선택(공개를 막지 않음) — 개발키로 공개 서비스를 운영해도 되는지·운영키 조건은 공식 안내에서 찾지 못함(VWORLD_KEY.md). 늦어도 만료 30일 전(2027-04-17) 연장 또는 운영키 전환 | 브이월드(vworld.kr) 로그인 → 오픈API → 인증키 관리 · docs/review/VWORLD_KEY.md · docs/review/gates/H-07.md · docs/review/POST_RELEASE_CHECK.md | 운영키로 바꾸면 Vercel 환경 변수(영현) → 다시 배포 → `npm run basemap:check -- <운영>` | 약 10분 |
