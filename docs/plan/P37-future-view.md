# P37 미래 건물 3D · 보기 시점 · 사업 카드 · 조감도 카드

수정 계획 v3.1의 P37(기준 절은 [V3_1-future-excerpt.md](V3_1-future-excerpt.md) 5-8·5-9). P36에서 만든 미래 자료(`future-projects.json`·`future-buildings.geojson`)를 처음 화면에 올린다.
결정 D39~D46(docs/review/DECISIONS.md, 모두 잠정). 새 관문 없음 — H-55(조감도 권리)·H-56(미래 건물 검토)의 미리보기 조건을 화면에서 지킨다(이미지 0개, 검토 전이면 "검토 전 자료 포함" 배지).
**지금 실제 자료는 그릴 사업 0건 · 자료 대기 2건**(한양7차·대청마을 모아타운, 최고 층수가 기록에 없음)이라 배포·미리보기 화면에는 보기 시점 버튼이 없다(D42). 화면은 가상 예시 모드(5절)로 찍고 검사한다.

## 1. 레이어

| 레이어 | 대상 | 보이는 때 | 모양 |
|---|---|---|---|
| `future-fill` | A 구역 덩어리·B 동 덩어리 | 3D + 계획 보기 | `fill-extrusion`, `FUTURE_STYLE.fill`(= `building3d.futureA` 하늘색), 투명도 0.45, 높이 = 빌드 결과 `height_m`, 바닥 0 |
| `future-outline` | A 구역 경계·B 동 바닥 | 계획 보기(2D·3D) | 점선(`line-dasharray` = `LINE_DASH.dashed`), `FUTURE_STYLE.line`(= `futurePlan.line`, 진한 하늘색), 2px |
| `future-label` | 사업마다 하나 | 계획 보기(2D·3D) | **HTML 마커**(P28 — 지도 라벨은 MapLibre 글자 레이어가 아님). A "계획 최고 n층", B "계획 n층"(최고 동 층수) + 검토 전이면 " · 검토 전". 누르면 사업 카드 |
| `bld-demolish` | 사람이 확인한 `demolish` id | 3D + 계획 보기(철거 id가 있을 때) | `fill-extrusion`, `building3d.demolish` 색, 투명도 0.25, 높이 = 지금 건물 h |

- 소스 `future`(`promoteId: 'fid'` — A = 사업 id, B = 사업 id/동 id, 숫자만 있는 id 없음). `bld-demolish`는 지금 건물 소스 `bld`를 같이 쓴다.
- 순서: 지금 건물(`bld-*`) → 철거 표시 → 미래 덩어리(`future-fill`, `focus-dong-line` 아래) → 선(동 경계·통학구역·노선·미래 점선 — `future-outline`은 단지 핀 `app-cx-cluster` 아래) → 라벨 → HTML 핀. 지금 건물 레이어는 `future-fill`이 먼저 들어가 있으면 그 아래(three/ids.ts `BLD_BEFORE`).
- 색·투명도 숫자는 src/config/mapStyles.ts `FUTURE_STYLE`과 colors.ts만(future 폴더에 hex 없음, tests/p37-future-layers). 범례 견본도 같은 상수(tests/p37-legend).
- 높이는 빌드 결과를 그대로(화면에서 층수 × 층고를 다시 계산하지 않음). `height_basis: floors_x_rule`이면 카드 숫자 표에 "높이 약 n m(층수 × 층고 3m, 확인 전)" + 규칙 배지(`future.floor_height_m`, 값은 빌드 결과 `floor_height_rule`에서 읽음).
- `rights_hold: true`(공공누리 4유형 + H-06 확인 전) 사업은 불러온 뒤 걸러 그리지 않는다(목록·카드·1km에도 없음).
- 클릭: 핀·도형이 먼저(지금 규칙), 그다음 미래 덩어리·점선(둘레 6px), 그다음 3D 지금 건물. 지금 지도 사업과 같은 곳이면 그 사업 카드 + '미래 모습' 섹션 펼침(D45).

## 2. 보기 시점 [지금 | 계획대로 지어지면]

