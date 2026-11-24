# P45 고시 쉬운 설명·원문 쪽 이미지 — 고치기 전 조사 (2026-11-24, bbfdb6a)

읽기만 했다. 원본 두 저장소(`../propedia-pretotype-main` 8ae7582, `../propedia-prototype-main(revised)` bfec84f)는 작업 앞뒤 `git status --porcelain`이 비어 있었다.

## 0. 화면 검사 실패 세기(A-1)

- `review:screens`(scripts/review/screens.ts)는 절마다 보고서 결과가 실패면 이미 `process.exitCode = 1`과 오류 한 줄을 냈다. 그러나 **끝 요약은 "시간 제한·오류로 실패한 화면 n개/없음"(단계 예외)만** 출력해,
  보고서 안 실패가 있어도 마지막 줄이 "없음"이었다. P43 보고의 "실패 0"은 이 줄을 읽은 것이다.
- 보고서별 결과 칸과 실패 문구:

| 보고서 | 실패를 적는 칸 | 통과 값 | 실패 문구 예 |
|---|---|---|---|
| LAYOUT.md | 넘침 · 넘는 요소 | 아니오 · - | 예, `button · … · 34/902` |
| LAYOUT_P28.md | 넘침 · 넘는 요소 · 두 줄 탭 | 아니오 · - | 예 |
| TABS_P28_2.md | 문제 | - | 두 줄 탭 · 넘침 또는 여유 부족 · 흐린 가장자리 보임 · 가려진 탭 · 누르는 높이 36px 미만 · 끝까지 스크롤해도 마지막 탭이 가려짐 · 넘침 없는데 흐린 가장자리 |
| TERM_P29.md | 결과 | 화면 안 | **설명 창을 열지 못함** · 창이 화면 밖 |
| REG_P30.md | 문제 | - | 칩 n개 · 높이(두 줄?) · 겹침 · 문서 가로 넘침 · 가려진 칩인데 가장자리 없음 · 인스펙터 규제 화면이 열리지 않음 |
| STACK_P31.md | 문제 | 없음 | 배경 지도 버튼 없음 · … 겹침 · 3D 버튼 없음 · 보기 시점 버튼 없음 · 조건 칩 바 없음 |
| MAP_P33.md · AGE_P34.md · VIEW3D_P35.md · VIEW_P37.md | 가로 넘침 · 문제 | 없음 | 가로 넘침(…) · 없음: … |
| DASH_P38.md · DONG_P39.md | 가로 넘침 · 겹침 | 없음 | (DONG '동 배지 겹침'은 보고, 실패 아님) |
| TEXT_BUDGET_P38.md | (요약) | — | 글자 예산 넘음(절이 수로 넘김) |
| COND_P40 · AIFILL_P41 · CONNECT_P42 · INFER_P42D · INTEREST_P43 · AREA_P44 | 가로 넘침 · 문제 | 없음 · - | 글자 예산 n자 > m자 · 넘침 |

- 커밋된 보고서 이력(`git log -p -- docs/review/`)을 같은 글 검사(scripts/review/failMarkers.ts `scanReport`)로 다시 읽은 결과:

| 커밋 | 보고서 | 실패 | 그때 보고 |
|---|---|---:|---|
| 415b700 (P43c) | TERM_P29.md | 2 (S13 1440·1280 "설명 창을 열지 못함") | **"실패 0" — 틀림**(P44에서 발견, P44R에서 고침) |
| cc2d98b (P28.2) | LAYOUT_P28.md | 1 (S08 900·1.25·wide) | "남은 1건" — 사실대로 |
| e87f779 (P28.1b) | LAYOUT_P28.md | 3 | P28.2에서 사실대로 |

  P44(7aa1aa4)는 TERM_P29.md를 커밋하지 않았지만 보고에 S13 2건 실패를 적었다. 틀린 "실패 0"은 P43 한 건이다. (`TABS_P28_2_before.md`는 고치기 전 기록이라 실패 9건이 의도된 내용 — 이번 실행이 쓰는 보고서가 아님.)

## 1. 고시가 보이는 자리(대시보드)

| 자리 | 목록/상세 | 지금 보이는 글 | 글자 예산 영역 |
|---|---|---|---|
| 왼쪽 '사업·고시' 탭 → [고시] 목록(DashProjectsTab `NoticeRows`, feed.json + 등록함 피드) | 목록 줄 | 제목(규제 연결 D6·D7·D8은 regulationText 이름) · 날짜 · 숫자 메모 | left-panel 250 |
| 고시 줄 → D1·D9 | 상세 | `sel=project:1·2` → 사업 카드(DashProjectBody: 머리 · '미래 모습' · StatTile 3 · 접힌 섹션 5, "현재 단계 근거"는 접힌 '개요' 안) | inspector 160 |
| 고시 줄 → D5·D10 | 상세 | `sel=regulation:D5·D10` → RegulationView(기간 막대 · 종류·번호·범위 · 요약 · 출처 줄) | inspector 160 |
| 고시 줄 → D6·D7·D8 / 상단 규제 칩 | 상세 | RegulationInfoView(regulations.yaml 문구) | inspector 160 |
| 고시 줄 → D2·D3·D4·DI 3건 | (없음) | `sel`이 null이라 누를 수 없다 — 쉬운 설명을 보일 상세 자리가 없었다 | — |
| 근거 창(EvidenceModal, 출처 줄 `D1 · 4쪽 · 날짜`를 누름) | 상세 | 왼쪽 쪽 이미지 자리("원문 이미지는 이 앱에 없음") · 오른쪽 짧은 제목·문서·번호·발행일·쪽·근거 문장·이전/다음 | (예산 영역 없음) |
| 필지 패널 고시 층(ParcelView) | 목록 | 항목 제목 · 효력 · 출처 줄(규제 연결 항목은 regulationText) | inspector |
| 흐름 카드 ① 계획된 사업(ActionCard) | 목록 줄 | 사업 이름 · 거리 | interest-flow |
| 사업 카드 핵심 숫자(FutureCard CoreStats, P37) | 상세 | 숫자 + "원문 n쪽"(주소가 있으면 새 창, 지금 모든 사업 url null이라 글만) | inspector |

