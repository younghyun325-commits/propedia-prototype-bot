# 영현 할 일(YOUNGHYUN_TODO)

`npm run list:my-todo`가 만든다(손으로 고치지 않음, 네트워크 없음). 관문(release-gates.yaml·GATES.md)·출처 요청(MEDIA_TODO.md)·모형 기록·공시지가·금지어 예외에서 자동으로 모은다(D235).
보고서의 "영현이 처리할 것"은 이 파일 경로와 바뀐 줄만 적는다. 순서: 미리보기 공개를 막는 것 → 다음 단계 작업을 막는 것 → 공개 뒤 영현이 할 일 → 나머지.

## 공개 뒤 영현이 할 일

공개함: 운영 커밋 2c3d730 · 2026-11-30 14:47 KST(push 14:47:11 · 운영 배포 Ready 14:47 생성, 빌드 약 2분)(docs/review/RELEASE_RUNBOOK.md 공개 기록).

- 옛 Vercel 프로젝트 삭제: **propedia-prototype-front** · **younghyun325-commits-propedia-prototype-front** · **map-origin** — **propedia-prototype-mcp(운영)는 절대 삭제 금지**
- 브이월드 운영키 신청(결정: 공개 뒤 신청, 2026-11-30 — 지금 운영 키는 개발키 · 발급 2026-11-17 · 만료 2027-05-17 · 연장 0/3)
- 일괄 승인 관문 실제 대조(선택): H-57 전문가 검토 · H-60 표본 3단지 · H-61 겹쳐 보기 · H-53 12월 정부 결정 반영
- 결정됨 — H-06 서울시 두 레이어 끈 채로 · 막는 CSP는 공개 뒤 P64-1(이번 공개는 보고 전용) · 옛 주소 두 곳·map-origin 삭제(공개 뒤 영현) · 브이월드 운영키 공개 뒤 신청 · 도곡 모형 ③ 유지 + 문구 강화 · 모바일 누름 칸 44px P64-2

## 미리보기 공개를 막는 것 8건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 1 | H-62 원칙 1 개정 승인(AI 집찾기 비서 — 확인 요청 때만 동의 후 서버 저장) | 미리보기 막음(H-62, 보류 불가) | docs/review/GATES.md H-62 | release-gates.yaml H-62 confirmed | 약 30분 |
| 2 | H-63 새 배포 환경 준비(AI 집찾기 비서 — 새 GitHub 비공개 저장소·새 Vercel 프로젝트·PUBLIC_SITE_URL·브이월드 새 주소·Upstash 키) | 미리보기 막음(H-63) | docs/review/GATES.md H-63 | release-gates.yaml H-63 confirmed | 약 60분 |
| 3 | H-66 경로 API 이용 조건 확인·키 발급(통근 시간, AI 집찾기 비서) | 미리보기 막음(H-66) | docs/review/GATES.md H-66 | release-gates.yaml H-66 confirmed | 약 30분 |
| 4 | H-67 브이월드 공동주택가격 결과 저장 허용 확인(공시가격, AI 집찾기 비서) | 미리보기 막음(H-67) | docs/review/GATES.md H-67 | release-gates.yaml H-67 confirmed | 약 20분 |
| 5 | H-68 리스트업 기대 결과 사람 확인(AI 집찾기 비서 — 프리셋 4개) | 미리보기 막음(H-68) | docs/review/GATES.md H-68 | release-gates.yaml H-68 confirmed | 약 30분 |
| 6 | H-69 리스트 화면 사용 테스트(팀원 5명이 "왜 이 순서인지" 설명할 수 있는지 — 계획서 15-3) | 미리보기 막음(H-69) | docs/review/GATES.md H-69 | release-gates.yaml H-69 confirmed | 약 60분 |
| 7 | H-70 확인 요청 동의 문구 법률 검토(data-src/consent-texts.yaml — 서버 저장·통화 대행·연락처 전달·국외 이전) | 미리보기 막음(H-70) | docs/review/GATES.md H-70 | release-gates.yaml H-70 confirmed | 약 60분(자문 시간 제외) |
| 8 | H-71 공휴일 수동 목록 확인(data-src/holidays-manual.yaml — 특일 정보 API가 키 미등록일 때 쓰는 2026·2027년 공휴일) | 미리보기 막음(H-71) | docs/review/GATES.md H-71 | release-gates.yaml H-71 confirmed | 약 20분 |

## 다음 단계 작업을 막는 것 1건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 9 | 한양7차아파트 재건축 배치도(조합 공개 배치도·조감도) | P61-2 계획 모형 시작 조건(_sources/apgujeong-6-1-hanyang7/site-plan.png) | data-src/manual/massing/_sources/apgujeong-6-1-hanyang7/(git 제외) · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md | Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형 | 약 10분 |