- 지도 오른쪽 위 [2D | 3D] 옆(같은 줄 `view-row`). 두 칸 버튼, `aria-pressed`, ←/→·Home·End, 고른 칸만 Tab 순서. 그릴 사업 0건이면 숨김(D42).
- 지금 = 미래 레이어·라벨·철거 표시 모두 숨김. 계획 2D = 점선·라벨만. 계획 3D = 덩어리·점선·라벨 + 철거 흐리게.
- 고지(계획 보기인 동안 지도 아래 가운데, 닫기 없음): "계획은 바뀔 수 있어요. 정확한 내용은 원문에서 확인하세요." + 검토 전 사업이 보이면 "검토 전 자료 포함" 배지(H-56 미리보기 조건).
- 저장: uiPrefs `futureView`('now'|'plan'), 주소 `fv=plan`(S13 주소 키에 더함). 주소가 화면 설정보다 먼저. 0건이면 `fv=plan`이어도 조용히 '지금'(화면 설정은 바꾸지 않음).
- 3D 자료가 없는 환경(배포 미리보기)에서도 2D 계획 보기(점선·라벨)는 된다.
- 준비 표시(P35 A-2 확장): `data-future-view`(점선 레이어가 실제로 보이면 plan) · `data-future-count`(지도 소스에 들어간 사업 수, 지금 보기면 0). review:screens `waitMapReady({ futureView, futureCount })`.

## 3. 불러오기

| 파일 | 언제 | 비고 |
|---|---|---|
| `future-projects.json` | 지도가 처음 idle이 된 뒤 한 번(앱 시작 때 아님) | 그릴 사업이 0건이면 이후 요청 없음(레이어 묶음도 받지 않음) |
| `future-buildings.geojson` | 계획 보기를 처음 켤 때 한 번 | 2D·지금 보기에서는 요청 0. 지금 보기로 돌아가도 메모리에 남김 |
| 레이어·라벨·범례 묶음(`future/FutureLayer.tsx`) | 그릴 사업이 있을 때 | 지도 묶음 안 지연 로드(gzip 1.4KB) |
| 카드 묶음(`future/FutureCard.tsx`) | 미래 사업 카드·'미래 모습' 섹션·1km 줄을 그릴 때 | 지연 로드 |

모두 같은 출처 정적 파일, 메모리에만(저장하지 않음). 주소는 future/ids.ts 한 곳(`futureUrls()` — 가상 예시 모드면 가상 파일만). 카드·섹션·1km 줄은 `future-projects.json`만 쓴다(구역 도형 `zone`·높이 `heights`가 들어 있음, `future-buildings.geojson` 없이).

## 4. 사업 카드 구조(P38 대시보드 부품 대비)

머리 / 핵심 숫자 3개 / 접히는 섹션(기본 접힘, 제목 줄에 한 줄 요약) / 고지 한 줄. 접히는 섹션은 `src/components/dash/Accordion.tsx`(summary·defaultOpen·aria-expanded, Enter·Space), 숫자 칸은 `StatTile.tsx`(value·label·tone·onClick), 모양 상수 `src/config/dash.ts`. 이번에는 사업 카드와 '미래 모습' 섹션에만 쓴다(단지 인스펙터·레이어 패널은 P38).

1. 머리: 이름 · 종류 · 근거 수준 배지(A "계획 범위" — 누르거나 포커스하면 "건물 배치는 아직 정해지지 않았어요", B "동 배치" — "배치도 기준이에요. 바뀔 수 있어요") · 검토 상태(검토 전 = 주황 계열 / 검토 끝) · 닫기. 가상 예시 모드면 "가상 예시 — 화면 검사용" 띠.
2. 핵심 숫자 3개: 계획 최고 층수(B면 최고 동 층수) · 용적률(종류) · 세대수. 값이 없으면 "고시에 없음". 누르면 원문 쪽이 새 창(PDF면 `#page=n`, 아니면 주소 + "원문 n쪽" 글, 주소가 없으면 글만).
3. 단계(요약 "지금: {단계}"): projectStages.ts 목록 이름 그대로, 지나온 단계 채운 점 · 지금 강조(aria-current="step") · 남은 단계 빈 점. 쉬운 설명은 P45.
4. 숫자(요약 "숫자 n개 · 모두 원문 쪽 있음"): 항목 · 값 · 원문(출처 제목 + 쪽 링크) · 검토 상태. 구역 면적은 고시 값만(도형 면적과의 10% 넘는 차이는 빌드 보고에만).
5. 조감도(요약 "링크 n개"/"이미지 n개", 기록 0개면 숨김): D39.
6. 관련 고시(요약 "고시 n건"): 고시 피드에서 `project_ids`에 이 사업이 있거나 고시 번호가 출처와 같은 항목, 날짜 최신순. 누르면 좌측 '고시' 탭의 그 피드 카드로 스크롤·포커스.
7. 고지 한 줄.