## 2. 근거 창 동작

- 그림은 `EvidenceItem.page_image` 하나로만 정한다. 지도 스냅샷이 P13에서 모두 null이라 늘 "원문 이미지는 이 앱에 없음".
- 쪽 넘기기 "i / n"은 **문서의 쪽이 아니라 그 인스펙터의 근거 목록(EvidenceItem[]) 순서**다(출처 줄이 목록에 없으면 한 칸짜리).
- 이미지 오류(onError)도 같은 문구. 확대·이동은 이미지가 있을 때만 의미가 있다.
- `docs_url`(원본 docs.html)은 자료에서 null이지만 목록에 없는 출처 줄 하나로 열 때(`single`)는 `/docs.html?…`를 만든다(이 앱에 없는 주소 — 이번 범위 밖, 그대로 둠).

## 3. 원본 쪽 이미지

- 위치: `../propedia-pretotype-main/public/pages/<D1~D10>/p###.jpg`(원본 pipeline/common.py `f"/pages/{doc_id}/p{pdf_page:03d}.jpg"`), JPEG 1200×1607, git에 들어 있음(작업 트리 변경 없음).
- 문서별 원본: D1 21쪽 2.74MB · D2 45 · 8.25MB · D3 16 · 2.46MB · D4 12 · 2.29MB · D5 9 · 1.20MB · D6 4 · 0.65MB · D7 2 · 0.20MB · D8 5 · 0.92MB · D9 16 · 1.97MB · D10 3 · 0.24MB(합계 133쪽 20.9MB). DI 3건은 원본에 없음.
- 이 앱이 가리키는 쪽(gosi.json 항목·사업 사실·기한·이력·검수 대기 + public/data/map 스냅샷 안 {doc_id, pdf_page} + 등록함 피드·미래 사업 파일):

| 문서 | 종류 | 가리키는 쪽 | D106 | 복사 예상 |
|---|---|---|---|---:|
| D1 | gongram | 1·2·4·5·7·15·18 | 넣음 | 7쪽 860,586B |
| D2 | plan | 12·14·31·115·116·118·119·122·123·133·137·140 | 뺌 | — |
| D3 | plan | 243·263·265·275 | 뺌 | — |
| D4 | plan | 73·77·177·178 | 뺌 | — |
| D5 | designation | 1·4 | 넣음 | 2쪽 255,433B |
| D6 | designation | 1 | 넣음 | 1쪽 138,889B |
| D7 | designation | 1·2 | 넣음 | 2쪽 195,819B |
| D8 | press | 1·5 | 뺌 | — |
| D9 | gongram | 1·2·3·6·8·9·10·12 | 넣음 | 8쪽 1,068,446B |
| D10 | restriction | 1·3 | 넣음 | 2쪽 204,629B |
| DI 3건 | decision | (가리키는 쪽 없음 — 사업 숫자 쪽은 future 파일 `source: s1` 꼴이라 doc_id 없음) | 넣음 | 원본 없음 |

  합계 22쪽 2,723,802B(12MB 멈춤 조건 아래, 파일 하나 최대 174,847B로 1MB 아래). P13 "page_image 142개 null"은 같은 (문서, 쪽)이 여러 응답에 겹쳐 나온 수다.

## 4. P22 쉬운 설명 원고

- `../propedia-prototype-main(revised)`·`../propedia-pretotype-main` 모두 `data/easy/notices.yaml`·`zones.yaml` 또는 비슷한 원고 파일이 **없음**(git·작업 트리 검색: easy·plain·notices.yaml·zones.yaml). 가져다 쓸 문장 없음.

## 5. 등록함 고시(DI 3건) PDF → 쪽 이미지에 필요한 것

- PDF는 `data-src/raw/gosi/`(git 제외)에 seoul-2025-655·gn-2026-80·seoul-2026-169(+ D1·D9 원본 gn-2026-2347·gn-2026-1034)가 있다.
- 설치된 것: `pdfjs-dist`(글자 뽑기용, P36), `sharp`(PDF를 읽지 못함 — 미리 빌드된 libvips에 PDF 읽기 없음). `pdftoppm`·`mutool`·`magick`·`gs` 명령은 없음.
- pdfjs-dist로 쪽을 그리려면 Node용 캔버스(예: `@napi-rs/canvas`) **새 패키지가 필요**하다. 이번에는 만들지 않는다(F, 새 패키지 금지).

## 6. 고정 고지 문구

- `src/components/Disclaimer.tsx` "공공데이터와 … 투자·법률 판단의 근거가 아니며 …" — 분석 흐름 화면 바닥·요약 패널·S13 지도 아래(대시보드도 같은 S13MapPage라 **화면 맨 아래 바닥 줄**)·/sources에 있다.
- 인스펙터·근거 창(포털) 안, 곧 상자 자리에서는 보이지 않는다 → "쉽게 말하면" 상자 아래에 한 줄(lib/gosiPlainCopy.ts `GOSI_PLAIN_CAUTION`)을 둔다(D-2).
  바닥 줄과 뜻이 겹치므로 영현 판단으로 뺄 수 있다(보고서 애매한 점).
- 규제 화면은 `REGULATION_CAUTION`("규제는 바뀔 수 있어요 …")이 따로 있다.