## 공개 뒤 영현이 할 일 3건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 10 | 옛 Vercel 프로젝트 삭제: **propedia-prototype-front** · **younghyun325-commits-propedia-prototype-front** · **map-origin** — **propedia-prototype-mcp(운영)는 절대 삭제 금지** | 공개 뒤(영현 결정 2026-11-30) — 같은 앱이 다른 키로 열려 있는 옛 주소 두 곳과 push마다 실패하는 map-origin 정리 | Vercel → 팀 klowyh → 프로젝트 → Settings → General → Delete Project → 이름 입력 · docs/review/VERCEL_PROJECTS.md "삭제할 프로젝트" | Claude에게 알리면 운영 basemap:check·mcp:check-remote 확인, 옛 주소 판정 코드 제거(P64-3) | 약 10분 |
| 11 | 브이월드 운영키 신청(결정: 공개 뒤 신청, 2026-11-30 — 지금 운영 키는 개발키 · 발급 2026-11-17 · 만료 2027-05-17 · 연장 0/3) | 공개 뒤 — 개발키 만료 30일 전(2027-04-17) 알림, 그때까지 운영키 전환 또는 연장(P64-6) | 브이월드(vworld.kr) 로그인 → 오픈API → 인증키 관리 · docs/review/VWORLD_KEY.md · docs/review/gates/H-07.md · docs/review/POST_RELEASE_CHECK.md | 운영키로 바꾸면 Vercel 환경 변수(영현) → 다시 배포 → `npm run basemap:check -- <운영>` | 약 10분 |
| 12 | 일괄 승인 관문 실제 대조(선택): H-57 전문가 검토 · H-60 표본 3단지 · H-61 겹쳐 보기 · H-53 12월 정부 결정 반영 | 선택(공개 뒤, P64-4) — 2026-11-30 영현 일괄 승인(프로토타입)으로 원문 대조·전문가 검토를 생략함. `npm run check:release`가 "일괄 승인으로 닫힌 관문 n개"를 보여 줌 | 확인표 docs/review/gates/ · data-src/release-gates.yaml(note에 "일괄 승인") | 대조한 관문은 note에서 "일괄 승인"을 빼고 실제 확인 방법으로 | 관문마다 25~60분 |

## 나머지 8건

| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |
|---|---|---|---|---|---|
| 13 | 대청마을 북측 모아타운 구역 도형과 배치도(조합 공개 배치도·조감도) | 계획 모형(동별 3D) 없음 — 지금은 육면체 | data-src/manual/massing/_sources/ilwon-daecheong-north-moatown/(git 제외) · data-src/future/geometry/ilwon-daecheong-north-moatown.geojson · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md | Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형 | 약 30분 |
| 14 | 한양7차 강남구 공고 제2026-2347호 원문 PDF(공식 출처 확인용) — 고시 모음 사이트가 403으로 막음 | 선택(낮은 우선순위, P63-0 §7-3) — 막지 않음. 저장소 값은 영현이 넣은 사본(data-src/raw/gosi/)과 같음(P61-2 4절), 공식 첨부인지만 확인 | 강남구청 누리집 고시·공고(또는 https://jaegebal.com/gnotices/gn-gg-2026-2347) → data-src/manual/massing/_sources/apgujeong-6-1-hanyang7/gn-gg-2026-2347.pdf(git 제외) | Claude에게 "넣었어" → 표지·발행기관 확인 | 약 5분 |
| 15 | H-59 조감도·평면도 출처 주소 모으기(+ Claude가 넣은 확인 전 조감도 확인) | 막지 않음(모은 만큼 화면에 보임) | 확인표 docs/review/gates/H-59.md · docs/review/MEDIA_TODO.md(`npm run list:media-gaps`) · data-src/manual/renderings.yaml | 주소 목록을 Claude에게 → add:rendering·add:floorplan | 건당 약 1~10분 |
| 16 | dogok-gaepo-hanshin 배치도의 계획 단계 확인(사업시행인가 단계 자료인지) | 막지 않음 — 지금은 카드에 "계획 단계를 확인하지 못했어요." | data-src/manual/massing/_sources/dogok-gaepo-hanshin/source.txt(git 제외) · 정비사업 정보몽땅 조합 게시판 | source.txt에 단계를 적고 Claude에게 → 사업시행인가 단계면 plan_stage: approved | 약 5분 |
| 17 | 대표 지번 자료가 일찍 끝나는 23곳 — 대표 지번을 고칠지 정하기 | 막지 않음 — 카드에 "n년까지예요" 한 줄(D217) | docs/review/LAND_PRICE_TODO.md(`npm run list:land-price-gaps`) · data-src/complex-pnu-overrides.yaml | 정한 것을 Claude에게 | 약 20분 |
| 18 | 두 단지 위치 자료: 위치·대표 필지가 없는 2곳(강남블루지움 · 디아크리온강남 아파트) — 비공식 지번(zippoom: 디아크리온강남 자곡동 347-5, 강남블루지움 자곡동 669 또는 447-16)을 공식으로 확인 | 선택(낮은 우선순위, P63-0 §7-1) — 막지 않음. 지금은 검색에서 카드만 열리고 지도 점·걷는 시간·주변 사업은 "위치 확인 전"(D238). 위치가 없는 까닭은 지번이 아니라 건물 자료 부재(P61-2 6절) | 토지이음(eum.go.kr) 도로명 주소 검색(자곡로11길 11 · 밤고개로 219) 또는 정부24 건축물대장 열람 · docs/screens/review/REPORT_P61-2.md 9절 | 확인한 지번을 Claude에게 → complex-pnu-overrides.yaml·build:gangnam·build:points | 약 10분 |
| 19 | H-58 경매 정보 쓰는 방법(지금 기본값: 법원경매정보 링크만) — 제휴·이용 조건 검토는 선택 | 막지 않음(기록만, 계획서 v5.2의 "H-56") | docs/review/GATES.md H-58 · 법원경매정보(courtauction.go.kr) 이용 조건 | 정하지 않으면 링크만 그대로 | 약 15분 |
| 20 | 공시지가 원본 zip 37개 삭제(H-60 확인 뒤) | 막지 않음 — 저장소 밖 원본(git 제외) 정리 | data-src/raw/land-price/ | 없음(다시 받으려면 `npm run fetch:land-price`) | 약 1분 |
