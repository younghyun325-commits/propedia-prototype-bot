# P36 미래 건물 자료 체계와 고시 수집

수정 계획 v3.1의 P36(기준 절은 [V3_1-future-excerpt.md](V3_1-future-excerpt.md) 5-8·5-9). **이번에는 화면에 그리지 않는다**(미래 건물 3D·보기 시점·사업 카드·조감도 카드는 P37).
결정 D30~D38(docs/review/DECISIONS.md, 모두 잠정), 관문 H-55·H-56. 영현님 절차는 [FUTURE_PIPELINE.md](../data/FUTURE_PIPELINE.md), 후보는 [P36-candidates.md](P36-candidates.md).

## 1. 파일과 형식

| 파일 | 형식(검사) | git | 배포 |
|---|---|---|---|
| `data-src/future/<id>.yaml` | `FutureProjectSchema`(scripts/future/schema.ts, zod) | 넣음 | 아님 |
| `data-src/future/geometry/<id>.geojson` | 면 도형(validate.ts `checkGeometry`) | 넣음 | 아님 |
| `data-src/manual/gosi-inbox.yaml` | `InboxSchema` | 넣음(.gitignore 예외) | 아님 |
| `data-src/manual/renderings.yaml` | `RenderingsSchema` | 넣음(.gitignore 예외) | 아님 |
| `data-src/raw/gosi/<id>.pdf` | PDF(해시는 등록함에) | **제외** | 아님 |
| `data-src/derived/gosi-text/<id>.json` | 쪽 번호 → 줄 목록 | **제외** | 아님 |
| `data-src/future/<등록함 id>.extract.json` | 후보 전부(값·쪽·앞뒤 60자·패턴 id) | 넣음 | 아님 |
| `data-src/future/<id>.demolish-candidates.json` | 철거 후보(건물 파일이 있을 때만) | 넣음 | 아님 |
| `public/data/gangnam/future-projects.json` | `FutureProjectsFile`(src/data/future.ts, 타입만) | 넣음 | 넣음 |
| `public/data/gangnam/future-buildings.geojson` | `FutureBuildingProps` | 넣음 | 넣음 |
| `public/data/gangnam/gosi-feed-inbox.json` | 지도 피드 항목(`FeedItem`) | 넣음 | 넣음 |
| `public/renderings/<file>` | 이미지(renderings.yaml에 있는 것만) | 이번에 0개 | 넣음 |

앱 코드는 `src/data/future.ts`(타입)만 쓴다 — zod 스키마·pdfjs-dist는 앱 묶음에 없다(tests/p36-bundle).

### 사업 파일 칸

| 칸 | 값 | 비고 |
|---|---|---|
| `id` | 영문 소문자·숫자·하이픈 | 파일 이름과 같아야 함 |
| `kind` | 재건축 · 재개발 · 도시계획시설 · 지구단위계획 · 기타 | `src/domain/projectStages.ts` |
| `stage` | 단계 목록의 이름 또는 다른 이름 | 결과에는 목록 이름·순서(`stage_index`) |
| `precision` | A · B(C는 P43) | |
| `sources[]` | `{ id, type: gosi·notice·permit·press, gosi_ref, title, date, url }` | gosi·notice·permit이면 `gosi_ref` 필수(등록함 id) |
| `geometry` | `{ file, source, rights, traced_by }` | rights: 공공누리 1유형 · 공공누리 4유형 · 고시 원문 · 직접 작성 |
| `envelope.*` | `{ value, source, page, kind? }` 또는 null | max_floors · height_m · far_percent · bcr_percent · households · area_m2 |
| `buildings[]` | `{ id, footprint_file, floors, height_m? }` | B 수준 |
| `demolish[]` | 지금 건물 id(`b{GIS건물통합식별번호}`) | 사람이 철거 후보에서 옮김 |
| `renderings[]` | renderings.yaml id | |
| `review` | `{ status: 검토 전 · 검토 끝, by, on }` | 검토 끝이면 by·on 필수, 검토 전이면 비움 |

## 2. 검사 규칙(scripts/future/validate.ts)

**실패(빌드가 멈추고 아무 파일도 쓰지 않음)**
- 숫자에 source·page가 없음, source가 sources에 없음, gosi·notice·permit 출처의 gosi_ref가 없거나 등록함에 없음
- review가 없음·상태가 목록 밖·검토 끝인데 by·on이 빔(검토 전인데 by·on이 있어도 실패)
- B인데 buildings가 빔, C(이번 범위 밖), 단계가 목록 밖
- 도형: 파일 없음, 면이 아님, 고리가 닫히지 않음·점 4개 미만·자기 교차, 강남구 밖(가운데 점이 강남구 경계 밖이거나 꼭짓점이 강남구 상자 + 0.005° 밖)
- demolish id가 건물 파일에 없음(건물 파일이 없는 환경이면 경고만)
- id와 파일 이름이 다름, id 겹침, 직접 그린 도형인데 traced_by 없음, geometry.source가 출처 id도 `existing-layer:<이름>`도 아님
- 등록함: 형식, id 겹침 / 조감도: link_only인데 image, permission인데 허락 기록(누가·언제·범위·증빙) 빔, 목록에 없는 이미지 파일, 없는 project, 사업이 가리킨 조감도 id가 없음
- 높이를 정할 수 없음(고시 높이도 규칙 값도 없음)

**자료 대기(실패 아님, 결과에서 빼고 보고)**: A인데 `geometry.file`이나 `envelope.max_floors`가 없음 — 화면에 세울 최소 자료가 아직 없다.

