# 관문 확인표

> 이 표는 자동으로 만들었습니다(`npm run list:gate-sheets`). 값은 `data-src/`(와 `data/rules/`)가 원본입니다 — 이 파일을 고치지 말고 원본을 고친 뒤 다시 만드세요.

| 관문 | 확인표 | 풀면 달라지는 것 |
|---|---|---|
| H-57 | [H-57.md](H-57.md) | 단지 카드 "나에게 중요한 것"의 규칙 줄·유형 칩 "왜 다른가요?"에서 그 규칙의 '확인 전' 배지가 사라진다(규칙마다 verified). MCP purpose_view.ordered_rules[].verified가 true. |
| H-60 | [H-60.md](H-60.md) | 단지 카드 '공시지가 추이' 머리의 '확인 전' 배지가 사라진다(SOURCE.json verified와 src/config/landPrice.ts LAND_PRICE_VERIFIED를 함께 true로). MCP land_price.verified true. 숫자는 지금도 보인다. |
| H-61 | [H-61.md](H-61.md) | 계획 보기 사업 카드의 '추정·확인 전' 배지가 그 사업만 사라진다(모형마다 confirmed). "계획 도면을 보고 만든 추정 모형이에요."·배치도 버전 줄·계획 단계 줄은 남는다. MCP plan_massing.confirmed true. |
| H-59 | [H-59.md](H-59.md) | 조감도 출처 카드의 '확인 전' 배지가 그 기록만 사라진다(기록마다 confirmed). MCP media.nearby_renderings[].confirmed true. "용역사가 그린 초안" 문구는 남는다. |
| H-07 | [H-07.md](H-07.md) | 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도)이 '준비 중' → 켤 수 있게 되고, 필지 조회가 운영에서 작동한다(basemap:check WMS 3/3). |
| H-12 | [H-12-H-53-H-52.md](H-12-H-53-H-52.md) | 화면 변화 없음(배포 연결 관문). |
| H-53 | [H-12-H-53-H-52.md](H-12-H-53-H-52.md) | 규제 칩·규제 인스펙터·필지 패널·지역 목록의 규제 '확인 전' 배지가 사라진다(regulations.yaml 항목마다 verified). |
| H-52 | [H-12-H-53-H-52.md](H-12-H-53-H-52.md) | 쉬운 설명 창의 "쉬운 설명(검토 전)"이 "쉬운 설명"으로 바뀐다(항목마다 review). |
