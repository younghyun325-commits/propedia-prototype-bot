# DS8 화면 검사 절 정리 — 지운 절과 대신 보는 곳

`npm run review:screens`(scripts/review/screens.ts · runner.ts)에서 `/pro`(옛 투자 지도·설정·S01~S17)와 옛 새 흐름 화면(옛 리스트·옛 상세)을 그리던 절을 화면과 함께 지웠다(D518).
절 이름(REVIEW_ONLY)은 남은 것만 받는다. 모르는 이름이면 실행 전에 오류.

## 남은 절

| 절 | 보는 것 | 보고서 |
|---|---|---|
| `a01` | 새 셸 주소(시작·질문·가져오기·직접 고르기·지도·목록·지켜보기·요청·내 결과·로그인 등) 360·390·1280 가로 넘침 + **지운 주소 넘기기 장면 13개**(`/pro`·`/pro?sel=…`·`/pro#c=…`·`/pro/settings/…`·`/pro/analyze/…`·`/analyze/…`·`/settings`·`/glossary`·`/?bjd=…`·`/#c=…`) — 넘어간 주소·준비 표시 | SHELL_A01.md |
| `a07` | 옛 상세 주소(`/complex/:id`, 표본 4곳) → 새 상세 `/list?c=&d=1`(replace) | COMPLEX_A07.md |
| `a13` | 로그인이 필요한 화면(검사 전용 가짜 세션) | AUTH_A13.md |
| `ds1-ui` | `/dev/ui` 부품 전시(개발 서버 `--dev-url`) | UI_DS1.md |
| `ds3-home`·`ds3-login`·`ds3-start`·`ds3-import`·`ds3-profile` | 새 홈·로그인·질문·가져오기·직접 고르기 | DS3_*.md |
| `ds4-list` | 지도·목록 | DS4_LIST.md |
| `ds6-detail` | 상세 | DS6_DETAIL.md |
| `ds7-request` | 요청·결제·내 결과·리포트 | DS7_REQUEST.md |
| `ds5-1`~`ds5-5` | 목록 가격·비율·상세 정보 박스·구역·근처 중개사무소 등 | DS5_*.md |
| `quick` | 빠른 모드(`--routes`·`--widths`·`--changed`, 표 docs/pivot/screens-map.md) | QUICK_SCREENS.md |

전체 실행이 끝에 쓰는 CSP(보고만) 위반 모음 `CSP_P63_1.md`는 이제 전체 실행만 쓴다(그것을 쓰던 p631·p632 절을 지움).

## 지운 절과 대신 보는 곳

| 지운 절 | 보던 화면 | 대신 |
|---|---|---|
| `p28`·`tabs`·`p29`·`p30`·`p31`·`p32`·`p33`·`p34`·`p35`·`p37`·`p38`·`p39`·`p40`·`p41`·`p41b`·`p42`·`p42d`·`p42map`·`p43`·`p44`·`p45`·`p46`·`p47`·`p48`·`p49`·`p50`·`p51`·`p51r`·`p52`·`p53`·`p54`·`p55`·`p56`·`p57`·`p58`·`p59`·`p59f`·`p60`·`p61`·`p62`·`p612`·`p631`·`p632`·`p632b` | `/pro` 지도 대시보드·인스펙터·설정·3D·계획 모형·옛 패널 | 화면이 없어져 대신할 화면 없음. `/pro` 주소는 `a01` 넘기기 장면이 본다. 자료·판정 규칙(신호등·계획 모형 자료·공시지가 자료·조감도 기록 등)은 단위 시험·`check:*`가 그대로 본다 |
| `a05` | 옛 리스트(`/list` 옛 화면) | `ds4-list`·`ds5-1`~`ds5-5` |
| 옛 `a07` 상세 섹션 캡처 | 옛 상세(`/complex/:id` 화면) | `ds6-detail`·`ds5-*`. `a07`은 넘기기만 |

지운 절의 보고서(LAYOUT_P28.md·DASH_P38.md·…·MOBILE_P63_2B.md·LIST_A05.md)는 저장소에 남은 기록이고 다시 쓰지 않는다.