**경고(보고만)**: 도형 면적과 고시 area_m2가 10% 넘게 다름, 검토 전 사업, 가장 최근 출처 날짜가 3년 넘게 지남, 등록함 고시 번호 겹침, 등록함이 가리킨 사업 파일 없음.

## 3. 추출 패턴(scripts/future/extract-rules.ts)

글자 뽑기는 pdfjs-dist 6.5.438 legacy 빌드(cMapUrl·cMapPacked·standardFontDataUrl). 조각을 y로 줄을 묶고 x 순서로 잇는다. 단위 앞 숫자가 갈라지면 붙인다('3 5층' → '35층').
글자가 20자 미만인 쪽은 스캔본(OCR 안 함). 전각 숫자는 반각으로. 외부 AI API 없음.

| id | 필드 | 우선순위 | 예 |
|---|---|---|---|
| mf-choego | max_floors | 1 | 최고 35층 · 최고층수 35층 |
| mf-label | max_floors | 1 | 층수 : 35층 |
| mf-jisang | max_floors | 2 | 지상 35층(지하 제외) |
| mf-iha | max_floors | 2 | 35층 이하(지하·지상 앞 제외) |
| hm-choego | height_m | 1 | 최고높이 120m |
| hm-label | height_m | 1 | 높이 120m 이하(㎡·m² 제외) |
| far-kind | far_percent | 1 | 기준·허용·상한·법정상한 용적률 230%(종류 함께) |
| far-label | far_percent | 1 | 용적률 300% 이하 · 용적률 : 299.98% |
| bcr-label | bcr_percent | 1 | 건폐율 50% 이하 |
| hh-label | households | 1 | 세대수 : 1,234 |
| hh-unit | households | 2 | 1,234세대(앞에 임대·분양·공공이면 종류) |
| am-label | area_m2 | 1 | 구역면적 50,000㎡ · 면적 50,000m² |
| am-unit | area_m2 | 2 | 50,000.0㎡(천 단위 쉼표가 있는 수만) |

- 값이 말이 되는 범위 밖이면 버린다: 층 1~150, 높이 3~500m, 용적률 10~2,000%, 건폐율 1~100%, 세대 1~20,000, 면적 100~10,000,000㎡.
- 같은 쪽에서 같은 값을 우선순위 높은 패턴이 찾았으면 낮은 쪽은 뺀다.
- 자동 채우기(D34): 가장 높은 우선순위 후보들의 서로 다른 값이 하나일 때만(용적률은 종류가 둘 이상이면 채우지 않음). 사람 값 유지, 검토 끝 사업은 채우지 않음.
- 표 안 숫자는 줄이 섞여 놓칠 수 있다. 못 찾은 필드는 "못 찾음"으로 보고한다.

## 4. 결과 파일 필드

`future-projects.json`: `source` · `floor_height_rule { rule_key, m, verified }` · `counts { projects, pending, review_pending, rights_hold }` · `pending[] { id, missing }` ·
`projects[] { id, name, kind, stage, stage_index, precision, dong_codes, numbers{6칸: { value, source, page, url, kind? } | null}, sources[] { …, gosi_no }, review, renderings[] { id, title, publisher, url, date, rights, image(link_only면 null), permission_scope, caption_note }, demolish, geometry_rights, rights_hold, as_of }`.
시각(generated_at) 같은 바뀌는 칸이 없어 같은 입력이면 같은 파일이다.

`future-buildings.geojson`: A = 구역 도형 하나 `{ project_id, precision: 'A', floors(최고 층수), height_m, height_basis, review_status, rights_hold }`, B = 동마다 하나(+ `building_id`).
`height_basis`: `gosi_m`(고시에 높이 m) | `floors_x_rule`(층수 × `future.floor_height_m`, 확인 전 규칙 — 코드에 숫자를 쓰지 않음, 소수 한 자리). 좌표 소수 6자리.
`rights_hold`: 도형 rights가 공공누리 4유형이고 H-06이 confirmed가 아님(D33).

## 5. 철거 후보(build-core.ts `demolishCandidates`)

- 동별 건물 파일(public/data/gangnam/buildings/, git·배포 제외 — H-54)이 있을 때만 계산한다.
- 후보 = 바닥 중심(면적 중심)이 구역 안 + `stale`이 아님. 결과 칸: id · 법정동 · 높이 · 층수 · 사용승인 연도 · 단지 id · 겹친 비율(12×12 표본, 소수 둘째 자리) · `boundary`(겹친 비율 20~80%).
- 사업 파일 `demolish`에는 자동으로 넣지 않는다(영현님이 확인하고 옮김). 건물 id는 GIS건물통합식별번호 기반이라 다시 빌드해도 같다(D36).

## 6. 고시 피드 연결(gosiFeed.ts, D38)

- `gosi.json` documents 뒤에 `DI-<등록함 id>`(origin 'inbox', project_ids)를 덧붙인다. 기존 10건은 그대로(테스트), 이전 등록함 문서는 지우고 다시 넣는다. import:gosi도 같은 함수를 부른다.
- 지도 피드는 원본 스냅샷 `public/data/map/feed.json`을 고치지 않고 `gosi-feed-inbox.json`을 따로 두어 `useFeed`가 합친다(파일이 없거나 못 읽으면 원래 피드만).
- 고시 번호(공백 무시)로 중복 제거: gosi.json·지도 피드에 이미 있는 번호, 등록함 안 두 번째 이후. 단지 연결(link_basis)은 만들지 않는다(새 값 없음).