지금 사업과 같은 곳이면 새 카드 대신 지금 사업 카드 맨 위 '미래 모습' 섹션(요약 "계획 최고 n층 · 계획 범위 · 검토 전", 펼치면 2·4·5 + [지도에서 계획 보기] = 보기 시점 '계획' + 그 구역으로 이동), 자료 대기면 "미래 모습 자료 준비 중(고시 숫자 대기)" 한 줄(D45).

**카드 기본 상태 글자 수(공백 제외, P38 글자 예산 기준값)**: 사업 카드(가상 A, 머리 + 숫자 3개 + 섹션 요약 4줄 + 고지) **150자**, '미래 모습' 섹션 접힌 상태 **20자**(tests/p37-project-card·p37-merge-card가 잰다).

사업 목록 탭: 위에 '미래 모습 있음' 칩(0건이면 숨김), 줄 오른쪽 작은 배지(계획 범위·동 배치 / 자료 대기 회색), 같은 곳이 아닌 미래 사업은 목록 아래 줄. 단지 인스펙터: "1km 안의 미래 사업 n곳" + 목록(이름·거리·근거 수준·검토 상태), 기준 "단지 중심에서 구역 경계까지"(D43), 1km 안에 없으면 "1km 안에 등록된 미래 사업이 없어요".
가격·시세 영향·호재 같은 말을 쓰지 않는다(금지어 호재·유망·수혜는 P8부터 있음, tests/p37-banned-words가 카드·범례·고지·1km 줄의 글자를 본다).

## 5. 가상 예시 모드와 막는 장치(D44)

- 켜는 곳: `npm run build:review`(mode review) + `.env.review` `VITE_FUTURE_FIXTURE=1` → vite.config.ts `define: { __FUTURE_FIXTURE__ }`(scripts/future/fixtureMode.ts `futureFixtureOn`). 개발 서버·배포 빌드·테스트는 꺼짐.
- 자료: tests/fixtures/future-view/(가상 사업 2곳 — A 재건축 35층·검토 전·link_only 조감도 1·확인된 철거 3, B 재개발 동 3개(25·18·12층, d101은 고시 높이 78m)·검토 끝, 역삼동 빈 곳, 이름·고시 번호 "[가상]"으로 시작)
  → `npm run future:fixture`(future:build와 같은 검사·결과 함수) → tests/fixtures/future-view/out/*.fixture.*(build:review가 먼저 돌림) → vite가 dist-review/data/gangnam/에만 복사.
- 실제·가상을 섞지 않는다: 모드가 켜지면 주소 한 벌(가상)만 읽는다. 지금 사업 카드의 실제 자료 대기 줄도 가상 모드에서는 나오지 않는다.
- 화면 검사의 "실제 자료" 모양(자료 대기 줄·0건 모양)은 같은 빌드에서 localStorage 검사 키로 바꿔 찍는다(가상 분기 안에서만 읽는 키라 배포 묶음에 없음).
- 막는 장치: `check:dist --strict`가 dist에 가상 파일(`*.fixture.json|geojson`)·"[가상]" 글자·가상 분기 표식(카드 띠 문구·검사 키·환경 변수 이름)이 있으면 실패. `check:secrets`는 dist-review도 계속 본다.

## 6. 성능·묶음

결과는 [docs/review/VIEW_P37.md](../review/VIEW_P37.md)(review:screens REVIEW_ONLY=p37)와 CLAUDE.md P37 작업 기록.
