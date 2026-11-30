# 특일 정보(공휴일) API — A03b D-1

- 서비스: 한국천문연구원_특일 정보(공공데이터포털 [15012690](https://www.data.go.kr/data/15012690/openapi.do)), 기본 주소 `https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService`, 오퍼레이션 5개(기념일·공휴일·국경일·24절기·잡절).
- 쓰는 오퍼레이션: 공휴일 정보 조회 `getRestDeInfo` — 필수 `serviceKey`(URL 인코딩)·`solYear`·`solMonth`(2자리), `numOfRows`(50)·`_type=json`(포털 문서에는 XML만 적혀 있음 — 실제 응답으로 확인 필요).
- 응답 칸: `response.body.items.item`(하나면 객체, 여럿이면 배열, 없으면 빈 글) — `locdate`(YYYYMMDD)·`dateName`·`isHoliday`(Y/N)·`dateKind`·`seq`, `totalCount`. 포털 안내: 대체공휴일은 관보 공포 뒤에만 들어간다.
- 수집 `npm run fetch:holidays`(2026·2027 × 12달 = 24건, `--max-calls` 기본·상한 30) → `data-src/raw/holidays/<YYYY>-<MM>.json`(git 제외) → `npm run build:holidays` → `data-src/holidays.yaml` + `src/data/calls/holidays.json`.

## 시험 결과(2026-12-01)

- 첫 호출부터 HTTP 403 `SERVICE_KEY_IS_NOT_REGISTERED_ERROR`(코드 30, "등록되지 않은 서비스키") — 같은 키의 K-apt 상세 정보(V5)는 200이라 키 자체는 살아 있다.
  영현 님 승인이 이 키(DATA_GO_KR_API_KEY)에 아직 반영되지 않았거나 다른 계정 키로 승인된 것으로 보인다(공공데이터포털은 승인 뒤 반영까지 시간이 걸릴 수 있음). 호출 4건(fetch 1 + 확인 3).
- 그래서 `holidays.json`은 `status: not_fetched` 자리 파일이고, `loadHolidaySet()`은 공휴일을 모른 채 판정하지 않게 오류를 낸다. 반영되면 위 두 명령만 다시 돌리면 된다.
