# 수동 내려받기 파일

사람이 내려받아 두는 원본 파일. 크기가 커서 저장소에 넣지 않는다(.gitignore, 이 README만 커밋).

## gis-building/ — 국토교통부 GIS건물통합정보 (좌표)

- `AL_D010_11_YYYYMMDD/`: 서울 전체 SHP(.shp·.shx·.dbf·.prj·.cpg). data.go.kr 15052097 "국토교통부_일별GIS건물통합정보",
  이용허락범위 제한 없음. `npm run build:coords`가 가장 최근 폴더를 읽어 강남구(PNU 11680…)만 쓴다.
- `CH_D010_00_YYYYMMDD/`: 전국 변동분 파일이라 쓰지 않는다.

## official-apt/ — 공동주택 공시가격

- `CO_AP_PRC_서울_{구}.zip`. `npm run load:official`이 열 배치 패턴(`data-src/official-apt-layout.yaml`의 file_pattern)에 맞고
  시군구가 11680인 파일만 `official-apt/extracted/`에 풀어 한 줄씩 읽는다.
- 열 배치를 레이아웃 자료로 확인해 `confirmed: true`로 바꾸기 전에는 결과를 쓰지 않는다(`-- --preview`는 계산만).
- `official-apt-check.yaml`(P5.3): 열 배치 직접 대조 양식. `npm run confirm:official -- --make`가 만들고, 사람이 부동산공시가격알리미에서
  조회한 전용면적·공시가격을 적은 뒤 `npm run confirm:official`로 대조한다(3호 모두 일치하면 confirmed: true, confirmed_by: manual_check).
- `official-apt-csv/`(선택): data.go.kr 3073746 헤더 있는 CSV. 있으면 헤더로 열 이름을 확정한다(confirmed_by: header_csv).
